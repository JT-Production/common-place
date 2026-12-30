# Organisations, verification, contact form: setup

This batch adds organisation logins with opportunities and applications, real identity verification, and the
contact form inbox. It also hides suspended creators' Raises.

## 1. Run the migration

In the Supabase dashboard → **SQL editor**, paste and run
[`supabase/migrations/0007_orgs_verification.sql`](../supabase/migrations/0007_orgs_verification.sql).
It needs 0001–0006 first and is safe to run more than once.

It creates two private Storage buckets, `identity-docs` (member IDs) and `application-docs` (application
documents), with their access rules. Organisation logos and covers reuse the existing public media bucket. Nothing to
configure by hand.

## 2. Set the site URL (production)

In Vercel → Project → Settings → Environment Variables, add `NEXT_PUBLIC_SITE_URL` (e.g. `https://commonplace.app`)
and redeploy. Link previews, the sitemap and robots.txt use it. Without it, the Vercel production domain is used.

## 3. Try it

**Organisation**

1. Sign out, open `/sign-up`, choose **Organisation**, enter a name and type, and confirm the email.
2. You land in the workspace. Under **Profile**, add the website, official email and description, then
   **Submit for verification**.
3. As an admin: `/admin/institutions` → **Review** → **Verify** (or **Request changes** with a reason).
4. As the organisation: **Opportunities → New**, publish. It appears in Opportunities, Discover and the home sidebar.

**Applying**

1. As a member, open the opportunity → **Apply now**, attach the required documents, submit.
2. The organisation sees it under **Applications** (with a badge), can open the documents, add private notes and move
   it along. The member is notified at each step and can withdraw from `/applications`.
3. As an admin: Opportunities → **On Commonplace** → **Unpublish** with a reason.

**Identity verification**

1. As a member: **Settings → Verification**, pick the document, upload a photo or PDF, **Send for review**.
2. As an admin: `/admin/verification` → **View ID** → **Verify** or **Decline** with what to fix.

**Contact form**

1. Signed out, send a message from `/contact`. You get a `C-…` reference.
2. As an admin: `/admin/support` → **Contact form**. Reply by email, then **Mark handled**.
