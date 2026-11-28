# Sixora Technologies

Static HTML, CSS and vanilla JavaScript website with a Supabase-backed customer and founder platform. Netlify publishes the static site; Supabase stores public ideas and customer data.

## Project structure

- `index.html`, `styles.css`, `script.js` — public website
- `data/portfolio.json`, `team/` — public portfolio content and team profiles
- `customer/` — password and email-PIN customer portal and shared Supabase client
- `founder/` — separately gated founder workspace
- `supabase/migrations/` — version-controlled, additive database changes
- `admin.html` — public Content Studio shortcuts; **not** the founder administration system

## Supabase setup

The frontend is configured for project `rgosyxneetwfvnzdyvav` in `customer/supabase-config.js`. Its publishable key is intentionally public. Never put a service-role key, secret key, database password or SMTP credential in this repository or frontend.

The browser loads Supabase JavaScript SDK v2 from jsDelivr. Supabase Auth persists its session using the SDK's browser storage behavior so a customer can restore a signed-in session. The application does not store OTP codes or project drafts in browser storage; project form data and selected files remain in memory during the in-page verification flow.

The migration files in `supabase/migrations/` document customer profiles, founder membership, orders, status history, private attachment/avatar buckets, order messages, notifications and support tickets. Remote migration history could not be queried or synchronized in this environment because the Supabase CLI is not installed. Before applying or deploying any migration, compare the migration history and schema in the Supabase Dashboard/CLI, verify the project reference, and never run `db reset` against the production project.

## Required manual Supabase configuration

1. In **Authentication → Providers → Email**, enable email authentication and account creation.
2. Keep email confirmations enabled and set the email OTP length to **6 digits**. In the Confirm signup template, display `{{ .Token }}` and instruct customers to enter the code on `customer/verify-email.html`; remove confirmation URLs and magic-link buttons. See [docs/AUTHENTICATION_SETUP.md](docs/AUTHENTICATION_SETUP.md).
3. Set the project **Site URL** to the deployed Sixora origin. Add the deployed customer pages and any approved custom domain to the redirect URL allowlist. For local development, add only the exact localhost origin and port you use.
4. Configure and verify production SMTP (including sender-domain SPF/DKIM) so OTP delivery is reliable. The project’s live SMTP/template configuration could not be verified during implementation.
5. In Netlify, deploy the repository root as the publish directory. If changing the site origin, update the Supabase Site URL/redirect allowlist and the canonical URLs in the public HTML. Review the Content Security Policy in `netlify.toml` if introducing any new external script, font, API or image host.

Returning customers use email plus password through `signInWithPassword`. New-account signup uses `signUp` with email/password and a numeric signup PIN verified through `verifyOtp({ type: 'signup' })`. Password recovery uses `resetPasswordForEmail`, numeric `verifyOtp({ type: 'recovery' })`, and `updateUser({ password })`. The browser session is persisted and refreshed by the shared Supabase SDK client. Project submission requires an authenticated verified customer session; public ideas remain separate and do not create accounts or orders.

## Public inquiry form

The homepage Share a Thought form submits directly to the existing `public.submit_idea` Supabase RPC. It uses `p_name`, `p_email`, `p_category`, `p_thought`, and `p_honeypot`. It does not use Netlify Forms and does not create a customer account or order.

## Founder onboarding

No founder memberships have been seeded. Founder access is checked against `public.founder_members` on the server; a browser role or hidden page cannot grant access. The six founder email addresses and verified Auth user IDs must be supplied and confirmed before onboarding.

For each founder:

1. Have the founder verify an account using the Sixora email OTP flow.
2. In the Supabase SQL Editor, look up the verified address and confirm the exact person and UUID:

   ```sql
   SELECT id, email
   FROM auth.users
   WHERE lower(email) = lower('<verified founder email>');
   ```

3. After independently confirming the UUID and display name, an authorized administrator inserts that membership:

   ```sql
   INSERT INTO public.founder_members (user_id, display_name, active)
   VALUES ('<confirmed auth user UUID>', '<founder display name>', true);
   ```

Repeat only for the six confirmed founders. Do not insert guessed addresses, promote users from the browser, or grant ordinary customers access to this table. Founders use `/founder/`; customers without active membership see an access-denied message.

## Customer project and portal behavior

- Visitors can begin a project request before creating an account.
- The project form collects the project and contact information, then reviews it before sending an OTP. Verification happens in-page so project text and selected files are retained without browser-storage drafts.
- An order is considered submitted only after PostgreSQL returns the saved order and database-generated `SIX-1001`-style number. Attachments are uploaded to a private bucket under user/order-specific paths. Partial upload failures are reported without claiming those files were saved.
- Customers can view only their own profile, orders, messages, notifications, attachments and support tickets through RLS. Founder operations are protected by database-side membership checks and RLS.
- Quote response transitions are: send quotation → `Awaiting Approval`; accept → `In Progress`; decline → `Cancelled`.
- The public homepage remains accessible to everyone. Its navigation changes from **Login** to **My Dashboard** when a session is restored.

## Storage and deployment security

The `project-attachments` bucket is private, allows the requested image/document/video MIME types, and enforces 25 MB per file. `profile-avatars` is also private. The frontend requests short-lived signed URLs after the database/storage policy permits access; permanent public file URLs are not used.

`netlify.toml` sets security headers and a Content-Security-Policy allowing the configured Supabase project, Supabase Realtime WebSockets, Google Fonts and the SDK CDN. Keep it aligned with any new external dependencies. The public idea form submits to Supabase; customer support requests are stored as private Supabase tickets.

## Validation and release checklist

- Verify Auth email OTP template, 6-digit length, SMTP delivery, Site URL and redirect allowlist.
- Test guest project submission, existing-customer login, resend cooldown, duplicate account handling, order numbering, attachment success/partial failure, quotation approval and support messaging.
- Test with at least two customer accounts to confirm RLS isolation, and with an authorized founder plus a non-founder account to confirm founder access boundaries.
- Test the customer portal at narrow mobile widths, including 360 px and 390 px.
- Review Supabase Security and Performance Advisors after representative traffic. The current security advisor reports three authenticated-only `SECURITY DEFINER` RPCs used for guarded support creation, founder-only customer lookup and customer quote responses. The empty new tables naturally produce unused-index informational notices.

End-to-end OTP delivery and two-customer/founder authorization tests still require the manual Auth/SMTP configuration and real test accounts described above. No service-role key or founder identity is required in frontend code.

## GitHub Codespaces

This repository includes a Node.js 22 devcontainer. Open it in GitHub Codespaces and run:

```bash
npm run dev
```

The static website is built into `dist/` and previewed on port 4173. Run `npm test` to validate JavaScript syntax and the production build. See [CODESPACES_GUIDE.md](CODESPACES_GUIDE.md) for details.
