import {
  DasarPersentase,
  JenisKas,
  MetodeHitung,
  ObjekIuran,
  Prisma,
  StatusHunian,
  StatusTagihan,
} from "@prisma/client";
import {
  AuthError,
  getAccessibleOrgFilter,
  isWargaOnly,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import { parseUtcDate } from "@/lib/utils/format";
import type { PublishTagihanInput } from "@/lib/validation/iuran";
import {
  canReadIuran,
  IURAN_READ_ROLES,
  IURAN_WRITE_ROLES,
} from "./iuran";

export function periodToReferenceDate(periode: string): Date {
  const ym = /^(\d{4})-(\d{2})$/.exec(periode);
  if (ym) {
    return new Date(Date.UTC(Number(ym[1]), Number(ym[2]) - 1, 15));
  }
  const yq = /^(\d{4})-Q([1-4])$/.exec(periode);
  if (yq) {
    const startMonth = (Number(yq[2]) - 1) * 3;
    return new Date(Date.UTC(Number(yq[1]), startMonth, 15));
  }
  const y = /^(\d{4})$/.exec(periode);
  if (y) {
    return new Date(Date.UTC(Number(y[1]), 0, 15));
  }
  return new Date();
}

export function periodToDateRange(periode: string): {
  start: Date;
  end: Date;
} | null {
  const ym = /^(\d{4})-(\d{2})$/.exec(periode);
  if (ym) {
    const year = Number(ym[1]);
    const month = Number(ym[2]) - 1;
    return {
      start: new Date(Date.UTC(year, month, 1)),
      end: new Date(Date.UTC(year, month + 1, 1)),
    };
  }
  const y = /^(\d{4})$/.exec(periode);
  if (y) {
    const year = Number(y[1]);
    return {
      start: new Date(Date.UTC(year, 0, 1)),
      end: new Date(Date.UTC(year + 1, 0, 1)),
    };
  }
  return null;
}

export interface TagihanPreviewRow {
  objekKey: string;
  label: string;
  sublabel: string;
  rumahId: string | null;
  keluargaId: string | null;
  jumlahJiwa: number | null;
  nominal: number;
  sumberNominal: string;
  alreadyExists: boolean;
}

export interface TagihanExemptRow {
  objekKey: string;
  label: string;
  alasan: string;
}

export async function previewTagihanPeriode(
  user: AuthUser,
  input: { jenisIuranId: string; periode: string }
) {
  const jenis = await prisma.jenisIuran.findUnique({
    where: { id: input.jenisIuranId },
    include: {
      orgUnit: { select: { id: true, nama: true } },
      jenisDasar: { select: { id: true, nama: true } },
      nilaiObjek: true,
      pengecualian: true,
    },
  });

  if (!jenis) {
    throw new Error("Jenis iuran tidak ditemukan.");
  }

  await requireOrgAccess(jenis.orgUnitId, IURAN_READ_ROLES);

  if (jenis.objek === ObjekIuran.SUKARELA) {
    return {
      jenis,
      periode: input.periode,
      note: "Iuran sukarela tidak menerbitkan tagihan otomatis. Catat penerimaan sukarela langsung melalui menu Kas atau Pembayaran.",
      itemsToBill: [] as TagihanPreviewRow[],
      exemptedItems: [] as TagihanExemptRow[],
      totalNominal: 0,
    };
  }

  const refDate = periodToReferenceDate(input.periode);

  const activeExemptions = jenis.pengecualian.filter(
    (ex) =>
      ex.mulai <= refDate && (ex.selesai === null || ex.selesai >= refDate)
  );
  const exemptByRumah = new Map(
    activeExemptions
      .filter((e) => e.rumahId)
      .map((e) => [e.rumahId as string, e])
  );
  const exemptByKeluarga = new Map(
    activeExemptions
      .filter((e) => e.keluargaId)
      .map((e) => [e.keluargaId as string, e])
  );

  const overrideByRumah = new Map(
    jenis.nilaiObjek
      .filter((n) => n.rumahId)
      .map((n) => [n.rumahId as string, n.nominal])
  );
  const overrideByKeluarga = new Map(
    jenis.nilaiObjek
      .filter((n) => n.keluargaId)
      .map((n) => [n.keluargaId as string, n.nominal])
  );

  const existingTagihan = await prisma.tagihan.findMany({
    where: {
      jenisIuranId: jenis.id,
      periode: input.periode,
      status: { not: StatusTagihan.BATAL },
    },
    select: { objekKey: true },
  });
  const existingKeys = new Set(existingTagihan.map((t) => t.objekKey));

  // Hitung dasar persentase bila metode = PERSENTASE
  let persentaseBaseByObjek = new Map<string, number>();
  let persentaseBaseFlat = 0;

  if (jenis.metodeHitung === MetodeHitung.PERSENTASE && jenis.persentase) {
    if (
      jenis.dasarPersentase === DasarPersentase.JENIS_TERTENTU &&
      jenis.jenisDasarId
    ) {
      const baseBills = await prisma.tagihan.findMany({
        where: {
          jenisIuranId: jenis.jenisDasarId,
          periode: input.periode,
          status: { not: StatusTagihan.BATAL },
        },
        select: { objekKey: true, nominal: true },
      });
      persentaseBaseByObjek = new Map(
        baseBills.map((b) => [b.objekKey, b.nominal])
      );
      persentaseBaseFlat = baseBills.reduce((s, b) => s + b.nominal, 0);
    } else if (jenis.dasarPersentase === DasarPersentase.TAGIHAN_DITETAPKAN) {
      const baseBills = await prisma.tagihan.findMany({
        where: {
          jenisIuran: { orgUnitId: jenis.orgUnitId },
          jenisIuranId: { not: jenis.id },
          periode: input.periode,
          status: { not: StatusTagihan.BATAL },
        },
        select: { objekKey: true, nominal: true },
      });
      for (const b of baseBills) {
        persentaseBaseByObjek.set(
          b.objekKey,
          (persentaseBaseByObjek.get(b.objekKey) ?? 0) + b.nominal
        );
      }
      persentaseBaseFlat = baseBills.reduce((s, b) => s + b.nominal, 0);
    } else if (jenis.dasarPersentase === DasarPersentase.PEMBAYARAN_DITERIMA) {
      const allocs = await prisma.alokasiPembayaran.findMany({
        where: {
          tagihan: {
            jenisIuran: { orgUnitId: jenis.orgUnitId },
            periode: input.periode,
          },
        },
        select: { nominal: true, tagihan: { select: { objekKey: true } } },
      });
      for (const a of allocs) {
        persentaseBaseByObjek.set(
          a.tagihan.objekKey,
          (persentaseBaseByObjek.get(a.tagihan.objekKey) ?? 0) + a.nominal
        );
      }
      persentaseBaseFlat = allocs.reduce((s, a) => s + a.nominal, 0);
    } else if (jenis.dasarPersentase === DasarPersentase.TOTAL_PENERIMAAN) {
      const range = periodToDateRange(input.periode);
      const kasAgg = await prisma.kasTransaksi.aggregate({
        where: {
          orgUnitId: jenis.orgUnitId,
          jenis: JenisKas.MASUK,
          ...(range
            ? { tanggal: { gte: range.start, lt: range.end } }
            : {}),
        },
        _sum: { nominal: true },
      });
      persentaseBaseFlat = kasAgg._sum.nominal ?? 0;
    }
  }

  const pct = jenis.persentase ? Number(jenis.persentase) : 0;

  const computeNominal = (
    objekKey: string,
    overrideNominal: number | undefined,
    multiplier: number
  ): { nominal: number; sumberNominal: string } => {
    if (jenis.metodeHitung === MetodeHitung.PER_OBJEK) {
      if (overrideNominal !== undefined) {
        return {
          nominal: overrideNominal * multiplier,
          sumberNominal: "Nilai khusus objek",
        };
      }
      return {
        nominal: (jenis.nominalDefault ?? 0) * multiplier,
        sumberNominal: "Nominal default",
      };
    }

    if (jenis.metodeHitung === MetodeHitung.PERSENTASE) {
      const base = persentaseBaseByObjek.get(objekKey) ?? persentaseBaseFlat;
      return {
        nominal: Math.round((base * pct) / 100),
        sumberNominal: `${pct}% dari dasar (${jenis.dasarPersentase ?? "-"})`,
      };
    }

    if (jenis.metodeHitung === MetodeHitung.MANUAL) {
      return {
        nominal: (overrideNominal ?? jenis.nominalDefault ?? 0) * multiplier,
        sumberNominal: "Manual saat penerbitan",
      };
    }

    return {
      nominal: (jenis.nominalDefault ?? 0) * multiplier,
      sumberNominal:
        multiplier > 1
          ? `Nominal tetap × ${multiplier} jiwa`
          : "Nominal tetap",
    };
  };

  const itemsToBill: TagihanPreviewRow[] = [];
  const exemptedItems: TagihanExemptRow[] = [];

  if (jenis.objek === ObjekIuran.RUMAH) {
    const rumahList = await prisma.rumah.findMany({
      where: { orgUnitId: jenis.orgUnitId, aktif: true },
      select: {
        id: true,
        kode: true,
        alamat: true,
        jalan: true,
        nomor: true,
        statusHuni: true,
      },
      orderBy: [{ jalan: "asc" }, { kode: "asc" }],
    });

    for (const r of rumahList) {
      const objekKey = `RUMAH:${r.id}`;
      const label = r.jalan
        ? `${r.jalan}${r.nomor ? ` No. ${r.nomor}` : ""}`
        : r.alamat;
      const ex = exemptByRumah.get(r.id);
      if (ex) {
        exemptedItems.push({ objekKey, label, alasan: ex.alasan });
        continue;
      }

      const calc = computeNominal(objekKey, overrideByRumah.get(r.id), 1);
      itemsToBill.push({
        objekKey,
        label,
        sublabel: `Status: ${r.statusHuni}`,
        rumahId: r.id,
        keluargaId: null,
        jumlahJiwa: null,
        nominal: calc.nominal,
        sumberNominal: calc.sumberNominal,
        alreadyExists: existingKeys.has(objekKey),
      });
    }
  } else {
    // Objek KK atau JIWA: semua KK dengan hunian AKTIF di RT ini
    const activeHunian = await prisma.hunian.findMany({
      where: {
        status: StatusHunian.AKTIF,
        rumah: { orgUnitId: jenis.orgUnitId, aktif: true },
      },
      select: {
        rumahId: true,
        rumah: { select: { alamat: true, jalan: true, nomor: true } },
        keluarga: {
          select: {
            id: true,
            namaKepalaKeluarga: true,
            _count: { select: { anggota: true } },
          },
        },
      },
      orderBy: { keluarga: { namaKepalaKeluarga: "asc" } },
    });

    for (const h of activeHunian) {
      const kk = h.keluarga;
      const objekKey = `KK:${kk.id}`;
      const label = kk.namaKepalaKeluarga ?? "Kepala Keluarga";
      const rumahLabel = h.rumah.jalan
        ? `${h.rumah.jalan}${h.rumah.nomor ? ` No. ${h.rumah.nomor}` : ""}`
        : h.rumah.alamat;

      const ex = exemptByKeluarga.get(kk.id) ?? exemptByRumah.get(h.rumahId);
      if (ex) {
        exemptedItems.push({ objekKey, label, alasan: ex.alasan });
        continue;
      }

      const jiwa = Math.max(1, kk._count.anggota);
      const multiplier = jenis.objek === ObjekIuran.JIWA ? jiwa : 1;
      const calc = computeNominal(
        objekKey,
        overrideByKeluarga.get(kk.id),
        multiplier
      );

      itemsToBill.push({
        objekKey,
        label,
        sublabel:
          jenis.objek === ObjekIuran.JIWA
            ? `${rumahLabel} • ${jiwa} jiwa`
            : rumahLabel,
        rumahId: h.rumahId,
        keluargaId: kk.id,
        jumlahJiwa: jenis.objek === ObjekIuran.JIWA ? jiwa : null,
        nominal: calc.nominal,
        sumberNominal: calc.sumberNominal,
        alreadyExists: existingKeys.has(objekKey),
      });
    }
  }

  const totalNominal = itemsToBill
    .filter((i) => !i.alreadyExists)
    .reduce((sum, item) => sum + item.nominal, 0);

  return {
    jenis,
    periode: input.periode,
    note: null,
    itemsToBill,
    exemptedItems,
    totalNominal,
  };
}

export async function publishTagihanPeriode(
  user: AuthUser,
  input: PublishTagihanInput
) {
  const preview = await previewTagihanPeriode(user, {
    jenisIuranId: input.jenisIuranId,
    periode: input.periode,
  });

  await requireOrgAccess(preview.jenis.orgUnitId, IURAN_WRITE_ROLES);

  if (preview.jenis.objek === ObjekIuran.SUKARELA) {
    throw new Error("Iuran sukarela tidak menerbitkan tagihan otomatis.");
  }

  const pendingItems = preview.itemsToBill.filter((item) => !item.alreadyExists);
  if (pendingItems.length === 0) {
    throw new Error(
      "Tidak ada tagihan baru untuk diterbitkan pada periode ini (semua objek sudah tertagih atau dikecualikan)."
    );
  }

  const jatuhTempo = parseUtcDate(input.jatuhTempo);
  const manualNominals = input.manualNominals ?? {};

  return prisma.$transaction(async (tx) => {
    let createdCount = 0;
    let totalNominal = 0;

    for (const item of pendingItems) {
      const finalNominal =
        preview.jenis.metodeHitung === MetodeHitung.MANUAL &&
        manualNominals[item.objekKey] !== undefined
          ? manualNominals[item.objekKey]
          : item.nominal;

      if (finalNominal <= 0) {
        continue;
      }

      const snapshot: Prisma.InputJsonValue = {
        jenisIuranId: preview.jenis.id,
        namaJenis: preview.jenis.nama,
        objek: preview.jenis.objek,
        metodeHitung: preview.jenis.metodeHitung,
        nominalDefault: preview.jenis.nominalDefault,
        persentase: preview.jenis.persentase?.toString() ?? null,
        dasarPersentase: preview.jenis.dasarPersentase,
        aktifDari: preview.jenis.aktifDari.toISOString(),
        aktifSampai: preview.jenis.aktifSampai?.toISOString() ?? null,
        sumberNominal: item.sumberNominal,
        jumlahJiwa: item.jumlahJiwa,
        objekLabel: item.label,
      };

      // Jika pernah ada tagihan BATAL dengan objekKey yang sama, hapus dulu atau update ulang
      const existingBatal = await tx.tagihan.findUnique({
        where: {
          jenisIuranId_periode_objekKey: {
            jenisIuranId: preview.jenis.id,
            periode: input.periode,
            objekKey: item.objekKey,
          },
        },
        select: { id: true, status: true },
      });

      if (existingBatal && existingBatal.status === StatusTagihan.BATAL) {
        await tx.tagihan.update({
          where: { id: existingBatal.id },
          data: {
            rumahId: item.rumahId,
            keluargaId: item.keluargaId,
            nominal: finalNominal,
            status: StatusTagihan.TERBIT,
            jatuhTempo,
            aturanSnapshot: snapshot,
          },
        });
      } else if (!existingBatal) {
        await tx.tagihan.create({
          data: {
            jenisIuranId: preview.jenis.id,
            periode: input.periode,
            objekKey: item.objekKey,
            rumahId: item.rumahId,
            keluargaId: item.keluargaId,
            nominal: finalNominal,
            status: StatusTagihan.TERBIT,
            jatuhTempo,
            aturanSnapshot: snapshot,
          },
        });
      } else {
        continue;
      }

      createdCount += 1;
      totalNominal += finalNominal;
    }

    if (createdCount === 0) {
      throw new Error(
        "Tidak ada tagihan dengan nominal lebih dari Rp0 untuk diterbitkan."
      );
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: preview.jenis.orgUnitId,
        aksi: "CREATE",
        entitas: "Tagihan",
        entitasId: preview.jenis.id,
        sesudah: {
          jenisIuranNama: preview.jenis.nama,
          periode: input.periode,
          jumlahDiterbitkan: createdCount,
          jumlahDikecualikan: preview.exemptedItems.length,
          totalNominal,
        },
      },
    });

    return {
      createdCount,
      exemptedCount: preview.exemptedItems.length,
      totalNominal,
    };
  });
}

