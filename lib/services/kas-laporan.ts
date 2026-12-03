import {
  DasarPersentase,
  JenisKas,
  MetodeKontribusi,
  OrgType,
  Prisma,
  StatusHunian,
  StatusSetoran,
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
import type {
  CreateKasTransaksiInput,
  CreateKontribusiInput,
  RecordPembayaranInput,
} from "@/lib/validation/iuran";
import { canReadIuran, IURAN_WRITE_ROLES } from "./iuran";
import { resolveTargetRtOrgUnit } from "./org";
import { periodToDateRange, periodToReferenceDate } from "./tagihan";

export async function recordPembayaran(
  user: AuthUser,
  input: RecordPembayaranInput
) {
  const tanggal = parseUtcDate(input.tanggal);
  if (!tanggal) {
    throw new Error("Tanggal pembayaran tidak valid.");
  }

  // Tentukan RT pemilik objek pembayar
  let targetOrgUnitId: string | null = null;
  let objekLabel = "";

  if (input.rumahId) {
    const rumah = await prisma.rumah.findUnique({
      where: { id: input.rumahId },
      select: { id: true, orgUnitId: true, jalan: true, nomor: true, alamat: true },
    });
    if (!rumah) {
      throw new Error("Rumah pembayar tidak ditemukan.");
    }
    targetOrgUnitId = rumah.orgUnitId;
    objekLabel = rumah.jalan
      ? `${rumah.jalan}${rumah.nomor ? ` No. ${rumah.nomor}` : ""}`
      : rumah.alamat;
  }

  if (input.keluargaId) {
    const kk = await prisma.keluarga.findUnique({
      where: { id: input.keluargaId },
      select: { id: true, orgUnitId: true, namaKepalaKeluarga: true },
    });
    if (!kk || !kk.orgUnitId) {
      throw new Error("KK pembayar tidak ditemukan.");
    }
    if (targetOrgUnitId && targetOrgUnitId !== kk.orgUnitId) {
      throw new Error("Rumah dan KK pembayar harus berada dalam RT yang sama.");
    }
    targetOrgUnitId = kk.orgUnitId;
    objekLabel = kk.namaKepalaKeluarga ?? objekLabel;
  }

  if (!targetOrgUnitId) {
    throw new Error("Objek pembayar tidak valid.");
  }

  await requireOrgAccess(targetOrgUnitId, IURAN_WRITE_ROLES);

  return prisma.$transaction(async (tx) => {
    // Cari tagihan terbuka milik objek ini di RT yang sama
    const candidateBills = await tx.tagihan.findMany({
      where: {
        jenisIuran: { orgUnitId: targetOrgUnitId },
        status: { in: [StatusTagihan.TERBIT, StatusTagihan.SEBAGIAN] },
        OR: [
          ...(input.rumahId ? [{ rumahId: input.rumahId }] : []),
          ...(input.keluargaId ? [{ keluargaId: input.keluargaId }] : []),
        ],
      },
      include: {
        alokasi: { select: { nominal: true } },
        jenisIuran: { select: { orgUnitId: true, nama: true } },
      },
      orderBy: [{ periode: "asc" }, { createdAt: "asc" }],
    });

    const billMap = new Map(
      candidateBills.map((b) => {
        const paid = b.alokasi.reduce((s, a) => s + a.nominal, 0);
        return [b.id, { bill: b, paid, sisa: Math.max(0, b.nominal - paid) }];
      })
    );

    const allocationsToCreate: Array<{ tagihanId: string; nominal: number }> = [];

    if (input.alokasi && input.alokasi.length > 0) {
      let sumAlloc = 0;
      for (const item of input.alokasi) {
        const entry = billMap.get(item.tagihanId);
        if (!entry) {
          throw new Error(
            "Salah satu tagihan yang dialokasikan tidak valid atau bukan milik RT/objek yang sama."
          );
        }
        if (item.nominal > entry.sisa) {
          throw new Error(
            `Alokasi melebihi sisa tagihan (${entry.bill.jenisIuran.nama} ${entry.bill.periode}).`
          );
        }
        sumAlloc += item.nominal;
        allocationsToCreate.push({
          tagihanId: item.tagihanId,
          nominal: item.nominal,
        });
      }

      if (sumAlloc > input.total) {
        throw new Error("Total alokasi melebihi jumlah pembayaran.");
      }
    } else {
      // Alokasi otomatis FIFO ke tagihan tertua
      let remaining = input.total;
      for (const bill of candidateBills) {
        if (remaining <= 0) break;
        const entry = billMap.get(bill.id);
        if (!entry || entry.sisa <= 0) continue;
        const take = Math.min(remaining, entry.sisa);
        allocationsToCreate.push({ tagihanId: bill.id, nominal: take });
        remaining -= take;
      }
    }

    const pembayaran = await tx.pembayaran.create({
      data: {
        rumahId: input.rumahId,
        keluargaId: input.keluargaId,
        tanggal,
        total: input.total,
        metode: input.metode,
        diterimaOlehId: user.id,
        catatan: input.catatan,
      },
    });

    for (const alloc of allocationsToCreate) {
      await tx.alokasiPembayaran.create({
        data: {
          pembayaranId: pembayaran.id,
          tagihanId: alloc.tagihanId,
          nominal: alloc.nominal,
        },
      });

      const entry = billMap.get(alloc.tagihanId);
      if (entry) {
        const newPaid = entry.paid + alloc.nominal;
        const nextStatus =
          newPaid >= entry.bill.nominal
            ? StatusTagihan.LUNAS
            : StatusTagihan.SEBAGIAN;
        await tx.tagihan.update({
          where: { id: alloc.tagihanId },
          data: { status: nextStatus },
        });
      }
    }

    // Catat tepat 1 KasTransaksi masuk (mencegah penghitungan ganda)
    await tx.kasTransaksi.create({
      data: {
        orgUnitId: targetOrgUnitId,
        tanggal,
        jenis: JenisKas.MASUK,
        kategori: "Iuran",
        nominal: input.total,
        deskripsi: `Pembayaran iuran dari ${objekLabel || "Warga"} (${input.metode})${
          input.catatan ? ` — ${input.catatan}` : ""
        }`,
        referensi: pembayaran.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetOrgUnitId,
        aksi: "PAYMENT",
        entitas: "Pembayaran",
        entitasId: pembayaran.id,
        sesudah: {
          total: pembayaran.total,
          metode: pembayaran.metode,
          jumlahAlokasi: allocationsToCreate.length,
          objekLabel,
        },
      },
    });

    return {
      pembayaran,
      allocatedCount: allocationsToCreate.length,
    };
  });
}

export async function listPembayaranForUser(user: AuthUser) {
  const wargaOnly = isWargaOnly(user);

  let where: Prisma.PembayaranWhereInput;
  if (wargaOnly) {
    if (!user.keluargaId) {
      return [];
    }
    const activeHunian = await prisma.hunian.findFirst({
      where: { keluargaId: user.keluargaId, status: StatusHunian.AKTIF },
      select: { rumahId: true },
    });
    where = {
      OR: [
        { keluargaId: user.keluargaId },
        ...(activeHunian ? [{ rumahId: activeHunian.rumahId }] : []),
      ],
    };
  } else {
    if (!canReadIuran(user)) {
      throw new AuthError("Anda tidak memiliki akses ke riwayat pembayaran.", 403);
    }
    const orgFilter = getAccessibleOrgFilter(user);
    where = {
      OR: [
        { rumah: { orgUnit: orgFilter } },
        { keluarga: { orgUnit: orgFilter } },
      ],
    };
  }

  return prisma.pembayaran.findMany({
    where,
    select: {
      id: true,
      tanggal: true,
      total: true,
      metode: true,
      catatan: true,
      createdAt: true,
      rumah: { select: { id: true, jalan: true, nomor: true, alamat: true } },
      keluarga: { select: { id: true, namaKepalaKeluarga: true } },
      diterimaOleh: { select: { nama: true } },
      alokasi: {
        select: {
          id: true,
          nominal: true,
          tagihan: {
            select: {
              periode: true,
              jenisIuran: { select: { nama: true } },
            },
          },
        },
      },
    },
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    take: 50,
  });
}

export async function listKasTransaksiForUser(user: AuthUser) {
  if (!canReadIuran(user)) {
    throw new AuthError("Anda tidak memiliki akses ke kas RT.", 403);
  }

  const rows = await prisma.kasTransaksi.findMany({
    where: {
      orgUnit: getAccessibleOrgFilter(user),
    },
    select: {
      id: true,
      orgUnitId: true,
      tanggal: true,
      jenis: true,
      kategori: true,
      nominal: true,
      deskripsi: true,
      referensi: true,
      createdAt: true,
      orgUnit: { select: { nama: true } },
    },
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
  });

  let totalMasuk = 0;
  let totalKeluar = 0;
  for (const row of rows) {
    if (row.jenis === JenisKas.MASUK) {
      totalMasuk += row.nominal;
    } else {
      totalKeluar += row.nominal;
    }
  }

  return {
    rows,
    totalMasuk,
    totalKeluar,
    saldo: totalMasuk - totalKeluar,
  };
}

export async function createKasTransaksi(
  user: AuthUser,
  input: CreateKasTransaksiInput
) {
  const targetRt = await resolveTargetRtOrgUnit(
    user,
    IURAN_WRITE_ROLES,
    input.orgUnitId
  );

  const tanggal = parseUtcDate(input.tanggal);
  if (!tanggal) {
    throw new Error("Tanggal transaksi kas tidak valid.");
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.kasTransaksi.create({
      data: {
        orgUnitId: targetRt.id,
        tanggal,
        jenis: input.jenis,
        kategori: input.kategori,
        nominal: input.nominal,
        deskripsi: input.deskripsi,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetRt.id,
        aksi: "CREATE",
        entitas: "KasTransaksi",
        entitasId: created.id,
        sesudah: {
          jenis: created.jenis,
          kategori: created.kategori,
          nominal: created.nominal,
          deskripsi: created.deskripsi,
        },
      },
    });

    return created;
  });
}

