import { AdminAuditLog } from "@/features/admin/admin-tables";
export const metadata = { title: "Audit log" };
export default function Page() {
  return <AdminAuditLog />;
}
