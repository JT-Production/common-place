import { AppShell } from "@/components/layouts/app-shell";
import { DEMO_MODE } from "@/config/demo";
import { requireAdmin } from "@/lib/supabase/admin-guard";
import { ClientAdminGate } from "@/features/admin/client-admin-gate";

export const metadata = {
  title: { default: "Admin", template: "%s · Admin · Commonplace" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Demo: the client-side persona gate in AppShell.
  if (DEMO_MODE) return <AppShell variant="admin">{children}</AppShell>;
  // Real accounts: verified on the server when the session cookie arrives, otherwise in the browser.
  const admin = await requireAdmin();
  return <AppShell variant="admin">{admin ? children : <ClientAdminGate>{children}</ClientAdminGate>}</AppShell>;
}
