import { BACKEND } from "@/config/backend";
import { LiveStarsAdmin } from "@/features/admin/admin-stars-live";
import { EmptyState } from "@/components/shared/states";

export const metadata = { title: "Star Radar" };

export default function Page() {
  return BACKEND ? (
    <LiveStarsAdmin />
  ) : (
    <EmptyState title="Star Radar" description="Star settings need the real database (demo mode is on)." />
  );
}
