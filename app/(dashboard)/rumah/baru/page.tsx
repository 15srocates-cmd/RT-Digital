import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreateRumahForm } from "@/components/rumah/create-rumah-form";
import { requireActiveRole } from "@/lib/auth/rbac";
import { listUnlinkedKeluargaForUser } from "@/lib/services/keluarga";
import {
  canManagePengaturan,
  listAccessibleRtUnits,
} from "@/lib/services/org";
import { canManageRumah } from "@/lib/services/rumah";
import { getTodayJakartaInputValue } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Tambah Rumah",
};

async function TambahRumahContent({
  searchParams,
}: {
  searchParams: Promise<{ keluargaId?: string }>;
}) {
  const user = await requireActiveRole();
  if (!canManageRumah(user)) {
    redirect("/akses-ditolak");
  }

  const [params, rtOptions, unlinkedKeluarga] = await Promise.all([
    searchParams,
    listAccessibleRtUnits(user),
    listUnlinkedKeluargaForUser(user),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href="/rumah"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            ← Kembali ke Daftar Rumah
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Tambah Rumah Baru
          </h1>
        </div>
      </div>

      <CreateRumahForm
        rtOptions={rtOptions}
        unlinkedKeluarga={unlinkedKeluarga.map((item) => ({
          id: item.id,
          namaKepalaKeluarga: item.namaKepalaKeluarga,
          noKKMasked: item.noKKMasked,
          jumlahAnggota: item.jumlahAnggota,
          rtAsal: item.rtAsal,
          rwAsal: item.rwAsal,
        }))}
        defaultDate={getTodayJakartaInputValue()}
        preselectedKeluargaId={params.keluargaId}
        canEditWilayah={canManagePengaturan(user)}
      />
    </div>
  );
}

export default function TambahRumahPage(props: {
  searchParams: Promise<{ keluargaId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="h-14 animate-pulse rounded-xl bg-white" />
          <div className="h-96 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <TambahRumahContent searchParams={props.searchParams} />
    </Suspense>
  );
}
