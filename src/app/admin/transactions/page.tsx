import { AdminTransactionsTable } from "@/features/admin/admin-tables";
export const metadata = { title: "Transactions" };
export default function Page() {
  return <AdminTransactionsTable />;
}
