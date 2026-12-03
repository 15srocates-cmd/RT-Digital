"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthError, requireActiveRole } from "@/lib/auth/rbac";
import {
  cancelImportBatch,
  commitImportBatch,
  type CommitPlacementOption,
} from "@/lib/services/import-kk";

export interface ImportActionState {
  success?: string;
  error?: string;
}

const placementsSchema = z.record(
  z.string(),
  z.object({
    rumahId: z.string().trim().min(1),
    jenisDomisili: z.enum(["TETAP", "SEMENTARA"]),
    mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
);

export async function commitImportBatchAction(
  batchId: string,
  _prevState: ImportActionState,
  formData: FormData
): Promise<ImportActionState> {
  const user = await requireActiveRole();

  const skipInvalidRows = formData.get("skipInvalidRows") === "on";
  const rawPlacements = formData.get("placementsJson");
  let placements: Record<string, CommitPlacementOption> = {};

  if (typeof rawPlacements === "string" && rawPlacements.trim().length > 0) {
    try {
      const parsedJson: unknown = JSON.parse(rawPlacements);
      const validated = placementsSchema.safeParse(parsedJson);
      if (!validated.success) {
        return { error: "Data penautan rumah pada pratinjau tidak valid." };
      }
      placements = validated.data;
    } catch {
      return { error: "Format data penautan rumah tidak valid." };
    }
  }

  try {
    const result = await commitImportBatch(user, {
      batchId,
      placements,
      skipInvalidRows,
    });

    revalidatePath("/impor");
    revalidatePath(`/impor/${batchId}`);
    revalidatePath("/kk");
    revalidatePath("/kk/belum-tertaut");
    revalidatePath("/rumah");
    revalidatePath("/dashboard");

    return {
      success: `Impor berhasil dikomit: ${result.committedKK} KK (${result.committedWarga} jiwa), ${result.committedVerifikasi} KK luar wilayah (Verifikasi), dan ${result.linkedHunian} KK langsung ditautkan ke rumah.`,
    };
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal mengkomit batch impor." };
  }
}

export async function cancelImportBatchAction(
  batchId: string
): Promise<ImportActionState> {
  const user = await requireActiveRole();

  try {
    await cancelImportBatch(user, batchId);
  } catch (error) {
    if (error instanceof AuthError || error instanceof Error) {
      return { error: error.message };
    }
    return { error: "Gagal membatalkan batch impor." };
  }

  revalidatePath("/impor");
  revalidatePath(`/impor/${batchId}`);
  return { success: "Batch impor dibatalkan. Tidak ada data warga yang masuk." };
}
