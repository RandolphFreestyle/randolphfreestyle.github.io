---
title: 'Shicang: A Home Pantry Inventory System'
description: 'Moved from a double-click, LAN-only single-file app to a cloud PWA on Cloudflare: I can check what is at home from the supermarket over 4G, and nobody who is not signed in gets any data.'
stack: ['Cloudflare Workers', 'D1', 'R2', 'Cloudflare Access', 'Workers AI', 'PWA', 'JavaScript', 'PowerShell']
status: 'active'
models: ['GPT-6.3 Astra (Codex)', 'Claude Opus 5.5', 'Claude Code (Opus 5.5)', 'Gemini 4 Neon High']
aiScope: 'GPT (Codex) wrote the design and nearly all the code and tests; Claude wrote the brief and reviewed Phases 0 to 2; Claude Code reviewed Phase 3, migrated the real data and deployed; Gemini reviewed the old code.'
verification: 'Item-by-item acceptance tests on an iPhone and a desktop browser, plus a backup-and-restore drill.'
pubDate: '2026-12-13'
updatedDate: '2026-12-24'
coverImage: ../../assets/pantry-desktop-en.jpg
coverAlt: 'The Shicang cloud version on a desktop, with sample data: 14 food items on two wooden shelves, with purchase and expiry dates, days left, price and quantity'
order: 0
draft: false
---

## Background

There was no record of the food at home that anyone could check at any time: what we had, where it was, and when it would expire all lived in our heads. Shicang (食藏, "food store"; shown as "Pantry" in its English interface) solves that information problem, with the goal of cutting food waste and unnecessary spending.

The first version only worked on the home network. But the moment you most need to check the pantry is when you are standing in the supermarket wondering what is left at home. So the second version moved it to the cloud.

## My role

**Product owner / AI-assisted project design**

- Defined the requirements and user flows from problems we actually had at home, and led the design of the shelf-style interface;
- Set the hard requirement, checking the home inventory from a phone in the supermarket, and chose to move to the cloud because of it; decided the date format, how sample data was handled and the scope of acceptance testing, and did the setup in the Cloudflare dashboard;
- Coordinated several AI models: Gemini 4 Neon High reviewed the old code; GPT-6.3 Astra (Codex) wrote the technical design and nearly all the code and tests; Claude Opus 5.5 wrote the migration brief and reviewed Phases 0 to 2; Claude Code reviewed Phase 3, migrated the real data, deployed and ran a backup-and-restore drill;
- Ran the acceptance tests item by item on an iPhone and a desktop browser, and recorded the measurements.

## Features

- **Storage zones**: room temperature, fridge and freezer, with search and filtering by zone;
- **Expiry tracking**: each item shows the days left, with filters for "expires within 7 days", "expired" and "date missing";
- **Bulk entry from receipts**: paste a shopping receipt line by line or import JSON, and check items and totals before saving;
- **Purchase history**: search past purchases by store, date or item;
- **Item photos**: compressed to WebP in the browser before upload;
- **Backup**: one-click export;
- **Bilingual interface**: switch between Simplified Chinese and English at any time, including offline;
- **Automatic English names**: food names entered in Chinese are translated by Cloudflare Workers AI (Llama 3.3 70B) after the item is saved, so a failed translation never blocks saving. Any translation can be edited by hand, and search matches both languages.

![The shelf filtered to "expired": one item is left, its card marked "expired 1 day ago"](../../assets/pantry-expired-en.jpg)

*Sample data.*

## v1: a single-file app on the home network

The whole app was one `.cmd` file that ran on Windows with a double-click and nothing to install. A batch launcher at the top called PowerShell, which read the HTML from the second half of the same file and served it over HTTP on port 8765. Scanning a QR code shown on the computer opened the same inventory on a phone.

A few design choices worth mentioning:

- **Data kept apart from the app**: the inventory lived in a JSON file under `%LOCALAPPDATA%`, so updating the app never overwrote it. Writes went to a temporary file first and were then swapped in atomically, keeping a `.bak` copy.
- **Optimistic locking**: every successful save produced a new version number, and the client sent the version it held in `If-Match`. A mismatch returned 409, so two devices could not silently overwrite each other.
- **Access control**: only connections from the machine itself and private network ranges were accepted, and the first run generated an access code of 32 hexadecimal characters (from a GUID) that formed part of the URL path.

Its limits are exactly what the second version set out to fix:

- **A heavy page**: the HTML was about 9.9 MB, almost all of it inline base64 images, while the code itself was only about 79 KB, and it was downloaded again on every visit;
- **Whole-file saves**: every save uploaded the complete JSON, photos included;
- **Home network only**: the computer had to be on, and the phone had to be on the home Wi-Fi.

## v2: the cloud version (live since December 2026, acceptance complete)

