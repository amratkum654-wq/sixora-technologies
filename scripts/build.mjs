import { cp, mkdir, rm } from 'node:fs/promises';

const sourceEntries = [
  'index.html',
  'thank-you.html',
  'styles.css',
  'favicon.svg',
  'sixora-logo-lockup.webp',
  'og-image.svg',
  'robots.txt',
  'sitemap.xml',
  'script.js',
  'public-auth.js',
  'admin.html',
  'data',
  'team',
  'customer',
  'founder'
];

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });

for (const entry of sourceEntries) {
  await cp(entry, `dist/${entry}`, { recursive: true });
}
