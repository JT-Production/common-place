export const siteConfig = {
  name: "Commonplace",
  tagline: "Fund what you're building.",
  description:
    "A global platform that helps people fund what they are building and access the resources, visibility and opportunities they need to move forward.",
  supportEmail: "support@commonplace.example",
  /** Shown in banners so nobody mistakes the prototype for a live service. */
  demoNotice: "Demo prototype — no real payments, accounts or verification.",
};

export const currencies = [
  { code: "USD", label: "US Dollar" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British Pound" },
  { code: "NGN", label: "Nigerian Naira" },
  { code: "KES", label: "Kenyan Shilling" },
  { code: "GHS", label: "Ghanaian Cedi" },
  { code: "CAD", label: "Canadian Dollar" },
] as const;