export async function reverseKasTransaksi(
  user: AuthUser,
  kasId: string,
  alasan: string
) {
  const existing = await prisma.kasTransaksi.findUnique({
    where: { id: kasId },
    select: {
      id: true,
      orgUnitId: true,
      jenis: true,
      kategori: true,
      nominal: true,
      deskripsi: true,
    },
  });

  if (!existing) {
    throw new Error("Transaksi kas tidak ditemukan.");
  }

  await requireOrgAccess(existing.orgUnitId, IURAN_WRITE_ROLES);

  const oppositeJenis =
    existing.jenis === JenisKas.MASUK ? JenisKas.KELUAR : JenisKas.MASUK;

  return prisma.$transaction(async (tx) => {
    const reversal = await tx.kasTransaksi.create({
      data: {
        orgUnitId: existing.orgUnitId,
        tanggal: new Date(),
        jenis: oppositeJenis,
        kategori: `Koreksi: ${existing.kategori}`,
        nominal: existing.nominal,
        deskripsi: `Pembalik transaksi "${existing.deskripsi}" — ${
          alasan.trim() || "Koreksi pembukuan"
        }`,
        referensi: `REVERSAL:${existing.id}`,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.orgUnitId,
        aksi: "CREATE",
        entitas: "KasTransaksi",
        entitasId: reversal.id,
        sebelum: { transaksiAsalId: existing.id, nominal: existing.nominal },
        sesudah: {
          jenis: reversal.jenis,
          nominal: reversal.nominal,
          referensi: reversal.referensi,
        },
      },
    });

    return reversal;
  });
}

