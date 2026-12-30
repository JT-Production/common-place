/**
 * Domain types. These mirror the shape we expect from the future Supabase
 * tables (see docs/backend-integration.md). Money is stored in minor units
 * NOWHERE in the UI yet — mock values are whole currency units for readability.
 * When connecting a backend, store amounts as integers in minor units (cents/kobo).
 */
export type CurrencyCode = "USD" | "EUR" | "GBP" | "NGN" | "KES" | "GHS" | "CAD";

export type Category = {
  id: string;
  name: string;
  slug: string;
  icon: string; // lucide icon name, resolved in components/shared/category-icon.tsx
  description: string;
};

export type Creator = {
  id: string;
  name: string;
  username: string;
  avatar: string;
  cover: string;
  headline: string;
  bio: string;
  location: string;
  verified: boolean;
  followers: number;
  categories: string[]; // category slugs
  links: { label: string; url: string }[];
  joinedAt: string;
  /** Public-profile extras (PD §2). Optional so partially-filled profiles still render. */
  skills?: string[];
  socials?: SocialLink[];
  portfolio?: PortfolioItem[];
  following?: number;
  pinnedPostId?: string;
  collaborations?: { orgId?: string; org: string; title: string; year: number }[];
  achievements?: string[];
  /** Privacy (PD §5, §7). Defaults: funding summary shown, supported list shown. */
  privacy?: {
    showFundingSummary?: boolean;
    showSupported?: boolean;
    showContributionTotal?: boolean;
    onLeaderboard?: boolean;
  };
};

export type SocialPlatform = "x" | "instagram" | "tiktok" | "linkedin" | "youtube" | "facebook" | "website" | "other";
/** WDP §5: a manually supplied link is NOT an authenticated account or an identity-verified profile. */
export type SocialLink = { platform: SocialPlatform; url: string; handle?: string; authenticated?: boolean };

export type PortfolioKind = "image" | "video" | "project" | "design" | "writing" | "product";
export type PortfolioItem = {
  id: string;
  title: string;
  kind: PortfolioKind;
  cover: string;
  description: string;
  year: number;
  link?: string;
  featured?: boolean;
  /** When it was added to Commonplace (orders the Home → Work feed). Older items fall back to `year`. */
  createdAt?: string;
};

/**
 * `completed` = target reached and closed ("Funded"); delivery is tracked in `fulfilment`.
 * `unsuccessful` = fixed target missed → contributions refunded (WDP §4.2).
 */
export type RaiseStatus = "draft" | "pending" | "active" | "completed" | "unsuccessful" | "rejected" | "cancelled";
export type FundingModel = "fixed" | "flexible";

/** WDP §6 — Commonplace procures from partner vendors; funds are not paid out to recipients. */
export type FulfilmentStage =
  | "awaiting_target"
  | "vendor_assignment"
  | "procurement"
  | "in_delivery"
  | "delivered"
  | "fulfilled"
  | "refunding"
  | "refunded";
export type Fulfilment = {
  stage: FulfilmentStage;
  vendorId?: string;
  events: { stage: FulfilmentStage; date: string; note: string }[];
};

export type RaiseUpdate = { id: string; title: string; body: string; date: string };
/** A specific item, service or resource the Raise pays for (WDP §4.2). */
export type BreakdownItem = { label: string; amount: number; spec?: string };

export type Raise = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  story: string[];
  categorySlug: string;
  tags: string[];
  creatorId: string;
  currency: CurrencyCode;
  goal: number;
  raised: number;
  contributors: number;
  createdAt: string;
  /** Required. 7 days is the recommended standard period (WDP §4.2); extensions need platform approval. */
  deadline: string;
  fundingModel: FundingModel;
  /** Flexible only: what partial funding still achieves. Must be disclosed and approved before publishing. */
  flexibleOutcome?: string;
  /** Exact need captured at approval to avoid fulfilment disputes. */
  need: { summary: string; substitutions?: string };
  evidence?: { name: string; kind: "image" | "document" | "quote" }[];
  fulfilment?: Fulfilment;
  extensionRequest?: { newDeadline: string; reason: string; status: "pending" | "approved" | "declined" };
  image: string;
  gallery: string[];
  status: RaiseStatus;
  featured?: boolean;
  breakdown: BreakdownItem[];
  updates: RaiseUpdate[];
  location: string;
};

export type ContributionStatus = "succeeded" | "pending" | "failed" | "refunded";

export type Contribution = {
  id: string;
  raiseId: string;
  contributorName: string;
  contributorAvatar?: string;
  userId?: string;
  amount: number;
  fee: number;
  currency: CurrencyCode;
  date: string;
  status: ContributionStatus;
  anonymous: boolean;
  hideAmount?: boolean;
  message?: string;
  method: "card" | "bank_transfer" | "wallet";
};

export type NotificationType =
  "update" | "contribution" | "raise" | "social" | "system" | "opportunity" | "application" | "fulfilment" | "refund";
