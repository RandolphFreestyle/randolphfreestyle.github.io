# Randolph Freestyle

Source for [randolphfreestyle.com](https://randolphfreestyle.com), a personal portfolio and blog in English and Simplified Chinese, with one blog post also available in Traditional Chinese.

## Stack

- [Astro](https://astro.build) (static site, MDX, RSS, sitemap)
- Open Graph PNG cards generated at build time with Satori and `@resvg/resvg-js`
- Build-time Chinese font subset inlining (`scripts/zh-fonts.mjs`)
- Playwright and `@axe-core/playwright` for browser and accessibility tests

## Requirements

- Node.js `>= 22.23.4`
- Chrome installed locally (used by `npm test` via Playwright's `channel: 'chrome'`)

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
```

Production builds set `ZH_COMMON_FONTS=1` so Simplified Chinese pages inline the shared `KingHwa OldSong` slices from `scripts/common-fonts.json` (generated offline by `scripts/build-common-fonts`) with priority over the larger original slices, which remain as fallback for new characters:

```bash
# bash / zsh
ZH_COMMON_FONTS=1 npm run build -- --force
```

```powershell
# PowerShell
$env:ZH_COMMON_FONTS='1'; npm run build -- --force
```

Validate the built `dist/` output (HTML pages, local resources, anchors, sitemap, RSS feeds, blog pairings, and draft exclusion) and run the test suite (requires a build first):

```bash
node scripts/check-dist.mjs
npm test
```

## Content

- `src/content/blog/` — default blog posts and short notes (`kind: note`), with translations in `zh-hans/` and `zh-hant/`
- `src/content/projects/` — default project pages, with translations in `zh-hans/`
- Entries with `draft: true` are shown only in `npm run dev` and omitted from production builds.

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which type-checks with `npm run check`, builds with `ZH_COMMON_FONTS=1`, runs `node scripts/check-dist.mjs` and `npm test`, and deploys `dist/` to GitHub Pages.

`.github/workflows/live-check.yml` runs `node scripts/check-live.mjs` every Monday to check the live pages, feeds, font CDN and external links.
