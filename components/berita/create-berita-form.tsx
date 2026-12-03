"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  createBeritaAction,
  type BeritaActionState,
} from "@/app/actions/berita";
import { KATEGORI_BERITA_LABELS } from "@/lib/validation/warga-portal";

const initialState: BeritaActionState = {};

export function CreateBeritaForm() {
  const [state, formAction, isPending] = useActionState(
    createBeritaAction,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Buat Berita / Pengumuman RT
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Berita berstatus Terbit akan langsung tampil pada halaman Berita
          warga.
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {state.error}
        </div>
      )}

      {state.success && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {state.success}
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="berita-judul"
          className="block text-sm font-medium text-slate-700"
        >
          Judul Berita
        </label>
        <input
          id="berita-judul"
          name="judul"
          type="text"
          required
          disabled={isPending}
          placeholder="Contoh: Jadwal Kerja Bakti Lingkungan RT 005"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
        />
        {state.fieldErrors?.judul && (
          <p className="text-sm text-red-600">{state.fieldErrors.judul}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="berita-kategori"
            className="block text-sm font-medium text-slate-700"
          >
            Kategori
          </label>
          <select
            id="berita-kategori"
            name="kategori"
            defaultValue="PENGUMUMAN"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          >
            {Object.entries(KATEGORI_BERITA_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="berita-status"
            className="block text-sm font-medium text-slate-700"
          >
            Status Publikasi
          </label>
          <select
            id="berita-status"
            name="status"
            defaultValue="TERBIT"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
          >
            <option value="TERBIT">Langsung Terbitkan</option>
            <option value="DRAFT">Simpan sebagai Draf</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="berita-ringkasan"
          className="block text-sm font-medium text-slate-700"
        >
          Ringkasan Singkat (opsional)
        </label>
        <input
          id="berita-ringkasan"
          name="ringkasan"
          type="text"
          disabled={isPending}
          placeholder="Ringkasan satu kalimat untuk tampilan daftar"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
        />
        {state.fieldErrors?.ringkasan && (
          <p className="text-sm text-red-600">{state.fieldErrors.ringkasan}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="berita-isi"
          className="block text-sm font-medium text-slate-700"
        >
          Isi Berita
        </label>
        <textarea
          id="berita-isi"
          name="isi"
          rows={4}
          required
          disabled={isPending}
          placeholder="Tulis informasi lengkap untuk warga RT..."
          className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
        />
        {state.fieldErrors?.isi && (
          <p className="text-sm text-red-600">{state.fieldErrors.isi}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="flex min-h-11 w-full items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isPending ? "Menyimpan..." : "Simpan Berita"}
      </button>
    </form>
  );
}
