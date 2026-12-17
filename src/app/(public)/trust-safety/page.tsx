import Link from "next/link";
import { ContentPage } from "@/components/shared/content-page";
export const metadata = { title: "Trust & safety" };
export default function TrustPage() {
  return (
    <ContentPage
      eyebrow="Trust & safety"
      title="How Commonplace is designed to protect people."
      intro="Trust, transparency and simplicity are fundamental to everything we build."
      draftNotice="Review and verification requirements are still being finalised (PRD §13). This page describes the intended design, not live guarantees."
    >
      <h2>Raise review</h2>
      <p>
        Raises are submitted for review before they become publicly discoverable. Reviewers check that the purpose,
        target and use of funds are clear and that content follows our community guidelines.
      </p>
      <h2>Verification</h2>
      <p>
        Creators can verify their identity. Verified profiles show a badge. In this prototype, verification is
        simulated.
      </p>
      <h2>Transparency for supporters</h2>
      <ul>
        <li>Every Raise shows how funds are intended to be used.</li>
        <li>All applicable fees are shown before a contribution is confirmed.</li>
        <li>Creators post updates so supporters can follow progress.</li>
        <li>Contributions are support, not investments — they don&apos;t give ownership or financial return.</li>
      </ul>
      <h2>Reporting</h2>
      <p>
        Anyone can report a Raise or a user from its page. Reports are confidential. You can also{" "}
        <Link href="/support/new" className="font-medium text-foreground underline">
          open a support ticket
        </Link>
        .
      </p>
      <h2>Refunds and disputes</h2>
      <p>
        How refunds, cancellations and uncompleted Raises work hasn&apos;t been decided yet. The product includes a
        dispute flow so the policy can be plugged in once agreed.
      </p>
    </ContentPage>
  );
}
