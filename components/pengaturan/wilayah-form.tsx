"use client";

import { useActionState, useState } from "react";
import {
  updateRtWilayahAction,
  type WilayahSettingsState,
} from "@/app/actions/pengaturan";
import type { RtUnitWithWilayah } from "@/lib/services/org";

const initialState: WilayahSettingsState = {};

export function WilayahSettingsForm({ rt }: { rt: RtUnitWithWilayah }) {
  const [state, formAction, isPending] = useActionState(
    updateRtWilayahAction,
    initialState
  );
  const [alamatPreview, setAlamatPreview] = useState(rt.wilayahSuffix);

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <input type="hidden" name="orgUnitId" value={rt.id} />

      <div>
        <h2 className="text-base font-bold text-slate-900">
          Profil Wilayah {rt.nama}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Atur identitas wilayah RT/RW di sini agar saat menambah rumah baru,
          pengurus cukup mengisi <strong>Jalan / Gang</strong> dan{" "}
          <strong>Nomor Rumah</strong> tanpa mengetik ulang RT/RW/Kelurahan.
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

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-slate-500">Kota / Kab.</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {rt.kotaNama ?? "-"}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Kecamatan</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {rt.kecamatanNama ?? "-"}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Kelurahan</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {rt.kelurahanNama ?? "-"}
          </p>
        </div>
        <div>
          <p className="text-slate-500">RW / RT (Kode)</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {rt.rwNama ?? "-"} / {rt.nama} ({rt.kode})
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`nama-rt-${rt.id}`}
          className="block text-sm font-medium text-slate-700"
        >
          Nama Unit RT
        </label>
        <input
          id={`nama-rt-${rt.id}`}
          name="namaRt"
          type="text"
          required
          defaultValue={rt.nama}
          disabled={isPending}
          placeholder="Contoh: RT 005"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
        />
        {state.fieldErrors?.namaRt && (
          <p className="text-sm text-red-600">{state.fieldErrors.namaRt}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`alamat-wilayah-${rt.id}`}
          className="block text-sm font-medium text-slate-700"
        >
          Keterangan Wilayah Otomatis (RT / RW / Kelurahan / Kecamatan / Kota)
        </label>
        <input
          id={`alamat-wilayah-${rt.id}`}
          name="alamatWilayah"
          type="text"
          required
          value={alamatPreview}
          onChange={(event) => setAlamatPreview(event.target.value)}
          disabled={isPending}
          placeholder="Contoh: RT 005/RW 009, Kel. Babakan, Kec. Cibeureum, Kota Sukabumi"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
        />
        {state.fieldErrors?.alamatWilayah && (
          <p className="text-sm text-red-600">
            {state.fieldErrors.alamatWilayah}
          </p>
        )}
        <p className="text-xs text-slate-500">
          Contoh hasil otomatis pada data rumah:{" "}
          <span className="font-medium text-slate-700">
            Jl. Lavender No. 12, {alamatPreview || "..."}
          </span>
        </p>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Pengaturan Wilayah"}
      </button>
    </form>
  );
}
