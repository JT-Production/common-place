import { COMMONPLACE_FULFILMENT } from "@/config/fulfilment";

/** Marketing navbar (landing + info pages). Points into the social product. */
export const publicNav = [
  { label: "Feed", href: "/feed" },
  { label: "Discover", href: "/discover" },
  { label: "Raises", href: "/raises" },
  { label: "Opportunities", href: "/opportunities" },
  { label: "Leaderboard", href: "/leaderboard" },
  { label: "How it works", href: "/how-it-works" },
];

/** Primary social navigation (Product Direction §8). Messaging is a later phase. */
export const socialNav = [
  { label: "Home", href: "/feed", icon: "Home" },
  { label: "Discover", href: "/discover", icon: "Compass" },
  { label: "Raises", href: "/raises", icon: "Rocket" },
  { label: "Opportunities", href: "/opportunities", icon: "Briefcase" },
  { label: "Leaderboard", href: "/leaderboard", icon: "Trophy" },
  { label: "Notifications", href: "/notifications", icon: "Bell" },
  { label: "Profile", href: "/profile", icon: "UserRound" },
] as const;

/** Individual dashboard (Development Proposal §4.2). */
export const appNav = [
  { label: "Overview", href: "/dashboard", icon: "LayoutGrid" },
  { label: "My Raises", href: "/my-raises", icon: "HandHeart" },
  { label: "Contributions", href: "/contributions", icon: "HandCoins" },
  { label: "Applications", href: "/applications", icon: "FileCheck2" },
  { label: "Saved", href: "/saved", icon: "Bookmark" },
] as const;

/** Institution workspace (Development Proposal §4.3). Grants/sponsorships are opportunity types. */
export const workspaceNav = [
  { label: "Overview", href: "/workspace", icon: "LayoutGrid" },
  { label: "Opportunities", href: "/workspace/opportunities", icon: "Megaphone" },
  { label: "Applications", href: "/workspace/applications", icon: "Inbox" },
  { label: "Funding", href: "/workspace/funding", icon: "ChartColumn" },
  { label: "Org profile", href: "/workspace/profile", icon: "Building2" },
] as const;

export const appNavSecondary = [
  { label: "Settings", href: "/settings", icon: "Settings" },
  { label: "Support", href: "/support", icon: "LifeBuoy" },
] as const;

/** Admin console (Development Proposal §7). Grouped in the sidebar by `group`. */
export const adminNav = [
  { label: "Overview", href: "/admin", icon: "LayoutGrid", group: "Console" },
  { label: "Raise reviews", href: "/admin/raises", icon: "ClipboardCheck", group: "Console" },
  { label: "Extensions", href: "/admin/extensions", icon: "CalendarClock", group: "Console" },
  // MVP: creators are paid out and post proof; the vendor model is switched off (config/fulfilment.ts).
  ...(COMMONPLACE_FULFILMENT
    ? ([
        { label: "Fulfilment", href: "/admin/fulfilment", icon: "Truck", group: "Console" },
        { label: "Vendors", href: "/admin/vendors", icon: "Store", group: "Console" },
      ] as const)
    : ([{ label: "Payouts & proof", href: "/admin/fulfilment", icon: "Receipt", group: "Console" }] as const)),
  { label: "Users", href: "/admin/users", icon: "Users", group: "People" },
  { label: "Institutions", href: "/admin/institutions", icon: "Building2", group: "People" },
  { label: "Opportunities", href: "/admin/opportunities", icon: "Briefcase", group: "People" },
  { label: "Verification", href: "/admin/verification", icon: "BadgeCheck", group: "People" },
  { label: "Transactions", href: "/admin/transactions", icon: "ArrowLeftRight", group: "Finance" },
  { label: "Refunds", href: "/admin/refunds", icon: "RotateCcw", group: "Finance" },
  { label: "Reports", href: "/admin/reports", icon: "Flag", group: "Safety" },
  { label: "Disputes", href: "/admin/disputes", icon: "Scale", group: "Safety" },
  { label: "Support", href: "/admin/support", icon: "LifeBuoy", group: "Safety" },
  { label: "Star Radar", href: "/admin/stars", icon: "Sparkles", group: "Platform" },
  { label: "Categories", href: "/admin/categories", icon: "Shapes", group: "Platform" },
  { label: "Analytics", href: "/admin/analytics", icon: "ChartColumn", group: "Platform" },
  { label: "Audit log", href: "/admin/audit-log", icon: "ScrollText", group: "Platform" },
  { label: "Settings", href: "/admin/settings", icon: "Settings", group: "Platform" },
] as const;
