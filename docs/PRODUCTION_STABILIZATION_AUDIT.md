# Sixora production stabilization audit

Audit captured 2026-11-27. No application, database, Auth, or hosting configuration was changed during this audit.

## Repository and deployment state

- The local workspace has no `.git` directory and this environment has no Git, Node.js/npm, or Supabase CLI. Local branch, staged/unstaged changes, build, and JavaScript syntax cannot be verified here; a feature branch cannot be created safely.
- Local source contains the customer portal (18 files), founder workspace, nine SQL migration files, a Supabase `save-portfolio` function, and a static build script.
- GitHub `main` is at `7f9b1d775fcbfec0a92e22f5d68ad7f8391e1649`. Its root has `admin-app.js`, Netlify Identity callback/function source, and no `customer/` or `supabase/` directory. The customer login path also has no commit history in `main`. The local portal is therefore not integrated into the current production branch.
- The `backend/handoff-starter`, design, and admin feature branches were checked; none contains the local customer portal. PR #6 is open and keeps Netlify Forms and its old thank-you behavior; it is not a suitable integration path for the requested Supabase architecture.
- `https://sixora-technologies.netlify.app/` responds with a live Sixora site, while `/customer/login.html` returns 404. The live homepage content differs from local `index.html`. Netlify serving the site is confirmed; GitHub auto-deploy linkage is not.
- The local build script publishes static pages and customer/founder assets to `dist`, but its output cannot be verified without Node.js. Do not deploy the local tree over the live site until it is reconciled with `main`.

## Supabase state

- Project `rgosyxneetwfvnzdyvav` (`sixora-technologies`) is `ACTIVE_HEALTHY`, PostgreSQL 17.
- Remote migration history has 12 entries; local migration files have nine, so the local migration set is not synchronized with the remote history.
- Existing customer, idea, founder, communication, and support tables are present. Current counts are two Auth users/profiles, zero founder memberships, zero orders, and one idea; no personal row data was included in this report.
- `on_auth_user_profile_sync` runs after Auth user insert or email update. Database-generated order numbers and existing order/notification/message triggers are installed.
- RLS policies are owner/participant-based for profiles, orders, messages, notifications, support, and private storage. Orders are insertable by their owner only in `New Request`; sensitive order updates are protected by founder-only RLS and column grants. No public `SELECT` is granted on idea or idea-rate-limit tables.
- Anonymous execution of `submit_idea` is enabled as intended; the function validates fields and rate limits. Founder idea RPCs reject anonymous execution and retain internal `is_founder()` checks.
- `profile-avatars` is private with a 5 MiB limit and image MIME allowlist. `project-attachments` is private with a 25 MiB limit and the existing document/image/video allowlist.

## Authentication and mail evidence

- Supabase Auth configuration values (confirmation toggle, SMTP host/sender, email templates, OTP expiry/rate limits, Site URL, redirect allowlist) are not exposed by the available project-inspection tools. SMTP passwords/API credentials were not requested or read.
- Aggregated Auth logs for the last eight hours show three HTTP 429 `over_email_send_rate_limit` errors, three `mail.send` events tagged `magic_link`, and two tagged `confirmation`. These events confirm attempted sends, not SMTP acceptance or inbox delivery. The reported “One-time token not found” was not present in the aggregate classification for this window.
- Official Supabase SMTP guidance currently documents the default mailer as restricted to pre-authorized team addresses, best-effort, and limited to two messages per hour. This explains why default SMTP cannot support production registration; whether this project has custom SMTP configured still requires dashboard inspection.
- Local `customer/project.js` contains a separate `signInWithOtp` / `type: 'email'` project-request verification path in addition to signup OTP. This is a plausible source of the `magic_link` mail events and must be removed or proven unreachable as part of OTP-only stabilization.

## Security advisors and deployed portfolio function

