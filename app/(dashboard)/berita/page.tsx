import type { StatusBerita } from "@prisma/client";
import type { Metadata } from "next";
import { Suspense } from "react";
import { updateBeritaStatusAction } from "@/app/actions/berita";
import { CreateBeritaForm } from "@/components/berita/create-berita-form";
import { requireActiveRole } from "@/lib/auth/rbac";
import { canManageBerita, listBeritaForUser } from "@/lib/services/berita";
import { formatDateTimeJakarta } from "@/lib/utils/format";
import {
  KATEGORI_BERITA_LABELS,
  STATUS_BERITA_LABELS,
} from "@/lib/validation/warga-portal";

export const metadata: Metadata = {
  title: "Berita & Pengumuman",
};

function getBeritaStatusBadgeClass(status: StatusBerita): string {
  switch (status) {
    case "TERBIT":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "DRAFT":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "ARSIP":
      return "border-slate-200 bg-slate-100 text-slate-600";
  }
}

async function BeritaContent() {
  const user = await requireActiveRole();
  const isManager = canManageBerita(user);
  const beritaList = await listBeritaForUser(user);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Berita &amp; Pengumuman
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isManager
            ? "Kelola pengumuman, jadwal kegiatan, dan informasi keamanan untuk warga RT."
            : "Informasi resmi, pengumuman, dan jadwal kegiatan terbaru dari pengurus RT Anda."}
        </p>
      </div>

      {isManager && <CreateBeritaForm />}

      <section aria-labelledby="daftar-berita-heading" className="space-y-4">
        <h2
          id="daftar-berita-heading"
          className="text-base font-semibold text-slate-900"
        >
          Daftar Berita ({beritaList.length})
        </h2>

        {beritaList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-900">
              Belum ada berita atau pengumuman.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {isManager
                ? "Gunakan formulir di atas untuk menerbitkan pengumuman pertama bagi warga."
                : "Pengumuman resmi dari pengurus RT akan muncul di sini."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {beritaList.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {KATEGORI_BERITA_LABELS[item.kategori]}
                  </span>
                  {isManager && (
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${getBeritaStatusBadgeClass(
                        item.status
                      )}`}
                    >
                      {STATUS_BERITA_LABELS[item.status]}
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {item.orgUnit.nama} •{" "}
                    {formatDateTimeJakarta(
                      item.dipublikasiPada ?? item.createdAt
                    )}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-bold text-slate-900">
                  {item.judul}
                </h3>

                {item.ringkasan && (
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {item.ringkasan}
                  </p>
                )}

                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {item.isi}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500">
                    Ditulis oleh {item.penulis?.nama ?? "Pengurus RT"}
                  </p>

                  {isManager && (
                    <div className="flex flex-wrap gap-2">
                      {item.status !== "TERBIT" && (
                        <form action={updateBeritaStatusAction}>
                          <input type="hidden" name="beritaId" value={item.id} />
                          <input type="hidden" name="status" value="TERBIT" />
                          <button
                            type="submit"
                            className="min-h-11 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            Terbitkan
                          </button>
                        </form>
                      )}
                      {item.status !== "ARSIP" && (
                        <form action={updateBeritaStatusAction}>
                          <input type="hidden" name="beritaId" value={item.id} />
                          <input type="hidden" name="status" value="ARSIP" />
                          <button
                            type="submit"
                            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Arsipkan
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function BeritaFallback() {
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="h-16 animate-pulse rounded-xl bg-white" />
      <div className="h-44 animate-pulse rounded-2xl bg-white" />
    </div>
  );
}

export default function BeritaPage() {
  return (
    <Suspense fallback={<BeritaFallback />}>
      <BeritaContent />
    </Suspense>
  );
}
