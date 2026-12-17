# Commonplace — frontend

A complete, navigable frontend for **Commonplace**: a portfolio-led social platform where people share their work, get discovered, and access support. Funding comes through **Raises** (for a specific item, service or resource, fulfilled by Commonplace through partner vendors) and through **opportunities** (grants, sponsorships, programmes) published by verified institutions.

> **This is a demo build on mock data.** Individual accounts use real Supabase Auth (see below); institution/admin accounts, payments, identity verification and admin moderation are **simulated in the browser** and are not secure. Nothing is charged, nothing leaves your machine. See [`docs/backend-integration.md`](docs/backend-integration.md) for what must move to the server.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

| Script                            | What it does                                        |
| --------------------------------- | --------------------------------------------------- |
| `npm run dev`                     | Dev server (Turbopack)                              |
| `npm run build` / `npm start`     | Production build / serve                            |
| `npm run lint`                    | ESLint (`eslint-config-next`, React Compiler rules) |
| `npm run typecheck`               | `tsc --noEmit` (strict)                             |
| `npm run format` / `format:check` | Prettier + Tailwind class sorting                   |
| `npm run check`                   | typecheck + lint + format check                     |

> **Package manager:** the brief asked for pnpm. It wasn't available in the build environment, so the repo ships a `package-lock.json` and these docs use npm. Switching is safe: `pnpm import && rm package-lock.json`.

Copy `.env.example` to `.env.local` and set the Supabase URL + anon key to enable real individual accounts, then run `supabase/migrations/0001_profiles.sql` in the Supabase SQL editor. Without env vars the whole app runs as a local demo.

## Trying the demo

- **You start signed out** and can browse the feed, Discover, Raises, opportunities, profiles and the leaderboard.
- **Personas** (`/sign-in`): any email and password sign you in as _Tobi Adeyemi_ (individual: posts, Raises, applications). **Demo institution** is _Kora Audio_ (workspace, applications queue). **Demo admin** opens `/admin`.
- **Sign up** as an **Individual** (verify email → short onboarding) or an **Institution** (verify email → organisation profile). New institutions are unverified, so they can draft opportunities but not publish them.
- **Try the opportunity loop:** as Tobi, apply at `/opportunities/kora-creator-sponsorship/apply`. Sign in as the institution, accept the application in `/workspace/applications`, then sign back in as Tobi to see the decision in `/applications`. Opportunities the institution publishes appear at `/opportunities/lop-…` in the same browser.
- **Fulfilment:** funded Raises are never paid out. In `/admin/fulfilment`, assign a vendor and advance delivery. Recipients confirm receipt in _My Raises → Fulfilment_.
- **Create a Raise** (`/create-raise`): fixed target by default, flexible only with a disclosed outcome, a required deadline (7-day default), specs per item, and the exact need with evidence.
- **Contribute** via `/contribute/<raiseId>`; guests are allowed.
- **Reset demo state:** clear site data. Persisted `localStorage` keys are prefixed `cp-`; admin actions are memory-only.
- Demo "today" is fixed at **30 Nov 2026** (`TODAY` in `src/lib/formatters.ts`).

## Stack

Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4 (CSS-variable tokens), Radix primitives with custom shadcn-style components, Lucide icons, next-themes, React Hook Form + Zod, TanStack Query, Zustand (persisted client state only), Recharts (lazy-loaded), Motion (one success animation), Sonner, date-fns.

## Project map

```
src/
  app/                 routes — (public) (social) (auth) (onboarding) (checkout) (app) workspace/ admin/
  components/ui/       primitives (Button, Card, Dialog, Tabs, …)
  components/shared/   product components (RaiseCard, DotChart, DataTable, states, …)
  components/layouts/  Navbar, Footer, Sidebar, AppTopbar, MobileNav, AppShell
  features/<domain>/   feature UI + logic (social, discover, profile, opportunities, workspace, raises, admin, …)
  services/            data-access boundary (swap mocks → Supabase here)
  stores/              Zustand stores (session, social, opportunity, saved, activity, draft, admin)
  mocks/               typed, internally consistent demo data
  config/              site, navigation, fees (placeholder), fulfilment (stages, refund rules)
  lib/                 formatters, utils, env, supabase/ (integration notes)
  types/               domain types
docs/                  architecture · design-system · routes · backend-integration · decisions
```

## Documentation

- [Architecture](docs/architecture.md): layering, rendering strategy, state.
- [Design system](docs/design-system.md): tokens, accent roles, components, accessibility.
- [Routes](docs/routes.md): every page and what it covers.
- [Roadmap](ROADMAP.md): what's live, what's simulated, and the order to integrate the rest.
- [Phase 0 setup](docs/phase-0-setup.md): Supabase, Vercel, Resend, Turnstile and Google, step by step.
- [Backend integration](docs/backend-integration.md): Supabase schema, RLS, payments, what's simulated.
- [Decisions](docs/decisions.md): open product questions and how the UI keeps them configurable.
