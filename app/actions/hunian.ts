"use server";

import { revalidatePath } from "next/cache";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import {
  closeHunian,
  linkKeluargaToRumah,
  transferKeluargaHunian,
} from "@/lib/services/hunian";
import {
  closeHunianSchema,
  linkHunianSchema,
  transferHunianSchema,
} from "@/lib/validation/keluarga";

export interface HunianActionState {
  success?: string;
  error?: string;
}

function revalidateHunianPaths(rumahIds: string[], keluargaId?: string) {
  revalidatePath("/rumah");
  for (const id of rumahIds) {
    if (id) {
      revalidatePath(`/rumah/${id}`);
    }
  }
  revalidatePath("/kk");
  revalidatePath("/kk/belum-tertaut");
  if (keluargaId) {
    revalidatePath(`/kk/${keluargaId}`);
  }
  revalidatePath("/dashboard");
}

export async function linkHunianAction(
  _prevState: HunianActionState,
  formData: FormData
): Promise<HunianActionState> {
  const user = await requireActiveRole();

  const parsed = linkHunianSchema.safeParse({
    rumahId: formData.get("rumahId"),
    keluargaId: formData.get("keluargaId"),
    jenisDomisili: formData.get("jenisDomisili"),
    mulai: formData.get("mulai"),
    catatan: formData.get("catatan") ?? "",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Periksa kembali data penautan KK.",
    };
  }

  try {
    await linkKeluargaToRumah(user, parsed.data);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal menautkan KK ke rumah." };
  }

  revalidateHunianPaths([parsed.data.rumahId], parsed.data.keluargaId);
  return {
    success: "KK berhasil ditautkan ke rumah dan status hunian diperbarui.",
  };
}

export async function closeHunianAction(
  _prevState: HunianActionState,
  formData: FormData
): Promise<HunianActionState> {
  const user = await requireActiveRole();

  const parsed = closeHunianSchema.safeParse({
    hunianId: formData.get("hunianId"),
    selesai: formData.get("selesai"),
    catatan: formData.get("catatan") ?? "",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Periksa kembali tanggal keluar.",
    };
  }

  let rumahId = "";
  let keluargaId = "";
  try {
    const result = await closeHunian(user, parsed.data);
    rumahId = result.hunian.rumahId;
    keluargaId = result.hunian.keluargaId;
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal mencatat pindah keluar." };
  }

  revalidateHunianPaths([rumahId], keluargaId);
  return {
    success:
      "Hunian berhasil ditutup (pindah keluar) dan riwayat tetap tersimpan.",
  };
}

export async function transferHunianAction(
  _prevState: HunianActionState,
  formData: FormData
): Promise<HunianActionState> {
  const user = await requireActiveRole();

  const parsed = transferHunianSchema.safeParse({
    hunianId: formData.get("hunianId"),
    rumahTujuanId: formData.get("rumahTujuanId"),
    jenisDomisili: formData.get("jenisDomisili"),
    tanggalPindah: formData.get("tanggalPindah"),
    catatan: formData.get("catatan") ?? "",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Periksa kembali data pindah rumah.",
    };
  }

  const rumahAsalId = formData.get("rumahAsalId")?.toString() ?? "";
  let keluargaId = "";
  try {
    const result = await transferKeluargaHunian(user, parsed.data);
    keluargaId = result.hunianBaru.keluargaId;
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal memindahkan penghuni ke rumah tujuan." };
  }

  revalidateHunianPaths([rumahAsalId, parsed.data.rumahTujuanId], keluargaId);
  return {
    success:
      "Penghuni berhasil dipindahkan. Status kedua rumah telah dihitung ulang dan riwayat tersimpan.",
  };
}
