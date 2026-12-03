"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  closeHunianAction,
  linkHunianAction,
  transferHunianAction,
  type HunianActionState,
} from "@/app/actions/hunian";
import {
  setRumahArchiveAction,
  updateRumahAction,
  type RumahFormState,
} from "@/app/actions/rumah";
import { JENIS_DOMISILI_LABELS } from "@/lib/validation/rumah";
import type { UnlinkedKeluargaOption } from "./create-rumah-form";

const initialHunianState: HunianActionState = {};
const initialRumahState: RumahFormState = {};

export function LinkKeluargaToRumahForm({
  rumahId,
  unlinkedKeluarga,
  defaultDate,
}: {
  rumahId: string;
  unlinkedKeluarga: UnlinkedKeluargaOption[];
  defaultDate: string;
}) {
  const [state, formAction, isPending] = useActionState(
    linkHunianAction,
    initialHunianState
  );
  const [search, setSearch] = useState("");

  const filtered = unlinkedKeluarga.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return true;
    }
    return (
      item.namaKepalaKeluarga.toLowerCase().includes(q) ||
      item.noKKMasked.toLowerCase().includes(q)
    );
  });

  if (unlinkedKeluarga.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
        Semua KK di RT ini sudah tertaut ke rumah, atau belum ada data KK.{" "}
        <Link
          href="/kk/baru"
          className="font-semibold text-emerald-700 hover:underline"
        >
          Tambah KK baru
        </Link>
        .
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      <input type="hidden" name="rumahId" value={rumahId} />

      <p className="text-sm font-semibold text-slate-900">
        Tautkan KK ke Rumah Ini
      </p>

      {state.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {state.success}
        </div>
      )}

      <input
        type="text"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Cari nama kepala keluarga..."
        className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <select
            name="keluargaId"
            required
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">-- Pilih KK Belum Tertaut --</option>
            {filtered.map((item) => (
              <option key={item.id} value={item.id}>
                {item.namaKepalaKeluarga} ({item.noKKMasked} •{" "}
                {item.jumlahAnggota} jiwa)
              </option>
            ))}
          </select>
        </div>

        <select
          name="jenisDomisili"
          defaultValue="TETAP"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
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
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
        />

        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {isPending ? "Menautkan..." : "Tautkan KK"}
        </button>
      </div>
    </form>
  );
}