export async function createAturanKontribusiRw(
  user: AuthUser,
  input: CreateKontribusiInput
) {
  const targetRt = await resolveTargetRtOrgUnit(
    user,
    IURAN_WRITE_ROLES,
    input.orgUnitId
  );

  // Validasi RW induk dari RT target
  const rtRecord = await prisma.orgUnit.findUnique({
    where: { id: targetRt.id },
    select: {
      id: true,
      parent: { select: { id: true, type: true, nama: true } },
    },
  });

  if (!rtRecord?.parent || rtRecord.parent.type !== OrgType.RW) {
    throw new Error(
      "Unit RW induk untuk RT ini belum dikonfigurasi pada hierarki OrgUnit."
    );
  }

  const periodeMulai = parseUtcDate(input.periodeMulai);
  const periodeSelesai = parseUtcDate(input.periodeSelesai);
  if (!periodeMulai) {
    throw new Error("Tanggal mulai kontribusi tidak valid.");
  }
  if (periodeSelesai && periodeSelesai < periodeMulai) {
    throw new Error("Tanggal selesai tidak boleh lebih awal dari mulai.");
  }

  if (input.jenisIuranId) {
    const jenis = await prisma.jenisIuran.findFirst({
      where: { id: input.jenisIuranId, orgUnitId: targetRt.id },
      select: { id: true },
    });
    if (!jenis) {
      throw new Error("Jenis iuran terkait bukan milik RT ini.");
    }
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.aturanKontribusi.create({
      data: {
        dariOrgUnitId: targetRt.id,
        keOrgUnitId: rtRecord.parent!.id,
        jenisIuranId: input.jenisIuranId,
        metode: input.metode,
        nilai: new Prisma.Decimal(input.nilai.toFixed(2)),
        dasarPersentase: input.dasarPersentase,
        periodeMulai,
        periodeSelesai,
        aktif: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetRt.id,
        aksi: "CREATE",
        entitas: "AturanKontribusi",
        entitasId: created.id,
        sesudah: {
          keRw: rtRecord.parent!.nama,
          metode: created.metode,
          nilai: created.nilai.toString(),
          dasarPersentase: created.dasarPersentase,
        },
      },
    });

    return created;
  });
}

