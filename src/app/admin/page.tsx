import { AdminOverview } from "@/features/admin/admin-overview";
import { LiveAdminOverview } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Overview" };
export default function AdminPage() {
  return BACKEND ? <LiveAdminOverview /> : <AdminOverview />;
}
