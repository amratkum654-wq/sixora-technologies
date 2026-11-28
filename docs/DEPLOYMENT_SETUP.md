# Deployment setup

The site is intended for Netlify static hosting. Deployment has not been confirmed.

## Before connecting Netlify

The local workspace contains customer/founder portal source that is absent from GitHub `main`. Reconcile and review those source differences in GitHub before deploying; do not overwrite the live site with an unreviewed local tree. The local workspace has no Git metadata or Git executable, so this reconciliation cannot be completed here.

## Netlify

1. Create or access the owner's Netlify account.
2. Choose **Add new site → Import an existing project**, authorize GitHub, and select `muhammadanwarabbas2899-tech/team-portfolio`.
3. Select production branch `main`.
4. Set build command to `npm run build` and publish directory to `dist`. Use Node 20 or later.
5. Deploy only after the reconciled `main` branch contains the intended files and a production build succeeds.
6. Record the Netlify-assigned production URL. Do not substitute a guessed URL.

The build copies public HTML, team content, customer and founder pages, static assets and browser scripts into `dist`. Supabase Edge Function source is not part of the static build. No SMTP or GitHub token belongs in Netlify public build variables.

## Supabase and CMS

After the production URL is known:

1. Set **Authentication → URL Configuration → Site URL** to the production origin and add the exact production and approved local redirect URLs.
2. Test signup/OTP, login, recovery, customer isolation, public idea submission and founder authorization against the production site.
3. `save-portfolio` version 2 is deployed with `verify_jwt=true`. An unauthenticated preflight returned HTTP 200 with CORS headers; unauthenticated GET and POST returned HTTP 401. These checks do not prove an authorized founder can save or that the GitHub secret is valid. Confirm the verified `SIXORA_GITHUB_TOKEN` secret is present in Supabase and the GitHub fine-grained token has Contents read/write permission limited to `muhammadanwarabbas2899-tech/team-portfolio`.
4. Verify `/thank-you.html` and all `/customer/` and `/founder/` routes.

Netlify setup, Supabase production redirect configuration, SMTP delivery, GitHub token validity, customer-isolation tests, and an authorized founder save remain unverified and require owner account access.
