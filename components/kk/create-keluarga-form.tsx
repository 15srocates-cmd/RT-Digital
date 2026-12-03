"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  createKeluargaAction,
  type KeluargaFormState,
} from "@/app/actions/keluarga";
import type { RtOption } from "@/components/rumah/create-rumah-form";
import { STATUS_WILAYAH_LABELS } from "@/lib/validation/keluarga";

const initialState: KeluargaFormState = {};

export function CreateKeluargaForm({ rtOptions }: { rtOptions: RtOption[] }) {
  const [state, formAction, isPending] = useActionState(
    createKeluargaAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-6">
      {state.error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {state.error}
        </div>
      )}

      {/* Bagian 1: Data KK */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Bagian 1
          </p>
          <h2 className="mt-0.5 text-base font-bold text-slate-900">
            Data Kartu Keluarga (KK)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Nomor KK dan alamat KK boleh dikosongkan bila belum tersedia. Alamat
            KK tidak menentukan rumah domisili—penempatan rumah dilakukan lewat
            tautan hunian.
          </p>
        </div>

        {rtOptions.length > 1 ? (
          <div className="space-y-1.5">
            <label
              htmlFor="kk-rt"
              className="block text-sm font-medium text-slate-700"
            >
              Unit RT Target
            </label>
            <select
              id="kk-rt"
              name="orgUnitId"
              defaultValue={rtOptions[0]?.id}
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            >
              {rtOptions.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.nama}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="orgUnitId" value={rtOptions[0]?.id ?? ""} />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="kk-no"
              className="block text-sm font-medium text-slate-700"
            >
              Nomor KK (16 digit, opsional)
            </label>
            <input
              id="kk-no"
              name="noKK"
              type="text"
              inputMode="numeric"
              disabled={isPending}
              placeholder="Kosongkan jika belum ada"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
            {state.fieldErrors?.noKK && (
              <p className="text-sm text-red-600">{state.fieldErrors.noKK}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kk-wilayah"
              className="block text-sm font-medium text-slate-700"
            >
              Status Wilayah KK
            </label>
            <select
              id="kk-wilayah"
              name="statusWilayah"
              defaultValue="PERLU_VERIFIKASI"
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            >
              {Object.entries(STATUS_WILAYAH_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="kk-alamat"
            className="block text-sm font-medium text-slate-700"
          >
            Alamat pada KK (opsional)
          </label>
          <input
            id="kk-alamat"
            name="alamatKK"
            type="text"
            disabled={isPending}
            placeholder="Alamat sesuai dokumen KK"
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="kk-rt-asal"
              className="block text-sm font-medium text-slate-700"
            >
              RT Asal pada KK
            </label>
            <input
              id="kk-rt-asal"
              name="rtAsal"
              type="text"
              disabled={isPending}
              placeholder="Contoh: 005"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="kk-rw-asal"
              className="block text-sm font-medium text-slate-700"
            >
              RW Asal pada KK
            </label>
            <input
              id="kk-rw-asal"
              name="rwAsal"
              type="text"
              disabled={isPending}
              placeholder="Contoh: 009"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="kk-kel-asal"
              className="block text-sm font-medium text-slate-700"
            >
              Kelurahan Asal
            </label>
            <input
              id="kk-kel-asal"
              name="kelurahanAsal"
              type="text"
              disabled={isPending}
              placeholder="Contoh: Babakan"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="kk-catatan"
            className="block text-sm font-medium text-slate-700"
          >
            Catatan Verifikasi (opsional)
          </label>
          <textarea
            id="kk-catatan"
            name="catatan"
            rows={2}
            disabled={isPending}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>
      </section>

      {/* Bagian 2: Kepala Keluarga */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Bagian 2
          </p>
          <h2 className="mt-0.5 text-base font-bold text-slate-900">
            Data Kepala Keluarga
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            NIK bersifat opsional saat input awal. Anggota keluarga lain dapat
            ditambahkan di halaman detail KK setelah disimpan.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="kepala-nama"
              className="block text-sm font-medium text-slate-700"
            >
              Nama Lengkap <span className="text-red-600">*</span>
            </label>
            <input
              id="kepala-nama"
              name="kepalaNama"
              type="text"
              required
              disabled={isPending}
              placeholder="Nama kepala keluarga"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
            {state.fieldErrors?.["kepalaKeluarga.nama"] && (
              <p className="text-sm text-red-600">
                {state.fieldErrors["kepalaKeluarga.nama"]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kepala-nik"
              className="block text-sm font-medium text-slate-700"
            >
              NIK (16 digit, opsional)
            </label>
            <input
              id="kepala-nik"
              name="kepalaNik"
              type="text"
              inputMode="numeric"
              disabled={isPending}
              placeholder="Kosongkan jika belum tersedia"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
            {state.fieldErrors?.["kepalaKeluarga.nik"] && (
              <p className="text-sm text-red-600">
                {state.fieldErrors["kepalaKeluarga.nik"]}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="kepala-jk"
              className="block text-sm font-medium text-slate-700"
            >
              Jenis Kelamin
            </label>
            <select
              id="kepala-jk"
              name="kepalaJenisKelamin"
              defaultValue=""
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            >
              <option value="">-- Belum diisi --</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kepala-tmp-lahir"
              className="block text-sm font-medium text-slate-700"
            >
              Tempat Lahir
            </label>
            <input
              id="kepala-tmp-lahir"
              name="kepalaTempatLahir"
              type="text"
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kepala-tgl-lahir"
              className="block text-sm font-medium text-slate-700"
            >
              Tanggal Lahir
            </label>
            <input
              id="kepala-tgl-lahir"
              name="kepalaTanggalLahir"
              type="date"
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="kepala-agama"
              className="block text-sm font-medium text-slate-700"
            >
              Agama
            </label>
            <input
              id="kepala-agama"
              name="kepalaAgama"
              type="text"
              disabled={isPending}
              placeholder="Contoh: ISLAM"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kepala-pekerjaan"
              className="block text-sm font-medium text-slate-700"
            >
              Pekerjaan
            </label>
            <input
              id="kepala-pekerjaan"
              name="kepalaPekerjaan"
              type="text"
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kepala-hp"
              className="block text-sm font-medium text-slate-700"
            >
              No. HP (opsional)
            </label>
            <input
              id="kepala-hp"
              name="kepalaNoHp"
              type="tel"
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href="/kk"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {isPending ? "Menyimpan..." : "Simpan KK"}
        </button>
      </div>
    </form>
  );
}
