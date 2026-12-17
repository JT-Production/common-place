"use client";
/**
 * Admin screens added for the v2 direction (Development Proposal §6–§7):
 * fulfilment & vendor assignment, deadline extensions, vendors, institutions,
 * opportunities oversight and refunds. All actions are in-memory simulations
 * that write to the session audit log (stores/admin-store.ts).
 */
import Link from "next/link";
import { useState } from "react";
import { Check, ExternalLink, PackageCheck, Plus, Truck, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/headers";
import { StatusPill, RaiseStatusBadge } from "@/components/shared/status-badge";
import { DemoBanner } from "@/components/shared/demo-banner";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { raises } from "@/mocks/raises";
import { getCreator } from "@/mocks/creators";
import { vendors as seededVendors } from "@/mocks/vendors";
import { institutions, orgKindLabels } from "@/mocks/institutions";
import { opportunities, opportunityTypeLabels } from "@/mocks/opportunities";
import { platformTransactions } from "@/mocks/contributions";
import { useAdmin } from "@/stores/admin-store";
import { fulfilmentLabels, refundRules } from "@/config/fulfilment";
import { formatDate, formatMoney, formatNumber, percent } from "@/lib/formatters";
import type { FulfilmentStage, Vendor } from "@/types";

const next: Partial<Record<FulfilmentStage, { to: FulfilmentStage; label: string; Icon: typeof Truck }>> = {
  procurement: { to: "in_delivery", label: "Mark dispatched", Icon: Truck },
  in_delivery: { to: "delivered", label: "Mark delivered", Icon: PackageCheck },
  delivered: { to: "fulfilled", label: "Record recipient confirmation", Icon: Check },
};

function useVendors() {
  const { localVendors, overrides } = useAdmin();
  return [...seededVendors, ...localVendors].map((v) => ({
    ...v,
    status: (overrides[`vendor:${v.id}`] as Vendor["status"]) ?? v.status,
    verification: (overrides[`vendorver:${v.id}`] as Vendor["verification"]) ?? v.verification,
  }));
}

/* ───────────── Fulfilment ───────────── */

export function AdminFulfilment() {
  const { overrides, assignments, act } = useAdmin();
  const allVendors = useVendors();
  const rows = raises
    .filter((r) => r.fulfilment && !["refunding", "refunded"].includes(r.fulfilment.stage))
    .map((r) => {
      const stage = (overrides[`ful:${r.id}`] as FulfilmentStage) ?? r.fulfilment!.stage;
      const vendorId = assignments[r.id] ?? r.fulfilment!.vendorId;
      return { ...r, stage, vendor: allVendors.find((v) => v.id === vendorId), creator: getCreator(r.creatorId)! };
    });
  const counts = (s: FulfilmentStage) => rows.filter((r) => r.stage === s).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fulfilment"
        description="Funded Raises are fulfilled by Commonplace: we assign a verified vendor, pay them directly, and track delivery until the recipient confirms. Recipients never receive the funds."
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["vendor_assignment", "procurement", "in_delivery", "fulfilled"] as FulfilmentStage[]).map((s) => (
          <div key={s} className="rounded-2xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{fulfilmentLabels[s]}</p>
            <p className="mt-1 text-2xl font-semibold tabular">{counts(s)}</p>
          </div>
        ))}
      </div>
      <DataTable
        rows={rows}
        searchKeys={(r) => `${r.title} ${r.creator.name} ${r.vendor?.name ?? ""}`}
        filters={{
          label: "Stage",
          get: (r) => r.stage,
          options: (
            ["vendor_assignment", "procurement", "in_delivery", "delivered", "fulfilled"] as FulfilmentStage[]
          ).map((s) => ({
            label: fulfilmentLabels[s],
            value: s,
          })),
        }}
        mobileTitle={(r) => <span className="font-medium">{r.title}</span>}
        columns={[
          {
            key: "raise",
            header: "Raise",
            hideOnMobile: true,
            cell: (r) => (
              <Link href={`/admin/raises/${r.id}`} className="block max-w-[260px] min-w-0 hover:underline">
                <span className="block truncate font-medium">{r.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.creator.name}</span>
              </Link>
            ),
          },
          {
            key: "need",
            header: "Need (captured at approval)",
            cell: (r) => (
              <span className="line-clamp-2 max-w-[280px] text-xs text-muted-foreground" title={r.need.substitutions}>
                {r.need.summary}
              </span>
            ),
          },
          {
            key: "amount",
            header: "Collected",
            cell: (r) => <span className="tabular">{formatMoney(r.raised, r.currency)}</span>,
            sortValue: (r) => r.raised,
          },
          {
            key: "vendor",
            header: "Vendor",
            cell: (r) => r.vendor?.name ?? <span className="text-muted-foreground">—</span>,
          },
          { key: "stage", header: "Stage", cell: (r) => <StatusPill value={r.stage} /> },
          {
            key: "act",
            header: "",
            cell: (r) => {
              if (r.stage === "vendor_assignment" || (!r.vendor && r.stage !== "fulfilled"))
                return (
                  <AssignVendorDialog raiseId={r.id} raiseTitle={r.title} vendors={allVendors} location={r.location} />
                );
              const n = next[r.stage];
              if (!n) return null;
              return (
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      act(`ful:${r.id}`, n.to, `Fulfilment: ${fulfilmentLabels[n.to]}`, r.title);
                      toast(`${fulfilmentLabels[n.to]} (simulated) — contributors notified`);
                    }}
                  >
                    <n.Icon /> {n.label}
                  </Button>
                  {r.stage !== "delivered" && (
                    <ConfirmDialog
                      requireReason
                      destructive
                      title="Fulfilment impossible?"
                      description="Starts refunds to contributors (WDP §4.2). The reason is shared with the recipient and contributors."
                      confirmLabel="Start refunds"
                      trigger={
                        <Button size="icon-sm" variant="ghost" aria-label="Start refunds">
                          <Undo2 />
                        </Button>
                      }
                      onConfirm={(reason) => {
                        act(`ful:${r.id}`, "refunding", "Fulfilment impossible — refunds started", r.title, reason);
                        toast("Refunds started (simulated)");
                      }}
                    />
                  )}
                </div>
              );
            },
          },
        ]}
      />
    </div>
  );
}

