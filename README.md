# Randolph Freestyle

Source for [randolphfreestyle.com](https://randolphfreestyle.com), a personal portfolio and blog in English and Simplified Chinese, with one blog post also available in Traditional Chinese.

## Stack

- [Astro](https://astro.build) (static site, MDX, RSS, sitemap)
- Pre-rendered Open Graph banners and Satori/resvg text cards
- Build-time Chinese font subset inlining (`scripts/zh-fonts.mjs`)
- Playwright and `@axe-core/playwright` for browser and accessibility tests

## Requirements

- Node.js `>= 22.23.4`
- Chrome installed locally (used by `npm test` via Playwright's `channel: 'chrome'`)

## Share images

Run `npm run render:og` locally after changing banner copy, coordinates, styles, dioramas or published banner entries. This requires installed Chrome and access to the site's font hosts, including `fonts.randolphfreestyle.com`. It builds a temporary preview, checks the rendered fonts and images and replaces `src/assets/og/` only after all cards pass. Keep its PNGs and manifest together in Git. Inspect `.astro/og-overview.png` afterwards. Never add downloaded KingHwa fonts to the repository.

Normal builds verify the manifest without Chrome. Default images and entries without a diorama still use Satori.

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
