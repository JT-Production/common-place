import { AppShell } from "@/components/layouts/app-shell";
import { DEMO_MODE } from "@/config/demo";
import { isServerAdmin } from "@/lib/supabase/admin-guard";
import { AdminAccess } from "@/features/admin/admin-access";

export const metadata = {
  title: { default: "Admin", template: "%s · Admin · Commonplace" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Demo: the client-side persona gate in AppShell.
  if (DEMO_MODE) return <AppShell variant="admin">{children}</AppShell>;
  // Real accounts: verified admins go straight in; everyone else gets the separate admin sign-in page.
  if (await isServerAdmin()) return <AppShell variant="admin">{children}</AppShell>;
  return <AdminAccess>{children}</AdminAccess>;
}
