import { AdminInstitutions } from "@/features/admin/admin-v2";
import { LiveAdminInstitutions } from "@/features/admin/admin-orgs-live";
import { BACKEND } from "@/config/backend";

export const metadata = { title: "Institutions" };

export default function Page() {
  return BACKEND ? <LiveAdminInstitutions /> : <AdminInstitutions />;
}
