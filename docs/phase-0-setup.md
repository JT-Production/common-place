# Phase 0 setup: finishing the auth foundations

The code for Phase 0 is in the app. What's left is setting things up in Supabase, Vercel, Resend, Cloudflare and Google.
Work through the steps **in order**. Each one says what to click and what to paste.
Values to keep handy:

| What                    | Value                                                       |
| ----------------------- | ----------------------------------------------------------- |
| Supabase project URL    | `https://fjfvyxvjqwavpflwawui.supabase.co`                  |
| Supabase OAuth callback | `https://fjfvyxvjqwavpflwawui.supabase.co/auth/v1/callback` |
| Your live URL           | `https://<your-project>.vercel.app` (from step 2)           |

---

## 1. Run the database migration (2 minutes)

Supabase → **SQL Editor** → New query → paste all of `supabase/migrations/0002_phase0.sql` → **Run**.

It creates:

- the `avatars` photo bucket and its access rules;
- `delete_my_account()`, so users can delete their own account;
- `is_admin()`;
- a sign-up trigger that also keeps the name and photo from Google.

It's safe to run more than once.

Then make yourself the first admin. Use the email you signed up with:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'YOUR-EMAIL-HERE');

-- check: you should see role = admin
select u.email, p.role from public.profiles p join auth.users u on u.id = p.id;
```

Only SQL (or a future admin tool) can change `role`. The app can't, because 0001 doesn't grant that column to browsers.

## 2. Deploy to Vercel (10 minutes)

1. Push the `commonplace` folder to a GitHub repository. It isn't a git repo yet: run `git init`, commit, then create the repo on GitHub and push.
2. Go to [vercel.com](https://vercel.com) → **Add New → Project** → import the repo. The framework is detected as Next.js; keep the defaults.
3. Under **Environment Variables**, add:

   | Name                             | Value                                      |
   | -------------------------------- | ------------------------------------------ |
   | `NEXT_PUBLIC_SUPABASE_URL`       | `https://fjfvyxvjqwavpflwawui.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY`  | the anon key from `.env.local`             |
   | `NEXT_PUBLIC_SITE_URL`           | `https://<your-project>.vercel.app`        |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | leave out for now (step 4)                 |

   **Don't** add `NEXT_PUBLIC_DEMO_MODE` to Production. Leaving it out:
   - turns off the demo personas;
   - protects `/admin` with the real admin role.

   Optionally set it to `true` for **Preview** deployments only.

4. **Deploy**. Your address is `https://<your-project>.vercel.app`. You can rename the project for a nicer subdomain.

Then in Supabase → **Authentication → URL Configuration**:

- **Site URL**: `https://<your-project>.vercel.app`. No trailing slash. Email links open here.
- **Redirect URLs**: add each of these:
  - `https://<your-project>.vercel.app/**`
  - `https://*-<your-vercel-team>.vercel.app/**` (optional, for Vercel preview deployments)
  - `http://localhost:3000/**`
  - the sandbox preview, e.g. `https://3000-<sandbox-id>.e2b.app/**`

> `NEXT_PUBLIC_*` values are baked in at build time. After changing one in Vercel, **redeploy**.

## 3. Branded emails through Resend (15 minutes + DNS wait)

Supabase's built-in mailer is for testing only. It sends a handful of emails per hour.

> **You need a domain you own** (e.g. `commonplace.ng`, around ₦10–25k/year).
>
> - Email providers won't let you send from `vercel.app`.
> - Without a verified domain, Resend only delivers to **your own** inbox.
>
> The website can stay on `.vercel.app`; the domain is only used for sending mail.