function AssignVendorDialog({
  raiseId,
  raiseTitle,
  vendors,
  location,
}: {
  raiseId: string;
  raiseTitle: string;
  vendors: Vendor[];
  location: string;
}) {
  const assign = useAdmin((s) => s.assignVendor);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState("");
  const eligible = vendors.filter((v) => v.verification === "verified" && v.status === "active");
  const country = location.split(",").pop()?.trim() ?? "";
  const sorted = [...eligible].sort(
    (a, b) =>
      Number(b.coverage.includes(country)) - Number(a.coverage.includes(country)) || b.onTimeRate - a.onTimeRate,
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="lime">
          Assign vendor
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Assign a vendor"
        description={`${raiseTitle}. Only verified, active vendors are listed; those covering ${country || "the location"} first.`}
      >
        <fieldset className="space-y-2">
          <legend className="sr-only">Vendor</legend>
          {sorted.map((v) => (
            <label
              key={v.id}
              className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm has-[:checked]:border-foreground has-[:checked]:bg-secondary"
            >
              <input
                type="radio"
                name="vendor"
                value={v.id}
                checked={choice === v.id}
                onChange={() => setChoice(v.id)}
                className="accent-[var(--foreground)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{v.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {v.categories.join(", ")} · covers {v.coverage.join(", ")}
                </span>
              </span>
              <span className="text-right text-xs tabular">
                {Math.round(v.onTimeRate * 100)}% on time
                {v.coverage.includes(country) && <span className="block text-success">Covers area</span>}
              </span>
            </label>
          ))}
        </fieldset>
        <p className="mt-3 text-xs text-muted-foreground">
          Assigning marks the order as placed and paid by Commonplace (simulated — no payment occurs).
        </p>
        <Button
          className="mt-4 w-full"
          disabled={!choice}
          onClick={() => {
            const v = sorted.find((x) => x.id === choice)!;
            assign(raiseId, v.id, raiseTitle, v.name);
            toast.success(`${v.name} assigned (simulated)`);
            setOpen(false);
          }}
        >
          Assign & place order
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Extensions ───────────── */

export function AdminExtensions() {
  const { overrides, act } = useAdmin();
  const rows = raises
    .filter((r) => r.extensionRequest)
    .map((r) => ({
      ...r,
      creator: getCreator(r.creatorId)!,
      ext: { ...r.extensionRequest!, status: overrides[`ext:${r.id}`] ?? r.extensionRequest!.status },
    }));
  return (
    <div className="space-y-6">
      <PageHeader
        title="Deadline extensions"
        description="Recipients set their own deadline; extending it needs platform approval and must be communicated to contributors (WDP §4.2)."
      />
      <DataTable
        rows={rows}
        empty="No extension requests"
        mobileTitle={(r) => <span className="font-medium">{r.title}</span>}
        columns={[
          {
            key: "raise",
            header: "Raise",
            hideOnMobile: true,
            cell: (r) => (
              <Link href={`/admin/raises/${r.id}`} className="block max-w-[240px] truncate font-medium hover:underline">
                {r.title}
              </Link>
            ),
          },
          {
            key: "progress",
            header: "Progress",
            cell: (r) => (
              <span className="tabular">
                {percent(r.raised, r.goal)}%{" "}
                <span className="text-muted-foreground">of {formatMoney(r.goal, r.currency)}</span>
              </span>
            ),
          },
          {
            key: "dates",
            header: "Deadline",
            cell: (r) => (
              <span className="text-xs">
                {formatDate(r.deadline, "d MMM")} →{" "}
                <span className="font-medium">{formatDate(r.ext.newDeadline, "d MMM yyyy")}</span>
              </span>
            ),
          },
          {
            key: "reason",
            header: "Reason",
            cell: (r) => <span className="line-clamp-2 max-w-[260px] text-xs">{r.ext.reason}</span>,
          },
          { key: "status", header: "Status", cell: (r) => <StatusPill value={r.ext.status} /> },
          {
            key: "act",
            header: "",
            cell: (r) =>
              r.ext.status === "pending" ? (
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      act(`ext:${r.id}`, "approved", `Approved extension to ${formatDate(r.ext.newDeadline)}`, r.title);
                      toast.success("Extension approved — contributors notified (simulated)");
                    }}
                  >
                    Approve
                  </Button>
                  <ConfirmDialog
                    requireReason
                    title="Decline extension?"
                    description="The original deadline stands. If a fixed target is missed, contributions are refunded."
                    confirmLabel="Decline"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Decline
                      </Button>
                    }
                    onConfirm={(reason) => {
                      act(`ext:${r.id}`, "declined", "Declined extension", r.title, reason);
                      toast("Extension declined (simulated)");
                    }}
                  />
                </div>
              ) : null,
          },
        ]}
      />
    </div>
  );
}

