/**
 * Utilitas privasi untuk menyamarkan NIK dan nomor KK pada daftar dan AuditLog.
 * Jangan pernah menulis NIK lengkap ke log, pesan error, atau URL.
 */

export function maskNik(nik: string | null | undefined): string {
  if (!nik) {
    return "Belum diisi";
  }
  const clean = nik.replace(/\D/g, "");
  if (clean.length <= 8) {
    return "*".repeat(Math.max(4, clean.length));
  }
  const prefix = clean.slice(0, 4);
  const suffix = clean.slice(-4);
  return `${prefix}${"*".repeat(clean.length - 8)}${suffix}`;
}

export function maskNoKK(noKK: string | null | undefined): string {
  if (!noKK) {
    return "Belum diisi";
  }
  const clean = noKK.replace(/\D/g, "");
  if (clean.length <= 8) {
    return clean;
  }
  const prefix = clean.slice(0, 4);
  const suffix = clean.slice(-4);
  return `${prefix}${"*".repeat(clean.length - 8)}${suffix}`;
}

const SENSITIVE_KEYS = new Set(["nik", "nokk", "no_kk", "password", "passwordhash"]);

export function sanitizeAuditData<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditData(item)) as unknown as T;
  }

  if (value instanceof Date) {
    return value.toISOString() as unknown as T;
  }

  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(
      value as Record<string, unknown>
    )) {
      const normalized = key.toLowerCase();
      if (normalized === "nik") {
        result[key] = typeof entry === "string" ? maskNik(entry) : entry;
      } else if (normalized === "nokk" || normalized === "no_kk") {
        result[key] = typeof entry === "string" ? maskNoKK(entry) : entry;
      } else if (SENSITIVE_KEYS.has(normalized)) {
        result[key] = "[REDACTED]";
      } else {
        result[key] = sanitizeAuditData(entry);
      }
    }
    return result as T;
  }

  return value;
}
