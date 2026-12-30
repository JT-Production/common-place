"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, FileImage, Loader2, Lock, ShieldCheck, TriangleAlert, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FormField } from "@/components/shared/form-field";
import { StatusPill } from "@/components/shared/status-badge";
import { getSupabase } from "@/lib/supabase/client";
import {
  DOC_TYPES,
  docTypeLabel,
  fetchMyLatestRequest,
  ID_ACCEPT,
  submitVerification,
  validateIdDoc,
  type DocType,
} from "@/lib/backend/verification";
import { useSession } from "@/stores/session-store";
import { formatDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const COUNTRIES = [
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "Egypt",
  "United Kingdom",
  "United States",
  "Canada",
  "Germany",
  "France",
  "Sweden",
  "Other",
];

/**
 * Real identity verification: a government ID only (no selfie), reviewed by a Commonplace admin.
 * Required before a Raise can be paid out — not before publishing.
 */
export function IdentityVerification() {
  const user = useSession((s) => s.user)!;
  const refreshUser = useSession((s) => s.refreshUser);
  const qc = useQueryClient();
  const req = useQuery({
    queryKey: ["my-verification", user.id],
    queryFn: () => fetchMyLatestRequest(getSupabase()!, user.id),
  });
  const [legalName, setLegalName] = useState(user.name);
  const [country, setCountry] = useState(COUNTRIES.includes(user.country) ? user.country : "Nigeria");
  const [docType, setDocType] = useState<DocType>("national_id");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (req.isLoading) return <Skeleton className="h-40 w-full rounded-2xl" />;
  const latest = req.data;
  const status =
    user.verification === "verified"
      ? "verified"
      : latest?.status === "pending" || user.verification === "pending"
        ? "pending"
        : "unverified";

  const submit = async () => {
    setError(null);
    if (legalName.trim().length < 3) return setError("Enter your full legal name as it appears on the ID.");
    if (!file) return setError("Add a photo or scan of your ID.");
    setBusy(true);
    try {
      await submitVerification(getSupabase()!, user.id, { legalName: legalName.trim(), docType, country, file });
      await Promise.all([qc.invalidateQueries({ queryKey: ["my-verification"] }), refreshUser()]);
      setFile(null);
      toast.success("ID sent for review", { description: "We'll notify you when it's been checked." });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 rounded-2xl bg-secondary/60 p-4">
        <ShieldCheck className={cn("size-8", status === "verified" ? "text-success" : "text-muted-foreground")} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Status</p>
          <p className="text-xs text-muted-foreground">
            {status === "verified"
              ? latest?.reviewed_at
                ? `Verified on ${formatDate(latest.reviewed_at)}`
                : "Verified"
              : status === "pending"
                ? latest
                  ? `${docTypeLabel(latest.doc_type)} submitted ${formatDate(latest.created_at)}`
                  : "Under review"
                : "Not verified"}
          </p>
        </div>
        <StatusPill value={status === "pending" ? "under_review" : status} />
      </div>

      {status === "verified" && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> Your Raises can be paid out, and your profile
          shows a verified badge.
        </p>
      )}

      {status === "pending" && (
        <p className="flex items-start gap-2 rounded-2xl bg-info-soft p-4 text-sm text-info">
          <Clock className="mt-0.5 size-4 shrink-0" /> A Commonplace reviewer will check your ID, usually within 2
          working days. We&apos;ll notify you either way.
        </p>
      )}

      {status === "unverified" && (
        <>
          {latest?.status === "rejected" && (
            <div className="flex items-start gap-2 rounded-2xl bg-warning-soft p-4 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
              <div>
                <p className="font-medium">We couldn&apos;t verify your last submission</p>
                {latest.decision_reason && <p className="mt-1">{latest.decision_reason}</p>}
                <p className="mt-1 text-muted-foreground">Fix the issue below and send it again.</p>
              </div>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Needed before your first Raise payout. Upload one government-issued photo ID — no selfie needed.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="iv-name" label="Full legal name" hint="Exactly as it appears on the ID">
              <Input id="iv-name" value={legalName} maxLength={120} onChange={(e) => setLegalName(e.target.value)} />
            </FormField>
            <FormField id="iv-country" label="Issuing country">
              <NativeSelect id="iv-country" value={country} onChange={(e) => setCountry(e.target.value)}>
                {COUNTRIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField id="iv-type" label="Document" className="sm:col-span-2">
              <NativeSelect id="iv-type" value={docType} onChange={(e) => setDocType(e.target.value as DocType)}>
                {DOC_TYPES.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          {file ? (
            <div className="flex items-center gap-3 rounded-2xl border border-foreground bg-secondary px-4 py-3 text-sm">
              <FileImage className="size-5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <button
                type="button"
                aria-label="Remove file"
                onClick={() => setFile(null)}
                disabled={busy}
                className="rounded-full p-1 hover:bg-background"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-dashed p-6 text-center text-sm hover:bg-secondary/60">
              <Upload className="size-5 text-muted-foreground" />
              <span className="font-medium">Upload a photo or scan</span>
              <span className="text-xs text-muted-foreground">
                JPG, PNG, WebP or PDF, up to 10 MB. All four corners visible, no glare.
              </span>
              <input
                type="file"
                accept={ID_ACCEPT}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  const err = validateIdDoc(f);
                  setError(err);
                  if (!err) setFile(f);
                }}
              />
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5" /> Stored privately. Only you and Commonplace reviewers can open it.
            </p>
            <Button onClick={submit} disabled={busy || !file}>
              {busy ? <Loader2 className="animate-spin" /> : <Upload />} Send for review
            </Button>
          </div>
        </>
      )}
      {req.error && <p className="text-xs text-destructive">{(req.error as Error).message}</p>}
    </div>
  );
}
