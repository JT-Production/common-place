import { AdminDisputesTable } from "@/features/admin/admin-tables";
import { NotLiveYet } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Disputes" };
export default function Page() {
  return BACKEND ? (
    <NotLiveYet title="Disputes" description="Payment disputes raised by contributors." phase="payments (Phase 4)" />
  ) : (
    <AdminDisputesTable />
  );
}
