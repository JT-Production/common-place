import type { Badge } from "@/types";

/** Recognition is not only about money (PD §7): most badges reward breadth and participation. */
export const badges: Badge[] = [
  {
    id: "community-builder",
    label: "Community builder",
    description: "Supported 10+ different creators",
    icon: "Users",
  },
  {
    id: "early-believer",
    label: "Early believer",
    description: "Backed 5 Raises in their first 48 hours",
    icon: "Sparkles",
  },
  {
    id: "steady-supporter",
    label: "Steady supporter",
    description: "Supported someone every month for 3 months",
    icon: "CalendarCheck",
  },
  {
    id: "helpful-voice",
    label: "Helpful voice",
    description: "25+ thoughtful comments and feedback",
    icon: "MessageCircle",
  },
  {
    id: "first-backer",
    label: "First backer",
    description: "First supporter on a Raise that went on to be funded",
    icon: "Flag",
  },
];
export const getBadge = (id: string) => badges.find((b) => b.id === id);