/* ───────────── Vendors ───────────── */

export function AdminVendors() {
  const { act, addVendor } = useAdmin();
  const rows = useVendors();
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendors"
        description="Partner suppliers Commonplace pays directly to fulfil funded Raises. Register, verify and monitor performance."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="lime">
                <Plus /> Register vendor
              </Button>
            </DialogTrigger>
            <DialogContent
              title="Register vendor"
              description="New vendors start as pending verification and can't be assigned until verified."
            >
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const name = String(f.get("name") ?? "").trim();
                  if (name.length < 2) return toast.error("Enter the vendor's name");
                  addVendor({
                    id: `lv-${Date.now().toString(36)}`,
                    name,
                    categories: String(f.get("categories") ?? "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                    location: String(f.get("location") ?? ""),
                    coverage: String(f.get("coverage") ?? "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                    verification: "pending",
                    status: "paused",
                    orders: 0,
                    onTimeRate: 0,
                    disputeRate: 0,
                    joinedAt: new Date().toISOString().slice(0, 10),
                  });
                  toast.success("Vendor registered (simulated)");
                  setOpen(false);
                }}
              >
                {[
                  ["name", "Business name"],
                  ["categories", "Categories (comma separated)"],
                  ["location", "Location"],
                  ["coverage", "Delivery coverage (countries, comma separated)"],
                ].map(([n, l]) => (
                  <label key={n} className="block space-y-1.5 text-sm">
                    <span className="font-medium">{l}</span>
                    <Input name={n} required={n === "name"} />
                  </label>
                ))}
                <Button type="submit" className="w-full">
                  Register
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />
      <DataTable
        rows={rows}
        searchKeys={(v) => `${v.name} ${v.categories.join(" ")} ${v.coverage.join(" ")}`}
        filters={{
          label: "Verification",
          get: (v) => v.verification,
          options: [
            { label: "Verified", value: "verified" },
            { label: "Pending", value: "pending" },
          ],
        }}
        mobileTitle={(v) => <span className="font-medium">{v.name}</span>}
        columns={[
          {
            key: "name",
            header: "Vendor",
            hideOnMobile: true,
            cell: (v) => (
              <span className="block min-w-0">
                <span className="block font-medium">{v.name}</span>
                <span className="block text-xs text-muted-foreground">{v.categories.join(", ")}</span>
              </span>
            ),
            sortValue: (v) => v.name,
          },
          {
            key: "cov",
            header: "Coverage",
            cell: (v) => <span className="text-xs">{v.coverage.join(", ") || "—"}</span>,
          },
          {
            key: "orders",
            header: "Orders",
            cell: (v) => <span className="tabular">{v.orders}</span>,
            sortValue: (v) => v.orders,
          },
          {
            key: "perf",
            header: "On time · disputes",
            cell: (v) =>
              v.orders ? (
                <span className="tabular">
                  {Math.round(v.onTimeRate * 100)}% · {Math.round(v.disputeRate * 100)}%
                </span>
              ) : (
                <span className="text-muted-foreground">No orders yet</span>
              ),
            sortValue: (v) => v.onTimeRate,
          },
          {
            key: "status",
            header: "Status",
            cell: (v) => (
              <span className="flex flex-wrap gap-1">
                <StatusPill value={v.verification} /> <StatusPill value={v.status} />
              </span>
            ),
          },
          {
            key: "act",
            header: "",
            cell: (v) =>
              v.verification === "pending" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    act(`vendorver:${v.id}`, "verified", "Verified vendor", v.name);
                    act(`vendor:${v.id}`, "active", "Activated vendor", v.name);
                    toast.success("Vendor verified (simulated)");
                  }}
                >
                  Verify
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const to = v.status === "active" ? "paused" : "active";
                    act(`vendor:${v.id}`, to, to === "paused" ? "Paused vendor" : "Resumed vendor", v.name);
                    toast(`Vendor ${to} (simulated)`);
                  }}
                >
                  {v.status === "active" ? "Pause" : "Resume"}
                </Button>
              ),
          },
        ]}
      />
    </div>
  );
}

