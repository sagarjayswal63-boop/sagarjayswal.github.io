# Sagar Jayswal — Portfolio

Next.js **14.2.35** (App Router), TypeScript, React 18, Tailwind CSS and plain CSS. The site exports static HTML for GitHub Pages at:

https://sagarjayswal63-boop.github.io/sagarjayswal.github.io/

## Development

Use Node 22 (CI) or Node 24 (validated locally).

```sh
npm ci
npm run dev
```

The application uses the repository subpath `/sagarjayswal.github.io`, including
in development. Keep `src/lib/site.ts` and `next.config.mjs` consistent if the
repository path changes. Development binds to loopback by default.

```sh
npm test
npm run typecheck
npm run build
python3 scripts/test-next.py
```

The browser test requires Python Playwright and Chromium. It serves `out/`
under the real repository subpath with HTTP byte-range support. To manually
serve the export from the repository root, run `npm run serve`. Its server
redirects the root to the repository subpath and supports MP4 byte ranges.
Next's dev server handles that prefix automatically.

## Architecture

- `src/app/layout.tsx`: SEO, social metadata, JSON-LD, font preload and Google Analytics.
- `src/app/page.tsx`: Header, Hero, Work, Experience, Skills and Contact.
- `src/app/globals.css`: the whole design system (plain CSS, light and dark mode).
- `src/components/Header.tsx`, `src/components/Gallery.tsx`, `src/components/sections/`: page sections.
- `src/lib/portfolio.json`: all projects, experience, education and skills copy.
- `src/lib/site.ts`: name, title, contact details and URLs.
- `public/`: project images, fonts, résumé and social preview image.

The root `index.html`, `_next/` and public assets are the **compiled
Next.js snapshot** served by GitHub Pages from `main`. Do not edit the compiled
files. Edit `src/` and `public/`, run `npm run publish:prepare`, and commit the
source plus generated snapshot. `.static-export-source.sha256` lets CI detect a
stale snapshot.

## Identity and evidence

All content comes from the résumé and the earlier version of this site. No
metrics, certifications or claims were added. The 2026 redesign removed the
background portrait, intro animation, custom cursor and smooth-scroll effects.
