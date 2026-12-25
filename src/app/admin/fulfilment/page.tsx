import { AdminFulfilment } from "@/features/admin/admin-v2";
import { AdminPayouts } from "@/features/admin/admin-payouts";
import { COMMONPLACE_FULFILMENT } from "@/config/fulfilment";

export const metadata = { title: COMMONPLACE_FULFILMENT ? "Fulfilment" : "Payouts & proof" };

/** MVP: payouts to creators + proof review. The vendor fulfilment console returns when the flag is on. */
export default function Page() {
  return COMMONPLACE_FULFILMENT ? <AdminFulfilment /> : <AdminPayouts />;
}
