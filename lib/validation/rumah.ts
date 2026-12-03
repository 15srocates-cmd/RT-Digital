import type { JenisDomisili, StatusHuni } from "@prisma/client";
import { z } from "zod";

export const STATUS_HUNI_LABELS: Record<StatusHuni, string> = {
  KOSONG: "Kosong",
  TETAP: "Dihuni Tetap",
  SEMENTARA: "Dihuni Sementara",
  CAMPURAN: "Campuran (Tetap & Sementara)",
};

export const JENIS_DOMISILI_LABELS: Record<JenisDomisili, string> = {
  TETAP: "Tetap",
  SEMENTARA: "Sementara (Kontrak/Kos)",
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const initialHunianItemSchema = z.object({
  keluargaId: z.string().trim().min(1, "Pilih KK terlebih dahulu."),
  jenisDomisili: z.enum(["TETAP", "SEMENTARA"]),
  mulai: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal mulai tidak valid."),
  catatan: optionalText(300),
});

export const createRumahSchema = z.object({
  orgUnitId: z.string().trim().optional(),
  kode: z
    .string()
    .trim()
    .max(40, "Kode rumah maksimal 40 karakter.")
    .optional()
    .transform((value) =>
      value && value.length > 0 ? value.toUpperCase() : null
    ),
  jalan: z
    .string()
    .trim()
    .min(2, "Nama Jalan atau Gang wajib diisi minimal 2 karakter.")
    .max(120, "Nama Jalan atau Gang maksimal 120 karakter."),
  nomor: optionalText(30),
  pemilikNama: optionalText(120),
  pemilikKontak: optionalText(40),
  catatan: optionalText(500),
  hunianAwal: z.array(initialHunianItemSchema).default([]),
});

export const updateRumahSchema = z.object({
  kode: z
    .string()
    .trim()
    .max(40, "Kode rumah maksimal 40 karakter.")
    .optional()
    .transform((value) =>
      value && value.length > 0 ? value.toUpperCase() : null
    ),
  jalan: z
    .string()
    .trim()
    .min(2, "Nama Jalan atau Gang wajib diisi minimal 2 karakter.")
    .max(120, "Nama Jalan atau Gang maksimal 120 karakter."),
  nomor: optionalText(30),
  pemilikNama: optionalText(120),
  pemilikKontak: optionalText(40),
  catatan: optionalText(500),
});

export type CreateRumahInput = z.infer<typeof createRumahSchema>;
export type UpdateRumahInput = z.infer<typeof updateRumahSchema>;
export type InitialHunianItemInput = z.infer<typeof initialHunianItemSchema>;
