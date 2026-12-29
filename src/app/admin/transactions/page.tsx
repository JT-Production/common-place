import { AdminTransactionsTable } from "@/features/admin/admin-tables";
import { NotLiveYet } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Transactions" };
export default function Page() {
  return BACKEND ? (
    <NotLiveYet title="Transactions" description="Contributions and payouts." phase="payments (Phase 4)" />
  ) : (
    <AdminTransactionsTable />
  );
}