/* ───────────── Institutions ───────────── */

export function AdminInstitutions() {
  const { overrides, act } = useAdmin();
  const rows = institutions.map((o) => ({
    ...o,
    verification: (overrides[`org:${o.id}`] as typeof o.verification) ?? o.verification,
  }));
  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutions"
        description="Verify organisations before they can publish grants, sponsorships and other opportunities."
      />
      <DataTable
        rows={rows}
        searchKeys={(o) => `${o.name} ${o.industry} ${o.location}`}
        filters={{
          label: "Verification",
          get: (o) => o.verification,
          options: [
            { label: "Verified", value: "verified" },
            { label: "Pending", value: "pending" },
            { label: "Unverified", value: "unverified" },
          ],
        }}
        mobileTitle={(o) => <span className="font-medium">{o.name}</span>}
        columns={[
          {
            key: "name",
            header: "Organisation",
            hideOnMobile: true,
            cell: (o) => (
              <span className="flex min-w-0 items-center gap-2">
                <AuthorAvatar author={{ type: "org", name: o.name, avatar: o.logo }} className="size-7 text-[10px]" />
                <span className="truncate font-medium">{o.name}</span>
              </span>
            ),
            sortValue: (o) => o.name,
          },
          { key: "kind", header: "Type", cell: (o) => orgKindLabels[o.kind] },
          {
            key: "loc",
            header: "Location",
            cell: (o) => <span className="text-muted-foreground">{o.location}</span>,
            hideOnMobile: true,
          },
          {
            key: "opps",
            header: "Opportunities",
            cell: (o) => <span className="tabular">{opportunities.filter((x) => x.orgId === o.id).length}</span>,
          },
          {
            key: "joined",
            header: "Joined",
            cell: (o) => formatDate(o.joinedAt, "d MMM yyyy"),
            sortValue: (o) => o.joinedAt,
          },
          { key: "ver", header: "Verification", cell: (o) => <StatusPill value={o.verification} /> },
          {
            key: "act",
            header: "",
            cell: (o) =>
              o.verification !== "verified" ? (
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      act(`org:${o.id}`, "verified", "Verified institution", o.name);
                      toast.success(`${o.name} verified — can now publish (simulated)`);
                    }}
                  >
                    Verify
                  </Button>
                  <ConfirmDialog
                    requireReason
                    title="Request more information?"
                    description="The organisation is told what's missing. They stay unable to publish."
                    confirmLabel="Send request"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Request info
                      </Button>
                    }
                    onConfirm={(r) => {
                      act(`org:${o.id}`, "pending", "Requested institution documents", o.name, r);
                      toast("Request sent (simulated)");
                    }}
                  />
                </div>
              ) : (
                <Button asChild size="icon-sm" variant="ghost" aria-label={`Open ${o.name}`}>
                  <Link href={`/org/${o.slug}`}>
                    <ExternalLink />
                  </Link>
                </Button>
              ),
          },
        ]}
      />
    </div>
  );
}

