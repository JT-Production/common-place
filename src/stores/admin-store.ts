"use client";
/**
 * In-memory admin simulation: status overrides + audit entries for this session.
 * UI-level only. Real moderation must run server-side with role checks and
 * write to an append-only audit table.
 */
import { create } from "zustand";
import { auditLogs } from "@/mocks/admin";
import type { AuditLog, Vendor } from "@/types";

type AdminState = {
  /** entityId -> new status. Keys are namespaced where ids could collide: `ful:<raiseId>` (fulfilment stage), `ext:<raiseId>` (extension decision). */
  overrides: Record<string, string>;
  /** raiseId -> vendorId chosen by Commonplace (WDP §6.3 — recipients never choose). */
  assignments: Record<string, string>;
  localVendors: Vendor[];
  assignVendor: (raiseId: string, vendorId: string, raiseTitle: string, vendorName: string) => void;
  addVendor: (v: Vendor) => void;
  log: AuditLog[];
  act: (entityId: string, status: string, action: string, target: string, reason?: string) => void;
};

const entry = (action: string, target: string, reason?: string): AuditLog => ({
  id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  actor: "Ngozi Eze",
  action: reason ? `${action} — “${reason}”` : action,
  target,
  date: new Date().toISOString(),
});

export const useAdmin = create<AdminState>((set) => ({
  overrides: {},
  assignments: {},
  localVendors: [],
  assignVendor: (raiseId, vendorId, raiseTitle, vendorName) =>
    set((s) => ({
      assignments: { ...s.assignments, [raiseId]: vendorId },
      overrides: { ...s.overrides, [`ful:${raiseId}`]: "procurement" },
      log: [entry(`Assigned vendor ${vendorName}`, raiseTitle), ...s.log],
    })),
  addVendor: (v) =>
    set((s) => ({ localVendors: [...s.localVendors, v], log: [entry("Registered vendor", v.name), ...s.log] })),
  log: auditLogs,
  act: (entityId, status, action, target, reason) =>
    set((s) => ({
      overrides: { ...s.overrides, [entityId]: status },
      log: [entry(action, target, reason), ...s.log],
    })),
}));