export async function listTagihanForUser(
  user: AuthUser,
  options: { periode?: string; status?: StatusTagihan | "SEMUA" } = {}
) {
  const wargaOnly = isWargaOnly(user);

  let where: Prisma.TagihanWhereInput;

  if (wargaOnly) {
    if (!user.keluargaId) {
      return [];
    }

    const activeHunian = await prisma.hunian.findFirst({
      where: { keluargaId: user.keluargaId, status: StatusHunian.AKTIF },
      select: { rumahId: true },
    });

    where = {
      status: { not: StatusTagihan.BATAL },
      OR: [
        { keluargaId: user.keluargaId },
        ...(activeHunian ? [{ rumahId: activeHunian.rumahId }] : []),
      ],
      ...(options.periode ? { periode: options.periode } : {}),
    };
  } else {
    if (!canReadIuran(user)) {
      throw new AuthError("Anda tidak memiliki akses ke daftar tagihan.", 403);
    }

    where = {
      jenisIuran: { orgUnit: getAccessibleOrgFilter(user) },
      ...(options.periode ? { periode: options.periode } : {}),
      ...(options.status && options.status !== "SEMUA"
        ? { status: options.status }
        : {}),
    };
  }

  const rows = await prisma.tagihan.findMany({
    where,
    select: {
      id: true,
      periode: true,
      objekKey: true,
      nominal: true,
      status: true,
      jatuhTempo: true,
      aturanSnapshot: true,
      createdAt: true,
      jenisIuran: {
        select: { id: true, nama: true, objek: true, orgUnitId: true },
      },
      rumah: { select: { id: true, kode: true, alamat: true, jalan: true, nomor: true } },
      keluarga: { select: { id: true, namaKepalaKeluarga: true } },
      alokasi: { select: { nominal: true } },
    },
    orderBy: [{ periode: "desc" }, { createdAt: "desc" }],
  });

  return rows.map((row) => {
    const terbayar = row.alokasi.reduce((sum, a) => sum + a.nominal, 0);
    const sisa = Math.max(0, row.nominal - terbayar);
    const objekLabel = row.keluarga?.namaKepalaKeluarga
      ? `${row.keluarga.namaKepalaKeluarga}${row.rumah ? ` (${row.rumah.jalan ?? row.rumah.alamat})` : ""}`
      : row.rumah
        ? row.rumah.jalan
          ? `${row.rumah.jalan}${row.rumah.nomor ? ` No. ${row.rumah.nomor}` : ""}`
          : row.rumah.alamat
        : row.objekKey;

    return {
      ...row,
      terbayar,
      sisa,
      objekLabel,
    };
  });
}

