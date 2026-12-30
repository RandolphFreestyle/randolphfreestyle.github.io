---
title: "Know How You'd Restore Before You Decide What to Back Up"
description: "Before deleting 366 product pages in batches, I wanted to back up every page with its images. After about a day of trying I saved only the text, then deleted 6 pages first to see where they went."
pubDate: 2026-12-26
keyFinding: "The 6 trial pages all landed in a list they could be restored from, and the image library's total did not change, so the rest were deleted in batches. But the project's records show no page ever actually being restored. That is the biggest hole in this plan."
related:
  - blog/roles-not-tools
  - projects/b2b-website-rectification
---

While [cleaning up a company website](/projects/b2b-website-rectification/), I had a large number of duplicate product pages to delete. The first list of candidates had 185 groups. Each group was the English and Chinese page of one product, so 370 pages in all.

They needed a backup first. My first idea was to save everything: each page's full data, its body text and every image. The vendor said product data could not be exported, only saved page by page, so GPT wrote a backup script and tried it on 5 pages.

## Trying to save the images too

1. **Save 5 pages by script, images included.** This took almost 15 minutes. At that pace 370 pages would take 18.3 hours. All the images in the body text came through, but 5 product image references returned 403 (access refused).
2. **Download each image once, largest size only.** On 5 more pages the downloads were much faster, but all 30 product image references returned 403.
3. **Fall back to smaller sizes.** All three sizes returned 403. I had said to stop if any image could not be fetched, so GPT stopped.
4. **Save page by page from a logged-in browser.** The images came through. Together with the earlier trial pages, 22 pages were complete, with 348 to go.
5. **Let a script finish the rest in the background.** The script needed the login session, and GPT's browser tool does not hand that over. Bundling the files inside the page did not work either, so GPT stopped again.

All of this took about a day.

## What if I delete the wrong page?

Once it had stopped, I came at it from the other end: if a page did get deleted by mistake, how would I get it back?

The admin panel keeps a list of deleted products, pages can be restored from it, and the vendor confirmed that the list is never emptied. So the first way back from a wrong deletion would be that list, not pasting a page together again from my copy. My own backup was mainly for looking up what a page used to say, and for rebuilding the content if the panel could not restore it. For both, the text matters most.

So I gave up on backing up the images. Of the 185 groups I had reviewed 155 so far and approved 83, or 166 pages. GPT saved the complete JSON for each one, and finished that evening.

The price was that if the panel ever failed to restore a page, its images might be gone as well.

## Deleting 6 pages first

With the text saved, GPT deleted 3 groups, 6 pages, then stopped to check (pages were viewed on staging):

- All 6 were in the deleted list with a restore button, and their main images still displayed.
- The image library's totals had not changed: 1,283 on the English site, 16 on the Chinese site.
- The 8 products on each homepage were unchanged, and the related category pages were fine.
- The interface used to read page data now answered "no permission" for all 6.

That last one means the text had to be saved before deletion. Afterwards, the same method could no longer read it.

I looked at the results before letting GPT delete the rest. Over the whole project there were six batches, 183 pages per site, 366 in total. The text of every page was saved before it was deleted, and nothing was deleted by mistake.

## What the check missed

**There is no record of a real restore.** The button was there, and the vendor said it works, but the project's records contain no page that was actually restored. The 6 trial pages were the best chance to find out: restore one, compare it with the backup field by field, then delete it again.

**The library's total does not tell you the images still open.** This project already had a counterexample. Early on, 14 image files across three products were damaged while their records stayed in the library. The trial confirmed the main images of those 6 pages. It did not go through the rest of the library one by one.

## The order I'd use next time

1. Ask first: where do deleted things go, how long do they stay, and who can restore them?
2. Save whatever can no longer be read after deletion. Here that was the text.
3. Delete a few pages, then really restore one and compare it with the backup.
4. If it matches, delete in batches, and write down what was not backed up.

I only did half of step 3.

---

*Confidentiality: this post is based on a real project. The company, platform, products and backend details are withheld. GPT wrote the scripts and operated the admin panel; I decided what to back up and approved the deletions. The full division of work is in [Roles, Not Tools](/blog/roles-not-tools/).*
