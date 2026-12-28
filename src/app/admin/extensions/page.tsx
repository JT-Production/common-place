import { AdminExtensions } from "@/features/admin/admin-v2";
import { LiveAdminExtensions } from "@/features/admin/admin-raises-live";
import { BACKEND } from "@/config/backend";

export const metadata = { title: "Extensions" };

export default function Page() {
  return BACKEND ? <LiveAdminExtensions /> : <AdminExtensions />;
}
