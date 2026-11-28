# Sixora Codespaces quick start

This repository is configured for GitHub Codespaces with Node.js 22.

## Start the website

```bash
npm run dev
```

The command builds the static site into `dist/` and starts a preview server on port 4173. Codespaces should offer to open the forwarded port automatically.

## Validate the project

```bash
npm test
```

## Build for Netlify

```bash
npm run build
```

Netlify is configured in `netlify.toml` to publish `dist/`.

## Backend notes

The browser application uses the Supabase project configuration in `customer/supabase-config.js`. The publishable key is intended for browser use; never place a Supabase service-role/secret key, database password, SMTP password, or Resend API key in frontend files or commit them to Git.

The repository includes SQL migrations and a Supabase Edge Function. Codespaces setup does not apply migrations to Supabase or deploy functions. Those operations require a deliberate review of the target project and its migration history.

## What Codespaces setup does

- Installs the Node.js environment and runs `npm ci`.
- Builds the static site.
- Provides VS Code tasks for start, build, and validation.
- Runs a GitHub Actions validation workflow on pushes and pull requests.

It does not deploy the site, change Supabase data, seed founder accounts, or create secrets.
