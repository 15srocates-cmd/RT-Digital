import { z } from "zod";

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Masukkan email atau nomor HP.")
    .max(120, "Email atau nomor HP terlalu panjang."),
  password: z
    .string()
    .min(1, "Masukkan kata sandi.")
    .max(128, "Kata sandi terlalu panjang."),
});

export type LoginInput = z.infer<typeof loginSchema>;
