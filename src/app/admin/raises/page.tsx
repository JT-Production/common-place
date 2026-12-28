import { AdminRaisesTable } from "@/features/admin/admin-tables";
import { LiveAdminRaisesTable } from "@/features/admin/admin-raises-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Raises" };
export default function Page() {
  return BACKEND ? <LiveAdminRaisesTable /> : <AdminRaisesTable />;
}
