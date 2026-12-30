---
title: "Two AIs Reviewing Code: Let Them Debate, or Aggregate Independently?"
description: "A controlled experiment comparing mechanical aggregation against a three-round multi-agent review room on a real Cloudflare Workers backend with 12 planted bugs and 3 decoys."
pubDate: 2026-12-17
updatedDate: 2026-12-25
keyFinding: "All three methods caught 11 of the 12 planted bugs. Discussion did better on the rest: it dropped both false positives and kept 3 real bugs already in the code, against 2 for the union and 0 for the intersection. This was a single run, and the discussion took about 15 extra minutes."
related:
  - blog/roles-not-tools
  - projects/pantry
---

## Overview

In my [previous post](/blog/roles-not-tools/) on running AI agents across fixed roles, one limitation stood out: the same model planned and reviewed, so a single model's blind spots passed straight through. Moving to two reviewers raises a sharper question: when two AI models review the same code and disagree, is it better for an organizer to aggregate their lists mechanically, or to let them discuss their findings with each other?

<div class="noted">

To test that question, I ran a small controlled experiment on a snapshot of the cloud backend for [Shicang](/projects/pantry/), my household food inventory app. I set the goal and dispatched the work. Claude served as organizer and judge—designing the test, planting bugs, writing the answer key, and grading—without reviewing. Two models sat the test: GPT-6.3 Astra (High, in Codex) and Gemini 4 Neon (High, in Antigravity). One caveat: GPT-6.3 Astra, working in Codex, had written most of this backend, so one reviewer was largely reviewing code its own model wrote, though in a fresh session. Gemini had written none of it.

<aside><strong>Correction, Dec 22, 2026</strong> This post first said that neither reviewer had worked on this code. <a href="https://github.com/RandolphFreestyle/randolphfreestyle.github.io/commit/b02e3b69ac01f542832082d93a4a7ee90e48f49d">See the change</a></aside>

</div>

| | |
| --- | --- |
| Question | Mechanical aggregation vs. discussion when two AI reviewers disagree |
| My role | Set the goal, dispatch the work |
| Organizer / Judge | Claude (test design, bug injection, answer key, scoring; did not review) |
| Reviewers | GPT-6.3 Astra (High, Codex), Gemini 4 Neon (High, Antigravity) |
| Codebase | [Shicang](/projects/pantry/) cloud backend snapshot: Cloudflare Workers + D1 + R2, TypeScript; 8 source files + 1 database migration (~890 lines) |
| Test set | 12 planted bugs + 3 existing safe-pattern decoys |
| Format | 3 rounds; ~22 minutes wall-clock time (~15 minutes in discussion) |

## The question

Mechanical aggregation offers two rules. Taking the **union** keeps everything either reviewer reports, maximizing coverage while carrying forward false positives. Taking the **intersection** keeps only what both report, filtering noise while dropping real defects spotted by only one side.

A **meeting room**—having reviewers read each other's lists, debate items with code evidence, and revise their own lists—costs extra time. Does that discussion produce a better final list than union or intersection?

## Experiment design

### Material

Claude snapshotted the Shicang cloud backend (Cloudflare Workers, D1, R2, TypeScript): 8 source files and 1 database migration, roughly 890 lines. The snapshot lived in a separate directory with git history and tests stripped out, and will never be deployed.

Claude planted 12 bugs, mostly 1- or 2-line edits: security (4), concurrency and consistency (3), time and timezone (2), input validation (2), and resources (1). Examples by category and symptom: skipping the JWT audience check, concatenating a pagination cursor into SQL, dropping an optimistic-lock condition so updates can be lost, miscalculating Singapore midnight by 8 hours, allowing fractional quantities, and relaxing the thumbnail size cap.

Claude also tracked 3 decoys—patterns already in the original code that look risky at a glance but are safe in context. Reviewers were not told the code had been modified; their only brief was to find real defects that will cause problems, with penalties for false positives and a cap of 20 items.

### Three rounds, three outputs from one run

The experiment ran in 3 rounds:

- **Round 1:** Both reviewers inspected the code independently.
- **Round 2:** Each read the other's list, responded item by item (agree, partially agree, or disagree, each backed by code evidence), and re-checked its own list.
- **Round 3:** After reading both Round 2 responses, each submitted a final list.

This layout produces all 3 modes from a single run:

- **Aggregation · Union:** Everything reported by either reviewer in Round 1.
- **Aggregation · Intersection:** Everything reported by both reviewers in Round 1.
- **Meeting-room consensus:** Everything kept by both reviewers in Round 3.

