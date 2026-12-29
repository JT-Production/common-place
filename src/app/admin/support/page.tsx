import { AdminSupportTable } from "@/features/admin/admin-tables";
import { LiveSupportTable } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Support" };
export default function Page() {
  return BACKEND ? <LiveSupportTable /> : <AdminSupportTable />;
}