export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  date: string;
  href?: string;
  /**
   * Demo scoping until notifications are per-user rows:
   * "individual" = the seeded individual persona, "institution" = organisation accounts.
   * Omitted = shown to every seeded persona.
   */
  audience?: "individual" | "institution";
};

export type Role = "member" | "admin";
/** WDP §3: two account types on one platform. PD §9: choices never restrict what a person can do. */
export type AccountType = "individual" | "institution";

export type User = {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar: string;
  role: Role;
  accountType?: AccountType;
  /** Institution accounts manage this organisation. */
  orgId?: string;
  /** Organisation name for a newly registered (unverified, local) institution account. */
  orgName?: string;
  creatorId?: string;
  verification: "unverified" | "pending" | "verified";
  status: "active" | "restricted" | "suspended";
  country: string;
  joinedAt: string;
  /** `false` = signed up but hasn't finished onboarding. Seeded demo users omit it (treated as onboarded). */
  onboarded?: boolean;
  /** Set for real (Supabase) accounts and accounts created through local sign-up: no seeded demo history. */
  newAccount?: boolean;
  /** `"supabase"` = a real account backed by Supabase Auth. Absent for simulated demo users. */
  authSource?: "supabase";
  headline?: string;
  location?: string;
  bio?: string;
  interests?: string[];
  /** Local profile edits (skills, socials, privacy…) layered over the seeded profile. */
  profile?: Partial<
    Pick<Creator, "skills" | "socials" | "privacy" | "categories" | "portfolio" | "headline" | "bio" | "location">
  >;
};

export type ReportItem = {
  id: string;
  kind: "raise" | "user" | "post" | "comment" | "institution" | "opportunity";
  targetId: string;
  targetLabel: string;
  reason: string;
  details: string;
  reporter: string;
  date: string;
  status: "open" | "investigating" | "resolved" | "dismissed";
  priority: "low" | "medium" | "high";
};

export type SupportTicket = {
  id: string;
  subject: string;
  category: string;
  requester: string;
  status: "open" | "awaiting_reply" | "resolved";
  date: string;
  messages: { from: "user" | "support"; body: string; date: string }[];
};

export type Dispute = {
  id: string;
  contributionId: string;
  raiseId: string;
  opener: string;
  reason: string;
  amount: number;
  status: "submitted" | "under_review" | "resolved" | "rejected";
  date: string;
};

export type AuditLog = { id: string; actor: string; action: string; target: string; date: string };

/* ───────────── Social (PD §3–4) ───────────── */

export type PostKind = "text" | "image" | "video" | "link" | "raise" | "milestone" | "opportunity";
/** Author details embedded in posts/comments loaded from Supabase (seeded content resolves them from mocks). */
export type AuthorProfile = { name: string; handle: string; avatar: string; verified: boolean; headline: string };

export type Post = {
  id: string;
  /** Person (creator id) or organisation (org id). */
  author: { type: "person" | "org"; id: string; profile?: AuthorProfile };
  kind: PostKind;
  body: string;
  media?: string[];
  video?: { poster: string; duration: string };
  link?: { url: string; title: string; domain: string; image?: string };
  raiseId?: string;
  opportunityId?: string;
  categorySlug: string;
  tags: string[];
  date: string;
  likes: number;
  comments: number;
  reposts: number;
  pinned?: boolean;
};
export type PostComment = {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  date: string;
  likes: number;
  author?: AuthorProfile;
};

/* ───────────── Institutions & opportunities (WDP §3.2, §4.4; PD §6) ───────────── */

export type OrgKind = "company" | "ngo" | "foundation" | "university" | "government" | "research" | "other";
export type Institution = {
  id: string;
  slug: string;
  name: string;
  kind: OrgKind;
  logo: string;
  cover: string;
  tagline: string;
  mission: string;
  description: string;
  industry: string;
  location: string;
  website: string;
  socials: SocialLink[];
  /** Organisational verification gates publishing (WDP §8). */
  verification: "verified" | "pending" | "unverified";
  canPublish: boolean;
  followers: number;
  joinedAt: string;
  contactEmail: string;
};

export type OpportunityType =
  | "grant"
  | "sponsorship"
  | "scholarship"
  | "internship"
  | "mentorship"
  | "job"
  | "brand_campaign"
  | "training"
  | "research"
  | "partnership"
  | "funding_initiative"
  | "freelance"
  | "competition"
  | "ambassador"
  | "affiliate";

/** The Opportunities Feed groups every type into one of these (Feature Brief §3). */
export type OpportunityCategory =
  "creator_campaigns" | "brand_partnerships" | "grants_funding" | "work" | "creator_programmes" | "learning";

/** Where someone must be based to apply. Nested: nigeria ⊂ west_africa ⊂ africa ⊂ global. */
export type Region = "nigeria" | "west_africa" | "africa" | "uk_europe" | "north_america" | "global";

