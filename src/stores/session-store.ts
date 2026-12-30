"use client";
/**
 * Who is signed in, for the UI.
 *
 * - **Individual accounts use Supabase Auth.** `SupabaseAuthSync` (components/providers) mirrors the
 *   Supabase session into `user` (with `authSource: "supabase"`); tokens stay in Supabase's cookies,
 *   never here. Data access is enforced by Row Level Security, not by this store.
 * - **Demo personas** (seeded individual, institution, admin) and institution sign-up are still
 *   simulated locally, so the institution and admin areas can be explored.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AccountType, User } from "@/types";

export type Persona = "member" | "admin" | "institution";
const personas: Record<Persona, User> = { member: demoMember, admin: demoAdmin, institution: demoInstitution };
import { toast } from "sonner";
import { demoAdmin, demoInstitution, demoMember } from "@/mocks/users";
import { now } from "@/lib/formatters";
import { toUsername } from "@/lib/username";
import { getSupabase } from "@/lib/supabase/client";
import { loadAppUser, saveProfile, type ProfileWrite } from "@/lib/supabase/auth";
import { DEMO_MODE } from "@/config/demo";
import { useSaved } from "./saved-store";
import { useActivity } from "./activity-store";
import { emptySocial, useSocial } from "./social-store";
import { useOpportunities } from "./opportunity-store";

type OnboardingProfile = Pick<User, "name" | "username"> &
  Required<Pick<User, "headline" | "location" | "interests">> &
  Pick<User, "bio">;

type ProfilePatch = Partial<
  Pick<User, "name" | "username" | "email" | "country" | "headline" | "location" | "bio" | "profile" | "avatar">
>;

type SessionState = {
  user: User | null;
  /** Id of the account the local (browser-only) saves, posts and applications belong to. */
  dataOwner?: string;
  /** Demo sign-in as one of the seeded personas. Signs out of Supabase first. */
  signIn: (as?: Persona) => void;
  /** Set the signed-in Supabase user. Clears browser-only data if it belonged to someone else. */
  setAuthUser: (user: User) => void;
  /** Creates a brand-new LOCAL (simulated) account — used for institution sign-up, or everything when Supabase isn't configured. */
  signUp: (input: { name: string; email: string; accountType?: AccountType; orgName?: string }) => void;
  /** Finish onboarding. Supabase accounts are saved to `public.profiles`. Resolves to an error message or null. */
  completeOnboarding: (profile: OnboardingProfile) => Promise<string | null>;
  signOut: () => void;
  /**
   * Update profile fields. Supabase accounts are saved to `public.profiles` first and only applied
   * locally if that succeeds. Resolves to a user-facing error message, or null on success.
   */
  updateProfile: (patch: ProfilePatch) => Promise<string | null>;
  /** Re-read the signed-in Supabase user (e.g. after verification or organisation changes made in the database). */
  refreshUser: () => Promise<void>;
};

/** Browser-only demo data (saves, follows, posts, applications) starts empty for a new account. */
function resetLocalData() {
  useSaved.setState({ ids: [], following: [] });
  useActivity.setState({ contributions: [], readNotifications: [] });
  useSocial.setState(emptySocial);
  useOpportunities.setState({ saved: [], localApplications: [], decisions: {}, reviewNotes: {} });
}

function toProfileWrite(patch: ProfilePatch, current: User): ProfileWrite {
  const w: ProfileWrite = {};
  if (patch.name !== undefined) w.name = patch.name;
  if (patch.username !== undefined) w.username = patch.username;
  if (patch.country !== undefined) w.country = patch.country;
  if (patch.avatar !== undefined) w.avatar_url = patch.avatar || null;
  const headline = patch.headline ?? patch.profile?.headline;
  const location = patch.location ?? patch.profile?.location;
  const bio = patch.bio ?? patch.profile?.bio;
  if (headline !== undefined) w.headline = headline;
  if (location !== undefined) w.location = location;
  if (bio !== undefined) w.bio = bio || null;
  if (patch.profile) {
    // headline/location/bio live in columns; the rest of the portfolio goes in `details`.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { headline: _h, location: _l, bio: _b, ...rest } = { ...current.profile, ...patch.profile };
    w.details = rest;
  }
  return w;
}

