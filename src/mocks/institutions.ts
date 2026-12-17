import type { Institution } from "@/types";
import { unsplash } from "./media";

/**
 * Demo organisations (fictional). Logos are rendered as initials tiles — we never
 * fake real brand marks. `verification` gates publishing (WDP §8).
 */
export const institutions: Institution[] = [
  {
    id: "o1",
    slug: "lumen-arts-foundation",
    name: "Lumen Arts Foundation",
    kind: "foundation",
    logo: "",
    cover: unsplash("1513364776144-60967b0f800f"),
    tagline: "Grants and mentoring for early-career artists",
    mission: "We fund emerging artists in the years when support matters most — before they are established.",
    description:
      "An independent foundation running open-call grants, a mentorship programme and residencies for visual artists, filmmakers and writers across Africa and Europe.",
    industry: "Arts & culture",
    location: "London, United Kingdom",
    website: "https://example.org/lumen",
    socials: [
      { platform: "instagram", url: "https://instagram.com/", handle: "@lumenarts" },
      { platform: "linkedin", url: "https://linkedin.com/", handle: "Lumen Arts Foundation" },
    ],
    verification: "verified",
    canPublish: true,
    followers: 3210,
    joinedAt: "2026-02-01",
    contactEmail: "grants@lumen.example",
  },
  {
    id: "o2",
    slug: "kora-audio",
    name: "Kora Audio",
    kind: "company",
    logo: "",
    cover: unsplash("1470225620780-dba8ba36b745"),
    tagline: "Headphones and speakers designed in Lagos",
    mission: "We back the musicians, sound designers and storytellers who make our products worth using.",
    description:
      "A consumer audio brand that runs creator campaigns, sponsorships and internships for people working in music, film and product design.",
    industry: "Consumer electronics",
    location: "Lagos, Nigeria",
    website: "https://example.com/kora",
    socials: [
      { platform: "instagram", url: "https://instagram.com/", handle: "@kora.audio" },
      { platform: "tiktok", url: "https://tiktok.com/", handle: "@kora.audio" },
      { platform: "youtube", url: "https://youtube.com/", handle: "Kora Audio" },
    ],
    verification: "verified",
    canPublish: true,
    followers: 12840,
    joinedAt: "2026-03-15",
    contactEmail: "creators@kora.example",
  },
  {
    id: "o3",
    slug: "coastline-institute",
    name: "Coastline Institute of Technology",
    kind: "university",
    logo: "",
    cover: unsplash("1522202176988-66273c2fd55f"),
    tagline: "Scholarships, research roles and industry partnerships",
    mission: "Opening technical education and research to talented people regardless of background.",
    description:
      "A technical university offering scholarships, paid research assistantships and startup partnerships in AI, engineering and design.",
    industry: "Higher education",
    location: "Accra, Ghana",
    website: "https://example.edu/coastline",
    socials: [{ platform: "linkedin", url: "https://linkedin.com/", handle: "Coastline Institute" }],
    verification: "verified",
    canPublish: true,
    followers: 5420,
    joinedAt: "2026-01-20",
    contactEmail: "opportunities@coastline.example",
  },
  {
    id: "o4",
    slug: "open-hands-collective",
    name: "Open Hands Collective",
    kind: "ngo",
    logo: "",
    cover: unsplash("1488521787991-ed7bbaae773c"),
    tagline: "Funding community projects led by the people they serve",
    mission: "Put resources directly behind grassroots organisers and community builders.",
    description:
      "A non-profit running funding initiatives and free training for community organisers in East and West Africa.",
    industry: "Non-profit",
    location: "Nairobi, Kenya",
    website: "https://example.org/openhands",
    socials: [
      { platform: "x", url: "https://x.com/", handle: "@openhands" },
      { platform: "facebook", url: "https://facebook.com/", handle: "Open Hands Collective" },
    ],
    verification: "verified",
    canPublish: true,
    followers: 2760,
    joinedAt: "2026-04-02",
    contactEmail: "fund@openhands.example",
  },
  {
    id: "o5",
    slug: "northfield-studios",
    name: "Northfield Studios",
    kind: "company",
    logo: "",
    cover: unsplash("1550745165-9bc0b252726f"),
    tagline: "Independent games and animation",
    mission: "Build a studio where new talent ships real games.",
    description: "A games and animation studio. Verification in progress — cannot publish opportunities yet.",
    industry: "Games & animation",
    location: "Berlin, Germany",
    website: "https://example.com/northfield",
    socials: [{ platform: "linkedin", url: "https://linkedin.com/", handle: "Northfield Studios" }],
    verification: "pending",
    canPublish: false,
    followers: 410,
    joinedAt: "2026-11-21",
    contactEmail: "jobs@northfield.example",
  },
];

export const getInstitution = (id: string) => institutions.find((o) => o.id === id);
export const getInstitutionBySlug = (slug: string) => institutions.find((o) => o.slug === slug);

export const orgKindLabels: Record<Institution["kind"], string> = {
  company: "Company / brand",
  ngo: "NGO",
  foundation: "Foundation",
  university: "University",
  government: "Government agency",
  research: "Research institution",
  other: "Organisation",
};
