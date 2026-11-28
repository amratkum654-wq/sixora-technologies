# Authentication setup

- Enable **Authentication → Providers → Email → Email confirmations**. Do not disable confirmation: the signup page refuses to continue when Supabase returns an authenticated session immediately, which indicates confirmation is off.
- Set the email OTP length to **6 digits**.
- In **Authentication → Email Templates → Confirm signup**, set a clear subject such as `Your Sixora verification code` and use a code-only message such as:

  ```text
  Welcome to Sixora Technologies.

  Your email verification code is: {{ .Token }}

  Enter this six-digit code on the Sixora Verify Email page to activate your account. Do not click a confirmation link. If you did not create a Sixora account, you can ignore this message.
  ```

  Keep `{{ .Token }}` in the message. Remove any confirmation URL, magic-link button, `{{ .ConfirmationURL }}`, or token-hash link from this template.
- In **Authentication → Email Templates → Reset Password**, use a numeric recovery-code template containing `{{ .Token }}` and instructions to enter it on Sixora's recovery page. The current recovery page calls `verifyOtp({ email, token, type: 'recovery' })`; it does not consume a recovery link.
- Set the project **Site URL** and add only approved local and production redirect URLs under **Authentication → URL Configuration**. Signup verification uses a numeric code and does not rely on a confirmation URL.
- Configure a verified custom SMTP provider before production testing:
  1. Create a transactional email provider account (for example, Resend, Brevo, SendGrid or Amazon SES) and verify the sender domain/address required by that provider.
  2. In **Supabase Dashboard → Authentication → Emails → SMTP Settings**, enable custom SMTP and enter the values supplied by the provider: **SMTP host**, **SMTP port** (typically 465 for implicit TLS or 587 for STARTTLS, according to provider instructions), **SMTP username**, **SMTP password**, **Sender email**, and **Sender name** (`Sixora Technologies`).
  3. Save the settings and use the provider's delivery logs plus Supabase Auth logs to verify a controlled test signup. Provider acceptance is not proof of inbox delivery; check the recipient mailbox as a separate step.
  4. Never put SMTP credentials in this repository, frontend configuration, GitHub Actions public variables, or browser code. Do not invent credentials or mark delivery as fixed until the test succeeds.

  SMTP values and the current project-specific SMTP status cannot be verified from this workspace; the project owner must check and configure them in the Supabase Dashboard. Supabase's default email delivery is rate-limited; do not work around this by disabling confirmation or automatically retrying requests.
- Registration uses `signUp({ email, password, options: { data } })`. A successful signup with confirmation enabled stores only the email and signup metadata in the current tab's `sessionStorage` context, then opens `customer/verify-email.html`; passwords and OTPs are never stored there.
- Signup confirmation uses `verifyOtp({ email, token, type: 'signup' })`. The verification page accepts exactly six numeric digits and requires Supabase to return both a user and session before checking the authenticated user/profile and navigating to the dashboard. Invalid and expired codes do not grant access.
- Resend uses `resend({ type: 'signup', email })` with a 60-second cooldown, including after a failed request. There are no automatic retries.
- Returning customers use `signInWithPassword`.
- Recovery uses `resetPasswordForEmail`, `verifyOtp({ type: 'recovery' })`, and `updateUser({ password })`.
- The shared browser client uses persistent storage and automatic token refresh.
- Protected customer pages check `getUser` and preserve a safe same-origin `next` destination.
- Logout uses `signOut`.

Do not store passwords, PIN codes or refresh tokens in application storage or profile fields.