const signOutOfSupabase = (user: User | null) => {
  if (user?.authSource === "supabase") void getSupabase()?.auth.signOut();
};

export const useSession = create<SessionState>()(
  persist(
    (set, get) => ({
      // Visitors start signed out.
      user: null,
      signIn: (as = "member") => {
        if (!DEMO_MODE) return;
        signOutOfSupabase(get().user);
        set({ user: personas[as] });
      },
      setAuthUser: (user) => {
        if (get().dataOwner !== user.id) resetLocalData();
        set({ user, dataOwner: user.id });
      },
      signUp: ({ name, email, accountType = "individual", orgName }) => {
        // A new account has no demo history: clear locally-seeded saves, follows and activity.
        resetLocalData();
        signOutOfSupabase(get().user);
        const id = `u-local-${Date.now().toString(36)}`;
        set({
          dataOwner: id,
          user: {
            id,
            name,
            email,
            username: toUsername(name),
            avatar: "",
            role: "member",
            accountType,
            // A new institution is unverified and cannot publish until reviewed (WDP §4.3).
            orgName: accountType === "institution" ? orgName : undefined,
            verification: "unverified",
            status: "active",
            country: "",
            joinedAt: now().toISOString(),
            // Institutions complete their organisation profile + verification in the workspace instead.
            onboarded: accountType === "institution",
            newAccount: true,
          },
        });
      },
      completeOnboarding: async (profile) => {
        const user = get().user;
        if (!user) return "You're signed out.";
        if (user.authSource === "supabase") {
          const sb = getSupabase();
          if (!sb) return "Supabase isn't configured.";
          const error = await saveProfile(sb, user.id, {
            name: profile.name,
            username: profile.username,
            headline: profile.headline,
            location: profile.location,
            bio: profile.bio ?? null,
            interests: profile.interests,
            onboarded: true,
          });
          if (error) return error;
        }
        set((s) => (s.user ? { user: { ...s.user, ...profile, onboarded: true } } : s));
        return null;
      },
      signOut: () => {
        signOutOfSupabase(get().user);
        set({ user: null });
      },
      updateProfile: async (patch) => {
        const user = get().user;
        if (!user) return "You're signed out.";
        if (user.authSource === "supabase") {
          const sb = getSupabase();
          if (!sb) return "Supabase isn't configured.";
          const write = toProfileWrite(patch, user);
          if (Object.keys(write).length) {
            const error = await saveProfile(sb, user.id, write);
            if (error) {
              toast.error("Couldn't save your profile", { description: error });
              return error;
            }
          }
          // Email changes go through Supabase Auth (confirmation link), not here.
          const { email: _email, ...rest } = patch; // eslint-disable-line @typescript-eslint/no-unused-vars
          patch = rest;
        }
        // Merge `profile` rather than replacing it: a partial save (e.g. only the portfolio) must not drop
        // skills, socials or privacy — and on Supabase the next save would write that loss to the database.
        set((s) =>
          s.user
            ? {
                user: {
                  ...s.user,
                  ...patch,
                  ...(patch.profile ? { profile: { ...s.user.profile, ...patch.profile } } : {}),
                },
              }
            : s,
        );
        return null;
      },
      refreshUser: async () => {
        const user = get().user;
        const sb = getSupabase();
        if (!sb || user?.authSource !== "supabase") return;
        const {
          data: { session },
        } = await sb.auth.getSession();
        if (!session || session.user.id !== user.id) return;
        const fresh = await loadAppUser(sb, session.user, user);
        set((s) => (s.user?.id === fresh.id ? { user: { ...s.user, ...fresh } } : s));
      },
    }),
    {
      name: "cp-session",
      skipHydration: true,
      // v0 defaulted to a signed-in persona; v1 starts signed out; v2 adds account types.
      version: 2,
      migrate: () => ({ user: null }),
    },
  ),
);
