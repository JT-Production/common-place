# Admin console + support: setup

The cleanup pass connects the rest of the admin console and Support to the database.

## 1. Run the migration

In the Supabase dashboard → **SQL editor**, paste and run
[`supabase/migrations/0006_admin_support.sql`](../supabase/migrations/0006_admin_support.sql).
It's safe to run more than once. It needs 0001–0005 first.

It adds:

| What                                                                                                               | Where it shows up                                                     |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `support_tickets`, `support_messages` + `open_support_ticket`, `reply_support_ticket`, `set_support_ticket_status` | Member **Support** (`/support`), admin **Support** (`/admin/support`) |
| `admin_list_users`, `admin_set_user_status`, `admin_set_verification`                                              | Admin **Users**, **User detail**, **Verification**                    |
| Raise reports + `admin_update_report` (open → investigating → actioned / dismissed)                                | Admin **Reports**; "Report this Raise" on Raise pages                 |
| `admin_metrics()`                                                                                                  | Admin **Overview** and **Analytics**                                  |

Every admin function checks `is_admin()` in the database and writes to `audit_logs` (shown in **Audit log**).
The member is notified when an admin replies to or resolves their ticket, changes their account status or
decides their verification.

## 2. Try it

1. As a member: **Support → New ticket**. You land on the ticket thread.
2. As an admin: `/admin/support` shows it under "Needs reply" (and a badge in the sidebar). Reply. The member gets
   a notification and the ticket shows "replied".
3. Report a Raise or a post as a member, then handle it under `/admin/reports`.
4. `/admin/users` → open a member → **Restrict**. They can no longer post or create Raises until reinstated.

## What still shows "Arrives with …"

Transactions, refunds, disputes (Phase 4: payments), payouts & proof (Phase 5) and institutions (Phase 6) have
no real data yet, so in production those pages say so instead of showing demo figures.

## Also in this pass

- "Today" is the real clock outside demo mode (it was fixed at 30 Nov 2026 for the demo data), so "2h ago",
  days left and deadline checks stay correct.
- The member dashboard no longer shows sample contribution charts in production.