export function HunianMutationActions({
  hunianId,
  rumahId,
  defaultDate,
  otherRumahOptions,
}: {
  hunianId: string;
  rumahId: string;
  defaultDate: string;
  otherRumahOptions: { id: string; kode: string; alamat: string }[];
}) {
  const [mode, setMode] = useState<"NONE" | "KELUAR" | "PINDAH">("NONE");
  const [closeState, closeAction, closePending] = useActionState(
    closeHunianAction,
    initialHunianState
  );
  const [transferState, transferAction, transferPending] = useActionState(
    transferHunianAction,
    initialHunianState
  );

  return (
    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode(mode === "PINDAH" ? "NONE" : "PINDAH")}
          className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Pindah ke Rumah Lain
        </button>
        <button
          type="button"
          onClick={() => setMode(mode === "KELUAR" ? "NONE" : "KELUAR")}
          className="min-h-10 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          Catat Pindah Keluar
        </button>
      </div>

      {mode === "KELUAR" && (
        <form
          action={closeAction}
          className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5"
        >
          <input type="hidden" name="hunianId" value={hunianId} />
          <p className="text-xs font-semibold text-amber-950">
            Tutup Hunian Aktif (Riwayat Tetap Tersimpan)
          </p>
          {closeState.error && (
            <p className="text-xs text-red-700">{closeState.error}</p>
          )}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              name="selesai"
              type="date"
              required
              defaultValue={defaultDate}
              disabled={closePending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
            <input
              name="catatan"
              type="text"
              placeholder="Alasan pindah keluar (opsional)"
              disabled={closePending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={closePending}
            className="min-h-11 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
          >
            {closePending ? "Menyimpan..." : "Konfirmasi Pindah Keluar"}
          </button>
        </form>
      )}

      {mode === "PINDAH" && (
        <form
          action={transferAction}
          className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-3.5"
        >
          <input type="hidden" name="hunianId" value={hunianId} />
          <input type="hidden" name="rumahAsalId" value={rumahId} />
          <p className="text-xs font-semibold text-sky-950">
            Pindahkan KK ke Rumah Lain (Tutup Hunian Lama &amp; Buat Hunian Baru)
          </p>
          {transferState.error && (
            <p className="text-xs text-red-700">{transferState.error}</p>
          )}

          {otherRumahOptions.length === 0 ? (
            <p className="text-xs text-slate-700">
              Belum ada rumah aktif lain di RT ini.{" "}
              <Link
                href="/rumah/baru"
                className="font-semibold text-emerald-700 underline"
              >
                Buat rumah baru
              </Link>
              .
            </p>
          ) : (
            <>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  name="rumahTujuanId"
                  required
                  disabled={transferPending}
                  className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:col-span-3"
                >
                  <option value="">-- Pilih Rumah Tujuan --</option>
                  {otherRumahOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.alamat}
                    </option>
                  ))}
                </select>

                <select
                  name="jenisDomisili"
                  defaultValue="TETAP"
                  disabled={transferPending}
                  className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {Object.entries(JENIS_DOMISILI_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    )
                  )}
                </select>

                <input
                  name="tanggalPindah"
                  type="date"
                  required
                  defaultValue={defaultDate}
                  disabled={transferPending}
                  className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />

                <button
                  type="submit"
                  disabled={transferPending}
                  className="min-h-11 rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
                >
                  {transferPending ? "Memindahkan..." : "Konfirmasi Pindah"}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}

export function EditRumahForm({
  rumah,
}: {
  rumah: {
    id: string;
    kode: string;
    alamat: string;
    jalan: string | null;
    nomor: string | null;
    pemilikNama: string | null;
    pemilikKontak: string | null;
    catatan: string | null;
    wilayahSuffix?: string;
  };
}) {
  const boundAction = updateRumahAction.bind(null, rumah.id);
  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialRumahState
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {state.success}
        </div>
      )}

      {rumah.wilayahSuffix && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
          Wilayah RT/RW otomatis:{" "}
          <strong className="text-slate-900">{rumah.wilayahSuffix}</strong>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1 sm:col-span-2">
          <label
            htmlFor="edit-jalan"
            className="block text-sm font-medium text-slate-700"
          >
            Nama Jalan / Gang <span className="text-red-600">*</span>
          </label>
          <input
            id="edit-jalan"
            name="jalan"
            type="text"
            required
            defaultValue={rumah.jalan ?? rumah.alamat}
            placeholder="Diisi nama Jalan atau Gang (contoh: Jl. Lavender atau Gang Melati)"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
          <p className="text-xs text-slate-500">
            Diisi oleh nama Jalan atau Gang. RT/RW akan ditambahkan otomatis.
          </p>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="edit-nomor"
            className="block text-sm font-medium text-slate-700"
          >
            Nomor Rumah (opsional)
          </label>
          <input
            id="edit-nomor"
            name="nomor"
            type="text"
            defaultValue={rumah.nomor ?? ""}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="edit-pemilik"
            className="block text-sm font-medium text-slate-700"
          >
            Nama Pemilik
          </label>
          <input
            id="edit-pemilik"
            name="pemilikNama"
            type="text"
            defaultValue={rumah.pemilikNama ?? ""}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor="edit-kontak"
            className="block text-sm font-medium text-slate-700"
          >
            Kontak Pemilik
          </label>
          <input
            id="edit-kontak"
            name="pemilikKontak"
            type="tel"
            defaultValue={rumah.pemilikKontak ?? ""}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="edit-catatan"
          className="block text-sm font-medium text-slate-700"
        >
          Catatan
        </label>
        <textarea
          id="edit-catatan"
          name="catatan"
          rows={2}
          defaultValue={rumah.catatan ?? ""}
          disabled={isPending}
          className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Perubahan"}
      </button>
    </form>
  );
}

export function ArchiveRumahControl({
  rumahId,
  aktif,
}: {
  rumahId: string;
  aktif: boolean;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const boundAction = setRumahArchiveAction.bind(null, rumahId, !aktif);
  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialRumahState
  );

  return (
    <div className="space-y-2">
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

      {!confirmOpen ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold ${
            aktif
              ? "border-red-300 bg-white text-red-700 hover:bg-red-50"
              : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          }`}
        >
          {aktif ? "Arsipkan Rumah" : "Aktifkan Kembali Rumah"}
        </button>
      ) : (
        <form
          action={formAction}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3"
        >
          <span className="text-xs font-medium text-red-900">
            {aktif
              ? "Rumah akan diarsipkan (riwayat hunian tetap tersimpan). Lanjutkan?"
              : "Aktifkan kembali rumah ini di daftar RT?"}
          </span>
          <button
            type="submit"
            disabled={isPending}
            className="min-h-10 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
          >
            {isPending ? "Memproses..." : "Ya, Lanjutkan"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            Batal
          </button>
        </form>
      )}
    </div>
  );
}
