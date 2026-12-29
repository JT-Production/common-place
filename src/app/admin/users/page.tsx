import { AdminUsersTable } from "@/features/admin/admin-tables";
import { LiveUsersTable } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Users" };
export default function Page() {
  return BACKEND ? <LiveUsersTable /> : <AdminUsersTable />;
}
