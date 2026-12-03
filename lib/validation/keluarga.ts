import type { JenisKelamin, StatusData, StatusWilayah } from "@prisma/client";
import { z } from "zod";

export const STATUS_WILAYAH_LABELS: Record<StatusWilayah, string> = {
  DALAM_WILAYAH: "Dalam Wilayah",
  LUAR_WILAYAH: "Luar Wilayah",
  PERLU_VERIFIKASI: "Perlu Verifikasi",
};

export const STATUS_DATA_LABELS: Record<StatusData, string> = {
  LENGKAP: "Lengkap",
  SEBAGIAN: "Data Sebagian",
};

export const JENIS_KELAMIN_LABELS: Record<JenisKelamin, string> = {
  L: "Laki-laki",
  P: "Perempuan",
};

export const HUBUNGAN_KELUARGA_OPTIONS = [
  "Kepala Keluarga",
  "Istri",
  "Anak",
  "Orang Tua",
  "Mertua",
  "Cucu",
  "Famili Lain",
  "Lainnya",
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const optionalDigit16 = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value) => {
      if (!value) {
        return null;
      }
      const digits = value.replace(/\D/g, "");
      return digits.length > 0 ? digits : null;
    })
    .refine((value) => value === null || /^\d{16}$/.test(value), {
      message: `${label} harus 16 digit. Periksa kembali atau kosongkan jika belum tersedia.`,
    });

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), {
    message: "Format tanggal lahir tidak valid.",
  });

const optionalGender = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === "L" || value === "P" ? value : null));

export const wargaInputSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, "Nama warga minimal 2 karakter.")
    .max(120, "Nama warga maksimal 120 karakter."),
  nik: optionalDigit16("NIK"),
  jenisKelamin: optionalGender,
  tempatLahir: optionalText(80),
  tanggalLahir: optionalDateString,
  agama: optionalText(40),
  pendidikan: optionalText(60),
  pekerjaan: optionalText(80),
  kewarganegaraan: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((value) => (value && value.length > 0 ? value.toUpperCase() : "WNI")),
  hubunganKeluarga: optionalText(60),
  tempatAsal: optionalText(120),
  noHp: optionalText(30),
});

export const createKeluargaSchema = z.object({
  orgUnitId: z.string().trim().optional(),
  noKK: optionalDigit16("Nomor KK"),
  alamatKK: optionalText(250),
  rtAsal: optionalText(10),
  rwAsal: optionalText(10),
  kelurahanAsal: optionalText(100),
  statusWilayah: z
    .enum(["DALAM_WILAYAH", "LUAR_WILAYAH", "PERLU_VERIFIKASI"])
    .default("PERLU_VERIFIKASI"),
  catatan: optionalText(500),
  kepalaKeluarga: wargaInputSchema,
});

export const updateKeluargaSchema = z.object({
  noKK: optionalDigit16("Nomor KK"),
  alamatKK: optionalText(250),
  rtAsal: optionalText(10),
  rwAsal: optionalText(10),
  kelurahanAsal: optionalText(100),
  statusWilayah: z.enum(["DALAM_WILAYAH", "LUAR_WILAYAH", "PERLU_VERIFIKASI"]),
  catatan: optionalText(500),
});

export const linkHunianSchema = z.object({
  rumahId: z.string().trim().min(1, "Pilih rumah tujuan."),
  keluargaId: z.string().trim().min(1, "Pilih KK yang akan ditautkan."),
  jenisDomisili: z.enum(["TETAP", "SEMENTARA"]),
  mulai: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai tinggal wajib diisi."),
  catatan: optionalText(300),
});

export const closeHunianSchema = z.object({
  hunianId: z.string().trim().min(1, "ID hunian tidak valid."),
  selesai: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal pindah keluar wajib diisi."),
  catatan: optionalText(300),
});

export const transferHunianSchema = z.object({
  hunianId: z.string().trim().min(1, "ID hunian aktif tidak valid."),
  rumahTujuanId: z.string().trim().min(1, "Pilih rumah tujuan."),
  jenisDomisili: z.enum(["TETAP", "SEMENTARA"]),
  tanggalPindah: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal pindah wajib diisi."),
  catatan: optionalText(300),
});

export type WargaInput = z.infer<typeof wargaInputSchema>;
export type CreateKeluargaInput = z.infer<typeof createKeluargaSchema>;
export type UpdateKeluargaInput = z.infer<typeof updateKeluargaSchema>;
export type LinkHunianInput = z.infer<typeof linkHunianSchema>;
export type CloseHunianInput = z.infer<typeof closeHunianSchema>;
export type TransferHunianInput = z.infer<typeof transferHunianSchema>;
