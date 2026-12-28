import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { raisesService } from "@/services/raises.service";
import { CheckoutFlow } from "@/features/contributions/checkout-flow";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { BACKEND } from "@/config/backend";
import { getRaiseByIdServer } from "@/lib/backend/raises-server";

export const metadata = { title: "Contribute" };

export default async function ContributePage({ params }: { params: Promise<{ raiseId: string }> }) {
  const { raiseId } = await params;
  const raise = BACKEND ? await getRaiseByIdServer(raiseId) : await raisesService.getById(raiseId);
  if (!raise) notFound();
  // Phase 3: Raises are live and shareable, but payments switch on in Phase 4.
  if (BACKEND && raise.status === "active")
    return (
      <EmptyState
        className="mx-auto max-w-lg"
        title="Contributions are opening soon"
        description="This Raise is live and you can share it. Save it to get updates — we'll let you know as soon as you can contribute."
        action={
          <Button asChild>
            <Link href={`/raises/${raise.slug}`}>Back to the Raise</Link>
          </Button>
        }
      />
    );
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
