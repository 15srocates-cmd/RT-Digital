"use client";

import type { MetodeHitung } from "@prisma/client";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import {
  cancelTagihanAction,
  publishTagihanAction,
  type IuranActionState,
} from "@/app/actions/iuran";
import { recordPembayaranAction } from "@/app/actions/kas";
import type {
  TagihanExemptRow,
  TagihanPreviewRow,
} from "@/lib/services/tagihan";
import { formatRupiah } from "@/lib/utils/format";
import { METODE_PEMBAYARAN_LABELS } from "@/lib/validation/iuran";
import type { SimpleObjekOptions } from "./jenis-iuran-forms";

const initialState: IuranActionState = {};

export function PublishTagihanPreviewPanel({
  jenisIuranId,
  jenisNama,
  metodeHitung,
  periode,
  itemsToBill,
  exemptedItems,
  note,
  canWrite,
}: {
  jenisIuranId: string;
  jenisNama: string;
  metodeHitung: MetodeHitung;
  periode: string;
  itemsToBill: TagihanPreviewRow[];
  exemptedItems: TagihanExemptRow[];
  note: string | null;
  canWrite: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    publishTagihanAction,
    initialState
  );
  const [manualValues, setManualValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(itemsToBill.map((i) => [i.objekKey, i.nominal]))
  );

  const pendingItems = itemsToBill.filter((i) => !i.alreadyExists);
  const totalPreview = pendingItems.reduce(
    (sum, item) =>
      sum +
      (metodeHitung === "MANUAL"
        ? (manualValues[item.objekKey] ?? item.nominal)
        : item.nominal),
    0
  );

  return (
    <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Pratinjau Tagihan
          </p>
          <h3 className="text-base font-bold text-slate-900">
            {jenisNama} — Periode {periode}
          </h3>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-600">Total Tagihan Baru</p>
          <p className="text-lg font-bold text-emerald-900">
            {formatRupiah(totalPreview)}
          </p>
        </div>
      </div>

      {note && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          {note}
        </p>
      )}

      {state.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="rounded-lg border border-emerald-300 bg-emerald-100 px-3.5 py-2.5 text-sm font-medium text-emerald-950">
          {state.success}
        </p>
      )}

      {itemsToBill.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2">Objek</th>
                <th className="px-3 py-2">Keterangan</th>
                <th className="px-3 py-2">Sumber Tarif</th>
                <th className="px-3 py-2 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itemsToBill.map((item) => (
                <tr key={item.objekKey}>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {item.label}
                    {item.alreadyExists && (
                      <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        Sudah terbit
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {item.sublabel}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {item.sumberNominal}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                    {metodeHitung === "MANUAL" && !item.alreadyExists ? (
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={manualValues[item.objekKey] ?? item.nominal}
                        onChange={(e) =>
                          setManualValues((prev) => ({
                            ...prev,
                            [item.objekKey]: Number.parseInt(
                              e.target.value || "0",
                              10
                            ),
                          }))
                        }
                        className="w-28 rounded border border-slate-300 px-2 py-1 text-right text-xs"
                      />
                    ) : (
                      formatRupiah(item.nominal)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {exemptedItems.length > 0 && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-950">
          <p className="font-semibold">
            Dibebaskan / Pengecualian ({exemptedItems.length} objek — tidak
            menjadi tunggakan):
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {exemptedItems.map((ex) => (
              <li key={ex.objekKey}>
                <strong>{ex.label}</strong> — {ex.alasan}
              </li>
            ))}
          </ul>
        </div>
      )}

      {canWrite && pendingItems.length > 0 && (
        <form
          action={formAction}
          className="flex flex-wrap items-end gap-3 border-t border-emerald-200 pt-3"
        >
          <input type="hidden" name="jenisIuranId" value={jenisIuranId} />
          <input type="hidden" name="periode" value={periode} />
          {metodeHitung === "MANUAL" && (
            <input
              type="hidden"
              name="manualNominalsJson"
              value={JSON.stringify(manualValues)}
            />
          )}

          <div className="space-y-1">
            <label
              htmlFor="jatuh-tempo"
              className="block text-xs font-medium text-slate-700"
            >
              Jatuh Tempo (opsional)
            </label>
            <input
              id="jatuh-tempo"
              name="jatuhTempo"
              type="date"
              disabled={isPending}
              className="block min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {isPending
              ? "Menerbitkan..."
              : `Terbitkan ${pendingItems.length} Tagihan`}
          </button>
        </form>
      )}
    </div>
  );
}

export function CancelTagihanInlineForm({ tagihanId }: { tagihanId: string }) {
  const [open, setOpen] = useState(false);
  const boundAction = cancelTagihanAction.bind(null, tagihanId);
  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialState
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-9 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
      >
        Batalkan
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2"
    >
      {state.error && (
        <span className="w-full text-[11px] text-red-700">{state.error}</span>
      )}
      <input
        name="alasan"
        type="text"
        required
        placeholder="Alasan pembatalan..."
        disabled={isPending}
        className="min-h-9 flex-1 rounded border border-red-300 bg-white px-2.5 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={isPending}
        className="min-h-9 rounded bg-red-700 px-3 py-1 text-xs font-semibold text-white"
      >
        Ya
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="min-h-9 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700"
      >
        Tutup
      </button>
    </form>
  );
}

export interface OpenTagihanOption {
  id: string;
  periode: string;
  jenisNama: string;
  rumahId: string | null;
  keluargaId: string | null;
  nominal: number;
  sisa: number;
}

