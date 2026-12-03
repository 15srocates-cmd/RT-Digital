import { NextResponse } from "next/server";
import { AuthError, getCurrentUser } from "@/lib/auth/rbac";
import {
  canAccessImport,
  MAX_IMPORT_FILE_BYTES,
  stageKkImportFromBuffer,
} from "@/lib/services/import-kk";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.roles.length === 0) {
      return NextResponse.json(
        { error: "Sesi tidak valid. Silakan masuk kembali." },
        { status: 401 }
      );
    }

    if (!canAccessImport(user)) {
      return NextResponse.json(
        {
          error:
            "Hanya Ketua RT, Sekretaris RT, atau Super Admin yang dapat mengimpor data KK.",
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");
    const orgUnitIdEntry = formData.get("orgUnitId");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Pilih file Excel (.xlsx) terlebih dahulu." },
        { status: 400 }
      );
    }

    if (fileEntry.size > MAX_IMPORT_FILE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file melebihi batas maksimal 10 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const batch = await stageKkImportFromBuffer(user, {
      fileName: fileEntry.name,
      buffer,
      requestedOrgUnitId:
        typeof orgUnitIdEntry === "string" && orgUnitIdEntry.trim().length > 0
          ? orgUnitIdEntry.trim()
          : undefined,
    });

    return NextResponse.json({ batchId: batch.id }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Gagal memproses file Excel." },
      { status: 500 }
    );
  }
}
