import type { OpportunityCategory, OpportunityType, Region } from "@/types";

/** Feed categories (Feature Brief §3), plus "learning" so mentorship/training listings keep a home. */
export const opportunityCategories: { id: OpportunityCategory; label: string; short: string }[] = [
  { id: "creator_campaigns", label: "Paid creator & UGC campaigns", short: "Creator & UGC campaigns" },
  { id: "brand_partnerships", label: "Brand partnerships & sponsorships", short: "Brand partnerships" },
  { id: "grants_funding", label: "Grants, funding & competitions", short: "Grants & funding" },
  { id: "work", label: "Freelance, jobs & internships", short: "Jobs & freelance" },
  { id: "creator_programmes", label: "Creator, ambassador & affiliate programmes", short: "Creator programmes" },
  { id: "learning", label: "Training & mentorship", short: "Training & mentorship" },
];

export const categoryLabel = (c: OpportunityCategory) => opportunityCategories.find((x) => x.id === c)!.short;

export const typeCategory: Record<OpportunityType, OpportunityCategory> = {
  brand_campaign: "creator_campaigns",
  sponsorship: "brand_partnerships",
  partnership: "brand_partnerships",
  grant: "grants_funding",
  funding_initiative: "grants_funding",
  scholarship: "grants_funding",
  competition: "grants_funding",
  job: "work",
  internship: "work",
  freelance: "work",
  research: "work",
  ambassador: "creator_programmes",
  affiliate: "creator_programmes",
  mentorship: "learning",
  training: "learning",
};

/** "Where you can apply" filter. Each region also matches its broader parents. */
export const regionOptions: { id: Region; label: string }[] = [
  { id: "nigeria", label: "Nigeria" },
  { id: "west_africa", label: "West Africa" },
  { id: "africa", label: "Africa" },
  { id: "uk_europe", label: "UK & Europe" },
  { id: "north_america", label: "North America" },
];
export const regionParents: Record<Region, Region[]> = {
  nigeria: ["west_africa", "africa", "global"],
  west_africa: ["africa", "global"],
  africa: ["global"],
  uk_europe: ["global"],
  north_america: ["global"],
  global: [],
};

/** Best-effort region for a free-text location or country (used for personalisation). */
export function regionFromPlace(place: string | undefined): Region | undefined {
  const p = (place ?? "").toLowerCase();
  if (!p) return undefined;
  if (/nigeria|lagos|abuja|ibadan|port harcourt|kano/.test(p)) return "nigeria";
  if (/ghana|accra|senegal|dakar|côte|ivory|sierra|liberia|togo|benin/.test(p)) return "west_africa";
  if (/kenya|nairobi|south africa|egypt|rwanda|uganda|ethiopia|tanzania|africa/.test(p)) return "africa";
  if (/united kingdom|uk|london|england|germany|berlin|france|paris|europe|spain|netherlands/.test(p))
    return "uk_europe";
  if (/united states|usa|canada|toronto|new york|america/.test(p)) return "north_america";
  return undefined;
}

/** Listings not re-checked within this window are flagged as "not recently checked". */
export const STALE_AFTER_DAYS = 7;
