---
title: 'Honor of Kings: Personal Match Data Analysis'
description: 'I added a Peak Tournament analysis module to an open-source match dashboard, then tested a hunch that we win less when teammates pick meta heroes. A pre-registered test on 468 games from five friends found no association (p = 0.91).'
stack: ['TypeScript', 'Next.js', 'React', 'SQLite', 'Prisma', 'Recharts']
status: 'active'
models: ['Claude Code (Opus 5.5)', 'Claude Opus 5.5', 'GPT-6.3 Astra']   
aiScope: 'Claude Code built the module; Claude ran the statistical tests; GPT ran the pre-registered test script.'
verification: 'Confirmatory test pre-registered before looking at the data; Claude independently recomputed every number from the exported data.'
pubDate: '2026-12-13'
updatedDate: '2027-01-01'
order: 1
draft: false
related:
  - blog/review-meeting-room
  - blog/roles-not-tools
---

## Background

The in-game match history only lets you scroll through games one at a time, so it can't answer questions that need all of them at once: which heroes and roles suit me, how my rank and Peak Tournament score have moved, and whether the games I lose have anything in common. This project turns match history into data I can count and chart.

## Starting point

The project is built on the open-source [Honor-of-Kings-Match-Dashboard](https://github.com/lizupingsama/Honor-of-Kings-Match-Dashboard), a self-hosted match dashboard for Honor of Kings that:

- fetches a player's match records through the API of Wangzhe Yingdi, Tencent's companion app for the Chinese server;
- charts rank and Peak Tournament score over time, along with per-hero stats and game-by-game details;
- is built with Next.js, TypeScript, React, SQLite (Prisma) and Recharts.

## My work

**Project lead / AI-assisted development**

- Deployed the original project locally and connected it to my own and my friends' Wangzhe Yingdi match data;
- Added a **Peak Tournament analysis module** that breaks Peak Tournament games down from three angles: heroes picked by my teammates, by the enemy team, and by my lane opponent;
- Used Claude Code for environment setup, building the new module and debugging;
- Chose the questions to test, with Claude running the statistical tests (Fisher's exact test, multiple-comparison correction, logistic regression);
- For the confirmatory test, wrote the hypothesis, hero list and method into a pre-registration file first; GPT then ran the test script against that file, and Claude independently recomputed every number from the exported data.

## Findings

My own data: 280 Peak Tournament games in which I played the roaming (support) role between 30 October and 14 December 2026. I won 145 of them, a 51.8% win rate. Each comparison below is made against the rest of the same games, with a two-sided Fisher's exact test to check whether a gap is bigger than chance alone would produce. Confidence intervals use the Wilson method. Hero names follow the global server.

### 1. Teammates picking meta heroes: no effect found

My impression was that when a teammate picked a top-tier (T0/T1) meta hero such as Erin or Nezha, we actually won less.

**First, my own games.**

| Teammate picked | Those games | All other games | Gap (points) | p-value |
|---|---|---|---|---|
| Erin | 22 / 48 (45.8%) | 123 / 232 (53.0%) | −7.2 | 0.43 |
| Nezha | 14 / 29 (48.3%) | 131 / 251 (52.2%) | −3.9 | 0.70 |

Both gaps fall within ordinary random variation. Seven points looks like a lot, but at this sample size chance alone produces swings that large: when a teammate picked Erin, the 95% confidence interval for my win rate is 32.6%–59.7%, which easily contains my overall win rate. Seen the other way, with 48 games against 232, a gap would have to be about 22 points before it could be detected reliably (80% power). So my own games alone can only say "can't tell".

**Then, a bigger sample.** This question is about team composition rather than my personal play, so other players' games can answer it. I collected 468 roaming Peak Tournament games from five friends, all from the current season, and wrote a pre-registration file before looking at any results:

- List: the 22 strongest heroes of the current patch;
- Predictor: how many of my four teammates picked a hero from the list (0 to 4);
- Test: logistic regression, two-sided, α = 0.05.

| Listed heroes among teammates | Games | Win rate |
|---|---|---|
| 0 | 74 | 59.5% |
| 1 | 152 | 57.2% |
| 2 | 176 | 59.1% |
| 3 or more | 66 | 59.1% |

<div class="noted">

The result: **no association found**. Each extra listed hero on the team changes the odds of winning by a factor of 1.01 (95% CI 0.84–1.22), p = 0.91, and the win rate is essentially flat. Adding account fixed effects, so that each player is compared only with their own average, leaves the conclusion unchanged. If the effect exists at all, it is small.

<aside><strong>How it was checked</strong> The hypothesis, hero list and method were fixed in a file before the results were seen. Claude then recomputed every number from the exported data.</aside>

</div>

**One typo in the hero list was corrected.** The pre-registration file had one character wrong in a hero's Chinese name (戈雅 instead of 戈娅). In the first run of the script, the 41 games where a teammate picked that hero were therefore each counted one listed hero short, which gave an odds ratio of 1.05 (95% CI 0.87–1.28) and p = 0.61. The typo was only corrected after that first result was out. The table and figures above use the corrected list. Both runs reach the same conclusion: no association found.

### 2. Lane opponents: significant alone, not significant together

<div class="noted">

The module's lane-opponent page lists 32 heroes I faced at least twice (another 5 that I met only once are left out).

<aside><strong>Method</strong> Correcting for many tests at once: <a href="https://doi.org/10.1111/j.2517-6161.1995.tb02031.x">Benjamini and Hochberg, 1995</a></aside>

</div>

- Against **Zhang Fei** I won 17 of 21 games (81.0%), compared with 49.4% in all other games; tested on its own, p = 0.006.
- But that is the best result picked out of 32. With all 32 heroes tested together, the Benjamini-Hochberg-corrected p is about 0.19, which is not significant; the Bonferroni threshold would be p < 0.0016. The honest reading is "one of 32 tests will look significant", not "I counter Zhang Fei".
- The pre-registration file also included a second test: whether the win rate against Zhang Fei is higher in the 468 new games. It came out at 20 of 29 games (69.0%), against 254 of 439 (57.9%) in all other games, with a one-sided Fisher's exact p = 0.16, so the pattern was **not confirmed**. With only 29 Zhang Fei games the test had limited power, and because these are my friends' games, it can't say whether I personally counter him.
- My worst match-ups, Liu Shan (3 / 11), Da Yu (3 / 10) and Sang Qi (1 / 6), all have p > 0.1 when tested on their own, so there is no real difference to see.

### 3. What this data can and can't answer

- **Sample size**: split by hero, each group holds anywhere from a few games to a few dozen. At a few dozen games the 95% confidence interval is 25–35 points wide; below 20 games it is over 40. Reliably detecting a gap of about 5 points takes roughly 800 games when comparing against a fixed baseline, or about 1,500 games per group when comparing two groups.
- **Personal versus general questions**: pooling several players' games can show whether something is true of the game in general, but not whether it is true for me.
- **Correlation, not causation**: hero picks depend on the patch, the bans and the enemy lineup, and matchmaking also works to balance the two teams. None of this can be separated out from this data.
- **Post-game ratings can't explain wins and losses**: Wangzhe Yingdi gives every player a rating after the game, and in games I lost, my lane opponent is naturally more likely to have rated higher. The rating reflects the result; it doesn't cause it.
- **Patches change**: the meta hero list only holds for the current season. A new season needs a new list and a fresh test on new data.

## Credits and disclaimer

Thanks to [lizupingsama/Honor-of-Kings-Match-Dashboard](https://github.com/lizupingsama/Honor-of-Kings-Match-Dashboard) for the open-source work, and to five friends for sharing their match data. This is an unofficial third-party tool and is not affiliated with Tencent or Honor of Kings. The page does not show any player's in-game ID or personal information.
