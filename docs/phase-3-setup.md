# Phase 3 setup (Raises on Supabase)

The code is done. These are one-time steps in Supabase.

## 1. Run the SQL (Supabase → SQL Editor)

| Order | File                                  | Notes                                                                                                                                                                         |
| ----- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `supabase/migrations/0005_raises.sql` | Raises, media, breakdown, evidence, saves, updates, extensions, contributions, the workflow functions, and the `raise-media` / `raise-evidence` buckets. Needs 0002 and 0004. |

Paste the whole file and click **Run**. It's safe to run again.

Check it worked:

```sql
select count(*) from public.raises;                         -- 0
select id, public from storage.buckets where id like 'raise-%';  -- raise-media true, raise-evidence false
```

## 2. Close Raises when their deadline passes (recommended)

Turn on **pg_cron** (Database → Extensions → `pg_cron`), then run:

```sql
select cron.schedule('close-ended-raises', '5 0 * * *', $$select public.close_ended_raises()$$);
```

This runs at 00:05 UTC daily. Until it's scheduled, a Raise past its deadline still shows as live, but the
Contribute button stays disabled ("opening soon") in Phase 3, so nothing can go wrong in the meantime.

## 3. Try the flow

1. Sign in, open **Create a Raise** and go through the steps. Each **Continue** saves the draft to your account.
2. Submit. It appears in **My Raises → In review**, and in **Admin → Raises** with a badge.
3. As an admin, open it: check the evidence (opens a private, 5-minute link), then **Approve** or **Reject with
   reason**. The creator gets a notification either way.
4. Rejected Raises show the reason in My Raises → **Edit & resubmit**.
5. Approved Raises are public at `/raises/<slug>`, show up in Explore, Discover and the Home sidebar, and can be
   saved. Contribute shows **Contributions opening soon** until Phase 4.
6. On a live Raise: **My Raises → Manage → Updates** posts an update (everyone who saved it is notified), and the
   **Deadline** card requests a one-time extension of up to 7 days, which admins decide in **Admin → Extensions**.

## What the database guarantees

- Only the creator can edit a draft; nobody can publish their own Raise or change its status from the browser.
- After submission, the creator can only edit the summary and story.
- `raised` and `supporters` are recomputed from succeeded contributions. The browser can't write contributions
  at all; the Phase 4 payment webhook will.
- Evidence files and rows are visible only to the creator and admins.
- Every submit, approve, reject, cancel and extension decision is in `audit_logs`.

The RLS rules are covered by `supabase/tests/pglite-rls.mjs` (Phase 3 section is asserted):

```bash
npm i --no-save @electric-sql/pglite && node supabase/tests/pglite-rls.mjs --quiet
```