export async function calculateKontribusiNominal(
  aturan: {
    dariOrgUnitId: string;
    jenisIuranId: string | null;
    metode: MetodeKontribusi;
    nilai: Prisma.Decimal;
    dasarPersentase: DasarPersentase | null;
  },
  periode: string
): Promise<{ dasarNominal: number; nominalKontribusi: number }> {
  const nilaiNum = Number(aturan.nilai);
  if (aturan.metode === MetodeKontribusi.TETAP) {
    return { dasarNominal: nilaiNum, nominalKontribusi: Math.round(nilaiNum) };
  }

  let dasarNominal = 0;
  if (aturan.dasarPersentase === DasarPersentase.TAGIHAN_DITETAPKAN) {
    const agg = await prisma.tagihan.aggregate({
      where: {
        jenisIuran: { orgUnitId: aturan.dariOrgUnitId },
        ...(aturan.jenisIuranId ? { jenisIuranId: aturan.jenisIuranId } : {}),
        periode,
        status: { not: StatusTagihan.BATAL },
      },
      _sum: { nominal: true },
    });
    dasarNominal = agg._sum.nominal ?? 0;
  } else if (aturan.dasarPersentase === DasarPersentase.PEMBAYARAN_DITERIMA) {
    const agg = await prisma.alokasiPembayaran.aggregate({
      where: {
        tagihan: {
          jenisIuran: { orgUnitId: aturan.dariOrgUnitId },
          ...(aturan.jenisIuranId ? { jenisIuranId: aturan.jenisIuranId } : {}),
          periode,
        },
      },
      _sum: { nominal: true },
    });
    dasarNominal = agg._sum.nominal ?? 0;
  } else if (aturan.dasarPersentase === DasarPersentase.JENIS_TERTENTU && aturan.jenisIuranId) {
    const agg = await prisma.alokasiPembayaran.aggregate({
      where: {
        tagihan: {
          jenisIuranId: aturan.jenisIuranId,
          periode,
        },
      },
      _sum: { nominal: true },
    });
    dasarNominal = agg._sum.nominal ?? 0;
  } else {
    // TOTAL_PENERIMAAN
    const range = periodToDateRange(periode);
    const agg = await prisma.kasTransaksi.aggregate({
      where: {
        orgUnitId: aturan.dariOrgUnitId,
        jenis: JenisKas.MASUK,
        ...(range ? { tanggal: { gte: range.start, lt: range.end } } : {}),
      },
      _sum: { nominal: true },
    });
    dasarNominal = agg._sum.nominal ?? 0;
  }

  return {
    dasarNominal,
    nominalKontribusi: Math.round((dasarNominal * nilaiNum) / 100),
  };
}

