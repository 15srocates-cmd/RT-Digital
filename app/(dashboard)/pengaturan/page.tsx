import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WilayahSettingsForm } from "@/components/pengaturan/wilayah-form";
import { requireActiveRole } from "@/lib/auth/rbac";
import {
  canManagePengaturan,
  listAccessibleRtUnits,
} from "@/lib/services/org";

export const metadata: Metadata = {
  title: "Pengaturan Wilayah RT",
};

async function PengaturanContent() {
  const user = await requireActiveRole();
  if (!canManagePengaturan(user)) {
    redirect("/akses-ditolak");
  }

  const rtUnits = await listAccessibleRtUnits(user);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan Wilayah RT
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Atur profil wilayah RT/RW agar otomatis terisi saat pendataan rumah
          baru. Hanya Ketua RT dan Super Admin yang dapat mengubah pengaturan
          ini.
        </p>
      </div>

      {rtUnits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          Belum ada unit RT aktif yang terhubung ke akun Anda.
        </div>
      ) : (
        <div className="space-y-5">
          {rtUnits.map((rt) => (
            <WilayahSettingsForm key={rt.id} rt={rt} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PengaturanPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-16 animate-pulse rounded-xl bg-white" />
          <div className="h-72 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <PengaturanContent />
    </Suspense>
  );
}
