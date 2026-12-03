import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Masuk",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 text-lg font-bold text-white shadow-sm">
            RT
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            RT Digital
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Masuk dengan akun pengurus atau warga untuk mengakses layanan RT
            Digital.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <LoginForm />
        </div>

        <p className="text-center text-xs text-slate-500">
          Akun pengurus dan warga dikelola oleh RT setempat. Hubungi pengurus
          RT jika Anda belum memiliki akun.
        </p>
      </div>
    </main>
  );
}
