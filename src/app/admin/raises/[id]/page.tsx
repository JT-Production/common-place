import { notFound } from "next/navigation";
import { raisesService } from "@/services/raises.service";
import { users } from "@/mocks/users";
import { reports } from "@/mocks/admin";
import { BACKEND } from "@/config/backend";
import { getRaiseByIdServer, getServerSupabase } from "@/lib/backend/raises-server";
import { fetchRaiseAudit } from "@/lib/backend/raises";
import { RaiseReviewView } from "@/features/admin/raise-review-view";
import { RaiseReviewClient } from "@/features/admin/raise-review-client";

export const metadata = { title: "Raise review" };

export default async function RaiseReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const today = new Date().toISOString().slice(0, 10);
  if (!BACKEND) {
    const raise = await raisesService.getById(id);
    if (!raise) notFound();
    const owner = users.find((u) => u.creatorId === raise.creatorId);
    const related = reports.filter((r) => r.targetId === raise.id);
    return <RaiseReviewView raise={raise} audit={[]} owner={owner} related={related} today={today} />;
  }
  // Real-DB mode: admins can read every Raise and its private evidence through RLS.
  const sb = await getServerSupabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  // No session cookie reached the server (see ClientAdminGate): load the Raise in the browser instead.
  if (!user) return <RaiseReviewClient id={id} />;
  const raise = await getRaiseByIdServer(id);
  if (!raise) notFound();
  const audit = await fetchRaiseAudit(sb, raise.id);
  return <RaiseReviewView raise={raise} audit={audit} related={[]} today={today} />;
}
