"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { IuranActionState } from "@/app/actions/iuran";
import {
  createKasAction,
  createKontribusiAction,
  reverseKasAction,
} from "@/app/actions/kas";
import type { RtOption } from "@/components/rumah/create-rumah-form";
import {
  DASAR_PERSENTASE_LABELS,
  JENIS_KAS_LABELS,
  METODE_KONTRIBUSI_LABELS,
} from "@/lib/validation/iuran";
import type { SimpleJenisOption } from "./jenis-iuran-forms";

const initialState: IuranActionState = {};

export function CreateKasForm({
  rtOptions,
  defaultDate,
}: {
  rtOptions: RtOption[];
  defaultDate: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createKasAction,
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
        <h2 className="text-base font-bold text-slate-900">
          Catat Transaksi Kas RT
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Gunakan untuk pengeluaran operasional RT atau pemasukan non-tagihan
          (sumbangan/sukarela). Pembayaran iuran dari tab Pembayaran sudah masuk
          otomatis.
        </p>
      </div>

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

      {rtOptions.length > 1 ? (
        <select
          name="orgUnitId"
          defaultValue={rtOptions[0]?.id}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {rtOptions.map((rt) => (
            <option key={rt.id} value={rt.id}>
              {rt.nama}
            </option>
          ))}
        </select>
      ) : (
        <input type="hidden" name="orgUnitId" value={rtOptions[0]?.id ?? ""} />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <select
          name="jenis"
          defaultValue="KELUAR"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {Object.entries(JENIS_KAS_LABELS).map(([val, lbl]) => (
            <option key={val} value={val}>
              {lbl}
            </option>
          ))}
        </select>

        <input
          name="tanggal"
          type="date"
          required
          defaultValue={defaultDate}
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />

        <input
          name="kategori"
          type="text"
          required
          disabled={isPending}
          placeholder="Kategori (mis. Perbaikan Lampu, Konsumsi, Sumbangan)"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />

        <input
          name="nominal"
          type="number"
          min={1}
          step={1}
          required
          disabled={isPending}
          placeholder="Nominal (Rupiah)"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
        />

        <input
          name="deskripsi"
          type="text"
          required
          disabled={isPending}
          placeholder="Deskripsi transaksi..."
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:col-span-2"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Transaksi Kas"}
      </button>
    </form>
  );
}

export function ReverseKasInlineForm({ kasId }: { kasId: string }) {
  const [open, setOpen] = useState(false);
  const boundAction = reverseKasAction.bind(null, kasId);
  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialState
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-9 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        Koreksi
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2"
    >
      {state.error && (
        <span className="w-full text-[11px] text-red-700">{state.error}</span>
      )}
      <input
        name="alasan"
        type="text"
        required
        placeholder="Alasan koreksi pembalik..."
        disabled={isPending}
        className="min-h-9 flex-1 rounded border border-amber-300 bg-white px-2.5 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={isPending}
        className="min-h-9 rounded bg-amber-700 px-3 py-1 text-xs font-semibold text-white"
      >
        Catat Pembalik
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="min-h-9 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700"
      >
        Batal
      </button>
    </form>
  );
}

export function CreateKontribusiRwForm({
  rtOptions,
  jenisList,
  defaultDate,
}: {
  rtOptions: RtOption[];
  jenisList: SimpleJenisOption[];
  defaultDate: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createKontribusiAction,
    initialState
  );
  const [metode, setMetode] = useState<"TETAP" | "PERSENTASE">("PERSENTASE");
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
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900">
          Tambah Aturan Kontribusi RT ke RW Induk
        </h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Dapat berupa nominal tetap per periode atau persentase dari dasar
          tagihan/pembayaran/penerimaan.
        </p>
      </div>

      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {state.success}
        </p>
      )}

      {rtOptions.length > 1 ? (
        <select
          name="orgUnitId"
          defaultValue={rtOptions[0]?.id}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {rtOptions.map((rt) => (
            <option key={rt.id} value={rt.id}>
              {rt.nama}
            </option>
          ))}
        </select>
      ) : (
        <input type="hidden" name="orgUnitId" value={rtOptions[0]?.id ?? ""} />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <select
          name="metode"
          value={metode}
          onChange={(e) => setMetode(e.target.value as "TETAP" | "PERSENTASE")}
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {Object.entries(METODE_KONTRIBUSI_LABELS).map(([val, lbl]) => (
            <option key={val} value={val}>
              {lbl}
            </option>
          ))}
        </select>

        <input
          name="nilai"
          type="number"
          step={metode === "PERSENTASE" ? "0.01" : "1"}
          min="0.01"
          required
          disabled={isPending}
          placeholder={
            metode === "PERSENTASE"
              ? "Persentase (mis. 15)"
              : "Nominal Rupiah (mis. 100000)"
          }
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />

        {metode === "PERSENTASE" && (
          <select
            name="dasarPersentase"
            defaultValue="PEMBAYARAN_DITERIMA"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {Object.entries(DASAR_PERSENTASE_LABELS).map(([val, lbl]) => (
              <option key={val} value={val}>
                Dasar: {lbl}
              </option>
            ))}
          </select>
        )}

        <select
          name="jenisIuranId"
          defaultValue=""
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">Berlaku untuk: Semua Jenis Iuran</option>
          {jenisList.map((j) => (
            <option key={j.id} value={j.id}>
              Khusus Jenis: {j.nama}
            </option>
          ))}
        </select>

        <input
          name="periodeMulai"
          type="date"
          required
          defaultValue={defaultDate}
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />

        <input
          name="periodeSelesai"
          type="date"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Aturan Kontribusi RW"}
      </button>
    </form>
  );
}
