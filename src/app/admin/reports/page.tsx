import { AdminReportsTable } from "@/features/admin/admin-tables";
import { LiveReportsTable } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Reports" };
export default function Page() {
  return BACKEND ? <LiveReportsTable /> : <AdminReportsTable />;
}
