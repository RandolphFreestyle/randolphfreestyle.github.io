---
title: 'Shicang: A Home Pantry Inventory System'
description: 'Moved from a double-click, LAN-only single-file app to a cloud PWA on Cloudflare: I can check what is at home from the supermarket over 4G, and nobody who is not signed in gets any data.'
stack: ['Cloudflare Workers', 'D1', 'R2', 'Cloudflare Access', 'Workers AI', 'Serper', 'PWA', 'JavaScript', 'PowerShell']
status: 'active'
models: ['GPT-6.3 Astra (Codex)', 'Claude Opus 5.5', 'Claude Code (Opus 5.5)', 'Gemini 4 Neon High']
aiScope: 'GPT (Codex) wrote the design and nearly all the code and tests; Gemini reviewed the old code and built the glass interface together with GPT, then wrote the purchase records for items added one at a time; GPT built receipt scanning, which Claude Code reviewed and corrected; Claude wrote the brief and reviewed Phases 0 to 2; Claude Code reviewed Phase 3 and later updates, migrated the real data and deployed.'
verification: 'Item-by-item acceptance tests on an iPhone and a desktop browser, plus a full backup restored to a temporary online environment and checked row by row.'
pubDate: '2026-12-13'
updatedDate: '2026-12-25'
coverImage: ../../assets/pantry-desktop-en.jpg
coverAlt: 'The Shicang cloud version on a desktop, with sample data: 14 food items on two wooden shelves, with purchase and expiry dates, days left, price and quantity'
coverCaption: 'Sample data.'
order: 0
draft: false
related:
  - blog/unseen-noodles
  - blog/review-meeting-room
---

## Background

There was no record of the food at home that anyone could check at any time: what we had, where it was, and when it would expire all lived in our heads. Shicang (食藏, "food store"; shown as "Pantry" in its English interface) solves that information problem, with the goal of cutting food waste and unnecessary spending. The idea started with a box of instant noodles; [that story is a separate post](/blog/unseen-noodles/).

The first version only worked on the home network. But the moment you most need to check the pantry is when you are standing in the supermarket wondering what is left at home. So the second version moved it to the cloud.

## My role

**Product owner / AI-assisted project design**

- Defined the requirements and user flows from problems we actually had at home, and led the design of the shelf-style interface;
- Set the hard requirement, checking the home inventory from a phone in the supermarket, and chose to move to the cloud because of it; decided the date format, how sample data was handled and the scope of acceptance testing, and did the setup in the Cloudflare dashboard;
- Coordinated several AI models: Gemini 4 Neon High reviewed the old code and later helped build the glass interface and wrote the purchase records for items added one at a time; GPT-6.3 Astra (Codex) wrote the technical design and nearly all the code and tests; Claude Opus 5.5 wrote the migration brief and reviewed Phases 0 to 2; Claude Code reviewed Phase 3, migrated the real data, deployed and ran a backup-and-restore drill;
- Ran the acceptance tests item by item on an iPhone and a desktop browser, and recorded the measurements.

## Features

- **Storage zones**: room temperature, fridge and freezer, with search and filtering by zone;
- **Expiry tracking**: each item shows the days left (there are no push reminders), with filters for "expires within 7 days", "expired" and "date missing";
- **Bulk entry from receipts**: paste a shopping receipt line by line or import JSON, and check items and totals before saving;
- **Receipt scanning**: take or choose a photo and frame the item rows. AI reads them into a review page, and nothing is saved until you confirm. For each shop, the app remembers the name, unit and zone you last confirmed for a product and fills them in next time;
- **Purchase history**: search past purchases by store, date or item. Typing a food name in the main search box also lists each earlier purchase with its date, store, quantity, amount paid and unit price, and tapping one opens the receipt. Food added one at a time is recorded too if you enter the store, and older items can have their purchase added later;
- **Item photos**: no need to take one: pick from candidate images found online. Your own photos can still be uploaded, and are compressed to WebP in the browser first;
- **Backup**: one-click export;
- **Glass interface**: on phones, the top bar, bottom bar and dialogs use frosted glass, while food cards and forms stay opaque;
- **Bilingual interface**: switch between Simplified Chinese and English at any time, including offline;
- **Automatic English names**: food names entered in Chinese are translated by Cloudflare Workers AI (Llama 3.3 70B) after the item is saved, so a failed translation never blocks saving. Any translation can be edited by hand, and search matches both languages.

![The Expired filter leaves only avocados marked "Expired 1 day ago" on the shelf. The glass top bar has Backup and Add food buttons, and the glass bottom bar has storage-zone filters and a search button.](../../assets/pantry-expired-en.jpg)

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

