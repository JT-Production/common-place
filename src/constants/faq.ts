import { COMMONPLACE_FULFILMENT, PROOF_DEADLINE_DAYS } from "@/config/fulfilment";
export const faqs: { topic: string; q: string; a: string }[] = [
  {
    topic: "Getting started",
    q: "What is a Raise?",
    a: "A Raise is a funding page for a specific item, service or resource — like a laptop, studio time or printing costs. It states the exact need, the evidence for it, the target and the deadline.",
  },
  {
    topic: "Getting started",
    q: "Do I need a big following?",
    a: "No. Commonplace is designed so people can present a credible project and be discovered through categories, search and recommendations.",
  },
  {
    topic: "Getting started",
    q: "Can I both raise and support?",
    a: "Yes. One individual account lets you post work, create Raises, apply to opportunities and contribute to others. Organisations register as institutions instead.",
  },
  {
    topic: "Getting started",
    q: "What's the difference between an individual and an institution account?",
    a: "Individuals share work, raise for needs and apply to opportunities. Institutions — brands, foundations, schools and NGOs — publish grants, sponsorships and programmes, and review applications. Institutions must be verified before they can publish.",
  },
  {
    topic: "Contributions",
    q: "Is a contribution an investment?",
    a: "No. Contributions support a person or project. You don't receive ownership or a financial return.",
  },
  {
    topic: "Contributions",
    q: "Can I contribute anonymously?",
    a: "Yes. You can hide your name and/or amount from the public Raise page.",
  },
  {
    topic: "Contributions",
    q: "Do I need an account to contribute?",
    a: "This is still being decided. The prototype lets you contribute as a guest or signed in.",
  },
  {
    topic: "Fees",
    q: "What does it cost?",
    a: "Creating an account and publishing a Raise is free. Any fees are always shown before you confirm a contribution. The final fee policy is still being decided.",
  },
  {
    topic: "Raises",
    q: "Are Raises reviewed?",
    a: "Yes. Raises are submitted for review before they become publicly discoverable.",
  },
  {
    topic: "Raises",
    q: "What happens if a Raise doesn't reach its target?",
    a: "Most Raises use a fixed target: if it isn't reached by the deadline, contributions are refunded. A Raise can use flexible funding only if it discloses — and Commonplace approves — what a partial amount still achieves.",
  },
  ...(COMMONPLACE_FULFILMENT
    ? [
        {
          topic: "Fulfilment",
          q: "Does the recipient get the money?",
          a: "No. For goods and services, Commonplace assigns a verified vendor, pays them directly, and tracks delivery until the recipient confirms receipt. Recipients don't choose the vendor.",
        },
        {
          topic: "Fulfilment",
          q: "When are contributions refunded?",
          a: "When a fixed target is missed, when a Raise is cancelled before items are ordered, or when fulfilment becomes impossible. Refund processing times haven't been decided yet.",
        },
      ]
    : [
        {
          topic: "Payouts & proof",
          q: "Does the creator get the money?",
          a: `Yes. When a Raise is funded, the money (minus fees) is paid out to the creator's payout account. The creator must then post proof of purchase — a receipt or photo — within ${PROOF_DEADLINE_DAYS} days, shown publicly on the Raise.`,
        },
        {
          topic: "Payouts & proof",
          q: "What if a creator doesn't post proof?",
          a: "Commonplace follows up. Raises with missing or mismatched proof are flagged and investigated, and the creator's account can be restricted.",
        },
        {
          topic: "Payouts & proof",
          q: "When are contributions refunded?",
          a: "When a fixed target is missed or a Raise is cancelled before payout. Refund processing times haven't been decided yet.",
        },
      ]),
  {
    topic: "Opportunities",
    q: "How do grants and sponsorships work?",
    a: "Verified institutions publish opportunities with eligibility, required documents and dates. You apply from the opportunity page and track your status under My applications. The institution makes the decision.",
  },
  {
    topic: "Contributions",
    q: "Which countries are supported?",
    a: "Launch countries haven't been confirmed yet.",
  },
];
