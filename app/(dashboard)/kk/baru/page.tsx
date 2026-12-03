import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreateKeluargaForm } from "@/components/kk/create-keluarga-form";
import { requireActiveRole } from "@/lib/auth/rbac";
import { canManageKeluarga } from "@/lib/services/keluarga";
import { listAccessibleRtUnits } from "@/lib/services/org";

export const metadata: Metadata = {
  title: "Tambah KK",
};

async function TambahKKContent() {
  const user = await requireActiveRole();
  if (!canManageKeluarga(user)) {
    redirect("/akses-ditolak");
  }

  const rtOptions = await listAccessibleRtUnits(user);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/kk"
          className="text-xs font-semibold text-emerald-700 hover:underline"
        >
          ← Kembali ke Daftar KK
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Tambah KK &amp; Kepala Keluarga
        </h1>
      </div>

      <CreateKeluargaForm rtOptions={rtOptions} />
    </div>
  );
}

export default function TambahKKPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="h-14 animate-pulse rounded-xl bg-white" />
          <div className="h-96 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <TambahKKContent />
    </Suspense>
  );
}
