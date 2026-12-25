import { AdminVendors } from "@/features/admin/admin-v2";
import { DemoBanner } from "@/components/shared/demo-banner";
import { COMMONPLACE_FULFILMENT } from "@/config/fulfilment";

export const metadata = { title: "Vendors" };

export default function Page() {
  return (
    <div className="space-y-4">
      {!COMMONPLACE_FULFILMENT && (
        <DemoBanner>
          Vendor fulfilment is switched off for the MVP — creators are paid out and post proof instead. This page is
          kept for when it returns.
        </DemoBanner>
      )}
      <AdminVendors />
    </div>
  );
}
