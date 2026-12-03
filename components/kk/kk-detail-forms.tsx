"use client";

import type { StatusWilayah } from "@prisma/client";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import {
  linkHunianAction,
  type HunianActionState,
} from "@/app/actions/hunian";
import {
  addWargaAction,
  linkWargaUserAction,
  updateKeluargaAction,
  type KeluargaFormState,
} from "@/app/actions/keluarga";
import {
  HUBUNGAN_KELUARGA_OPTIONS,
  STATUS_WILAYAH_LABELS,
} from "@/lib/validation/keluarga";
import { JENIS_DOMISILI_LABELS } from "@/lib/validation/rumah";

const initialKKState: KeluargaFormState = {};
const initialHunianState: HunianActionState = {};

export interface RumahPickerOption {
  id: string;
  kode: string;
  alamat: string;
}

export function LinkRumahToKeluargaForm({
  keluargaId,
  rumahOptions,
  defaultDate,
  compact = false,
}: {
  keluargaId: string;
  rumahOptions: RumahPickerOption[];
  defaultDate: string;
  compact?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    linkHunianAction,
    initialHunianState
  );

  return (
    <form
      action={formAction}
      className={
        compact
          ? "space-y-2.5"
          : "space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
      }
    >
      <input type="hidden" name="keluargaId" value={keluargaId} />

      {!compact && (
        <p className="text-sm font-semibold text-slate-900">
          Tautkan KK ke Rumah
        </p>
      )}

      {state.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {state.success}
        </p>
      )}

      {rumahOptions.length === 0 ? (
        <div className="space-y-2 text-sm text-slate-700">
          <p>Belum ada rumah aktif di RT ini.</p>
          <Link
            href={`/rumah/baru?keluargaId=${keluargaId}`}
            className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            + Buat Rumah Baru &amp; Tautkan KK Ini
          </Link>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-4">
          <select
            name="rumahId"
            required
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:col-span-2"
          >
            <option value="">-- Pilih Rumah --</option>
            {rumahOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.alamat}
              </option>
            ))}
          </select>

          <select
            name="jenisDomisili"
            defaultValue="TETAP"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {Object.entries(JENIS_DOMISILI_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <input
            name="mulai"
            type="date"
            required
            defaultValue={defaultDate}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />

          <div className="flex flex-wrap items-center gap-2 sm:col-span-4">
            <button
              type="submit"
              disabled={isPending}
              className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {isPending ? "Menautkan..." : "Tautkan ke Rumah"}
            </button>
            <Link
              href={`/rumah/baru?keluargaId=${keluargaId}`}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              + Buat Rumah Baru
            </Link>
          </div>
        </div>
      )}
    </form>
  );
}

