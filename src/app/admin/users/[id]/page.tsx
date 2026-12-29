import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill, RaiseStatusBadge } from "@/components/shared/status-badge";
import { UserModerationActions } from "@/features/admin/admin-tables";
import { users } from "@/mocks/users";
import { raises } from "@/mocks/raises";
import { reports } from "@/mocks/admin";
import { formatDate, formatMoney } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";
import { LiveUserDetail } from "@/features/admin/admin-live";

export const metadata = { title: "User" };

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (BACKEND) return <LiveUserDetail id={id} />;
  const u = users.find((x) => x.id === id);
  if (!u) notFound();
  const theirRaises = raises.filter((r) => r.creatorId === u.creatorId);
  const theirReports = reports.filter((r) => r.targetId === u.id);
  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Users
      </Link>
      <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar src={u.avatar} name={u.name} className="size-20" />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold">{u.name}</h1>
          <p className="text-sm text-muted-foreground">
            @{u.username} · {u.email} · {u.country} · joined {formatDate(u.joinedAt)}
          </p>
          <div className="mt-3 flex gap-2">
            <StatusPill value={u.verification} />
            {u.creatorId && <StatusPill value="creator" />}
          </div>
        </div>
        <UserModerationActions id={u.id} name={u.name} status={u.status} />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Raises ({theirRaises.length})</h2>
          {theirRaises.length === 0 ? (
            <p className="text-sm text-muted-foreground">No Raises.</p>
          ) : (
            <ul className="divide-y">
              {theirRaises.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/admin/raises/${r.id}`}
                    className="flex items-center gap-3 py-2.5 text-sm hover:opacity-80"
                  >
                    <span className="min-w-0 flex-1 truncate">{r.title}</span>
                    <span className="text-muted-foreground tabular">{formatMoney(r.raised, r.currency)}</span>
                    <RaiseStatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Reports against this user ({theirReports.length})</h2>
          {theirReports.length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="divide-y">
              {theirReports.map((r) => (
                <li key={r.id} className="py-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{r.reason}</span>
                    <StatusPill value={r.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">{r.details}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
