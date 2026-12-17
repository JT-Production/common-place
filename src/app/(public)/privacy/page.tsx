import { ContentPage } from "@/components/shared/content-page";
export const metadata = { title: "Privacy" };
export default function PrivacyPage() {
  return (
    <ContentPage
      eyebrow="Legal"
      title="Privacy policy"
      updated="18 November 2026"
      draftNotice="Placeholder structure only — requires legal review before launch."
    >
      <h2>What this prototype stores</h2>
      <p>
        This demo stores only non-sensitive preferences in your browser&apos;s local storage: theme, saved Raises,
        followed creators, a Raise draft and simulated activity. No payment details or passwords are stored.
      </p>
      <h2>Supporter privacy controls</h2>
      <ul>
        <li>Contribute anonymously — your name is hidden publicly.</li>
        <li>Hide your contribution amount.</li>
        <li>Control whether your backing activity appears on your profile.</li>
      </ul>
      <h2>To be defined</h2>
      <p>
        Data controller, lawful bases, retention, international transfers, processors (payments, hosting) and your
        rights.
      </p>
    </ContentPage>
  );
}
