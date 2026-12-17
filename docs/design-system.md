# Design system

One visual language drawn from the five references (dotted analytics, bento cards, soft blue hero gradient, immersive imagery, pill controls, floating mobile nav). No reference logos, names or content were copied.

## Tokens (`src/app/globals.css`)

All colours are CSS variables, mapped to Tailwind via `@theme inline` (`bg-lime`, `text-info`, `bg-success-soft`, …).

| Token                     | Light     | Dark             | Use                                                       |
| ------------------------- | --------- | ---------------- | --------------------------------------------------------- |
| `--background`            | `#f7f7f5` | `#101110`        | page                                                      |
| `--card`                  | `#ffffff` | `#181a18`        | surfaces                                                  |
| `--secondary` / `--muted` | `#efefed` | `#202320`        | raised/inset surfaces, chips                              |
| `--border`                | `#e5e5e3` | `#303430`        | hairlines                                                 |
| `--primary`               | `#141414` | light foreground | primary buttons                                           |
| `--lime`                  | `#d4fa38` | same             | brand accent, always with `--lime-foreground` (`#141414`) |

### Accent roles (use one or two per screen, never all)

| Accent   | Tokens                                      | Meaning                                                        |
| -------- | ------------------------------------------- | -------------------------------------------------------------- |
| Lime     | `lime`, `lime-soft`                         | brand, key CTAs ("Start a Raise", "Contribute now"), selection |
| Green    | `funding`, `success`, `chart-1`             | funding progress, success states                               |
| Blue     | `info`, `sky`, `chart-2`, `--hero-gradient` | discovery, informational banners, verified badge               |
| Orange   | `orange`, `warning`, `chart-3`              | warnings, analytics emphasis, pending                          |
| Lavender | `lavender`                                  | sparing creator highlights only                                |
| Red      | `destructive`                               | destructive actions, failures                                  |

The dark theme is designed rather than inverted. Surfaces step up in lightness (`#101110` → `#181a18` → `#202320`), soft accent backgrounds become low-alpha tints, and the focus ring turns lime.

## Typography

- **Plus Jakarta Sans** (`--font-display`) for headings and large numbers, with tight tracking.
- **Geist** (`--font-sans`) for UI and body text.
- Both are loaded with `next/font`.
- Money and counts use `.tabular` (tabular-nums).

## Shape and depth

- Radius scale is based on `--radius: 1rem`. Cards use `rounded-2xl`/`3xl`, and controls are pills (`pill` prop on Button).
- Depth comes from borders and tonal surfaces. Shadows are near-absent, and there is no glassmorphism.

## Components

- **`components/ui`:**
  - Button (variants `default · lime · secondary · outline · ghost · destructive · link`, sizes `sm · md · lg · icon · icon-sm`, plus `asChild` and `pill`).
  - Card, Input, Textarea, NativeSelect, Label, Badge, Progress, Avatar, Skeleton, Switch, Tabs, DropdownMenu.
  - Dialog, which is centred on desktop, a bottom sheet on mobile, and requires a `title`.
- **`components/shared`:**
  - Cards and progress: RaiseCard / FeaturedRaiseCard, RaiseProgress, CreatorInline, SaveButton.
  - Status badges: RaiseStatusBadge, StatusPill, ContributionStatusBadge.
  - Charts and metrics: MetricCard, DotChart / DotSpark (accessible SVG plus a hidden data table).
  - DataTable: search, filter tabs, sort, pagination, and a card list on mobile.
  - ConfirmDialog, with an optional required reason.
  - States: EmptyState, NoResults, ErrorState, PermissionDenied.
  - DemoBanner, SearchBar, StepIndicator, FormField, PageHeader / SectionHeader / Container.

## Responsive behaviour

- Mobile is its own layout, not a shrunk desktop.
- The app area has a floating bottom nav with a central lime "create" action.
- Raise detail swaps the sticky side panel for a sticky bottom "Contribute now" bar.
- Tables become card lists, and filter rows scroll horizontally.
- Grid children that contain scrollers use `min-w-0`. `Card` includes it by default.
- Every main route was checked at 390px for horizontal overflow.

## Accessibility

- Text and accent pairs are chosen for WCAG AA. Lime is always paired with near-black text.
- There is a visible focus ring on every interactive element, and a skip link to `#main`.
- Icon-only buttons have `aria-label`s, and form errors are linked through `aria-describedby`.
- Charts expose a data table for screen readers.
- `prefers-reduced-motion` disables transitions globally, and the single Motion animation (checkout success) respects it.
