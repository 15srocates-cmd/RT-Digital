import type {
  DasarPersentase,
  JenisKas,
  MetodeHitung,
  MetodeKontribusi,
  MetodePembayaran,
  ObjekIuran,
  PeriodeIuran,
  StatusSetoran,
  StatusTagihan,
} from "@prisma/client";
import { z } from "zod";

export const OBJEK_IURAN_LABELS: Record<ObjekIuran, string> = {
  RUMAH: "Per Rumah",
  KK: "Per KK",
  JIWA: "Per Jiwa",
  SUKARELA: "Sukarela",
};

export const METODE_HITUNG_LABELS: Record<MetodeHitung, string> = {
  TETAP: "Nominal Tetap",
  PER_OBJEK: "Nominal per Objek (Override)",
  PERSENTASE: "Persentase",
  MANUAL: "Manual",
};

export const DASAR_PERSENTASE_LABELS: Record<DasarPersentase, string> = {
  TAGIHAN_DITETAPKAN: "Tagihan Ditetapkan",
  PEMBAYARAN_DITERIMA: "Pembayaran Diterima",
  TOTAL_PENERIMAAN: "Total Penerimaan Kas",
  JENIS_TERTENTU: "Jenis Iuran Tertentu",
};

export const PERIODE_IURAN_LABELS: Record<PeriodeIuran, string> = {
  BULANAN: "Bulanan",
  TRIWULAN: "Triwulan",
  TAHUNAN: "Tahunan",
  INSIDENTAL: "Insidental",
};

export const STATUS_TAGIHAN_LABELS: Record<StatusTagihan, string> = {
  DRAFT: "Draf",
  TERBIT: "Terbit (Belum Bayar)",
  SEBAGIAN: "Dibayar Sebagian",
  LUNAS: "Lunas",
  BATAL: "Dibatalkan",
};

export const METODE_PEMBAYARAN_LABELS: Record<MetodePembayaran, string> = {
  TUNAI: "Tunai",
  TRANSFER: "Transfer Bank",
  QRIS: "QRIS",
};

export const JENIS_KAS_LABELS: Record<JenisKas, string> = {
  MASUK: "Kas Masuk",
  KELUAR: "Kas Keluar",
};

export const METODE_KONTRIBUSI_LABELS: Record<MetodeKontribusi, string> = {
  TETAP: "Nominal Tetap",
  PERSENTASE: "Persentase",
};

export const STATUS_SETORAN_LABELS: Record<StatusSetoran, string> = {
  DRAFT: "Draf",
  DIKIRIM: "Dikirim ke RW",
  TERVERIFIKASI: "Terverifikasi RW",
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const optionalDateStr = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), {
    message: "Format tanggal tidak valid.",
  });

const optionalNonNegInt = z
  .string()
  .trim()
  .optional()
  .transform((value) => {
    if (!value) return null;
    const digits = value.replace(/[^0-9-]/g, "");
    if (!digits) return null;
    const parsed = Number.parseInt(digits, 10);
    return Number.isNaN(parsed) ? Number.NaN : parsed;
  })
  .refine((value) => value === null || (Number.isInteger(value) && value >= 0), {
    message: "Nominal harus berupa angka Rupiah positif tanpa desimal.",
  });

const optionalPercent = z
  .string()
  .trim()
  .optional()
  .transform((value) => {
    if (!value) return null;
    const parsed = Number.parseFloat(value.replace(",", "."));
    return Number.isNaN(parsed) ? Number.NaN : parsed;
  })
  .refine((value) => value === null || (!Number.isNaN(value) && value >= 0 && value <= 100), {
    message: "Persentase harus bernilai antara 0 sampai 100.",
  });

export const createJenisIuranSchema = z
  .object({
    orgUnitId: z.string().trim().optional(),
    nama: z
      .string()
      .trim()
      .min(2, "Nama jenis iuran minimal 2 karakter.")
      .max(100, "Nama jenis iuran maksimal 100 karakter."),
    objek: z.enum(["RUMAH", "KK", "JIWA", "SUKARELA"]),
    metodeHitung: z.enum(["TETAP", "PER_OBJEK", "PERSENTASE", "MANUAL"]),
    nominalDefault: optionalNonNegInt,
    persentase: optionalPercent,
    dasarPersentase: z
      .string()
      .trim()
      .optional()
      .transform((value) =>
        value === "TAGIHAN_DITETAPKAN" ||
        value === "PEMBAYARAN_DITERIMA" ||
        value === "TOTAL_PENERIMAAN" ||
        value === "JENIS_TERTENTU"
          ? value
          : null
      ),
    jenisDasarId: optionalText(60),
    periode: z.enum(["BULANAN", "TRIWULAN", "TAHUNAN", "INSIDENTAL"]),
    aktifDari: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai berlaku wajib diisi."),
    aktifSampai: optionalDateStr,
    catatan: optionalText(500),
  })
  .superRefine((data, ctx) => {
    if (
      (data.metodeHitung === "TETAP" || data.metodeHitung === "PER_OBJEK") &&
      data.objek !== "SUKARELA" &&
      (data.nominalDefault === null || data.nominalDefault <= 0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["nominalDefault"],
        message: "Nominal default wajib diisi lebih dari 0 untuk metode ini.",
      });
    }
    if (data.metodeHitung === "PERSENTASE") {
      if (data.persentase === null || data.persentase <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["persentase"],
          message: "Persentase wajib diisi lebih dari 0.",
        });
      }
      if (!data.dasarPersentase) {
        ctx.addIssue({
          code: "custom",
          path: ["dasarPersentase"],
          message: "Dasar persentase wajib dipilih.",
        });
      }
      if (data.dasarPersentase === "JENIS_TERTENTU" && !data.jenisDasarId) {
        ctx.addIssue({
          code: "custom",
          path: ["jenisDasarId"],
          message: "Pilih jenis iuran dasar untuk persentase jenis tertentu.",
        });
      }
    }
  });

