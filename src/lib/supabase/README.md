# Supabase integration boundary

Individual-account auth is live. See "Individual auth" in `docs/backend-integration.md`.

- `client.ts`: browser client (singleton). Returns `null` without env vars, and the app then runs as a local demo.
- `server.ts`: cookie-based server client for Route Handlers / Server Components (not used yet).
- `auth.ts`: `profiles` row ↔ app `User`, `loadAppUser`, `saveProfile`, and friendly error messages.
- SQL lives in `supabase/migrations/`. Run new files in the Supabase SQL editor in order.

Rules: never import a service-role key into client code. Data access is enforced by RLS, not by the UI.
Next: replace `src/services/*` one at a time. The UI depends only on their return types.