![Shicang on a phone with Backup and Add food in the glass top bar. Wooden shelves show foods and expiry dates above a glass bottom bar with storage-zone filters and a search button.](../../assets/pantry-mobile-en.jpg)

*Sample data.*

### Architecture

- **Platform**: everything runs on Cloudflare's free tier except photo search, which calls an outside service, Serper. Workers serve both the API and the static front end, D1 holds the structured data and R2 holds the photos, deployed at `pantry.randolphfreestyle.com`.
- **Photos**: kept out of the database and out of base64. The browser compresses them to WebP (main image at most 1024px on the long edge, thumbnail at most 160px), and each one is stored in R2 under a hash of its content. Since the key only changes when the content does, responses can be cached forever.
- **Photo search**: the Worker calls Serper and sends only the food name, region and language. The region is always Singapore; the language is Simplified Chinese if the name contains Chinese characters and English otherwise. The key stays on the server. A person always picks the image, and the chosen one is stored in my own R2 bucket. Searches are capped at 40 a day, failed ones included, with at most 2 successful searches per food name. Before building it, I tested the hit rate on 16 real foods: Chinese names found 13, English names 15, and the two together all 16.
- **Receipt scanning**: the phone crops and re-encodes the photo first, so only the framed part is uploaded, and Qwen 3.8 27B on Workers AI reads it. The app does not store receipt photos. Scans are capped at 20 a day and usually took 8 to 11 seconds in tests with synthetic receipts. The AI only copies the printed numbers. Code works out the discounts and checks the result against the printed total, and anything that does not add up is marked for review. At first the AI was asked for the price before discount, and it gave two different wrong prices for the same item in two scans, which led to the current approach.
- **Fine-grained API**: changing one item's quantity sends a `PATCH` for that item alone instead of re-uploading everything.
- **Concurrency control**: a `version` column on each row, with 409 on conflict. The front end shows the current value and keeps the user's draft so they can check it and resubmit.
- **Sync**: only while the page is visible. A one-row version check comes first, and the full table is not read unless something has changed.
- **Offline read-only**: as a PWA it can be added to the phone's home screen. Offline, it still shows the last synced inventory and thumbnails, marked "Offline · last synced at", with every write action disabled.

### Security

- **Two layers of authentication**: Cloudflare Access lets in only allow-listed email addresses (sign-in with an emailed one-time code), and the Worker verifies the JWT that Access issues itself, rather than relying on the layer in front.
- **No side doors**: the `workers.dev` subdomain, version preview URLs and public R2 access are all turned off, and photos can only be read through the Worker after authentication.

### Data migration and disaster recovery

- **Migration**: a one-off script with a dry run, an explicit confirmation step and a read-back check. Everything in the old database came across: 14 inventory items, 1 receipt, 12 receipt lines and 70 photos, with amounts matching to the cent. Running the same script again changed nothing.
- **Backup and restore**: a local backup command that resumes after an interruption. A restore requires a dry run of the differences plus a confirmation code, and writes a safety copy first; if the target changes after the dry run, the old confirmation code is rejected. Later, a full backup was restored to a temporary online database and photo bucket: all 139 rows matched, all 70 photo checksums matched, and it took about 49 seconds. The temporary resources were then deleted. Restoring over a production database that already holds data has not been tested.

## How it was delivered

1. **Phase 0 was design only, no code.** In review, Claude found that the design followed the failure model of a multi-tenant SaaS, while the real users are one household of at most five people. I accepted its recommendation to cap the scope at 5 tables and 13 endpoints: full-database restore moved to D1 Time Travel plus a local script, and the in-app job queue, idempotency table and quota system were cut. The old system's biggest problem was code that only ever grew, and the new one should not start out carrying that much complexity. By late December 2026 it had grown to 10 tables and 24 endpoints: 1 table and 2 endpoints for the English names, 2 tables and 5 endpoints for photo search, 1 endpoint each for purchase search and for adding a purchase record later, and 2 tables and 2 endpoints for receipt scanning.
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

These eight were measured before the bilingual interface (December 23), before automatic translation, the glass interface, photo search and purchase search (December 24), and before purchase records for items added one at a time and receipt scanning (December 25). Later updates all went through the automated tests. I also tried the glass interface, photo search, purchase search and adding purchase records on an iPhone and found no problems, but did not repeat this checklist. Receipt scanning read one real receipt before launch, with all 10 items and the total correct; it has not been tried on a new receipt since going live. The app now also switches to a new release on its own, which I have checked on an iPhone.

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
- food added one at a time without a store does not show up in past purchases until its purchase is added;
- one scan that framed a whole receipt failed to read all the items. The exact cause has not been found; the format check is now less strict and failure reasons are logged;
- automatic translation is sometimes wrong and has to be corrected by hand. In a trial run it turned 空心菜 (water spinach) into "Bok choy".