export function AddWargaForm({ keluargaId }: { keluargaId: string }) {
  const boundAction = addWargaAction.bind(null, keluargaId);
  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialKKState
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
      className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      <p className="text-sm font-semibold text-slate-900">
        Tambah Anggota Keluarga
      </p>

      {state.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {state.success}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="warga-nama"
            className="block text-xs font-medium text-slate-700"
          >
            Nama Lengkap <span className="text-red-600">*</span>
          </label>
          <input
            id="warga-nama"
            name="nama"
            type="text"
            required
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="warga-hub"
            className="block text-xs font-medium text-slate-700"
          >
            Hubungan dalam Keluarga
          </label>
          <select
            id="warga-hub"
            name="hubunganKeluarga"
            defaultValue="Istri"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {HUBUNGAN_KELUARGA_OPTIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="warga-nik"
            className="block text-xs font-medium text-slate-700"
          >
            NIK (16 digit, opsional)
          </label>
          <input
            id="warga-nik"
            name="nik"
            type="text"
            inputMode="numeric"
            disabled={isPending}
            placeholder="Kosongkan jika belum tersedia"
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
          {state.fieldErrors?.nik && (
            <p className="text-xs text-red-600">{state.fieldErrors.nik}</p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="warga-jk"
            className="block text-xs font-medium text-slate-700"
          >
            Jenis Kelamin
          </label>
          <select
            id="warga-jk"
            name="jenisKelamin"
            defaultValue=""
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">-- Belum diisi --</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="warga-tmp"
            className="block text-xs font-medium text-slate-700"
          >
            Tempat Lahir
          </label>
          <input
            id="warga-tmp"
            name="tempatLahir"
            type="text"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="warga-tgl"
            className="block text-xs font-medium text-slate-700"
          >
            Tanggal Lahir
          </label>
          <input
            id="warga-tgl"
            name="tanggalLahir"
            type="date"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="warga-pekerjaan"
            className="block text-xs font-medium text-slate-700"
          >
            Pekerjaan
          </label>
          <input
            id="warga-pekerjaan"
            name="pekerjaan"
            type="text"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="warga-hp"
            className="block text-xs font-medium text-slate-700"
          >
            No. HP (opsional)
          </label>
          <input
            id="warga-hp"
            name="noHp"
            type="tel"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        {isPending ? "Menambahkan..." : "+ Tambah Anggota"}
      </button>
    </form>
  );
}

export function EditKeluargaForm({
  keluarga,
}: {
  keluarga: {
    id: string;
    noKK: string | null;
    alamatKK: string | null;
    rtAsal: string | null;
    rwAsal: string | null;
    kelurahanAsal: string | null;
    statusWilayah: StatusWilayah;
    catatan: string | null;
  };
}) {
  const boundAction = updateKeluargaAction.bind(null, keluarga.id);
  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialKKState
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {state.success}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="edit-kk-no"
            className="block text-sm font-medium text-slate-700"
          >
            Nomor KK (16 digit, opsional)
          </label>
          <input
            id="edit-kk-no"
            name="noKK"
            type="text"
            inputMode="numeric"
            defaultValue={keluarga.noKK ?? ""}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="edit-kk-wilayah"
            className="block text-sm font-medium text-slate-700"
          >
            Status Wilayah
          </label>
          <select
            id="edit-kk-wilayah"
            name="statusWilayah"
            defaultValue={keluarga.statusWilayah}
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

      <div className="space-y-1">
        <label
          htmlFor="edit-kk-alamat"
          className="block text-sm font-medium text-slate-700"
        >
          Alamat KK Asal
        </label>
        <input
          id="edit-kk-alamat"
          name="alamatKK"
          type="text"
          defaultValue={keluarga.alamatKK ?? ""}
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <input
          name="rtAsal"
          type="text"
          defaultValue={keluarga.rtAsal ?? ""}
          placeholder="RT Asal"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
        />
        <input
          name="rwAsal"
          type="text"
          defaultValue={keluarga.rwAsal ?? ""}
          placeholder="RW Asal"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
        />
        <input
          name="kelurahanAsal"
          type="text"
          defaultValue={keluarga.kelurahanAsal ?? ""}
          placeholder="Kelurahan Asal"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
        />
      </div>

      <textarea
        name="catatan"
        rows={2}
        defaultValue={keluarga.catatan ?? ""}
        placeholder="Catatan verifikasi"
        disabled={isPending}
        className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
      />

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Perubahan KK"}
      </button>
    </form>
  );
}

export function LinkWargaAccountForm({
  keluargaId,
  wargaUsers,
}: {
  keluargaId: string;
  wargaUsers: {
    id: string;
    nama: string;
    email: string | null;
    noHp: string | null;
    keluargaId: string | null;
  }[];
}) {
  const boundAction = linkWargaUserAction.bind(null, keluargaId);
  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialKKState
  );

  const available = wargaUsers.filter((item) => item.keluargaId !== keluargaId);
  if (available.length === 0) {
    return null;
  }

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      <p className="text-sm font-semibold text-slate-900">
        Tautkan Akun Login Warga ke KK Ini
      </p>
      <p className="text-xs text-slate-600">
        Akun warga yang ditautkan dapat melihat profil keluarga ini di menu{" "}
        <strong>Keluarga Saya</strong>.
      </p>

      {state.error && (
        <p className="text-xs text-red-700">{state.error}</p>
      )}
      {state.success && (
        <p className="text-xs text-emerald-700">{state.success}</p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          name="targetUserId"
          required
          disabled={isPending}
          className="block min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">-- Pilih Akun Warga --</option>
          {available.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nama} ({item.email ?? item.noHp ?? "-"})
              {item.keluargaId ? " [sudah tertaut ke KK lain]" : ""}
            </option>
          ))}
        </select>

        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {isPending ? "Menautkan..." : "Tautkan Akun"}
        </button>
      </div>
    </form>
  );
}
