"use server";

import type { StatusSetoran } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import {
  createAturanKontribusiRw,
  createKasTransaksi,
  recordPembayaran,
  reverseKasTransaksi,
  upsertSetoranRw,
} from "@/lib/services/kas-laporan";
import {
  createKasTransaksiSchema,
  createKontribusiSchema,
  recordPembayaranSchema,
} from "@/lib/validation/iuran";
import type { IuranActionState } from "./iuran";

function revalidateFinancePaths() {
  revalidatePath("/iuran");
  revalidatePath("/laporan");
  revalidatePath("/dashboard");
}

export async function recordPembayaranAction(
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();

  let alokasi: Array<{ tagihanId: string; nominal: number }> | undefined;
  const rawAlloc = formData.get("alokasiJson")?.toString();
  if (rawAlloc && rawAlloc.trim().length > 0) {
    try {
      const parsedAlloc = JSON.parse(rawAlloc) as Array<{
        tagihanId: string;
        nominal: number;
      }>;
      if (Array.isArray(parsedAlloc) && parsedAlloc.length > 0) {
        alokasi = parsedAlloc;
      }
    } catch {
      return { error: "Format alokasi pembayaran tidak valid." };
    }
  }

  const parsed = recordPembayaranSchema.safeParse({
    rumahId: formData.get("rumahId")?.toString() ?? "",
    keluargaId: formData.get("keluargaId")?.toString() ?? "",
    tanggal: formData.get("tanggal"),
    total: formData.get("total"),
    metode: formData.get("metode"),
    catatan: formData.get("catatan")?.toString() ?? "",
    alokasi,
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Periksa kembali data pembayaran iuran.",
    };
  }

  try {
    const result = await recordPembayaran(user, parsed.data);
    revalidateFinancePaths();
    return {
      success: `Pembayaran berhasil dicatat (${result.allocatedCount} tagihan teralokasi dan otomatis tercatat di Kas Masuk).`,
    };
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal mencatat pembayaran." };
  }
}

export async function createKasAction(
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();

  const parsed = createKasTransaksiSchema.safeParse({
    orgUnitId: formData.get("orgUnitId")?.toString() || undefined,
    tanggal: formData.get("tanggal"),
    jenis: formData.get("jenis"),
    kategori: formData.get("kategori"),
    nominal: formData.get("nominal"),
    deskripsi: formData.get("deskripsi"),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Periksa kembali data transaksi kas.",
    };
  }

  try {
    await createKasTransaksi(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan transaksi kas." };
  }

  revalidateFinancePaths();
  return { success: "Transaksi kas berhasil dicatat." };
}

export async function reverseKasAction(
  kasId: string,
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();
  const alasan = formData.get("alasan")?.toString().trim() ?? "";

  try {
    await reverseKasTransaksi(user, kasId, alasan);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal membuat transaksi pembalik." };
  }

  revalidateFinancePaths();
  return { success: "Transaksi pembalik (koreksi kas) berhasil dicatat." };
}

export async function createKontribusiAction(
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();

  const parsed = createKontribusiSchema.safeParse({
    orgUnitId: formData.get("orgUnitId")?.toString() || undefined,
    jenisIuranId: formData.get("jenisIuranId")?.toString() ?? "",
    metode: formData.get("metode"),
    nilai: formData.get("nilai"),
    dasarPersentase: formData.get("dasarPersentase")?.toString() ?? "",
    periodeMulai: formData.get("periodeMulai"),
    periodeSelesai: formData.get("periodeSelesai")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Periksa kembali aturan kontribusi RW.",
    };
  }

  try {
    await createAturanKontribusiRw(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan aturan kontribusi RW." };
  }

  revalidateFinancePaths();
  return { success: "Aturan kontribusi RT ke RW berhasil disimpan." };
}

export async function saveSetoranRwAction(
  aturanKontribusiId: string,
  periode: string,
  status: StatusSetoran
): Promise<void> {
  const user = await requireActiveRole();
  await upsertSetoranRw(user, { aturanKontribusiId, periode, status });
  revalidateFinancePaths();
}
