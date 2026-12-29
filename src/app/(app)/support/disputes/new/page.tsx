import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/headers";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { DisputeForm } from "@/features/support/ticket-form";
import { BACKEND } from "@/config/backend";
export const metadata = { title: "Open a dispute" };
export default function NewDisputePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Open a payment dispute" description="Tell us what went wrong with a contribution." />
      {BACKEND ? (
        <EmptyState
          title="No contributions to dispute yet"
          description="Contributions open with payments. Until then, open a support ticket for anything else."
          action={
            <Button asChild>
              <Link href="/support/new">New ticket</Link>
            </Button>
          }
        />
      ) : (
        <Suspense>
          <DisputeForm />
        </Suspense>
      )}
    </div>
  );
}
