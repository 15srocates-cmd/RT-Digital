"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import {
  addWargaToKeluarga,
  createKeluarga,
  deleteWargaFromKeluarga,
  linkWargaUserToKeluarga,
  updateKeluarga,
} from "@/lib/services/keluarga";
import {
  createKeluargaSchema,
  updateKeluargaSchema,
  wargaInputSchema,
} from "@/lib/validation/keluarga";

export interface KeluargaFormState {
  success?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function createKeluargaAction(
  _prevState: KeluargaFormState,
  formData: FormData
): Promise<KeluargaFormState> {
  const user = await requireActiveRole();

  const parsed = createKeluargaSchema.safeParse({
    orgUnitId: formData.get("orgUnitId")?.toString() || undefined,
    noKK: formData.get("noKK") ?? "",
    alamatKK: formData.get("alamatKK") ?? "",
    rtAsal: formData.get("rtAsal") ?? "",
    rwAsal: formData.get("rwAsal") ?? "",
    kelurahanAsal: formData.get("kelurahanAsal") ?? "",
    statusWilayah: formData.get("statusWilayah") ?? "PERLU_VERIFIKASI",
    catatan: formData.get("catatan") ?? "",
    kepalaKeluarga: {
      nama: formData.get("kepalaNama"),
      nik: formData.get("kepalaNik") ?? "",
      jenisKelamin: formData.get("kepalaJenisKelamin") ?? "",
      tempatLahir: formData.get("kepalaTempatLahir") ?? "",
      tanggalLahir: formData.get("kepalaTanggalLahir") ?? "",
      agama: formData.get("kepalaAgama") ?? "",
      pendidikan: formData.get("kepalaPendidikan") ?? "",
      pekerjaan: formData.get("kepalaPekerjaan") ?? "",
      kewarganegaraan: formData.get("kepalaKewarganegaraan") ?? "WNI",
      hubunganKeluarga: "Kepala Keluarga",
      tempatAsal: formData.get("kepalaTempatAsal") ?? "",
      noHp: formData.get("kepalaNoHp") ?? "",
    },
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      error: "Periksa kembali isian formulir KK & Kepala Keluarga.",
      fieldErrors,
    };
  }

  let createdId: string;
  try {
    const created = await createKeluarga(user, parsed.data);
    createdId = created.id;
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan data KK." };
  }

  revalidatePath("/kk");
  revalidatePath("/kk/belum-tertaut");
  revalidatePath("/dashboard");
  redirect(`/kk/${createdId}`);
}

export async function updateKeluargaAction(
  keluargaId: string,
  _prevState: KeluargaFormState,
  formData: FormData
): Promise<KeluargaFormState> {
  const user = await requireActiveRole();

  const parsed = updateKeluargaSchema.safeParse({
    noKK: formData.get("noKK") ?? "",
    alamatKK: formData.get("alamatKK") ?? "",
    rtAsal: formData.get("rtAsal") ?? "",
    rwAsal: formData.get("rwAsal") ?? "",
    kelurahanAsal: formData.get("kelurahanAsal") ?? "",
    statusWilayah: formData.get("statusWilayah"),
    catatan: formData.get("catatan") ?? "",
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { error: "Periksa kembali isian data KK.", fieldErrors };
  }

  try {
    await updateKeluarga(user, keluargaId, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal memperbarui data KK." };
  }

  revalidatePath("/kk");
  revalidatePath(`/kk/${keluargaId}`);
  revalidatePath("/kk/belum-tertaut");
  revalidatePath("/dashboard");
  return { success: "Perubahan data KK berhasil disimpan." };
}

export async function addWargaAction(
  keluargaId: string,
  _prevState: KeluargaFormState,
  formData: FormData
): Promise<KeluargaFormState> {
  const user = await requireActiveRole();

  const parsed = wargaInputSchema.safeParse({
    nama: formData.get("nama"),
    nik: formData.get("nik") ?? "",
    jenisKelamin: formData.get("jenisKelamin") ?? "",
    tempatLahir: formData.get("tempatLahir") ?? "",
    tanggalLahir: formData.get("tanggalLahir") ?? "",
    agama: formData.get("agama") ?? "",
    pendidikan: formData.get("pendidikan") ?? "",
    pekerjaan: formData.get("pekerjaan") ?? "",
    kewarganegaraan: formData.get("kewarganegaraan") ?? "WNI",
    hubunganKeluarga: formData.get("hubunganKeluarga") ?? "",
    tempatAsal: formData.get("tempatAsal") ?? "",
    noHp: formData.get("noHp") ?? "",
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { error: "Periksa kembali isian anggota keluarga.", fieldErrors };
  }

  try {
    await addWargaToKeluarga(user, keluargaId, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menambahkan anggota keluarga." };
  }

  revalidatePath("/kk");
  revalidatePath(`/kk/${keluargaId}`);
  revalidatePath("/rumah");
  revalidatePath("/dashboard");
  return { success: "Anggota keluarga berhasil ditambahkan." };
}

export async function deleteWargaAction(
  keluargaId: string,
  wargaId: string
): Promise<void> {
  const user = await requireActiveRole();
  await deleteWargaFromKeluarga(user, wargaId);
  revalidatePath("/kk");
  revalidatePath(`/kk/${keluargaId}`);
  revalidatePath("/rumah");
  revalidatePath("/dashboard");
}

export async function linkWargaUserAction(
  keluargaId: string,
  _prevState: KeluargaFormState,
  formData: FormData
): Promise<KeluargaFormState> {
  const user = await requireActiveRole();
  const targetUserId = formData.get("targetUserId")?.toString().trim() ?? "";

  if (!targetUserId) {
    return { error: "Pilih akun warga terlebih dahulu." };
  }

  try {
    await linkWargaUserToKeluarga(user, keluargaId, targetUserId);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menautkan akun warga ke KK ini." };
  }

  revalidatePath(`/kk/${keluargaId}`);
  revalidatePath("/dashboard");
  return { success: "Akun login warga berhasil ditautkan ke KK ini." };
}
