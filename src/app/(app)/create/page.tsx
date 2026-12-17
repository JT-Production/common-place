"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Briefcase, ImagePlus, Rocket } from "lucide-react";
import { PageHeader } from "@/components/shared/headers";
import { Composer } from "@/features/social/composer";
import { useSession } from "@/stores/session-store";
import { RECOMMENDED_DURATION_DAYS } from "@/config/fulfilment";

/** One "Create" entry point (mobile + sidebar): post, Raise, or browse opportunities. */
export default function CreatePage() {
  const user = useSession((s) => s.user);
  const router = useRouter();
  const isOrg = user?.accountType === "institution";
  useEffect(() => {
    if (isOrg) router.replace("/workspace/opportunities/new");
  }, [isOrg, router]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Create"
        description="Share your work, ask for support with a specific need, or find an opportunity."
      />
      <section aria-labelledby="post-h" className="space-y-3">
        <h2 id="post-h" className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal">
          <ImagePlus className="size-4" /> Share a post
        </h2>
        <Composer onPosted={() => router.push("/feed")} />
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/create-raise"
          className="group rounded-3xl border bg-card p-5 transition-colors hover:border-foreground/20"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-lime text-lime-foreground">
            <Rocket className="size-5" />
          </span>
          <h2 className="mt-4 font-sans text-base font-semibold tracking-normal">Start a Raise</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            For a specific item, service or resource. Reviewed before launch; {RECOMMENDED_DURATION_DAYS}-day deadline
            recommended.
          </p>
        </Link>
        <Link
          href="/opportunities"
          className="group rounded-3xl border bg-card p-5 transition-colors hover:border-foreground/20"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-info-soft text-info">
            <Briefcase className="size-5" />
          </span>
          <h2 className="mt-4 font-sans text-base font-semibold tracking-normal">Find an opportunity</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Grants, sponsorships, brand campaigns, scholarships and more.
          </p>
        </Link>
      </div>
    </div>
  );
}
