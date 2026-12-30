import { AdminUsersTable } from "@/features/admin/admin-tables";
import { LiveVerificationQueue } from "@/features/admin/admin-verification-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Verification" };
export default function Page() {
  return BACKEND ? <LiveVerificationQueue /> : <AdminUsersTable verificationOnly />;
}
