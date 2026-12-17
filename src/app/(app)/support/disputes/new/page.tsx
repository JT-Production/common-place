import { Suspense } from "react";
import { PageHeader } from "@/components/shared/headers";
import { DisputeForm } from "@/features/support/ticket-form";
export const metadata = { title: "Open a dispute" };
export default function NewDisputePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Open a payment dispute" description="Tell us what went wrong with a contribution." />
      <Suspense>
        <DisputeForm />
      </Suspense>
    </div>
  );
}
