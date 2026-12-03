"use client";

import type { MetodeHitung, ObjekIuran } from "@prisma/client";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  createJenisIuranAction,
  createPengecualianAction,
  upsertNilaiObjekAction,
  type IuranActionState,
} from "@/app/actions/iuran";
import type { RtOption } from "@/components/rumah/create-rumah-form";
import {
  DASAR_PERSENTASE_LABELS,
  METODE_HITUNG_LABELS,
  OBJEK_IURAN_LABELS,
  PERIODE_IURAN_LABELS,
} from "@/lib/validation/iuran";

const initialState: IuranActionState = {};

export interface SimpleJenisOption {
  id: string;
  nama: string;
  objek: ObjekIuran;
}

export interface SimpleObjekOptions {
  rumah: Array<{ id: string; label: string }>;
  keluarga: Array<{ id: string; label: string }>;
}

export function CreateJenisIuranForm({
  rtOptions,
  existingJenis,
  defaultDate,
}: {
  rtOptions: RtOption[];
  existingJenis: SimpleJenisOption[];
  defaultDate: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createJenisIuranAction,
    initialState
  );
  const [objek, setObjek] = useState<ObjekIuran>("RUMAH");
  const [metode, setMetode] = useState<MetodeHitung>("TETAP");
  const [dasar, setDasar] = useState("TAGIHAN_DITETAPKAN");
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
          Tambah Jenis Iuran RT
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Setiap RT dapat menetapkan aturan iuran sendiri (per rumah, per KK,
          per jiwa, atau sukarela; nominal tetap, khusus per objek, persentase,
          atau manual).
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
        <div className="space-y-1">
          <label
            htmlFor="iuran-rt"
            className="block text-sm font-medium text-slate-700"
          >
            Unit RT
          </label>
          <select
            id="iuran-rt"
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
        </div>
      ) : (
        <input type="hidden" name="orgUnitId" value={rtOptions[0]?.id ?? ""} />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="iuran-nama"
            className="block text-sm font-medium text-slate-700"
          >
            Nama Jenis Iuran <span className="text-red-600">*</span>
          </label>
          <input
            id="iuran-nama"
            name="nama"
            type="text"
            required
            disabled={isPending}
            placeholder="Contoh: Keamanan, Kebersihan, Kas RT"
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="iuran-periode"
            className="block text-sm font-medium text-slate-700"
          >
            Periode Tagihan
          </label>
          <select
            id="iuran-periode"
            name="periode"
            defaultValue="BULANAN"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          >
            {Object.entries(PERIODE_IURAN_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="iuran-objek"
            className="block text-sm font-medium text-slate-700"
          >
            Basis Objek
          </label>
          <select
            id="iuran-objek"
            name="objek"
            value={objek}
            onChange={(e) => setObjek(e.target.value as ObjekIuran)}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          >
            {Object.entries(OBJEK_IURAN_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="iuran-metode"
            className="block text-sm font-medium text-slate-700"
          >
            Metode Perhitungan
          </label>
          <select
            id="iuran-metode"
            name="metodeHitung"
            value={metode}
            onChange={(e) => setMetode(e.target.value as MetodeHitung)}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          >
            {Object.entries(METODE_HITUNG_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {metode !== "PERSENTASE" && objek !== "SUKARELA" && (
        <div className="space-y-1">
          <label
            htmlFor="iuran-nominal"
            className="block text-sm font-medium text-slate-700"
          >
            Nominal Default (Rupiah, tanpa titik/desimal)
          </label>
          <input
            id="iuran-nominal"
            name="nominalDefault"
            type="number"
            min={0}
            step={1}
            disabled={isPending}
            placeholder="Contoh: 25000"
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          />
        </div>
      )}

      {metode === "PERSENTASE" && (
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="iuran-persentase"
              className="block text-sm font-medium text-slate-700"
            >
              Persentase (%) <span className="text-red-600">*</span>
            </label>
            <input
              id="iuran-persentase"
              name="persentase"
              type="number"
              min={0}
              max={100}
              step="0.01"
              required
              disabled={isPending}
              placeholder="Contoh: 10"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="iuran-dasar"
              className="block text-sm font-medium text-slate-700"
            >
              Dasar Persentase <span className="text-red-600">*</span>
            </label>
            <select
              id="iuran-dasar"
              name="dasarPersentase"
              value={dasar}
              onChange={(e) => setDasar(e.target.value)}
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
            >
              {Object.entries(DASAR_PERSENTASE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {dasar === "JENIS_TERTENTU" && (
            <div className="space-y-1 sm:col-span-2">
              <label
                htmlFor="iuran-jenis-dasar"
                className="block text-sm font-medium text-slate-700"
              >
                Pilih Jenis Iuran Dasar
              </label>
              <select
                id="iuran-jenis-dasar"
                name="jenisDasarId"
                required
                disabled={isPending}
                className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
              >
                <option value="">-- Pilih Jenis Iuran Dasar --</option>
                {existingJenis.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="iuran-dari"
            className="block text-sm font-medium text-slate-700"
          >
            Berlaku Mulai <span className="text-red-600">*</span>
          </label>
          <input
            id="iuran-dari"
            name="aktifDari"
            type="date"
            required
            defaultValue={defaultDate}
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="iuran-sampai"
            className="block text-sm font-medium text-slate-700"
          >
            Berlaku Sampai (opsional)
          </label>
          <input
            id="iuran-sampai"
            name="aktifSampai"
            type="date"
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
          />
        </div>
      </div>

      <input
        name="catatan"
        type="text"
        disabled={isPending}
        placeholder="Catatan kesepakatan RT (opsional)"
        className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
      />

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Jenis Iuran"}
      </button>
    </form>
  );
}

export function UpsertNilaiObjekForm({
  jenisList,
  objekOptions,
}: {
  jenisList: SimpleJenisOption[];
  objekOptions: SimpleObjekOptions;
}) {
  const [state, formAction, isPending] = useActionState(
    upsertNilaiObjekAction,
    initialState
  );
  const [targetType, setTargetType] = useState<"RUMAH" | "KK">("RUMAH");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  if (jenisList.length === 0) return null;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h3 className="text-sm font-bold text-slate-900">
        Nominal Khusus per Rumah / KK (Override)
      </h3>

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

      <div className="grid gap-3 sm:grid-cols-2">
        <select
          name="jenisIuranId"
          required
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">-- Pilih Jenis Iuran --</option>
          {jenisList.map((j) => (
            <option key={j.id} value={j.id}>
              {j.nama} ({OBJEK_IURAN_LABELS[j.objek]})
            </option>
          ))}
        </select>

        <select
          value={targetType}
          onChange={(e) => setTargetType(e.target.value as "RUMAH" | "KK")}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="RUMAH">Target: Rumah</option>
          <option value="KK">Target: KK</option>
        </select>

        {targetType === "RUMAH" ? (
          <select
            name="rumahId"
            required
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
          name="nominal"
          type="number"
          min={0}
          step={1}
          required
          disabled={isPending}
          placeholder="Nominal khusus (Rp)"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {isPending ? "Menyimpan..." : "Simpan Nominal Khusus"}
      </button>
    </form>
  );
}

export function CreatePengecualianForm({
  jenisList,
  objekOptions,
  defaultDate,
}: {
  jenisList: SimpleJenisOption[];
  objekOptions: SimpleObjekOptions;
  defaultDate: string;
}) {
  const [state, formAction, isPending] = useActionState(
    createPengecualianAction,
    initialState
  );
  const [targetType, setTargetType] = useState<"RUMAH" | "KK">("RUMAH");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  if (jenisList.length === 0) return null;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900">
          Tambah Pengecualian / Pembebasan (BEBAS)
        </h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Rumah atau KK yang dibebaskan tidak dibuatkan tagihan dan tidak
          dihitung sebagai tunggakan.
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

      <div className="grid gap-3 sm:grid-cols-2">
        <select
          name="jenisIuranId"
          required
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">-- Pilih Jenis Iuran --</option>
          {jenisList.map((j) => (
            <option key={j.id} value={j.id}>
              {j.nama}
            </option>
          ))}
        </select>

        <select
          value={targetType}
          onChange={(e) => setTargetType(e.target.value as "RUMAH" | "KK")}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="RUMAH">Objek: Rumah</option>
          <option value="KK">Objek: KK</option>
        </select>

        {targetType === "RUMAH" ? (
          <select
            name="rumahId"
            required
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:col-span-2"
          >
            <option value="">-- Pilih Rumah yang Dibebaskan --</option>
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
            disabled={isPending}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:col-span-2"
          >
            <option value="">-- Pilih KK yang Dibebaskan --</option>
            {objekOptions.keluarga.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        )}

        <input
          name="alasan"
          type="text"
          required
          disabled={isPending}
          placeholder="Alasan (mis. Rumah kosong / Lansia / Kurang mampu)"
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:col-span-2"
        />

        <input
          name="mulai"
          type="date"
          required
          defaultValue={defaultDate}
          disabled={isPending}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />

        <input
          name="selesai"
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
        {isPending ? "Menyimpan..." : "Simpan Pengecualian"}
      </button>
    </form>
  );
}