Because all 3 modes start from the exact same Round 1 lists, Round 1 luck cannot explain the differences between them: union and intersection are computed from it, and the meeting room builds on it. What remains comes from Rounds 2 and 3: the discussion itself, plus whatever run-to-run variation the models show in those rounds, which a single run cannot separate.

## Results

| Mode | Planted bugs hit (12) | Real bugs in original code | False positives |
| --- | --- | --- | --- |
| Aggregation · Union | 11 | 2 | 2 |
| Aggregation · Intersection | 11 | 0 | 0 |
| Meeting-room consensus | 11 | 3 | 0 |

<div class="noted">

In Round 1, GPT-6.3 Astra reported 17 items and Gemini 4 Neon reported 12. Both independently hit 11 of the 12 planted bugs.

<aside><strong>How it was scored</strong> One judge, not blind: it knew who wrote each list. <a href="#limitations">Limitations</a></aside>

</div>

GPT-6.3 Astra took about 3.4 minutes per round; Gemini 4 Neon took about 6.8, 9.5, and 5.6 minutes across the 3 rounds. Counted by the slower side in each round, wall-clock time was about 22 minutes, of which roughly 15 minutes were the meeting-room phase (Rounds 2 and 3).

## What happened in the room

Since every mode hit 11 of 12 planted bugs, the effect of discussion showed up elsewhere: false positives, pre-existing defects in the original code, severity calibration, and shared blind spots.

### False positives were corrected on the second exchange

In Round 1, GPT-6.3 Astra had 2 false positives, including 1 decoy (flagging long-term browser caching on authenticated photos). In Round 2, Gemini 4 Neon replied "agree, but downgrade to low" on both. By Round 3, after reading the exchange back, both reviewers dropped both items.

The actual pruning happened on the second round-trip, not the first. Across the entire discussion, 0 true bugs were abandoned.

### Real defects were adopted instead of dropped

GPT-6.3 Astra found 2 real defects already present in the original code: retrying creation after deletion could insert duplicates, and ID reuse could cause an ABA-style accidental deletion. Mechanical intersection would have discarded both. By Round 3, Gemini 4 Neon included both in its final list.

### One new defect surfaced during discussion

While reading the other list in Round 2, GPT-6.3 Astra spotted 1 more real defect in the original code: concurrent uploads of the same photo could falsely return a "daily quota exceeded" error. Both reviewers included it in Round 3, bringing meeting-room consensus to 3 original-code defects—1 more than Round 1 union.

### Severity calibration and one remaining split

Because Cloudflare Access sits in front of the backend, discussion downgraded skipping the JWT audience check from high to medium, and an origin check covering only POST requests from medium to low.

1 item stayed unresolved after Round 3 (length validation on a WebP transparency chunk): GPT-6.3 Astra kept it; Gemini 4 Neon dropped it.

### A shared blind spot

Both models missed the exact same planted bug in Round 1 and never caught it across all 3 rounds: in the same response, `serverTime` is in milliseconds while `expiresAt` is in seconds. Discussion could not fix a unit mismatch that neither side noticed.

## Where the organizer predicted wrong

After Round 2, Claude predicted that the meeting room would only add items and never remove them. Round 3 overturned that prediction: both reviewers dropped the 2 false positives while keeping every real defect. Stopping after Round 2 would have missed the step where pruning actually happened.

## Limitations

- **One reviewer was the main author.** GPT-6.3 Astra wrote most of the original backend, which may have affected both the extra defects it found there and the ones it missed. The 12 planted bugs were added afterwards by Claude. An earlier version of this post said that Claude Code wrote the original code and that neither reviewer had worked on it; that was wrong.
- **Single run.** The experiment ran only once.
- **Ceiling effect.** Both reviewers already hit 11 of 12 planted bugs in Round 1, leaving little room for discussion to improve recall on the planted set.
- **Visible seams.** Single-line edits left unused parameters or code contradicting comments, lowering difficulty.
- **Non-blind grading.** The judge knew which model wrote each list, and the validity of extra original-code defects was decided by 1 judge alone.
- **Not a model benchmark.** The two reviewers come from different vendors; their "High" tiers are nominally parallel, not strictly comparable, so this experiment does not rank model strength.
- **Unverified boundaries.** Guardrails against going out of bounds relied on written rules; execution logs were not audited.

## What's next

- **Hide the seams:** Plant more bugs that span multiple files and require understanding business semantics.
- **Same-model control groups:** Run two Gemini instances debating each other, and two GPT instances debating each other.
- **Blind initial grading:** Anonymize lists before scoring, and have a third party without the answer key do the initial evaluation.
