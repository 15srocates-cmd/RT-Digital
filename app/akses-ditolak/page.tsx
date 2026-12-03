import type { Metadata } from "next";
import { logoutAction } from "@/app/actions/auth";

export const metadata: Metadata = {
  title: "Akses Ditolak",
};

export default function AccessDeniedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
          <span className="text-lg font-bold" aria-hidden="true">
            !
          </span>
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Akses Belum Tersedia
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Akun Anda belum memiliki peran aktif pada unit RT atau tidak memiliki
          izin untuk membuka halaman ini. Hubungi Ketua RT atau Super Admin.
        </p>

        <form action={logoutAction} className="mt-6">
          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Keluar dari Akun
          </button>
        </form>
      </div>
    </main>
  );
}
