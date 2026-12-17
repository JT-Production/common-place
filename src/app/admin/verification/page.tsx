import { AdminUsersTable } from "@/features/admin/admin-tables";
export const metadata = { title: "Verification" };
export default function Page() {
  return <AdminUsersTable verificationOnly />;
}
