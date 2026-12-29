import { AdminFulfilment } from "@/features/admin/admin-v2";
import { AdminPayouts } from "@/features/admin/admin-payouts";
import { NotLiveYet } from "@/features/admin/admin-live";
import { COMMONPLACE_FULFILMENT } from "@/config/fulfilment";
import { BACKEND } from "@/config/backend";

export const metadata = { title: COMMONPLACE_FULFILMENT ? "Fulfilment" : "Payouts & proof" };

/** MVP: payouts to creators + proof review. The vendor fulfilment console returns when the flag is on. */
export default function Page() {
  if (BACKEND)
    return (
      <NotLiveYet
        title={COMMONPLACE_FULFILMENT ? "Fulfilment" : "Payouts & proof"}
        description="Payouts to creators of funded Raises, and the proof of purchase they post within 14 days."
        phase="payouts (Phase 5)"
      />
    );
  return COMMONPLACE_FULFILMENT ? <AdminFulfilment /> : <AdminPayouts />;
}
