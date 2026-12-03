"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { RtOption } from "@/components/rumah/create-rumah-form";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadKkForm({ rtOptions }: { rtOptions: RtOption[] }) {
  const router = useRouter();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [orgUnitId, setOrgUnitId] = useState(rtOptions[0]?.id ?? "");
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!selectedFile) {
      setError("Pilih file Excel (.xlsx) terlebih dahulu.");
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".xlsx")) {
      setError("Hanya file berformat .xlsx yang didukung.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("Ukuran file melebihi batas maksimal 10 MB.");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (orgUnitId) {
        formData.append("orgUnitId", orgUnitId);
      }

      const response = await fetch("/api/impor/kk", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        batchId?: string;
        error?: string;
      };

      if (!response.ok || !payload.batchId) {
        setError(payload.error ?? "Gagal memproses file Excel.");
        setIsUploading(false);
        return;
      }

      router.push(`/impor/${payload.batchId}`);
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat mengunggah file.");
      setIsUploading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <h2 className="text-base font-bold text-slate-900">
          Unggah File Excel KK (.xlsx)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Sistem mendeteksi header secara otomatis, mengelompokkan anggota per
          KK, memvalidasi duplikat, dan menampilkan pratinjau sebelum data masuk
          ke database utama.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
        <strong>Peringatan Privasi:</strong> File Excel berisi data pribadi
        penduduk (NIK &amp; No. KK). File asli diproses di server, langsung
        dihapus setelah validasi ke staging, dan NIK akan disamarkan di layar
        pratinjau.
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {rtOptions.length > 1 && (
        <div className="space-y-1.5">
          <label
            htmlFor="impor-rt"
            className="block text-sm font-medium text-slate-700"
          >
            RT Tujuan Impor
          </label>
          <select
            id="impor-rt"
            value={orgUnitId}
            onChange={(event) => setOrgUnitId(event.target.value)}
            disabled={isUploading}
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
          >
            {rtOptions.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.nama}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="impor-file"
          className="block text-sm font-medium text-slate-700"
        >
          Pilih File Excel (.xlsx, maks. 10 MB)
        </label>
        <input
          id="impor-file"
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={isUploading}
          onChange={(event) => {
            setError(null);
            setSelectedFile(event.target.files?.[0] ?? null);
          }}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800"
        />
        {selectedFile && (
          <p className="text-xs text-slate-600">
            File dipilih: <strong>{selectedFile.name}</strong> (
            {formatBytes(selectedFile.size)})
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isUploading || !selectedFile}
        className="flex min-h-11 w-full items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {isUploading
          ? "Memproses & Memvalidasi..."
          : "Unggah & Lihat Pratinjau"}
      </button>
    </form>
  );
}
