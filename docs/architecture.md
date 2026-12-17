# Architecture

## Layers

```
app/ (routes, layouts, metadata)      ← thin: fetch via services, compose features
  └─ features/<domain>/               ← stateful UI, forms, flows
       └─ components/shared, ui/      ← presentational, reusable
services/                              ← the ONLY place that knows where data comes from
mocks/                                 ← demo data behind services
stores/                                ← client-only state (Zustand)
config/                                ← policy + navigation, no logic beyond pure helpers
```

Rule of thumb: pages never import from `mocks/` for **primary** data when a service exists (`raisesService`). Some secondary demo data (notifications, admin queues, analytics series) is still read directly from `mocks/`. These are marked as integration points in [backend-integration.md](backend-integration.md).

## Rendering

- **Server Components by default.** Public pages, raise detail, creator profiles, admin detail pages and content pages are RSC.
- **Static generation:** `/raises/[slug]`, `/u/[username]`, `/posts/[id]`, `/opportunities/[slug]`, `/org/[slug]` and `/categories/[slug]` use `generateStaticParams`.
- **Client Components** only where needed:
  - interactive flows: checkout, create-raise wizard, settings, admin tables;
  - anything that reads persisted client state: session, saved, drafts;
  - the explore grid, which uses TanStack Query with URL-driven filters.
- **Route groups:**
  - `(public)` adds the marketing Navbar and Footer.
  - `(auth)` and `(onboarding)` use minimal split layouts.
  - `(checkout)` is a focused layout with no global nav.
  - `(social)` uses `AppShell variant="social"`: feed, Discover, Raises, opportunities, profiles, leaderboard. It's browsable signed out.
  - `(app)` uses `AppShell` (sidebar on desktop, bottom nav on mobile) for the individual dashboard.
  - `workspace/` uses `AppShell variant="workspace"`, for institution accounts only.
  - `admin/` is a real URL segment using `AppShell variant="admin"`.
- **Boundaries:** root `loading.tsx` (skeleton grid), `error.tsx` (retry) and `not-found.tsx`. Detail pages call `notFound()` for unknown IDs.
- **Charts:** Recharts is loaded with `next/dynamic` (`features/analytics/analytics-charts.tsx`) so it never sits in the initial bundle. Most charts are the lightweight SVG `DotChart`.

## State

| Kind             | Where                                           | Notes                                                                                |
| ---------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| Server/data      | `services/*` (+ TanStack Query in explore)      | async signatures already match a network API                                         |
| URL state        | search params                                   | explore filters, search, `?tab=` in settings and raise manager, pagination           |
| Form state       | React Hook Form + Zod (`features/*/schemas.ts`) |                                                                                      |
| Persisted client | Zustand + `persist`                             | `session`, `saved`, `activity` (contributions, follows, read notifications), `draft` |
| Ephemeral admin  | `useAdmin` (memory only)                        | moderation overrides and audit entries, reset on reload                              |

Persisted stores use `skipHydration`. `StoreHydrator` (in `providers.tsx`) rehydrates them after mount, and components gate on `useHydrated()` to avoid SSR mismatches.

## Access control (simulated)

Visitors start signed out. `AppShell` shows a sign-in / create-account prompt when there is no session, and `PermissionDenied` when a non-admin opens `/admin`. Non-admins never see the admin navigation.

Routes listed in `ONBOARDING_REQUIRED` (`src/lib/redirect.ts`, currently `/create-raise`) redirect to sign-up when signed out, and to onboarding when `user.onboarded === false`, with a validated `?next=` back. Seeded demo users omit `onboarded` and count as onboarded. **This is UI only.** Real enforcement must live in middleware or server checks plus database RLS (see backend-integration.md).

## Conventions

- Money is formatted only through `formatMoney` and displayed with the `tabular` utility.
- Dates are formatted only through `formatDate` / `relative`, relative to `TODAY`.
- Colours come only from tokens. There are no hex values in components, apart from a few fixed overlay text colours on photography.
- Every simulated action says so, through a `DemoBanner`, inline copy or toast text.