export async function upsertSetoranRw(
  user: AuthUser,
  input: {
    aturanKontribusiId: string;
    periode: string;
    status: StatusSetoran;
  }
) {
  const aturan = await prisma.aturanKontribusi.findUnique({
    where: { id: input.aturanKontribusiId },
    include: {
      keOrgUnit: { select: { nama: true } },
    },
  });

  if (!aturan) {
    throw new Error("Aturan kontribusi RW tidak ditemukan.");
  }

  await requireOrgAccess(aturan.dariOrgUnitId, IURAN_WRITE_ROLES);

  const { nominalKontribusi } = await calculateKontribusiNominal(
    aturan,
    input.periode
  );

  return prisma.$transaction(async (tx) => {
    const existing = await tx.setoran.findUnique({
      where: {
        aturanKontribusiId_periode: {
          aturanKontribusiId: aturan.id,
          periode: input.periode,
        },
      },
    });

    const saved = existing
      ? await tx.setoran.update({
          where: { id: existing.id },
          data: {
            nominal: nominalKontribusi,
            status: input.status,
            tanggal:
              input.status !== StatusSetoran.DRAFT
                ? existing.tanggal ?? new Date()
                : existing.tanggal,
          },
        })
      : await tx.setoran.create({
          data: {
            aturanKontribusiId: aturan.id,
            periode: input.periode,
            nominal: nominalKontribusi,
            status: input.status,
            tanggal: input.status !== StatusSetoran.DRAFT ? new Date() : null,
          },
        });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: aturan.dariOrgUnitId,
        aksi: existing ? "UPDATE" : "CREATE",
        entitas: "Setoran",
        entitasId: saved.id,
        sesudah: {
          keRw: aturan.keOrgUnit.nama,
          periode: input.periode,
          nominal: saved.nominal,
          status: saved.status,
        },
      },
    });

    return saved;
  });
}

