---
title: "My First Pre-Registered Test Still Had Four Deviations"
description: "I ran a pre-registered test on my Honor of Kings Peak Tournament data. Neither hypothesis held up. Even after locking down the rules beforehand, four deviations still crept in, and the written record is why I could see them."
pubDate: 2027-01-01
keyFinding: "In a pre-registered test on 468 new games, neither hypothesis held up: teammates picking meta heroes showed no association with winning (p = 0.91; 0.61 before a typo fix), and the Zhang Fei match-up was not confirmed (p = 0.16). Four process deviations still happened, and they were visible because the pre-registration file and database timestamps were on the record."
draft: true
related:
  - projects/hok-analysis
  - blog/review-meeting-room
---

While working on my [Honor of Kings match data analysis](/projects/hok-analysis/), two things stood out in my own 280 Peak Tournament games in the roaming role. One was a hunch: when teammates picked strong meta heroes, we actually seemed to win less. The other was a spike in the numbers: against Zhang Fei as my lane opponent, I won 17 of 21 games (81.0%), compared with 49.4% in all other games; tested on its own, p = 0.006.

That Zhang Fei figure, though, was the highest out of 32 lane-opponent heroes. Testing all 32 together with a Benjamini-Hochberg correction brought the p-value to about 0.19, no longer significant. Using the same batch of games both to spot patterns and to test them makes it easy to mistake random noise for a real finding. To test either claim properly, I needed fresh data and rules written down beforehand.

## What the pre-registration locked down

On 2026-12-16, we wrote a pre-registration file. We split the work like this: I proposed the hypotheses and the meta hero list; Claude designed the test plan and later independently recomputed every number from the exported data; GPT wrote the scripts and ran the tests against the file.

The file fixed the boundaries ahead of time:

- **Data and hero list**: roughly 500 new Peak Tournament roaming games from the current season, kept separate from the older games, with a list of 22 meta heroes.
- **Hypotheses and methods**: H1 tested whether the win rate against Zhang Fei was higher, using a one-sided Fisher's exact test. H2 tested whether the count of listed heroes picked by the 4 teammates (0 to 4, excluding self) was associated with winning, using logistic regression and a two-sided Wald test, plus a sensitivity check controlling for enemy listed heroes. Both tests used α = 0.05, with p < 0.05 as the cutoff.
- **Guardrails**: no testing the 22 heroes one by one, and no changing the list, hypotheses or methods after seeing the new data. Every result would go onto the project page, including non-significant ones.

## The two results

The actual sample came from five friends: 468 games in total (274 wins, 194 losses, 0 excluded). Neither hypothesis held up:

| Test | Method (α = 0.05) | Result | Verdict |
|---|---|---|---|
| H1: Against Zhang Fei | One-sided Fisher | 20 / 29 (69.0%, 95% CI 50.8%–82.7%) vs 254 / 439 (57.9%), p = 0.16 | Not confirmed |
| H2: Listed heroes among teammates | Logistic regression, two-sided Wald | OR = 1.01 (95% CI 0.84–1.22), p = 0.91 | No association found |

An odds ratio (OR) of 1 means no change, so 1.01 is essentially flat. Adding enemy listed heroes gave OR = 1.02 (p = 0.86). Adding account fixed effects afterwards (not in the pre-registration) gave OR = 1.01 (p = 0.92). The conclusion stayed the same.

Neither result proves there is no effect. For H2, the 95% confidence interval of 0.84–1.22 still leaves room for a small effect, so the honest reading is simply "no association found". For H1, p = 0.16 does not mean Zhang Fei makes no difference; 29 games give limited statistical power, so the pattern is simply not confirmed.

## Four deviations after locking the rules

GPT noted the timing mismatch while writing its report. The two omissions from the project page only came to light before I wrote this post, when Claude checked the pre-registration file, the reports and the project page against each other.

**1. One character was wrong in the hero list, and it was fixed after the first result came out.** The pre-registration file had one character wrong in a hero's Chinese name: 戈雅 instead of 戈娅. GPT ran the script verbatim, so 戈雅 matched 0 games. The first report at 13:36 gave OR = 1.05 (95% CI 0.87–1.28), p = 0.61. In another verification report at 13:44, I raised the fix to 戈娅. Teammates had picked that hero in 41 games, and recalculating gave OR = 1.01, p = 0.91.

It was a genuine typo, and both runs reached the same verdict of no association found. Even so, the fix happened after the first result was out, and no log records how the typo was spotted. Changing the list after seeing the numbers still counts as a post-hoc edit: if errors only get caught when a result invites a second look, checking itself becomes selective. That is why both p-values, 0.61 and 0.91, have to be reported. The project page used to give only 0.91, with no mention that the list had changed. That is now fixed too.

**2. The test subjects changed from me to five friends.** The pre-registration text spoke of "my win rate" and games where "I" played roaming. In reality, my own account had 0 new Peak Tournament games that day. All 468 games came from five friends.

The impact differs between the two hypotheses. H2 asks whether picking meta heroes affects win rate in general, so friends' games can still test that question, even if pooling players adds player-level variation. For H1 the gap is bigger: the original 81.0% win rate came from my own 280 games, and testing five friends' games cannot answer whether I personally counter Zhang Fei.

**3. The lock time came after the data import, with no third-party timestamp.** The file lists 13:18 (UTC+8) as its lock time and states that "these 500 games have not been imported yet". Database timestamps show all 468 games were written between 13:03:55 and 13:17:21, so the last batch finished 38.576 seconds before 13:18. GPT noted this mismatch in its 13:34 report appendix. The file also lived only on my local disk, never committed to Git and with no third-party timestamp.

I had not looked at any statistical results before 13:18, and I stated so, but that rests solely on my word. Pre-registration is supposed to let an outsider verify that the rules came before the numbers. With only a local file and a self-report, that guarantee breaks down.

**4. Zhang Fei was left off the project page despite the promise.** The pre-registration stated that all results would go onto the project page, including non-significant ones. For a while the page only reported the meta-hero test. The Zhang Fei result was missing and was not added until 2027-01-01.

Even when unintentional, leaving out an unconfirmed test works the same as selective reporting. Without checking the project page back against the pre-registration file, that omission would have stayed there.

These four deviations were visible because the written rules and database logs existed to check against. Without a pre-registration file, fixing a name mid-run or dropping a non-significant result leaves no paper trail. Writing the rules down first did not stop these mistakes. It only made them possible to trace.

## What I plan to change next time

Next time I run a test like this, I plan to follow four habits:

1. **Validate the hero list before locking the file.** Run a script against the game's full hero table to confirm every name matches before sealing the pre-registration.
2. **Name the real data source and subjects.** State whose accounts and which role will actually be used, and separate personal hypotheses from general ones.
3. **Create an external timestamp before importing data.** Commit the pre-registration file to Git or record a third-party timestamp first, then import the new games.
4. **Check the draft against the pre-registration before publishing.** Walk through every hypothesis and commitment in the file as a checklist so nothing gets dropped from the project page.