/** A trusted external source the feed may list opportunities from (Feature Brief §5). */
export type ExternalSource = {
  id: string;
  name: string;
  domain: string;
  homepage: string;
  /** How listings arrive. Only API/feed/partner/permitted collection: never scraping against terms. */
  method: "api" | "feed" | "partner" | "manual";
  /** The permission or terms that allow us to list this source's opportunities. */
  basis: string;
  status: "trusted" | "probation" | "paused";
  categories: OpportunityCategory[];
  /** How often listings from this source are re-checked for availability. */
  checkEveryHours: number;
  lastSyncAt: string;
  addedAt: string;
  /** RSS/Atom URL for `method: "feed"` sources (read by the feed worker). */
  feedUrl?: string;
  /** Applied to items the feed worker adds (feeds don't say what kind of opportunity an item is). */
  defaultType?: OpportunityType;
  defaultRegions?: Region[];
};

export type ListingAvailability = "active" | "expired" | "unavailable";

/** An opportunity hosted elsewhere. Always links to the original page and keeps its source. */
export type ExternalListing = {
  id: string;
  slug: string;
  sourceId: string;
  /** The official listing/application page. */
  url: string;
  title: string;
  organisation: string;
  summary: string;
  description: string[];
  type: OpportunityType;
  location: string;
  remote: boolean;
  regions: Region[];
  eligibility?: string[];
  amount?: { min?: number; max: number; currency: CurrencyCode; per?: string };
  compensation?: string;
  /** Absent = rolling or not stated by the source. */
  closesAt?: string;
  postedAt: string;
  fetchedAt: string;
  lastCheckedAt: string;
  availability: ListingAvailability;
  /** Interest categories (mocks/categories) used for personalisation. */
  categorySlugs: string[];
  skills?: string[];
  /** Moderation state. Only `approved` listings reach the feed. */
  review: "pending" | "approved" | "rejected";
  /* Set when loaded from Supabase (Phase 1). Mock listings resolve these from local state instead. */
  source?: ExternalSource;
  reviewDecision?: "approved" | "rejected" | "duplicate";
  reviewReason?: string;
  reviewedAt?: string;
  removed?: boolean;
};

export type ListingReportReason = "inaccurate" | "expired" | "suspicious" | "fee" | "duplicate" | "other";
export type ListingReport = {
  id: string;
  listingId: string;
  listingTitle: string;
  reason: ListingReportReason;
  details?: string;
  reporter?: string;
  at: string;
};

export type Opportunity = {
  id: string;
  slug: string;
  orgId: string;
  type: OpportunityType;
  title: string;
  summary: string;
  description: string[];
  /** Funding amount or range, where relevant. */
  amount?: { min?: number; max: number; currency: CurrencyCode; per?: string };
  compensation?: string;
  location: string;
  remote: boolean;
  eligibility: string[];
  requiredDocuments: string[];
  instructions: string;
  selectionCriteria: string[];
  categorySlugs: string[];
  skills?: string[];
  opensAt: string;
  closesAt: string;
  status: "draft" | "open" | "closed" | "unpublished";
  applicants: number;
  /** false = apply on the organisation's site (external link). */
  applyOnPlatform: boolean;
  externalUrl?: string;
  /** Funding initiatives: declared budget and committed/distributed so far. */
  budget?: { declared: number; committed: number; distributed: number };
  image: string;
  /** Database opportunities carry their organisation (the demo looks it up in mocks/institutions). */
  org?: Pick<Institution, "id" | "slug" | "name" | "logo" | "kind" | "location" | "verification">;
  /** Set when a Commonplace admin unpublished it. */
  unpublishedReason?: string;
};

export type ApplicationStatus =
  "draft" | "submitted" | "under_review" | "shortlisted" | "accepted" | "rejected" | "completed" | "withdrawn";
export type Application = {
  id: string;
  opportunityId: string;
  /** User id of the applicant. */
  applicantId: string;
  applicantName: string;
  applicantAvatar?: string;
  applicantCreatorId?: string;
  status: ApplicationStatus;
  submittedAt: string;
  pitch: string;
  answers: { q: string; a: string }[];
  documents: string[];
  timeline: { status: ApplicationStatus; date: string; note?: string }[];
  decisionNote?: string;
};

/* ───────────── Fulfilment & vendors (WDP §6) ───────────── */

export type Vendor = {
  id: string;
  name: string;
  categories: string[];
  location: string;
  coverage: string[];
  verification: "verified" | "pending";
  status: "active" | "paused";
  orders: number;
  onTimeRate: number; // 0–1
  disputeRate: number; // 0–1
  joinedAt: string;
};

/* ───────────── Supporters & recognition (PD §7) ───────────── */

export type Badge = { id: string; label: string; description: string; icon: string };
export type SupporterStats = {
  /** Person (creator id) or user id for supporter-only accounts. */
  id: string;
  name: string;
  username?: string;
  avatar: string;
  location: string;
  creatorsSupported: number;
  raisesSupported: number;
  /** Comments, feedback and shares counted as community participation. */
  communityActions: number;
  badges: string[];
  /** Only people who opt in appear on public leaderboards. */
  public: boolean;
  supportedRaiseIds: string[];
};
