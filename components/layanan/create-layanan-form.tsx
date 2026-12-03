"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  createLayananAction,
  type LayananActionState,
} from "@/app/actions/layanan";
import { JENIS_LAYANAN_LABELS } from "@/lib/validation/warga-portal";

const initialState: LayananActionState = {};

export function CreateLayananForm() {
  const [state, formAction, isPending] = useActionState(
    createLayananAction,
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
          Ajukan Layanan RT
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Kirim permohonan surat pengantar, keterangan domisili, atau pengaduan
          lingkungan ke pengurus RT Anda.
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
          htmlFor="layanan-jenis"
          className="block text-sm font-medium text-slate-700"
        >
          Jenis Layanan
        </label>
        <select
          id="layanan-jenis"
          name="jenis"
          defaultValue="SURAT_PENGANTAR"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
        >
          {Object.entries(JENIS_LAYANAN_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {state.fieldErrors?.jenis && (
          <p className="text-sm text-red-600">{state.fieldErrors.jenis}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="layanan-judul"
          className="block text-sm font-medium text-slate-700"
        >
          Keperluan Singkat
        </label>
        <input
          id="layanan-judul"
          name="judul"
          type="text"
          required
          disabled={isPending}
          placeholder="Contoh: Pengantar pembuatan KTP / Lampu gang padam"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
        />
        {state.fieldErrors?.judul && (
          <p className="text-sm text-red-600">{state.fieldErrors.judul}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="layanan-keterangan"
          className="block text-sm font-medium text-slate-700"
        >
          Detail Keterangan
        </label>
        <textarea
          id="layanan-keterangan"
          name="keterangan"
          rows={4}
          required
          disabled={isPending}
          placeholder="Jelaskan keperluan, lokasi, atau jadwal yang dibutuhkan. Demi privasi, tidak perlu menuliskan NIK lengkap di sini."
          className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
        />
        {state.fieldErrors?.keterangan && (
          <p className="text-sm text-red-600">{state.fieldErrors.keterangan}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="flex min-h-11 w-full items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isPending ? "Mengirim..." : "Kirim Pengajuan"}
      </button>
    </form>
  );
}
