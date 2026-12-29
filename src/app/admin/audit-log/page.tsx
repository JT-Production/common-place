import { AdminAuditLog } from "@/features/admin/admin-tables";
import { LiveAuditLog } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Audit log" };
export default function Page() {
  return BACKEND ? <LiveAuditLog /> : <AdminAuditLog />;
}