export async function getLaporanKeuanganForUser(
  user: AuthUser,
  options: { periode?: string } = {}
) {
  if (!canReadIuran(user)) {
    throw new AuthError("Anda tidak memiliki akses ke laporan keuangan.", 403);
  }

  const orgFilter = getAccessibleOrgFilter(user);
  const periode = options.periode?.trim() || "";
  const refDate = periode ? periodToReferenceDate(periode) : new Date();

  const [jenisList, tagihanList, pengecualianList, kasSummary, aturanList] =
    await Promise.all([
      prisma.jenisIuran.findMany({
        where: { orgUnit: orgFilter },
        select: { id: true, nama: true, objek: true, orgUnit: { select: { nama: true } } },
        orderBy: { nama: "asc" },
      }),
      prisma.tagihan.findMany({
        where: {
          jenisIuran: { orgUnit: orgFilter },
          status: { not: StatusTagihan.BATAL },
          ...(periode ? { periode } : {}),
        },
        select: {
          id: true,
          jenisIuranId: true,
          periode: true,
          nominal: true,
          status: true,
          jatuhTempo: true,
          objekKey: true,
          jenisIuran: { select: { nama: true } },
          rumah: { select: { jalan: true, nomor: true, alamat: true } },
          keluarga: { select: { namaKepalaKeluarga: true } },
          alokasi: { select: { nominal: true } },
        },
        orderBy: [{ periode: "desc" }, { createdAt: "desc" }],
      }),
      prisma.pengecualianIuran.findMany({
        where: {
          jenisIuran: { orgUnit: orgFilter },
          mulai: { lte: refDate },
          OR: [{ selesai: null }, { selesai: { gte: refDate } }],
        },
        select: {
          id: true,
          alasan: true,
          mulai: true,
          selesai: true,
          jenisIuran: { select: { nama: true } },
          rumah: { select: { jalan: true, nomor: true, alamat: true } },
          keluarga: { select: { namaKepalaKeluarga: true } },
          disetujuiOleh: { select: { nama: true } },
        },
      }),
      listKasTransaksiForUser(user),
      prisma.aturanKontribusi.findMany({
        where: {
          dariOrgUnit: orgFilter,
          aktif: true,
        },
        include: {
          dariOrgUnit: { select: { nama: true } },
          keOrgUnit: { select: { nama: true } },
          jenisIuran: { select: { nama: true } },
          setoran: periode ? { where: { periode } } : true,
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  // 1. Penerimaan per jenis iuran
  const byJenis = new Map<
    string,
    {
      jenisIuranId: string;
      nama: string;
      totalTagihan: number;
      totalTerbayar: number;
      totalTunggakan: number;
      jumlahTagihan: number;
      jumlahLunas: number;
    }
  >();

  for (const j of jenisList) {
    byJenis.set(j.id, {
      jenisIuranId: j.id,
      nama: j.nama,
      totalTagihan: 0,
      totalTerbayar: 0,
      totalTunggakan: 0,
      jumlahTagihan: 0,
      jumlahLunas: 0,
    });
  }

  const daftarTunggakan: Array<{
    id: string;
    periode: string;
    jenisNama: string;
    objekLabel: string;
    nominal: number;
    terbayar: number;
    sisa: number;
    status: StatusTagihan;
    jatuhTempo: Date | null;
  }> = [];

  let totalTagihanAll = 0;
  let totalTerbayarAll = 0;
  let totalTunggakanAll = 0;

  for (const t of tagihanList) {
    const terbayar = t.alokasi.reduce((s, a) => s + a.nominal, 0);
    const sisa = Math.max(0, t.nominal - terbayar);

    totalTagihanAll += t.nominal;
    totalTerbayarAll += terbayar;
    totalTunggakanAll += sisa;

    const bucket = byJenis.get(t.jenisIuranId);
    if (bucket) {
      bucket.totalTagihan += t.nominal;
      bucket.totalTerbayar += terbayar;
      bucket.totalTunggakan += sisa;
      bucket.jumlahTagihan += 1;
      if (t.status === StatusTagihan.LUNAS) {
        bucket.jumlahLunas += 1;
      }
    }

    if (sisa > 0 && (t.status === StatusTagihan.TERBIT || t.status === StatusTagihan.SEBAGIAN)) {
      const objekLabel = t.keluarga?.namaKepalaKeluarga
        ? t.keluarga.namaKepalaKeluarga
        : t.rumah
          ? t.rumah.jalan
            ? `${t.rumah.jalan}${t.rumah.nomor ? ` No. ${t.rumah.nomor}` : ""}`
            : t.rumah.alamat
          : t.objekKey;

      daftarTunggakan.push({
        id: t.id,
        periode: t.periode,
        jenisNama: t.jenisIuran.nama,
        objekLabel,
        nominal: t.nominal,
        terbayar,
        sisa,
        status: t.status,
        jatuhTempo: t.jatuhTempo,
      });
    }
  }

  // Hitung estimasi kontribusi RW untuk periode terpilih
  const kontribusiList = await Promise.all(
    aturanList.map(async (aturan) => {
      const calc = periode
        ? await calculateKontribusiNominal(aturan, periode)
        : { dasarNominal: 0, nominalKontribusi: 0 };
      const setoranPeriode = periode
        ? aturan.setoran.find((s) => s.periode === periode) ?? null
        : aturan.setoran[0] ?? null;

      return {
        id: aturan.id,
        dariNama: aturan.dariOrgUnit.nama,
        keNama: aturan.keOrgUnit.nama,
        jenisNama: aturan.jenisIuran?.nama ?? "Semua Iuran",
        metode: aturan.metode,
        nilai: Number(aturan.nilai),
        dasarPersentase: aturan.dasarPersentase,
        dasarNominal: calc.dasarNominal,
        estimasiKontribusi: calc.nominalKontribusi,
        setoran: setoranPeriode,
      };
    })
  );

  // Total pembayaran iuran yang masuk ke KasTransaksi (kategori Iuran)
  const totalKasIuran = kasSummary.rows
    .filter((r) => r.jenis === JenisKas.MASUK && r.referensi && !r.referensi.startsWith("REVERSAL:"))
    .reduce((sum, r) => sum + r.nominal, 0);

  return {
    periode,
    ringkasanTagihan: {
      totalTagihan: totalTagihanAll,
      totalTerbayar: totalTerbayarAll,
      totalTunggakan: totalTunggakanAll,
      jumlahPengecualian: pengecualianList.length,
    },
    penerimaanPerJenis: Array.from(byJenis.values()),
    daftarTunggakan,
    daftarPengecualian: pengecualianList,
    ringkasanKas: {
      totalMasuk: kasSummary.totalMasuk,
      totalKeluar: kasSummary.totalKeluar,
      saldo: kasSummary.saldo,
      totalKasIuran,
    },
    kontribusiRw: kontribusiList,
  };
}
