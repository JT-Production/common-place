import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { raisesService } from "@/services/raises.service";
import { CheckoutFlow } from "@/features/contributions/checkout-flow";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Contribute" };

export default async function ContributePage({ params }: { params: Promise<{ raiseId: string }> }) {
  const { raiseId } = await params;
  const raise = await raisesService.getById(raiseId);
  if (!raise) notFound();
  if (raise.status !== "active")
    return (
      <EmptyState
        className="mx-auto max-w-lg"
        title="This Raise isn't accepting contributions"
        description="It may have ended or isn't published yet."
        action={
          <Button asChild>
            <Link href="/raises">Explore other Raises</Link>
          </Button>
        }
      />
    );
  return (
    <Suspense>
      <CheckoutFlow raise={raise} />
    </Suspense>
  );
}
