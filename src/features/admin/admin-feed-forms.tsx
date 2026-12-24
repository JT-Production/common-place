"use client";
/**
 * Admin ingestion forms (Phase 1 MVP): add a permitted source, and add a listing by hand.
 * Manually added listings always land in the review queue as "pending" — same path as feed-worker listings.
 */
import { useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { FormField } from "@/components/shared/form-field";
import { EmptyState } from "@/components/shared/states";
import { opportunityCategories, regionOptions } from "@/config/opportunity-feed";
import { opportunityTypeLabels } from "@/mocks/opportunities";
import { categories } from "@/mocks/categories";
import { currencies } from "@/config/site";
import { useExternalState, useFeedActions } from "@/features/opportunities/use-feed";
import { useAdmin } from "@/stores/admin-store";
import { BACKEND } from "@/config/backend";
import { cn } from "@/lib/utils";
import type {
  CurrencyCode,
  ExternalListing,
  ExternalSource,
  OpportunityCategory,
  OpportunityType,
  Region,
} from "@/types";

const methods: { id: ExternalSource["method"]; label: string; hint: string }[] = [
  { id: "feed", label: "RSS / Atom feed", hint: "The source publishes a feed we may read." },
  { id: "api", label: "Official API", hint: "Listings come from the source's API under its terms." },
  { id: "partner", label: "Partnership", hint: "A signed or emailed agreement with the organisation." },
  { id: "manual", label: "Manual (with permission)", hint: "An admin copies listings in, with written permission." },
];

function isHttpUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-xs transition-colors",
              on ? "border-foreground bg-foreground text-background" : "hover:bg-secondary",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ───────────── Add source ───────────── */

export function AddSourceDialog() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    name: "",
    homepage: "",
    method: "feed" as ExternalSource["method"],
    feedUrl: "",
    basis: "",
    status: "probation" as ExternalSource["status"],
    checkEveryHours: 24,
    categories: [] as OpportunityCategory[],
    defaultType: "job" as OpportunityType,
    defaultRegions: ["global"] as Region[],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { addSource } = useFeedActions();
  const act = useAdmin((s) => s.act);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (f.name.trim().length < 2) err.name = "Enter the source's name.";
    if (!isHttpUrl(f.homepage)) err.homepage = "Enter a full URL, e.g. https://example.org.";
    if (f.method === "feed" && !isHttpUrl(f.feedUrl)) err.feedUrl = "Feed sources need the RSS/Atom URL.";
    if (f.basis.trim().length < 10) err.basis = "Say what allows us to list them (10+ characters).";
    if (!f.categories.length) err.categories = "Pick at least one category.";
    setErrors(err);
    if (Object.keys(err).length) return;
    const domain = new URL(f.homepage).hostname.replace(/^www\./, "");
    const now = new Date().toISOString();
    const src: ExternalSource = {
      id: `src-local-${Date.now()}`,
      name: f.name.trim(),
      domain,
      homepage: f.homepage.trim(),
      method: f.method,
      basis: f.basis.trim(),
      status: f.status,
      categories: f.categories,
      checkEveryHours: f.checkEveryHours,
      feedUrl: f.method === "feed" ? f.feedUrl.trim() : undefined,
      defaultType: f.defaultType,
      defaultRegions: f.defaultRegions.length ? f.defaultRegions : ["global"],
      lastSyncAt: now,
      addedAt: now,
    };
    setBusy(true);
    const ok = await addSource(src);
    setBusy(false);
    if (!ok) return;
    act(`src:${src.id}`, "added", "Added source", src.name, src.basis);
    toast.success(`${src.name} added`, {
      description:
        f.method === "feed"
          ? "New items from its feed will appear in the review queue."
          : "You can now add listings from it.",
    });
    setOpen(false);
    setF((p) => ({ ...p, name: "", homepage: "", feedUrl: "", basis: "", categories: [] }));
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> Add source
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Add a source"
        description="Only add sources we're allowed to list: an official API or feed, a partnership, or written permission."
        className="max-h-[90dvh] overflow-y-auto"
      >
        <form onSubmit={submit} className="space-y-4" noValidate>
          <FormField id="src-name" label="Name" error={errors.name}>
            <Input id="src-name" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={80} />
          </FormField>
          <FormField id="src-home" label="Website" error={errors.homepage}>
            <Input
              id="src-home"
              type="url"
              placeholder="https://"
              value={f.homepage}
              onChange={(e) => set("homepage", e.target.value)}
            />
          </FormField>
          <FormField id="src-method" label="How listings arrive" hint={methods.find((m) => m.id === f.method)?.hint}>
            <NativeSelect
              id="src-method"
              value={f.method}
              onChange={(e) => set("method", e.target.value as ExternalSource["method"])}
            >
              {methods.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          {f.method === "feed" && (
            <FormField
              id="src-feed"
              label="Feed URL"
              error={errors.feedUrl}
              hint="Checked automatically; new items go to the review queue."
            >
              <Input
                id="src-feed"
                type="url"
                placeholder="https://…/feed.xml"
                value={f.feedUrl}
                onChange={(e) => set("feedUrl", e.target.value)}
              />
            </FormField>
          )}
          {f.method === "feed" && (
            <>
              <FormField
                id="src-type"
                label="Feed items are"
                hint="Feeds don't say what kind of opportunity an item is."
              >
                <NativeSelect
                  id="src-type"
                  value={f.defaultType}
                  onChange={(e) => set("defaultType", e.target.value as OpportunityType)}
                >
                  {Object.entries(opportunityTypeLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Who can usually apply</p>
                <Chips
                  label="Who can usually apply"
                  options={[...regionOptions, { id: "global" as Region, label: "Anywhere" }]}
                  value={f.defaultRegions}
                  onChange={(v) => set("defaultRegions", v)}
                />
              </div>
            </>
          )}
          <FormField
            id="src-basis"
            label="Permission basis"
            error={errors.basis}
            hint="E.g. “Public RSS feed; terms allow linking with attribution (checked 30 Nov 2026).”"
          >
            <Textarea
              id="src-basis"
              className="min-h-20"
              value={f.basis}
              onChange={(e) => set("basis", e.target.value)}
              maxLength={500}
            />
          </FormField>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Categories</p>
            <Chips
              label="Categories"
              options={opportunityCategories.map((c) => ({ id: c.id, label: c.short }))}
              value={f.categories}
              onChange={(v) => set("categories", v)}
            />
            {errors.categories && (
              <p role="alert" className="text-xs text-destructive">
                {errors.categories}
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="src-status"
              label="Starting status"
              hint={
                f.status === "trusted"
                  ? "Trusted: new feed items publish without review."
                  : "Probation: every new item waits for review."
              }
            >
              <NativeSelect
                id="src-status"
                value={f.status}
                onChange={(e) => set("status", e.target.value as ExternalSource["status"])}
              >
                <option value="probation">Probation</option>
                <option value="trusted">Trusted</option>
              </NativeSelect>
            </FormField>
            <FormField id="src-every" label="Re-check every">
              <NativeSelect
                id="src-every"
                value={f.checkEveryHours}
                onChange={(e) => set("checkEveryHours", Number(e.target.value))}
              >
                {[6, 12, 24, 48, 72, 168].map((h) => (
                  <option key={h} value={h}>
                    {h < 48 ? `${h} hours` : `${h / 24} days`}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Adding…" : "Add source"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Add listing ───────────── */

const empty = {
  sourceId: "",
  url: "",
  title: "",
  organisation: "",
  summary: "",
  description: "",
  type: "grant" as OpportunityType,
  location: "",
  remote: true,
  regions: ["global"] as Region[],
  eligibility: "",
  currency: "USD" as CurrencyCode,
  amountMin: "",
  amountMax: "",
  per: "",
  compensation: "",
  closesAt: "",
  categorySlugs: [] as string[],
  skills: "",
};

export function AddListingForm({ onAdded }: { onAdded?: () => void }) {
  const ext = useExternalState();
  const { addListing } = useFeedActions();
  const act = useAdmin((s) => s.act);
  const sources = ext.sources.filter((s) => ext.sourceOf(s.id) !== "paused");
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const sourceId = f.sourceId || sources[0]?.id || "";

  if (!sources.length)
    return (
      <EmptyState
        title="Add a source first"
        description="Every listing must come from a source we have permission to list. Add one on the Sources tab."
      />
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!isHttpUrl(f.url)) err.url = "Link to the official listing or application page.";
    if (f.title.trim().length < 4) err.title = "Enter the opportunity's title.";
    if (f.organisation.trim().length < 2) err.organisation = "Who is offering it?";
    if (f.summary.trim().length < 10) err.summary = "One or two sentences (10+ characters).";
    if (!f.location.trim() && !f.remote) err.location = "Enter a location or mark it remote.";
    if (!f.regions.length) err.regions = "Pick who can apply.";
    const max = Number(f.amountMax);
    const min = f.amountMin ? Number(f.amountMin) : undefined;
    if (f.amountMax && (!Number.isFinite(max) || max <= 0)) err.amountMax = "Enter a number.";
    if (min !== undefined && (!Number.isFinite(min) || min < 0 || (f.amountMax && min > max)))
      err.amountMax = "Minimum must be below the maximum.";
    if (f.closesAt && new Date(f.closesAt) < new Date(new Date().toDateString()))
      err.closesAt = "That date has passed.";
    setErrors(err);
    if (Object.keys(err).length) return;

    const now = new Date().toISOString();
    const lines = (s: string) =>
      s
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
    const title = f.title.trim();
    const listing: ExternalListing = {
      id: `ext-local-${Date.now()}`,
      slug: `ext-local-${Date.now()}`,
      sourceId,
      url: f.url.trim(),
      title,
      organisation: f.organisation.trim(),
      summary: f.summary.trim(),
      description: lines(f.description).length ? lines(f.description) : [f.summary.trim()],
      type: f.type,
      location: f.location.trim() || "Remote",
      remote: f.remote,
      regions: f.regions,
      eligibility: lines(f.eligibility),
      amount: f.amountMax ? { min, max, currency: f.currency, per: f.per.trim() || undefined } : undefined,
      compensation: f.compensation.trim() || undefined,
      closesAt: f.closesAt ? new Date(`${f.closesAt}T23:59:00`).toISOString() : undefined,
      postedAt: now,
      fetchedAt: now,
      lastCheckedAt: now,
      availability: "active",
      categorySlugs: f.categorySlugs,
      skills: f.skills
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      review: "pending",
    };
    setBusy(true);
    const ok = await addListing(listing);
    setBusy(false);
    if (!ok) return;
    act(`feed:${listing.id}`, "added", "Added external listing", title);
    toast.success("Added to the review queue", { description: "Approve it there to publish it in the feed." });
    setF({ ...empty, sourceId });
    setErrors({});
    onAdded?.();
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl space-y-5 rounded-3xl border bg-card p-5 sm:p-6">
      <p className="text-sm text-muted-foreground">
        Copy an opportunity in from a permitted source. It goes to the review queue first
        {BACKEND ? "; nothing is public until approved." : " (saved in this browser for the demo)."}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="l-source" label="Source">
          <NativeSelect id="l-source" value={sourceId} onChange={(e) => set("sourceId", e.target.value)}>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.domain})
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField id="l-type" label="Type">
          <NativeSelect id="l-type" value={f.type} onChange={(e) => set("type", e.target.value as OpportunityType)}>
            {Object.entries(opportunityTypeLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>
      <FormField id="l-url" label="Official link" error={errors.url} hint="Where people read the details and apply.">
        <Input
          id="l-url"
          type="url"
          placeholder="https://"
          value={f.url}
          onChange={(e) => set("url", e.target.value)}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="l-title" label="Title" error={errors.title}>
          <Input id="l-title" value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={140} />
        </FormField>
        <FormField id="l-org" label="Organisation" error={errors.organisation}>
          <Input
            id="l-org"
            value={f.organisation}
            onChange={(e) => set("organisation", e.target.value)}
            maxLength={100}
          />
        </FormField>
      </div>
      <FormField id="l-summary" label="Summary" error={errors.summary} hint="Shown on the card. In your own words.">
        <Textarea
          id="l-summary"
          className="min-h-16"
          value={f.summary}
          onChange={(e) => set("summary", e.target.value)}
          maxLength={280}
        />
      </FormField>
      <FormField id="l-desc" label="Details" optional hint="One paragraph per line.">
        <Textarea
          id="l-desc"
          className="min-h-24"
          value={f.description}
          onChange={(e) => set("description", e.target.value)}
          maxLength={3000}
        />
      </FormField>
      <FormField id="l-elig" label="Eligibility" optional hint="One requirement per line.">
        <Textarea
          id="l-elig"
          className="min-h-16"
          value={f.eligibility}
          onChange={(e) => set("eligibility", e.target.value)}
          maxLength={1500}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <FormField id="l-loc" label="Location" error={errors.location}>
          <Input
            id="l-loc"
            placeholder="e.g. Lagos, Nigeria"
            value={f.location}
            onChange={(e) => set("location", e.target.value)}
          />
        </FormField>
        <label className="flex items-center gap-2 self-end pb-3 text-sm">
          <input
            type="checkbox"
            checked={f.remote}
            onChange={(e) => set("remote", e.target.checked)}
            className="size-4 accent-[var(--foreground)]"
          />
          Remote OK
        </label>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Who can apply</p>
        <Chips
          label="Who can apply"
          options={[...regionOptions, { id: "global" as Region, label: "Anywhere" }]}
          value={f.regions}
          onChange={(v) => set("regions", v)}
        />
        {errors.regions && (
          <p role="alert" className="text-xs text-destructive">
            {errors.regions}
          </p>
        )}
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-[110px_1fr_1fr_1fr]">
        <legend className="mb-1.5 text-sm font-medium">
          Value <span className="text-xs font-normal text-muted-foreground">Optional</span>
        </legend>
        <NativeSelect
          aria-label="Currency"
          value={f.currency}
          onChange={(e) => set("currency", e.target.value as CurrencyCode)}
        >
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code}
            </option>
          ))}
        </NativeSelect>
        <Input
          aria-label="Minimum"
          inputMode="numeric"
          placeholder="Min"
          value={f.amountMin}
          onChange={(e) => set("amountMin", e.target.value)}
        />
        <Input
          aria-label="Maximum"
          inputMode="numeric"
          placeholder="Max"
          value={f.amountMax}
          onChange={(e) => set("amountMax", e.target.value)}
          aria-invalid={!!errors.amountMax}
        />
        <Input
          aria-label="Per (e.g. month)"
          placeholder="per… (optional)"
          value={f.per}
          onChange={(e) => set("per", e.target.value)}
        />
        {errors.amountMax && (
          <p role="alert" className="text-xs text-destructive sm:col-span-4">
            {errors.amountMax}
          </p>
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="l-comp" label="Or describe the pay" optional hint="E.g. “Product + fee”, “Unpaid, certificate”.">
          <Input
            id="l-comp"
            value={f.compensation}
            onChange={(e) => set("compensation", e.target.value)}
            maxLength={80}
          />
        </FormField>
        <FormField id="l-close" label="Deadline" optional error={errors.closesAt} hint="Leave empty if rolling.">
          <Input id="l-close" type="date" value={f.closesAt} onChange={(e) => set("closesAt", e.target.value)} />
        </FormField>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">
          Interests <span className="text-xs font-normal text-muted-foreground">Used to personalise “For you”</span>
        </p>
        <Chips
          label="Interests"
          options={categories.map((c) => ({ id: c.slug, label: c.name }))}
          value={f.categorySlugs}
          onChange={(v) => set("categorySlugs", v)}
        />
      </div>
      <FormField id="l-skills" label="Skills" optional hint="Comma-separated.">
        <Input id="l-skills" value={f.skills} onChange={(e) => set("skills", e.target.value)} />
      </FormField>
      <Button type="submit" disabled={busy}>
        {busy ? "Adding…" : "Add to review queue"}
      </Button>
    </form>
  );
}

/* ───────────── Sync now ───────────── */

/** Runs the feed worker immediately (otherwise it runs daily via Vercel Cron). BACKEND only. */
export function SyncFeedsButton() {
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  if (!BACKEND) return null;
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={async () => {
        const sb = getSupabase();
        const token = (await sb?.auth.getSession())?.data.session?.access_token;
        if (!token) return void toast.error("Your session has expired. Sign in again.");
        setBusy(true);
        try {
          const res = await fetch("/api/feeds/sync", { method: "POST", headers: { authorization: `Bearer ${token}` } });
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
            added?: number;
            published?: number;
            expired?: number;
            sources?: { name: string; error?: string }[];
          };
          if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
          const failed = (body.sources ?? []).filter((s) => s.error);
          const queued = (body.added ?? 0) - (body.published ?? 0);
          const desc = [
            `${body.published ?? 0} published from trusted sources. ${body.sources?.length ?? 0} feed source(s) checked, ${body.expired ?? 0} listing(s) expired.`,
            ...failed.map((s) => `${s.name}: ${s.error}`),
          ].join(" ");
          (failed.length ? toast.warning : toast.success)(`${queued} new listing(s) in the review queue`, {
            description: desc,
          });
        } catch (e) {
          toast.error("Sync failed", { description: e instanceof Error ? e.message : String(e) });
        } finally {
          setBusy(false);
          void qc.invalidateQueries({ queryKey: ["feed-catalog"] });
        }
      }}
    >
      <RefreshCw className={cn(busy && "animate-spin")} /> {busy ? "Syncing…" : "Sync feeds now"}
    </Button>
  );
}
