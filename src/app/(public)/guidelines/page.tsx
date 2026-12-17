import { ContentPage } from "@/components/shared/content-page";
export const metadata = { title: "Community guidelines" };
export default function GuidelinesPage() {
  return (
    <ContentPage
      eyebrow="Policies"
      title="Community guidelines"
      updated="18 November 2026"
      draftNotice="Draft guidelines for the prototype — to be reviewed before launch."
    >
      <h2>Be honest</h2>
      <p>
        Describe your project accurately. Explain what you need, why, and how funds will be used. Don&apos;t
        misrepresent progress, identity or outcomes.
      </p>
      <h2>Use funds as described</h2>
      <p>If plans change, post an update explaining what changed and why.</p>
      <h2>Respect people</h2>
      <ul>
        <li>No harassment, hate or threats.</li>
        <li>No impersonation.</li>
        <li>No sharing others&apos; private information.</li>
      </ul>
      <h2>Keep payments on Commonplace</h2>
      <p>Never ask supporters to pay outside the platform. This protects everyone.</p>
      <h2>Prohibited Raises</h2>
      <ul>
        <li>Illegal activity or goods.</li>
        <li>Investment offers or promises of financial return.</li>
        <li>Content that infringes intellectual property.</li>
      </ul>
    </ContentPage>
  );
}
