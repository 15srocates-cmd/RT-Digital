import type {
  JenisLayanan,
  KategoriBerita,
  StatusBerita,
  StatusLayanan,
} from "@prisma/client";
import { z } from "zod";

export const KATEGORI_BERITA_LABELS: Record<KategoriBerita, string> = {
  PENGUMUMAN: "Pengumuman",
  KEGIATAN: "Kegiatan",
  KEAMANAN: "Keamanan",
  UMUM: "Umum",
};

export const STATUS_BERITA_LABELS: Record<StatusBerita, string> = {
  DRAFT: "Draf",
  TERBIT: "Terbit",
  ARSIP: "Arsip",
};

export const JENIS_LAYANAN_LABELS: Record<JenisLayanan, string> = {
  SURAT_PENGANTAR: "Surat Pengantar RT",
  KETERANGAN_DOMISILI: "Keterangan Domisili",
  PENGADUAN: "Pengaduan / Aspirasi",
  LAINNYA: "Layanan Lainnya",
};

export const STATUS_LAYANAN_LABELS: Record<StatusLayanan, string> = {
  MENUNGGU: "Menunggu",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
  DITOLAK: "Ditolak",
};

export const createBeritaSchema = z.object({
  judul: z
    .string()
    .trim()
    .min(5, "Judul minimal 5 karakter.")
    .max(160, "Judul maksimal 160 karakter."),
  ringkasan: z
    .string()
    .trim()
    .max(280, "Ringkasan maksimal 280 karakter.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  isi: z
    .string()
    .trim()
    .min(10, "Isi berita minimal 10 karakter.")
    .max(5000, "Isi berita maksimal 5000 karakter."),
  kategori: z.enum(["PENGUMUMAN", "KEGIATAN", "KEAMANAN", "UMUM"]),
  status: z.enum(["DRAFT", "TERBIT"]),
});

export const updateBeritaStatusSchema = z.object({
  beritaId: z.string().trim().min(1, "ID berita wajib diisi."),
  status: z.enum(["DRAFT", "TERBIT", "ARSIP"]),
});

export const createLayananSchema = z.object({
  jenis: z.enum([
    "SURAT_PENGANTAR",
    "KETERANGAN_DOMISILI",
    "PENGADUAN",
    "LAINNYA",
  ]),
  judul: z
    .string()
    .trim()
    .min(5, "Keperluan singkat minimal 5 karakter.")
    .max(160, "Keperluan singkat maksimal 160 karakter."),
  keterangan: z
    .string()
    .trim()
    .min(10, "Keterangan detail minimal 10 karakter.")
    .max(2000, "Keterangan maksimal 2000 karakter."),
});

export const updateLayananStatusSchema = z.object({
  layananId: z.string().trim().min(1, "ID layanan wajib diisi."),
  status: z.enum(["MENUNGGU", "DIPROSES", "SELESAI", "DITOLAK"]),
  catatanPengurus: z
    .string()
    .trim()
    .max(1000, "Catatan pengurus maksimal 1000 karakter.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
});

export type CreateBeritaInput = z.infer<typeof createBeritaSchema>;
export type UpdateBeritaStatusInput = z.infer<typeof updateBeritaStatusSchema>;
export type CreateLayananInput = z.infer<typeof createLayananSchema>;
export type UpdateLayananStatusInput = z.infer<typeof updateLayananStatusSchema>;
