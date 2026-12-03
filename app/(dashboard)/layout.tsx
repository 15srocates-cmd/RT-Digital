import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/lib/auth/constants";
import { getNavItemsForUser, requireActiveRole } from "@/lib/auth/rbac";

async function AuthenticatedDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireActiveRole();
  const navItems = getNavItemsForUser(user);
  const roleLabels = Array.from(
    new Set(user.roles.map((item) => ROLE_LABELS[item.role]))
  );

  const orgLabel = user.primaryOrgUnit?.nama ?? "RT Digital";
  const orgSubLabel =
    user.primaryOrgUnit?.alamat ?? user.primaryOrgUnit?.path ?? "";

  return (
    <DashboardShell
      userName={user.nama}
      roleLabels={roleLabels}
      orgLabel={orgLabel}
      orgSubLabel={orgSubLabel}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}

function DashboardLayoutFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <p className="text-sm text-slate-600">Memuat ruang kerja RT Digital...</p>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardLayoutFallback />}>
      <AuthenticatedDashboardLayout>{children}</AuthenticatedDashboardLayout>
    </Suspense>
  );
}
