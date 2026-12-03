"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import { updateRtWilayahSettings } from "@/lib/services/org";

export interface WilayahSettingsState {
  success?: string;
  error?: string;
  fieldErrors?: {
    namaRt?: string;
    alamatWilayah?: string;
  };
}

const wilayahSettingsSchema = z.object({
  orgUnitId: z.string().trim().min(1, "Unit RT tidak valid."),
  namaRt: z
    .string()
    .trim()
    .min(2, "Nama RT minimal 2 karakter.")
    .max(60, "Nama RT maksimal 60 karakter."),
  alamatWilayah: z
    .string()
    .trim()
    .min(5, "Keterangan wilayah RT/RW minimal 5 karakter.")
    .max(250, "Keterangan wilayah maksimal 250 karakter."),
});

export async function updateRtWilayahAction(
  _prevState: WilayahSettingsState,
  formData: FormData
): Promise<WilayahSettingsState> {
  const user = await requireActiveRole();

  const parsed = wilayahSettingsSchema.safeParse({
    orgUnitId: formData.get("orgUnitId"),
    namaRt: formData.get("namaRt"),
    alamatWilayah: formData.get("alamatWilayah"),
  });

  if (!parsed.success) {
    const fieldErrors: WilayahSettingsState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "namaRt" && !fieldErrors.namaRt) {
        fieldErrors.namaRt = issue.message;
      }
      if (key === "alamatWilayah" && !fieldErrors.alamatWilayah) {
        fieldErrors.alamatWilayah = issue.message;
      }
    }
    return { error: "Periksa kembali isian pengaturan wilayah.", fieldErrors };
  }

  try {
    await updateRtWilayahSettings(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan pengaturan wilayah RT." };
  }

  revalidatePath("/pengaturan");
  revalidatePath("/rumah");
  revalidatePath("/rumah/baru");
  revalidatePath("/dashboard");
  return {
    success:
      "Pengaturan wilayah RT berhasil disimpan. Penambahan rumah baru akan otomatis menggunakan wilayah ini.",
  };
}
