"use server";

import { revalidatePath } from "next/cache";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import {
  createPermohonanLayanan,
  updatePermohonanLayananStatus,
} from "@/lib/services/layanan";
import {
  createLayananSchema,
  updateLayananStatusSchema,
} from "@/lib/validation/warga-portal";

export interface LayananActionState {
  success?: string;
  error?: string;
  fieldErrors?: {
    jenis?: string;
    judul?: string;
    keterangan?: string;
  };
}

export async function createLayananAction(
  _prevState: LayananActionState,
  formData: FormData
): Promise<LayananActionState> {
  const user = await requireActiveRole();

  const parsed = createLayananSchema.safeParse({
    jenis: formData.get("jenis"),
    judul: formData.get("judul"),
    keterangan: formData.get("keterangan"),
  });

  if (!parsed.success) {
    const fieldErrors: LayananActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "jenis" && !fieldErrors.jenis) {
        fieldErrors.jenis = issue.message;
      }
      if (key === "judul" && !fieldErrors.judul) {
        fieldErrors.judul = issue.message;
      }
      if (key === "keterangan" && !fieldErrors.keterangan) {
        fieldErrors.keterangan = issue.message;
      }
    }
    return { fieldErrors };
  }

  try {
    await createPermohonanLayanan(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: error.message };
    }
    return { error: "Gagal mengirim pengajuan layanan. Silakan coba lagi." };
  }

  revalidatePath("/layanan");
  revalidatePath("/dashboard");
  return {
    success:
      "Pengajuan layanan berhasil dikirim dan sedang menunggu tinjauan pengurus RT.",
  };
}

export async function updateLayananStatusAction(
  formData: FormData
): Promise<void> {
  const user = await requireActiveRole();
  const parsed = updateLayananStatusSchema.safeParse({
    layananId: formData.get("layananId"),
    status: formData.get("status"),
    catatanPengurus: formData.get("catatanPengurus") ?? "",
  });

  if (!parsed.success) {
    return;
  }

  await updatePermohonanLayananStatus(user, parsed.data);
  revalidatePath("/layanan");
  revalidatePath("/dashboard");
}