![The Shicang cloud version on a phone: a search box and storage-zone filters at the top, with shelf-style item cards below](../../assets/pantry-mobile-en.jpg)

*Sample data.*

### Architecture

- **Platform**: everything runs on Cloudflare's free tier. Workers serve both the API and the static front end, D1 holds the structured data and R2 holds the photos, deployed at `pantry.randolphfreestyle.com`.
- **Photos**: kept out of the database and out of base64. The browser compresses them to WebP (main image at most 1024px on the long edge, thumbnail at most 160px), and each one is stored in R2 under a hash of its content. Since the key only changes when the content does, responses can be cached forever.
- **Fine-grained API**: changing one item's quantity sends a `PATCH` for that item alone instead of re-uploading everything.
- **Concurrency control**: a `version` column on each row, with 409 on conflict. The front end shows the current value and keeps the user's draft so they can check it and resubmit.
- **Sync**: only while the page is visible. A one-row version check comes first, and the full table is not read unless something has changed.
- **Offline read-only**: as a PWA it can be added to the phone's home screen. Offline, it still shows the last synced inventory and thumbnails, marked "Offline · last synced at", with every write action disabled.

### Security

- **Two layers of authentication**: Cloudflare Access lets in only allow-listed email addresses (sign-in with an emailed one-time code), and the Worker verifies the JWT that Access issues itself, rather than relying on the layer in front.
- **No side doors**: the `workers.dev` subdomain, version preview URLs and public R2 access are all turned off, and photos can only be read through the Worker after authentication.

### Data migration and disaster recovery

- **Migration**: a one-off script with a dry run, an explicit confirmation step and a read-back check. Everything in the old database came across: 14 inventory items, 1 receipt, 12 receipt lines and 70 photos, with amounts matching to the cent. Running the same script again changed nothing.
- **Backup and restore**: a local backup command that resumes after an interruption. A restore requires a dry run of the differences plus a confirmation code, and writes a safety copy first; if the target changes after the dry run, the old confirmation code is rejected.

## How it was delivered

1. **Phase 0 was design only, no code.** In review, Claude found that the design followed the failure model of a multi-tenant SaaS, while the real users are one household of at most five people. I accepted its recommendation to cap the scope at 5 tables and 13 endpoints: full-database restore moved to D1 Time Travel plus a local script, and the in-app job queue, idempotency table and quota system were cut. The old system's biggest problem was code that only ever grew, and the new one should not start out carrying that much complexity. A sixth table and two more endpoints came later, in December 2026, to store the English names.
2. **Phases 1 to 3** delivered the back end, the front end with the PWA, and then migration plus deployment docs, each with tests and a list of known issues.
3. **Acceptance**: tested against a checklist on an iPhone over 4G and on a desktop browser, with local automated browser tests (Chromium, synthetic data) covering cases that are hard to reproduce on a real device.

## Acceptance results

Eight items passed on real devices:

| Item | Measured result |
|---|---|
| Access from outside | With Wi-Fi off, on 4G only, the phone signed in and got the latest data from the server, not an old local snapshot |
| First load | A cold start transferred 76.9 kB in total, photos included; on the second visit every image came from the cache |
| Single edit | One tap on +1 sent exactly one `PATCH` with a 21-byte body |
| Concurrent edits | The second saver got a 409 and kept their draft, and the first saver's change was not overwritten |
| Access boundary | 22 kinds of anonymous request were all redirected to the sign-in page; a non-allow-listed address never received a code |
| Bad-data isolation | An invalid record was flagged on its own while the rest of the inventory stayed readable and writable, and an incomplete export could not pass as a full backup |
| Data migration | All counts and amounts matched, and every photo was read back and checked |
| Disaster-recovery drill | The backup resumed after an interruption, the stale confirmation code was rejected, and the restored data matched row by row |

These eight were measured before the bilingual interface (December 23) and automatic translation (December 24) were added. Later updates went through the automated tests, but this checklist was not repeated on real devices. The app now also switches to a new release on its own, and that has not been tested on an iPhone yet.

Six items were not tested on real devices:

- opening offline on the iPhone after the session expires;
- read volume over 24 hours;
- choosing and decoding photos on iOS, including HEIC;
- WebP encoding on iOS;
- clearing local data on an identity change or a 403;
- very large exports.

Most are hard to reproduce with a single user, would need test data written to the production database, or cost more to test than they are worth. Apart from the 24-hour read volume, the other five are partly covered by the local automated browser tests (Chromium, synthetic data), which is not the same as testing on an iPhone.

**Known issues**:

- a home-screen icon added before the manifest fix opened with no keyboard for any input field. Deleting the icon and adding it again fixed it, but the root cause has not been found;
- automatic translation is sometimes wrong and has to be corrected by hand. In a trial run it turned 空心菜 (water spinach) into "Bok choy".
