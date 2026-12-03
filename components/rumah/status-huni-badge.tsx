import type { StatusHuni } from "@prisma/client";
import { STATUS_HUNI_LABELS } from "@/lib/validation/rumah";

const STATUS_STYLES: Record<StatusHuni, string> = {
  TETAP: "border-emerald-200 bg-emerald-50 text-emerald-800",
  SEMENTARA: "border-sky-200 bg-sky-50 text-sky-800",
  CAMPURAN: "border-violet-200 bg-violet-50 text-violet-800",
  KOSONG: "border-slate-200 bg-slate-100 text-slate-700",
};

const STATUS_PREFIX: Record<StatusHuni, string> = {
  TETAP: "●",
  SEMENTARA: "◐",
  CAMPURAN: "◈",
  KOSONG: "○",
};

export function StatusHuniBadge({ status }: { status: StatusHuni }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      <span aria-hidden="true">{STATUS_PREFIX[status]}</span>
      <span>{STATUS_HUNI_LABELS[status]}</span>
    </span>
  );
}
