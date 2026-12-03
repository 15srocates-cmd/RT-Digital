import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getSession } from "@/lib/auth/session";

async function RootRedirect(): Promise<ReactNode> {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }
  redirect("/login");
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
          <p className="text-sm text-slate-600">Memuat RT Digital...</p>
        </div>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