/* ───────────── Opportunities ───────────── */

export function AdminOpportunities({ embedded = false }: { embedded?: boolean }) {
  const { overrides, act } = useAdmin();
  const rows = opportunities.map((o) => ({
    ...o,
    org: institutions.find((i) => i.id === o.orgId)!,
    status: (overrides[`opp:${o.id}`] as typeof o.status) ?? o.status,
  }));
  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          title="Opportunities"
          description="Oversee grants, sponsorships and programmes posted by institutions. Unpublish anything that breaks the guidelines."
        />
      )}
      <DataTable
        rows={rows}
        searchKeys={(o) => `${o.title} ${o.org.name}`}
        filters={{
          label: "Status",
          get: (o) => o.status,
          options: ["open", "closed", "draft", "unpublished"].map((s) => ({
            label: s[0].toUpperCase() + s.slice(1),
            value: s,
          })),
        }}
        mobileTitle={(o) => <span className="font-medium">{o.title}</span>}
        columns={[
          {
            key: "title",
            header: "Opportunity",
            hideOnMobile: true,
            cell: (o) => (
              <span className="block max-w-[260px] min-w-0">
                <span className="block truncate font-medium">{o.title}</span>
                <span className="block text-xs text-muted-foreground">{opportunityTypeLabels[o.type]}</span>
              </span>
            ),
          },
          { key: "org", header: "Organisation", cell: (o) => o.org.name },
          {
            key: "apps",
            header: "Applicants",
            cell: (o) => <span className="tabular">{formatNumber(o.applicants)}</span>,
            sortValue: (o) => o.applicants,
          },
          {
            key: "closes",
            header: "Closes",
            cell: (o) => formatDate(o.closesAt, "d MMM yyyy"),
            sortValue: (o) => o.closesAt,
          },
          { key: "status", header: "Status", cell: (o) => <StatusPill value={o.status} /> },
          {
            key: "act",
            header: "",
            cell: (o) =>
              o.status === "open" ? (
                <ConfirmDialog
                  requireReason
                  destructive
                  title="Unpublish this opportunity?"
                  description="It's hidden from Discover and applicants are notified. The reason is shared with the organisation."
                  confirmLabel="Unpublish"
                  trigger={
                    <Button size="sm" variant="ghost">
                      Unpublish
                    </Button>
                  }
                  onConfirm={(r) => {
                    act(`opp:${o.id}`, "unpublished", "Unpublished opportunity", o.title, r);
                    toast("Unpublished (simulated)");
                  }}
                />
              ) : null,
          },
        ]}
      />
    </div>
  );
}

/* ───────────── Refunds ───────────── */