1. Create an account at [resend.com](https://resend.com) → **Domains → Add domain**. Use a subdomain such as `mail.yourdomain.com`.
2. Add the DNS records Resend shows (MX, SPF `TXT`, DKIM `TXT`) at your domain registrar. Click **Verify**; it usually takes minutes, sometimes hours.
3. Resend → **API Keys → Create** with "Sending access". Copy the key, which starts `re_`.
4. Supabase → **Authentication → Emails → SMTP Settings** → enable custom SMTP:

   | Field        | Value                        |
   | ------------ | ---------------------------- |
   | Sender email | `hello@mail.yourdomain.com`  |
   | Sender name  | `Commonplace`                |
   | Host         | `smtp.resend.com`            |
   | Port         | `465`                        |
   | Username     | `resend`                     |
   | Password     | your Resend API key (`re_…`) |

5. Supabase → **Authentication → Rate Limits**. Raise "emails per hour" (e.g. 100) now that you have real SMTP.
6. Supabase → **Authentication → Emails → Templates**. Paste the files from `supabase/templates/`; the subjects are listed in `supabase/templates/README.md`:
   - Confirm signup → `confirm-signup.html`
   - Reset password → `reset-password.html`
   - Change email address → `change-email.html`
   - Magic link → `magic-link.html`

**About the email links:**

- They point at your **Site URL** and use a one-time token, so they work even if opened on a different phone or laptop.
- Sign-ups made from the sandbox preview also confirm on the live site.

## 4. Bot protection with Cloudflare Turnstile (10 minutes)

1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com) → **Turnstile → Add widget**.
   - Name: `Commonplace`.
   - Hostnames: `<your-project>.vercel.app`, `localhost`, and the sandbox host `3000-<sandbox-id>.e2b.app`.
   - Widget mode: **Managed**.
2. Copy the **Site key** and the **Secret key**.
3. Vercel → Environment Variables → add `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = site key → **Redeploy**.
4. Check that the live sign-up page shows the check box.
5. **Only then**: Supabase → **Authentication → Attack Protection** → **Enable CAPTCHA protection** → provider **Turnstile** → paste the **Secret key** → Save.

The order matters. If Supabase requires CAPTCHA before the site key is deployed, every sign-in fails with "captcha verification process failed".

## 5. Google sign-in (15 minutes)

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a project named "Commonplace".
2. **APIs & Services → OAuth consent screen** (now called "Google Auth Platform"):
   - App name `Commonplace`, your support email, audience **External**.
   - Add your Vercel URL under authorised domains: `vercel.app` won't be accepted, so use your own domain if you have one. You can also leave it empty while in Testing.
   - Scopes: `email`, `profile`, `openid`.
   - While in **Testing**, only the test users you list can sign in. Click **Publish app** when ready; basic scopes need no Google review.
3. **Clients (Credentials) → Create OAuth client → Web application**:
   - Authorised JavaScript origins: `https://<your-project>.vercel.app`
   - Authorised redirect URIs: `https://fjfvyxvjqwavpflwawui.supabase.co/auth/v1/callback`
4. Copy the **Client ID** and **Client secret**.
5. Supabase → **Authentication → Sign In / Providers → Google** → Enable → paste both → Save.

The **Continue with Google** button appears in the app automatically once the provider is on; no redeploy needed.

- New Google users get a profile with their Google name and photo, then go through onboarding.
- In the sandbox preview, Google can't load inside the embedded frame, so sign-in opens in a new tab.

## 6. Check it's done

On the live URL, in a private window:

- [ ] Sign up with a fresh email → the branded email arrives within seconds → the link signs you in → onboarding.
- [ ] Onboarding → **Add a photo** → the photo appears. It's stored under `avatars/<user id>/` in Supabase Storage.
- [ ] Visit `/admin` signed in as that new user → **404**. Visit `/admin` signed out → sent to sign-in.
- [ ] Sign in with your admin account → `/admin` loads.
- [ ] **Continue with Google** works.
- [ ] Settings → Delete account → the user disappears from Supabase → Authentication → Users.
- [ ] Forgot password → branded email → you can set a new password.

## How the pieces fit

| Piece              | Where                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Demo-mode switch   | `src/config/demo.ts` (`NEXT_PUBLIC_DEMO_MODE`; forced on when Supabase isn't configured)       |
| Server admin check | `src/app/admin/layout.tsx` → `src/lib/supabase/admin-guard.ts`                                 |
| Session refresh    | `src/proxy.ts` (Next 16 "Proxy", formerly Middleware), runs for `/admin` when demo mode is off |
| Photo upload       | `src/components/shared/avatar-upload.tsx`, `src/lib/supabase/storage.ts`                       |
| Account deletion   | `src/lib/supabase/account.ts` → `delete_my_account()`                                          |
| CAPTCHA            | `src/components/shared/captcha.tsx` (inactive until the site key is set)                       |
| Google button      | `src/lib/supabase/providers.ts` reads enabled providers from Supabase                          |
| Email templates    | `supabase/templates/*.html`                                                                    |
