import { AppShell } from "@/components/layouts/app-shell";
import { DEMO_MODE } from "@/config/demo";
import { requireAdmin } from "@/lib/supabase/admin-guard";

export const metadata = {
  title: { default: "Admin", template: "%s · Admin · Commonplace" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Production: only real admins (checked on the server). Demo: the client-side persona gate in AppShell.
  if (!DEMO_MODE) await requireAdmin();
  return <AppShell variant="admin">{children}</AppShell>;
}