export const upsertNilaiObjekSchema = z
  .object({
    jenisIuranId: z.string().trim().min(1, "Pilih jenis iuran."),
    rumahId: optionalText(60),
    keluargaId: optionalText(60),
    nominal: z.coerce
      .number()
      .int("Nominal harus bilangan bulat Rupiah.")
      .min(0, "Nominal tidak boleh negatif."),
  })
  .refine((data) => Boolean(data.rumahId) !== Boolean(data.keluargaId), {
    message: "Pilih tepat satu objek: rumah atau KK.",
  });

export const createPengecualianSchema = z
  .object({
    jenisIuranId: z.string().trim().min(1, "Pilih jenis iuran."),
    rumahId: optionalText(60),
    keluargaId: optionalText(60),
    alasan: z
      .string()
      .trim()
      .min(3, "Alasan pengecualian minimal 3 karakter.")
      .max(300, "Alasan maksimal 300 karakter."),
    mulai: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai pengecualian wajib diisi."),
    selesai: optionalDateStr,
  })
  .refine((data) => Boolean(data.rumahId) !== Boolean(data.keluargaId), {
    message: "Pilih tepat satu objek: rumah atau KK.",
  });

export const publishTagihanSchema = z.object({
  jenisIuranId: z.string().trim().min(1, "Pilih jenis iuran."),
  periode: z
    .string()
    .trim()
    .regex(
      /^(\d{4}-\d{2}|\d{4}-Q[1-4]|\d{4}|[A-Za-z0-9_-]{3,20})$/,
      "Format periode tidak valid (contoh: 2026-12 atau 2026)."
    ),
  jatuhTempo: optionalDateStr,
  manualNominals: z.record(z.string(), z.number().int().min(0)).optional(),
});

export const recordPembayaranSchema = z
  .object({
    rumahId: optionalText(60),
    keluargaId: optionalText(60),
    tanggal: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal pembayaran wajib diisi."),
    total: z.coerce
      .number()
      .int("Total pembayaran harus bilangan bulat Rupiah.")
      .min(1, "Total pembayaran minimal Rp1."),
    metode: z.enum(["TUNAI", "TRANSFER", "QRIS"]),
    catatan: optionalText(300),
    alokasi: z
      .array(
        z.object({
          tagihanId: z.string().trim().min(1),
          nominal: z.number().int().min(1),
        })
      )
      .optional(),
  })
  .refine((data) => Boolean(data.rumahId) || Boolean(data.keluargaId), {
    message: "Pilih rumah atau KK pembayar.",
  });

export const createKasTransaksiSchema = z.object({
  orgUnitId: z.string().trim().optional(),
  tanggal: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal transaksi wajib diisi."),
  jenis: z.enum(["MASUK", "KELUAR"]),
  kategori: z
    .string()
    .trim()
    .min(2, "Kategori wajib diisi.")
    .max(60, "Kategori maksimal 60 karakter."),
  nominal: z.coerce
    .number()
    .int("Nominal harus bilangan bulat Rupiah.")
    .min(1, "Nominal minimal Rp1."),
  deskripsi: z
    .string()
    .trim()
    .min(3, "Deskripsi minimal 3 karakter.")
    .max(300, "Deskripsi maksimal 300 karakter."),
});

export const createKontribusiSchema = z
  .object({
    orgUnitId: z.string().trim().optional(),
    jenisIuranId: optionalText(60),
    metode: z.enum(["TETAP", "PERSENTASE"]),
    nilai: z.coerce
      .number()
      .positive("Nilai kontribusi harus lebih dari 0."),
    dasarPersentase: z
      .string()
      .trim()
      .optional()
      .transform((value) =>
        value === "TAGIHAN_DITETAPKAN" ||
        value === "PEMBAYARAN_DITERIMA" ||
        value === "TOTAL_PENERIMAAN" ||
        value === "JENIS_TERTENTU"
          ? value
          : null
      ),
    periodeMulai: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai berlaku wajib diisi."),
    periodeSelesai: optionalDateStr,
  })
  .superRefine((data, ctx) => {
    if (data.metode === "PERSENTASE") {
      if (data.nilai > 100) {
        ctx.addIssue({
          code: "custom",
          path: ["nilai"],
          message: "Persentase kontribusi maksimal 100%.",
        });
      }
      if (!data.dasarPersentase) {
        ctx.addIssue({
          code: "custom",
          path: ["dasarPersentase"],
          message: "Pilih dasar perhitungan persentase.",
        });
      }
    }
  });

export type CreateJenisIuranInput = z.infer<typeof createJenisIuranSchema>;
export type UpsertNilaiObjekInput = z.infer<typeof upsertNilaiObjekSchema>;
export type CreatePengecualianInput = z.infer<typeof createPengecualianSchema>;
export type PublishTagihanInput = z.infer<typeof publishTagihanSchema>;
export type RecordPembayaranInput = z.infer<typeof recordPembayaranSchema>;
export type CreateKasTransaksiInput = z.infer<typeof createKasTransaksiSchema>;
export type CreateKontribusiInput = z.infer<typeof createKontribusiSchema>;