export function AdminRefunds() {
  const { overrides, act } = useAdmin();
  const raiseRows = raises
    .filter((r) => {
      const stage = overrides[`ful:${r.id}`] ?? r.fulfilment?.stage;
      const status = overrides[r.id] ?? r.status;
      return status === "unsuccessful" || status === "cancelled" || stage === "refunding" || stage === "refunded";
    })
    .map((r) => {
      const status = overrides[r.id] ?? r.status;
      const stage = (overrides[`ful:${r.id}`] ?? r.fulfilment?.stage ?? "refunding") as FulfilmentStage;
      const reason =
        status === "unsuccessful"
          ? "Fixed target missed"
          : status === "cancelled"
            ? "Cancelled before procurement"
            : "Fulfilment impossible";
      return {
        ...r,
        creator: getCreator(r.creatorId)!,
        stage: stage === "refunded" ? "refunded" : "refunding",
        reason,
        status,
      };
    });
  const refundedTx = platformTransactions().filter((t) => t.status === "refunded");

  return (
    <div className="space-y-6">
      <PageHeader title="Refunds" description="Raise-level refunds and the individual contributions they cover." />
      <DemoBanner>
        No money moves in this demo. Refund processing time is an open policy decision and isn&apos;t promised to users.
      </DemoBanner>
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="font-sans text-sm font-semibold tracking-normal">When refunds apply</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {refundRules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
      <DataTable
        rows={raiseRows}
        empty="No refunds in progress"
        mobileTitle={(r) => <span className="font-medium">{r.title}</span>}
        columns={[
          {
            key: "raise",
            header: "Raise",
            hideOnMobile: true,
            cell: (r) => (
              <Link href={`/admin/raises/${r.id}`} className="flex min-w-0 items-center gap-2 hover:underline">
                <Avatar src={r.creator.avatar} name={r.creator.name} className="size-6" />
                <span className="max-w-[220px] truncate font-medium">{r.title}</span>
              </Link>
            ),
          },
          { key: "reason", header: "Reason", cell: (r) => r.reason },
          { key: "status", header: "Raise", cell: (r) => <RaiseStatusBadge status={r.status as never} /> },
          {
            key: "amount",
            header: "Amount",
            cell: (r) => (
              <span className="tabular">
                {formatMoney(r.raised, r.currency)} <span className="text-muted-foreground">· {r.contributors}</span>
              </span>
            ),
            sortValue: (r) => r.raised,
          },
          { key: "stage", header: "Refund", cell: (r) => <StatusPill value={r.stage} /> },
          {
            key: "act",
            header: "",
            cell: (r) =>
              r.stage === "refunding" ? (
                <ConfirmDialog
                  title="Mark all contributions refunded?"
                  description="Simulated — confirms the processor reported every refund as complete."
                  confirmLabel="Mark refunded"
                  trigger={
                    <Button size="sm" variant="outline">
                      Mark refunded
                    </Button>
                  }
                  onConfirm={() => {
                    act(`ful:${r.id}`, "refunded", "Refunds completed", r.title);
                    toast.success("Marked refunded (simulated)");
                  }}
                />
              ) : null,
          },
        ]}
      />
      <section className="space-y-3">
        <h2 className="font-sans text-base font-semibold tracking-normal">Refunded contributions (sample)</h2>
        <DataTable
          rows={refundedTx}
          pageSize={6}
          empty="No refunded contributions in the sample"
          mobileTitle={(t) => <span className="font-medium">{t.raiseTitle}</span>}
          columns={[
            {
              key: "raise",
              header: "Raise",
              hideOnMobile: true,
              cell: (t) => <span className="line-clamp-1 max-w-[260px]">{t.raiseTitle}</span>,
            },
            { key: "who", header: "Contributor", cell: (t) => (t.anonymous ? "Anonymous" : t.contributorName) },
            {
              key: "amt",
              header: "Amount",
              cell: (t) => <span className="tabular">{formatMoney(t.amount, t.currency)}</span>,
            },
            { key: "date", header: "Date", cell: (t) => formatDate(t.date, "d MMM yyyy") },
          ]}
        />
      </section>
    </div>
  );
}
