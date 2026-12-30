export const siteConfig = {
  name: "Commonplace",
  tagline: "Fund what you're building.",
  description:
    "A global platform that helps people fund what they are building and access the resources, visibility and opportunities they need to move forward.",
  supportEmail: "support@commonplace.example",
  /** Shown in banners so nobody mistakes the prototype for a live service. */
  demoNotice: "Demo prototype — no real payments, accounts or verification.",
};

/**
 * Absolute site URL for metadata, OG images, the sitemap and robots.txt. Set NEXT_PUBLIC_SITE_URL in
 * production (e.g. https://commonplace.app); on Vercel the production domain is used automatically.
 */
export function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  return vercel ? `https://${vercel}` : "http://localhost:3000";
}

export const currencies = [
  { code: "USD", label: "US Dollar" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British Pound" },
  { code: "NGN", label: "Nigerian Naira" },
  { code: "KES", label: "Kenyan Shilling" },
  { code: "GHS", label: "Ghanaian Cedi" },
  { code: "CAD", label: "Canadian Dollar" },
] as const;
