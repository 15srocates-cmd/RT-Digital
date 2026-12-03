"use server";

import { revalidatePath } from "next/cache";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import {
  createJenisIuran,
  createPengecualianIuran,
  deleteNilaiIuranObjek,
  revokePengecualianIuran,
  upsertNilaiIuranObjek,
} from "@/lib/services/iuran";
import { cancelTagihan, publishTagihanPeriode } from "@/lib/services/tagihan";
import {
  createJenisIuranSchema,
  createPengecualianSchema,
  publishTagihanSchema,
  upsertNilaiObjekSchema,
} from "@/lib/validation/iuran";

export interface IuranActionState {
  success?: string;
  error?: string;
}

function revalidateFinancePaths() {
  revalidatePath("/iuran");
  revalidatePath("/laporan");
  revalidatePath("/dashboard");
}

export async function createJenisIuranAction(
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();

  const parsed = createJenisIuranSchema.safeParse({
    orgUnitId: formData.get("orgUnitId")?.toString() || undefined,
    nama: formData.get("nama"),
    objek: formData.get("objek"),
    metodeHitung: formData.get("metodeHitung"),
    nominalDefault: formData.get("nominalDefault")?.toString() ?? "",
    persentase: formData.get("persentase")?.toString() ?? "",
    dasarPersentase: formData.get("dasarPersentase")?.toString() ?? "",
    jenisDasarId: formData.get("jenisDasarId")?.toString() ?? "",
    periode: formData.get("periode"),
    aktifDari: formData.get("aktifDari"),
    aktifSampai: formData.get("aktifSampai")?.toString() ?? "",
    catatan: formData.get("catatan")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Periksa kembali isian jenis iuran.",
    };
  }

  try {
    await createJenisIuran(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan jenis iuran." };
  }

  revalidateFinancePaths();
  return { success: "Jenis iuran berhasil disimpan." };
}

export async function upsertNilaiObjekAction(
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();

  const parsed = upsertNilaiObjekSchema.safeParse({
    jenisIuranId: formData.get("jenisIuranId"),
    rumahId: formData.get("rumahId")?.toString() ?? "",
    keluargaId: formData.get("keluargaId")?.toString() ?? "",
    nominal: formData.get("nominal"),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Periksa kembali objek dan nominal khusus.",
    };
  }

  try {
    await upsertNilaiIuranObjek(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan nilai khusus objek." };
  }

  revalidateFinancePaths();
  return { success: "Nominal khusus objek berhasil disimpan." };
}

export async function deleteNilaiObjekAction(nilaiId: string): Promise<void> {
  const user = await requireActiveRole();
  await deleteNilaiIuranObjek(user, nilaiId);
  revalidateFinancePaths();
}

export async function createPengecualianAction(
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();

  const parsed = createPengecualianSchema.safeParse({
    jenisIuranId: formData.get("jenisIuranId"),
    rumahId: formData.get("rumahId")?.toString() ?? "",
    keluargaId: formData.get("keluargaId")?.toString() ?? "",
    alasan: formData.get("alasan"),
    mulai: formData.get("mulai"),
    selesai: formData.get("selesai")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Periksa kembali isian pengecualian iuran.",
    };
  }

  try {
    await createPengecualianIuran(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan pengecualian iuran." };
  }

  revalidateFinancePaths();
  return {
    success:
      "Pengecualian berhasil disimpan. Objek ini akan berstatus BEBAS (bukan tunggakan).",
  };
}

export async function revokePengecualianAction(
  pengecualianId: string
): Promise<void> {
  const user = await requireActiveRole();
  await revokePengecualianIuran(user, pengecualianId);
  revalidateFinancePaths();
}

export async function publishTagihanAction(
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();

  let manualNominals: Record<string, number> | undefined;
  const rawManual = formData.get("manualNominalsJson")?.toString();
  if (rawManual && rawManual.trim().length > 0) {
    try {
      manualNominals = JSON.parse(rawManual) as Record<string, number>;
    } catch {
      return { error: "Format nominal manual tidak valid." };
    }
  }

  const parsed = publishTagihanSchema.safeParse({
    jenisIuranId: formData.get("jenisIuranId"),
    periode: formData.get("periode"),
    jatuhTempo: formData.get("jatuhTempo")?.toString() ?? "",
    manualNominals,
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Periksa kembali parameter penerbitan tagihan.",
    };
  }

  try {
    const result = await publishTagihanPeriode(user, parsed.data);
    revalidateFinancePaths();
    return {
      success: `${result.createdCount} tagihan periode ${parsed.data.periode} berhasil diterbitkan (${result.exemptedCount} objek dibebaskan).`,
    };
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menerbitkan tagihan." };
  }
}

export async function cancelTagihanAction(
  tagihanId: string,
  _prevState: IuranActionState,
  formData: FormData
): Promise<IuranActionState> {
  const user = await requireActiveRole();
  const alasan = formData.get("alasan")?.toString().trim() ?? "";
  if (alasan.length < 3) {
    return { error: "Alasan pembatalan tagihan minimal 3 karakter." };
  }

  try {
    await cancelTagihan(user, tagihanId, alasan);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal membatalkan tagihan." };
  }

  revalidateFinancePaths();
  return { success: "Tagihan berhasil dibatalkan." };
}
