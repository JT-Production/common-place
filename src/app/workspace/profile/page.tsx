"use client";
import Link from "next/link";
import { useState } from "react";
import { ExternalLink, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { AuthorAvatar } from "@/features/social/author-avatar";
import { useOrgData } from "@/features/workspace/use-org-data";
import { OrgPending } from "@/features/workspace/org-pending";
import { LiveOrgProfile } from "@/features/workspace/org-profile-form";
import type { DbInstitution } from "@/lib/backend/orgs";
import { orgKindLabels } from "@/mocks/institutions";

/** Organisation profile (WDP §4.3). Real mode: LiveOrgProfile (Supabase). Demo: edits are simulated. */
export default function WorkspaceProfile() {
  const { hydrated, org, user, live, error } = useOrgData();
  const [saving, setSaving] = useState(false);
  if (!hydrated || !org || !user) return <OrgPending error={error} />;
  if (live) return <LiveOrgProfile org={org as DbInstitution} />;
  const verified = org.verification === "verified";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Organisation profile"
        description="This is your public page. Verified organisations get a badge and can publish opportunities."
        actions={
          org.slug && verified ? (
            <Button asChild variant="outline">
              <Link href={`/org/${org.slug}`}>
                <ExternalLink /> View public page
              </Link>
            </Button>
          ) : undefined
        }
      />
      <section
        className={`flex flex-wrap items-center gap-4 rounded-3xl p-5 ${verified ? "bg-success-soft" : "bg-warning-soft"}`}
      >
        {verified ? <ShieldCheck className="size-6 text-success" /> : <ShieldAlert className="size-6 text-warning" />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {verified ? "Verified organisation" : "Verification required before publishing"}
          </p>
          <p className="text-sm text-muted-foreground">
            {verified
              ? "Registration documents and an authorised contact were checked (simulated)."
              : "Upload registration documents and confirm an authorised contact. A Commonplace admin reviews them."}
          </p>
        </div>
        {!verified && (
          <Button variant="outline" onClick={() => toast("Documents submitted for review (simulated)")}>
            Submit documents
          </Button>
        )}
      </section>
      <form
        className="space-y-6 rounded-[28px] border bg-card p-5 sm:p-8"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          await new Promise((r) => setTimeout(r, 500));
          setSaving(false);
          toast.success("Organisation profile saved (simulated)");
        }}
      >
        <div className="flex items-center gap-4">
          <AuthorAvatar author={{ type: "org", name: org.name, avatar: org.logo }} className="size-16 text-base" />
          <Button type="button" variant="outline" size="sm" onClick={() => toast("Logo upload is simulated")}>
            Upload logo
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="org-name" label="Organisation name">
            <Input id="org-name" defaultValue={org.name} />
          </FormField>
          <FormField id="org-kind" label="Type">
            <select
              id="org-kind"
              defaultValue={org.kind}
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {Object.entries(orgKindLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="org-tagline" label="Tagline" className="sm:col-span-2">
            <Input id="org-tagline" defaultValue={org.tagline} />
          </FormField>
          <FormField id="org-mission" label="Mission" className="sm:col-span-2">
            <Textarea id="org-mission" defaultValue={org.mission} />
          </FormField>
          <FormField id="org-desc" label="About" className="sm:col-span-2">
            <Textarea id="org-desc" className="min-h-28" defaultValue={org.description} />
          </FormField>
          <FormField id="org-industry" label="Industry">
            <Input id="org-industry" defaultValue={org.industry} />
          </FormField>
          <FormField id="org-location" label="Location">
            <Input id="org-location" defaultValue={org.location} />
          </FormField>
          <FormField id="org-web" label="Website">
            <Input id="org-web" type="url" defaultValue={org.website} />
          </FormField>
          <FormField id="org-email" label="Contact email">
            <Input id="org-email" type="email" defaultValue={org.contactEmail} />
          </FormField>
        </div>
        <div className="flex justify-end border-t pt-6">
          <Button type="submit" disabled={saving}>
            Save profile
          </Button>
        </div>
      </form>
      <section className="flex items-start gap-3 rounded-3xl border bg-card p-5">
        <Users className="mt-0.5 size-5 text-muted-foreground" />
        <div>
          <p className="font-semibold">Team members</p>
          <p className="text-sm text-muted-foreground">
            {user.name} ({user.email}) is the account owner. Multi-member institution accounts with roles are planned
            for Phase 3.
          </p>
        </div>
      </section>
    </div>
  );
}
