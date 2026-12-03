"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import {
  createRumah,
  setRumahArchiveStatus,
  updateRumah,
} from "@/lib/services/rumah";
import {
  createRumahSchema,
  updateRumahSchema,
  type InitialHunianItemInput,
} from "@/lib/validation/rumah";

export interface RumahFormState {
  success?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

function parseHunianAwalJson(raw: FormDataEntryValue | null): unknown[] {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function createRumahAction(
  _prevState: RumahFormState,
  formData: FormData
): Promise<RumahFormState> {
  const user = await requireActiveRole();

  const rawHunian = parseHunianAwalJson(formData.get("hunianAwalJson"));
  const parsed = createRumahSchema.safeParse({
    orgUnitId: formData.get("orgUnitId")?.toString() || undefined,
    kode: formData.get("kode")?.toString() ?? "",
    jalan: formData.get("jalan"),
    nomor: formData.get("nomor") ?? "",
    pemilikNama: formData.get("pemilikNama") ?? "",
    pemilikKontak: formData.get("pemilikKontak") ?? "",
    catatan: formData.get("catatan") ?? "",
    hunianAwal: rawHunian as InitialHunianItemInput[],
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      error: fieldErrors.hunianAwal ?? "Periksa kembali isian formulir rumah.",
      fieldErrors,
    };
  }

  let createdId: string;
  try {
    const created = await createRumah(user, parsed.data);
    createdId = created.id;
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menyimpan data rumah." };
  }

  revalidatePath("/rumah");
  revalidatePath("/kk");
  revalidatePath("/kk/belum-tertaut");
  revalidatePath("/dashboard");
  redirect(`/rumah/${createdId}`);
}

export async function updateRumahAction(
  rumahId: string,
  _prevState: RumahFormState,
  formData: FormData
): Promise<RumahFormState> {
  const user = await requireActiveRole();

  const parsed = updateRumahSchema.safeParse({
    kode: formData.get("kode")?.toString() ?? "",
    jalan: formData.get("jalan"),
    nomor: formData.get("nomor") ?? "",
    pemilikNama: formData.get("pemilikNama") ?? "",
    pemilikKontak: formData.get("pemilikKontak") ?? "",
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
    return { error: "Periksa kembali data rumah.", fieldErrors };
  }

  try {
    await updateRumah(user, rumahId, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal memperbarui data rumah." };
  }

  revalidatePath("/rumah");
  revalidatePath(`/rumah/${rumahId}`);
  revalidatePath("/dashboard");
  return { success: "Perubahan data rumah berhasil disimpan." };
}

export async function setRumahArchiveAction(
  rumahId: string,
  aktif: boolean
): Promise<RumahFormState> {
  const user = await requireActiveRole();

  try {
    await setRumahArchiveStatus(user, rumahId, aktif);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal mengubah status arsip rumah." };
  }

  revalidatePath("/rumah");
  revalidatePath(`/rumah/${rumahId}`);
  revalidatePath("/dashboard");
  return {
    success: aktif
      ? "Rumah berhasil diaktifkan kembali."
      : "Rumah berhasil diarsipkan.",
  };
}
