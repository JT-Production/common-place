import { ContentPage } from "@/components/shared/content-page";
import { COMMONPLACE_FULFILMENT, PROOF_DEADLINE_DAYS } from "@/config/fulfilment";
export const metadata = { title: "Terms" };
export default function TermsPage() {
  return (
    <ContentPage
      eyebrow="Legal"
      title="Terms of service"
      updated="18 November 2026"
      draftNotice="Placeholder structure only. Final terms require legal review and depend on incorporation jurisdiction, supported countries, fee and refund policy (Development Proposal §4.2)."
    >
      <h2>1. About these terms</h2>
      <p>These terms will govern use of Commonplace by individuals and institutions.</p>
      <h2>2. Accounts</h2>
      <p>Eligibility, account responsibilities and verification requirements will be defined here.</p>
      <h2>3. Raises</h2>
      <p>
        Rules for creating, reviewing, publishing and closing Raises: the exact need and evidence, fixed targets by
        default, approved flexible outcomes, recipient-set deadlines and platform-approved extensions.
      </p>
      <h2>4. Contributions</h2>
      <p>
        Contributions are not investments and don&apos;t confer ownership or financial return. Contributions are
        refunded if a fixed target is missed, a Raise is cancelled before{" "}
        {COMMONPLACE_FULFILMENT ? "procurement, or fulfilment becomes impossible." : "payout."}
      </p>
      <h2>5. Fees</h2>
      <p>Any platform or processing fees and who pays them.</p>
      {COMMONPLACE_FULFILMENT ? (
        <>
          <h2>6. Fulfilment</h2>
          <p>
            Commonplace procures funded items and services from partner vendors and pays them directly. Recipients
            don&apos;t receive collected funds or choose vendors. Delivery and confirmation responsibilities will be
            defined here.
          </p>
        </>
      ) : (
        <>
          <h2>6. Payouts &amp; proof of purchase</h2>
          <p>
            Funds from a funded Raise, minus fees, are paid out to the creator&apos;s verified payout account. The
            creator must spend them on the approved need and post proof of purchase — a receipt or photo — within{" "}
            {PROOF_DEADLINE_DAYS} days. Missing or mismatched proof may lead to investigation, restrictions or
            suspension under the enforcement policy.
          </p>
        </>
      )}
      <h2>6a. Opportunities</h2>
      <p>
        Rules for institutions publishing grants and sponsorships, and for applicants. Institutions decide on
        applications.
      </p>
      <h2>7. Prohibited use</h2>
      <p>See the community guidelines.</p>
    </ContentPage>
  );
}
