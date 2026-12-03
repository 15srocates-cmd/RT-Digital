"use server";

import { revalidatePath } from "next/cache";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import { createBerita, updateBeritaStatus } from "@/lib/services/berita";
import {
  createBeritaSchema,
  updateBeritaStatusSchema,
} from "@/lib/validation/warga-portal";

export interface BeritaActionState {
  success?: string;
  error?: string;
  fieldErrors?: {
    judul?: string;
    ringkasan?: string;
    isi?: string;
    kategori?: string;
    status?: string;
  };
}

export async function createBeritaAction(
  _prevState: BeritaActionState,
  formData: FormData
): Promise<BeritaActionState> {
  const user = await requireActiveRole();

  const parsed = createBeritaSchema.safeParse({
    judul: formData.get("judul"),
    ringkasan: formData.get("ringkasan") ?? "",
    isi: formData.get("isi"),
    kategori: formData.get("kategori"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    const fieldErrors: BeritaActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "judul" && !fieldErrors.judul) {
        fieldErrors.judul = issue.message;
      }
      if (key === "ringkasan" && !fieldErrors.ringkasan) {
        fieldErrors.ringkasan = issue.message;
      }
      if (key === "isi" && !fieldErrors.isi) {
        fieldErrors.isi = issue.message;
      }
      if (key === "kategori" && !fieldErrors.kategori) {
        fieldErrors.kategori = issue.message;
      }
      if (key === "status" && !fieldErrors.status) {
        fieldErrors.status = issue.message;
      }
    }
    return { fieldErrors };
  }

  try {
    await createBerita(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan berita. Silakan coba lagi." };
  }

  revalidatePath("/berita");
  revalidatePath("/dashboard");
  return {
    success:
      parsed.data.status === "TERBIT"
        ? "Berita berhasil diterbitkan."
        : "Berita berhasil disimpan sebagai draf.",
  };
}

export async function updateBeritaStatusAction(
  formData: FormData
): Promise<void> {
  const user = await requireActiveRole();
  const parsed = updateBeritaStatusSchema.safeParse({
    beritaId: formData.get("beritaId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return;
  }

  await updateBeritaStatus(user, parsed.data);
  revalidatePath("/berita");
  revalidatePath("/dashboard");
}