export async function cancelTagihan(
  user: AuthUser,
  tagihanId: string,
  alasan: string
) {
  const existing = await prisma.tagihan.findUnique({
    where: { id: tagihanId },
    select: {
      id: true,
      status: true,
      periode: true,
      nominal: true,
      aturanSnapshot: true,
      jenisIuran: { select: { orgUnitId: true, nama: true } },
      _count: { select: { alokasi: true } },
    },
  });

  if (!existing) {
    throw new Error("Tagihan tidak ditemukan.");
  }

  await requireOrgAccess(existing.jenisIuran.orgUnitId, IURAN_WRITE_ROLES);

  if (existing.status === StatusTagihan.BATAL) {
    throw new Error("Tagihan ini sudah dibatalkan.");
  }

  if (existing._count.alokasi > 0) {
    throw new Error(
      "Tagihan yang sudah memiliki pembayaran tidak dapat dibatalkan langsung."
    );
  }

  const prevSnapshot =
    existing.aturanSnapshot &&
    typeof existing.aturanSnapshot === "object" &&
    !Array.isArray(existing.aturanSnapshot)
      ? (existing.aturanSnapshot as Record<string, unknown>)
      : {};

  await prisma.$transaction(async (tx) => {
    await tx.tagihan.update({
      where: { id: existing.id },
      data: {
        status: StatusTagihan.BATAL,
        aturanSnapshot: {
          ...prevSnapshot,
          alasanPembatalan: alasan.trim() || "Dibatalkan oleh pengurus",
          dibatalkanPada: new Date().toISOString(),
        } as Prisma.InputJsonValue,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.jenisIuran.orgUnitId,
        aksi: "UPDATE",
        entitas: "Tagihan",
        entitasId: existing.id,
        sebelum: { status: existing.status, nominal: existing.nominal },
        sesudah: {
          status: StatusTagihan.BATAL,
          alasanPembatalan: alasan.trim(),
        },
      },
    });
  });
}
