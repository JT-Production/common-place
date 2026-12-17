# Commonplace email templates (Supabase Auth)

Paste each file into **Supabase → Authentication → Emails → Templates**. Set the subject, then paste the whole HTML into the body ("Source" tab).

| Supabase template    | File                  | Subject                          |
| -------------------- | --------------------- | -------------------------------- |
| Confirm signup       | `confirm-signup.html` | Confirm your Commonplace account |
| Reset password       | `reset-password.html` | Reset your Commonplace password  |
| Change email address | `change-email.html`   | Confirm your new email address   |
| Magic link           | `magic-link.html`     | Your Commonplace sign-in link    |

Links use `{{ .SiteURL }}/auth/callback?token_hash=…&type=…`, so they work even when opened on another device or browser.
They always open the **Site URL** (your live domain), including for sign-ups made from a preview.
`{{ .SiteURL }}`, `{{ .TokenHash }}`, `{{ .Email }}` and `{{ .NewEmail }}` are filled in by Supabase. Leave them exactly as written.

Preview a template locally by opening the file in a browser (placeholders show as text).
