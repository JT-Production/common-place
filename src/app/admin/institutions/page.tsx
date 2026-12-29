import { AdminInstitutions } from "@/features/admin/admin-v2";
import { NotLiveYet } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";

export const metadata = { title: "Institutions" };

export default function Page() {
  return BACKEND ? (
    <NotLiveYet
      title="Institutions"
      description="Organisation accounts, verification and team members."
      phase="institution accounts (Phase 6)"
    />
  ) : (
    <AdminInstitutions />
  );
}
