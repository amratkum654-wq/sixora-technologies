# Supabase setup

Project: `sixora-technologies` (`rgosyxneetwfvnzdyvav`).

The existing tables, RLS policies, storage buckets, profile trigger and RPC functions are reused. Do not run database reset or replace existing migrations.

Required dashboard settings:

1. Enable Email auth and account signup.
2. Enable email confirmation.
3. Set Confirm Signup template to use `{{ .Token }}` for the numeric PIN.
4. Configure recovery email with numeric `{{ .Token }}` when recovery PINs are used.
5. Set the production Site URL and redirect allowlist.
6. Configure custom SMTP, SPF and DKIM.
7. Enable leaked-password protection.
8. Set appropriate OTP and email rate limits.

The frontend receives only the public URL and publishable key. Never commit a secret key or service-role key.
