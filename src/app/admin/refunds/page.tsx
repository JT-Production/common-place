import { AdminRefunds } from "@/features/admin/admin-v2";
import { NotLiveYet } from "@/features/admin/admin-live";
import { BACKEND } from "@/config/backend";

export const metadata = { title: "Refunds" };

export default function Page() {
  return BACKEND ? (
    <NotLiveYet
      title="Refunds"
      description="Refunds for cancelled or unsuccessful fixed-target Raises."
      phase="payments (Phase 4)"
    />
  ) : (
    <AdminRefunds />
  );
}