export function RecordPembayaranForm({
  objekOptions,
  openBills,
  defaultDate,
}: {
  objekOptions: SimpleObjekOptions;
  openBills: OpenTagihanOption[];
  defaultDate: string;
}) {
  const [state, formAction, isPending] = useActionState(
    recordPembayaranAction,
    initialState
  );
  const [payerType, setPayerType] = useState<"RUMAH" | "KK">("RUMAH");
  const [selectedId, setSelectedId] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [allocMap, setAllocMap] = useState<Record<string, number>>({});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  const matchingBills = useMemo(() => {
    if (!selectedId) return [];
    return openBills.filter((b) =>
      payerType === "RUMAH"
        ? b.rumahId === selectedId
        : b.keluargaId === selectedId
    );
  }, [openBills, payerType, selectedId]);

  const manualAllocList = useMemo(() => {
    if (!manualMode) return [];
    return Object.entries(allocMap)
      .filter(([, nominal]) => nominal > 0)
      .map(([tagihanId, nominal]) => ({ tagihanId, nominal }));
  }, [manualMode, allocMap]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <input
        type="hidden"
        name="alokasiJson"
        value={manualMode ? JSON.stringify(manualAllocList) : ""}
      />

      <div>
        <h2 className="text-base font-bold text-slate-900">
          Catat Pembayaran Iuran
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Pembayaran otomatis dialokasikan ke tagihan tertua (atau pilih manual)
          dan tercatat satu kali pada Kas Masuk RT.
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

      <div className="grid gap-3 sm:grid-cols-2">
        <select
          value={payerType}
          onChange={(e) => {
            setPayerType(e.target.value as "RUMAH" | "KK");
            setSelectedId("");
            setAllocMap({});
          }}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="RUMAH">Pembayar: Rumah</option>
          <option value="KK">Pembayar: KK</option>
        </select>

        {payerType === "RUMAH" ? (
          <select
            name="rumahId"
            required
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setAllocMap({});
            }}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">-- Pilih Rumah --</option>
            {objekOptions.rumah.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        ) : (
          <select
            name="keluargaId"
            required
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setAllocMap({});
            }}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">-- Pilih KK --</option>
            {objekOptions.keluarga.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        )}

        <input
          name="tanggal"
          type="date"
          required
          defaultValue={defaultDate}
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />

        <select
          name="metode"
          defaultValue="TUNAI"
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {Object.entries(METODE_PEMBAYARAN_LABELS).map(([val, lbl]) => (
            <option key={val} value={val}>
              {lbl}
            </option>
          ))}
        </select>

        <input
          name="total"
          type="number"
          min={1}
          step={1}
          required
          disabled={isPending}
          placeholder="Total dibayar (Rupiah, mis. 25000)"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
        />

        <input
          name="catatan"
          type="text"
          disabled={isPending}
          placeholder="Catatan / nomor referensi transfer (opsional)"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />
      </div>

      {matchingBills.length > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-slate-800">
              Tagihan Belum Lunas ({matchingBills.length} tagihan • Sisa{" "}
              {formatRupiah(matchingBills.reduce((s, b) => s + b.sisa, 0))})
            </p>
            <label className="inline-flex items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={manualMode}
                onChange={(e) => setManualMode(e.target.checked)}
              />
              <span>Atur alokasi manual</span>
            </label>
          </div>

          <ul className="space-y-1.5">
            {matchingBills.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2"
              >
                <span>
                  <strong>{b.jenisNama}</strong> ({b.periode}) — Sisa{" "}
                  {formatRupiah(b.sisa)}
                </span>
                {manualMode && (
                  <input
                    type="number"
                    min={0}
                    max={b.sisa}
                    step={1}
                    placeholder="Nominal alokasi"
                    value={allocMap[b.id] ?? ""}
                    onChange={(e) =>
                      setAllocMap((prev) => ({
                        ...prev,
                        [b.id]: Number.parseInt(e.target.value || "0", 10),
                      }))
                    }
                    className="w-32 rounded border border-slate-300 px-2 py-1 text-right text-xs"
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Pembayaran"}
      </button>
    </form>
  );
}

export function PrintReceiptButton({
  pembayaran,
}: {
  pembayaran: {
    id: string;
    tanggalText: string;
    pembayarLabel: string;
    total: number;
    metode: string;
    penerima: string;
    alokasi: Array<{ label: string; nominal: number }>;
  };
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        Kuitansi
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="border-b border-slate-200 pb-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                Kuitansi Pembayaran Iuran RT Digital
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-500">
                No. {pembayaran.id.slice(-10).toUpperCase()}
              </p>
            </div>

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Tanggal</dt>
                <dd className="font-medium text-slate-900">
                  {pembayaran.tanggalText}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Diterima dari</dt>
                <dd className="font-semibold text-slate-900">
                  {pembayaran.pembayarLabel}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Metode</dt>
                <dd className="text-slate-900">{pembayaran.metode}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Diterima oleh</dt>
                <dd className="text-slate-900">{pembayaran.penerima}</dd>
              </div>
            </dl>

            {pembayaran.alokasi.length > 0 && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-700">Rincian Alokasi:</p>
                <ul className="mt-1.5 space-y-1">
                  {pembayaran.alokasi.map((item, idx) => (
                    <li key={idx} className="flex justify-between">
                      <span>{item.label}</span>
                      <span className="font-semibold">
                        {formatRupiah(item.nominal)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="text-sm font-semibold text-slate-700">
                Total Dibayar
              </span>
              <span className="text-lg font-bold text-emerald-800">
                {formatRupiah(pembayaran.total)}
              </span>
            </div>

            <div className="flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-10 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Cetak
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