- Security Advisor reports the two RLS-enabled idea tables have no policies; this is fail-closed and intentional because access is through guarded RPCs. It flags `submit_idea` as anonymous `SECURITY DEFINER`, which is required for the public form and has no direct table grants. Authenticated `SECURITY DEFINER` RPCs retain server-side ownership/founder checks.
- Leaked-password protection is disabled and needs owner-level Auth Dashboard configuration.
- Performance Advisor reports an unindexed `idea_submissions.reviewed_by` foreign key and unused indexes on mostly empty customer tables. The foreign-key index is a candidate additive fix after migration history is synchronized; unused indexes should not be removed without production workload evidence.
- The deployed `save-portfolio` function reports ACTIVE version 1 with JWT verification enabled. Retrieved deployed source differs from local source and contains a duplicate `const githubToken` declaration in one scope; its reported active status is not proof of a functioning invocation. It also encodes JSON with `btoa`, which fails for non-ASCII portfolio text.
- Founder membership remains unprovisioned (zero rows). No founder identity was inferred or added.

## Blocking manual checks

1. Inspect Supabase Auth settings and provider delivery logs in the Dashboard; configure a verified custom SMTP sender and never share its password.
2. Set Confirm signup to a code-only email containing `{{ .Token }}` and remove confirmation/token-hash links; configure a separate numeric recovery template.
3. Configure the Auth Site URL, redirect allowlist, OTP expiry, and appropriate send limits; enable leaked-password protection.
4. Reconcile this workspace with GitHub `main` in a real Git checkout before creating a feature branch or publishing changes.
5. Synchronize remote migrations with the supported Supabase CLI before applying new database migrations.
6. Validate/deploy the corrected Edge Function only after source review and secret verification.
7. Test a real controlled email through SMTP acceptance and inbox receipt separately; do not treat Auth `mail.send` logs as delivery confirmation.

## Reverification and repair — 2026-11-28

The findings above are the 2026-11-27 snapshot. This section records the follow-up checks and changes.

- GitHub `main` remains `7f9b1d775fcbfec0a92e22f5d68ad7f8391e1649`; `customer/` is still absent. `package.json` still has Netlify Identity/Functions dependencies and no Supabase SDK dependency; `admin-app.js` and `identity-callback.js` still import Netlify Identity. The live `/customer/login.html` still returns 404. PR #6 remains open.
- Current database counts are two Auth users (both confirmed), two profiles, zero founder rows, zero orders, and two idea submissions. No user identifiers or row contents were included.
- In the last 24-hour Auth logs, observed three `429 over_email_send_rate_limit` errors and one `403 otp_expired`. Auth audit actions included two signups, four confirmation requests, four recovery requests, one repeated signup, and two logins. Mail logs include `magic_link` and `confirmation` types without provider acceptance or inbox-delivery evidence. Auth logs did not expose a reliable endpoint path for each POST.
- The current Security Advisor still flags the no-policy idea tables (intentional), anonymous `submit_idea` SECURITY DEFINER access (intentional and validated/rate-limited), authenticated SECURITY DEFINER RPCs (each inspected for server-side checks), and disabled leaked-password protection. Performance Advisor reports the `idea_submissions.reviewed_by` foreign key without a covering index and unused indexes; no database changes were made.
- The deployed `save-portfolio` source was confirmed to contain a duplicate `const githubToken` declaration in one scope. Version 2 has now been deployed with `verify_jwt=true`, CORS method headers, structure validation, fixed-target GitHub writes, current-SHA updates, founder membership checks, and UTF-8-safe encoding. Live `OPTIONS` returned 200 with CORS headers; unauthenticated GET and POST returned 401. This verifies runtime startup and gateway denial only—not an authorized founder save, GitHub token validity, or GitHub commit.
- The local signup flow uses `signUp`, numeric `verifyOtp` with `type: 'signup'`, and `resend` with `type: 'signup'`; the separate unauthenticated project-request OTP path has been removed. The local code is not on GitHub `main`, and neither the email template nor SMTP configuration is visible through the available project tools.
- Workspace diagnostics report no errors for the edited JavaScript/TypeScript files. The signup page loaded in the browser without page errors. The production build remains unrun because Node.js/npm are unavailable. A browser probe encountered an existing signup context and caused one resend request; the UI reported request acceptance, but delivery was not verified and no further resend was made.

Remaining blockers: reconcile and publish the local customer/founder source to GitHub `main`; inspect and configure Supabase SMTP/templates and Auth URLs in the Dashboard; enable leaked-password protection; provision the six actual founder UUIDs; validate the GitHub secret without exposing it; and run real customer-isolation and active-founder tests. No production database policies or migrations were changed.
