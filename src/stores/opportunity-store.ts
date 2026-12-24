"use client";
/**
 * Local opportunity/application state (WDP §4.4, PD §6). Simulated only:
 * - individuals: saved opportunities + applications submitted in this browser
 * - institutions: opportunities drafted/published here + review decisions
 * Future tables: saved_opportunities, applications, application_events, opportunities.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistToggle } from "@/lib/backend/sync";
import type { Application, ApplicationStatus, Opportunity } from "@/types";

type Decision = { status: ApplicationStatus; note?: string; date: string };

type OpportunityState = {
  saved: string[];
  localApplications: Application[];
  /** Status changes on seeded applications (withdrawals by applicants, decisions by institutions). */
  decisions: Record<string, Decision[]>;
  /** Internal reviewer notes per application (institution only). */
  reviewNotes: Record<string, string>;
  localOpportunities: Opportunity[];
  /** Status overrides on seeded opportunities (close / unpublish / reopen). */
  opportunityStatus: Record<string, Opportunity["status"]>;
  toggleSave: (opId: string) => boolean;
  apply: (a: Application) => void;
  decide: (applicationId: string, status: ApplicationStatus, note?: string) => void;
  setReviewNote: (applicationId: string, note: string) => void;
  addOpportunity: (o: Opportunity) => void;
  setOpportunityStatus: (opId: string, status: Opportunity["status"]) => void;
};

export const useOpportunities = create<OpportunityState>()(
  persist(
    (set, get) => ({
      saved: ["op4", "op9"],
      localApplications: [],
      decisions: {},
      reviewNotes: {},
      localOpportunities: [],
      opportunityStatus: {},
      toggleSave: (id) => {
        const on = !get().saved.includes(id);
        const flipSave = (want: boolean) =>
          set({ saved: want ? [...new Set([...get().saved, id])] : get().saved.filter((x) => x !== id) });
        flipSave(on);
        persistToggle("saveOpportunity", id, on, () => flipSave(!on));
        return on;
      },
      apply: (a) => set((s) => ({ localApplications: [a, ...s.localApplications] })),
      decide: (id, status, note) =>
        set((s) => ({
          decisions: {
            ...s.decisions,
            [id]: [...(s.decisions[id] ?? []), { status, note, date: new Date().toISOString() }],
          },
        })),
      setReviewNote: (id, note) => set((s) => ({ reviewNotes: { ...s.reviewNotes, [id]: note } })),
      addOpportunity: (o) => set((s) => ({ localOpportunities: [o, ...s.localOpportunities] })),
      setOpportunityStatus: (id, status) =>
        set((s) => ({ opportunityStatus: { ...s.opportunityStatus, [id]: status } })),
    }),
    { name: "cp-opportunities", skipHydration: true },
  ),
);

/** Applies local decisions on top of a seeded application. */
export function withDecisions(a: Application, decisions: Record<string, Decision[]>): Application {
  const d = decisions[a.id];
  if (!d?.length) return a;
  const last = d[d.length - 1]!;
  return {
    ...a,
    status: last.status,
    decisionNote: last.note ?? a.decisionNote,
    timeline: [...a.timeline, ...d.map((x) => ({ status: x.status, date: x.date, note: x.note }))],
  };
}
