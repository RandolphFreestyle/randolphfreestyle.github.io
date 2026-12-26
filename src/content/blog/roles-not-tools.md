---
title: "Roles, Not Tools: Running AI Agents on a Live Website Without Losing Control"
description: "A human-supervised multi-agent workflow I designed and ran for six weeks to clean up a manufacturer's bilingual corporate website. What worked, what broke, and what I'd automate next."
pubDate: 2026-12-15
updatedDate: 2026-12-25
keyFinding: "Of 29 queued tasks, 6 hit a stop condition at least once. Nothing was deleted by mistake during the cleanup. The checks still had a gap: one edit passed review but changed a field visitors never see."
---

## Overview

From November to December 2026 I led the cleanup of a corporate website for an OEM manufacturer based in Shenzhen, China. The site has an English and a Chinese version, runs on a third-party SaaS website builder, and is the company's main channel for overseas buyers.

I was the only person at the company working on the site. To get the work done I split it across three AI models, each with a fixed role, and kept every decision that could not be undone with a human: management, or me where management had delegated the decision.

What the cleanup delivered is on the [project page](/projects/b2b-website-rectification/). This post is about the workflow: how it ran, and where it broke.

| | |
| --- | --- |
| Client | Confidential, OEM manufacturer, Shenzhen |
| My role | Project lead, workflow designer |
| Period | Nov – Dec 2026 (about six weeks) |
| Models | Claude (planning, review), GPT via Codex (backend execution), Gemini (drafts, research, translation) |
| Orchestration | Manual: I relay tasks between agents |
| Environment | Vendor-hosted CMS; edits land in a staging environment, the vendor publishes to the live site |

## The problem

The site had grown out of marketplace listings. Before cleanup each language version had 218 product listings, many of them duplicates. Specifications varied between copies. Some pages made claims the company could not back up: certifications it did not hold, and parameters nobody could source.

Two constraints shaped everything:

1. **There was no API, no test suite and no staging database I controlled.** All changes went through a web admin panel. The only way to check a change was to read it back.
2. **Wrong content has consequences.** A false certification claim on a public site is a compliance problem, not a typo.

So the question was not "how do I get AI to do this faster" but **"how do I let an AI operate a live system and still know exactly what changed?"**

## The workflow

### Roles

| Role | Who | Can | Cannot |
| --- | --- | --- | --- |
| Lead | Me | Approve deletions (delegated by management), spending, public wording; talk to the vendor and the business team | — |
| Planner / Reviewer | Claude | Write tasks, define stop conditions, review evidence from files, check the live site read-only | Operate the admin panel |
| Executor | GPT&nbsp;(Codex) | Operate the admin panel within one task's scope | Change anything not named in the task |
| Drafter | Gemini | Draft copy, research, translate | Log in to the admin panel |

The idea behind it: **roles define responsibilities; models fill roles.** In practice the mapping was driven by what each tool could do and what I could afford. Only the Codex setup could drive the admin panel, and I kept my Claude usage low because I was also studying full-time.

### Task lifecycle

```
Me (goal + approval)
  → Claude writes task Tn into a shared queue file
      scope · exact target values · fields that must not change
      · stop conditions · read-back checks · evidence to save
  → I tell GPT: "Read AGENTS.md, run Tn"
  → GPT backs up the page, edits, reloads, reads back,
    writes before/after JSON + a work log to disk
      ↳ any mismatch or missing field → stop, restore, mark PAUSED
  → Claude reviews from the files on disk, not from GPT's chat
  → I ask the vendor to publish
  → Claude spot-checks the live site
```

### State lives in files, not in chat

| File | Purpose |
| --- | --- |
| `AGENTS.md` | Standing rules: sources of truth, approved public wording, actions that need my approval |
| Task queue | One entry per task: scope, stop conditions, status, link to its record |
| Work records | Per-task before/after JSON, screenshots, read-back results |
| Handoff notes | Where things stand, so a new session (or a different model) can pick up |
| Product master sheet | The only accepted source for specifications. If it isn't in the sheet, it doesn't go on the site |

Agents regularly ran out of quota mid-task. Because state was on disk, a fresh session could resume from the last record instead of from memory.

## What the records show

From the task queue (19 Nov – 11 Dec 2026):

| Item | Count |
| --- | --- |
| Tasks queued | 29 |
| Completed | 24 |
| Cancelled or superseded | 3 |
| Closed and handed to the vendor (platform limits) | 2 |
| Tasks that hit a stop condition at least once | 6 |

<div class="noted">

Before the queue existed, duplicate listings were removed in batches. Management reviewed the deletion plan and delegated approval to me, and I approved each batch separately. The first round, on 12–13 November, took each language version from 218 listings to 135. By late November each version was down to 38 product pages. Every page was backed up before deletion, and each batch was reconciled ID by ID against the approved list.

<aside><strong>Outcome</strong> What the cleanup delivered, beyond these counts: <a href="/projects/b2b-website-rectification/#results">project results</a></aside>

</div>

These numbers come from my own records. They are not a benchmark, and I have no baseline to compare them with.

## Five things that went wrong, and how they were caught

The failures say more about the workflow than the successes, so here they are.

### 1. "Done" that wasn't

While deleting duplicates on the Chinese site, checkbox selections carried over between pages of results. GPT reported the batch complete. It then noticed the counts did not add up and corrected itself. The redo refreshed the selection for every batch and checked counts before moving on. In the end nothing was deleted that shouldn't have been.

The reconciliation had the same problem one level down. The admin panel's paginated list of deleted items silently dropped entries at page boundaries, so a count taken from that list looked short. Counts were reconciled against the total the panel reported, and any missing item was recovered with an exact-ID lookup.

**Lesson:** a completion message is a claim. Counts and IDs are evidence, and a count is only as good as the list it came from.

### 2. Checking the wrong environment

A pre-publish check flagged text on the homepage. The executor had read the live site, not staging, so the result said nothing about what was about to be published, whether or not the flagged text was wrong. After that, every check had to state the URL it read, and only staging addresses counted.

**Lesson:** a check against the wrong system gives you confident, meaningless output.

### 3. Correct change, zero effect

One task removed a duplicated line from six product summaries. It executed cleanly and passed review. Days later I checked the live pages and the duplicate was still there. The template never displays that summary field. What visitors see comes from other fields.

The workflow verified that the task was done right. Nobody verified that it was the right task.

**Lesson:** review the result the user sees, not the field you edited. Verification and validation are different checks.

### 4. The reviewer was wrong too

<div class="noted">

The follow-up task paused on its first run. My own scan of the live site, which the task was based on, used a case-sensitive pattern. It mistook a sentence in the body text for a specification field. The executor found that the page did not match the task's description and stopped, as the task told it to.

<aside><strong>Follow-up</strong> I later tested two separate reviewers on the same code: <a href="/blog/review-meeting-room/">Two AIs Reviewing Code</a></aside>

</div>

**Lesson:** the checking code needs checking. A stop condition on the executor side caught an error on the planning side.

### 5. A save that silently truncated

To add two mobile numbers to the footer, GPT edited the phone field on the English site. The save succeeded. After a reload the field held the two existing landline numbers followed by a bare `+86`. The admin panel had cut the value at about 25 characters without an error. GPT restored the original value, confirmed the form matched the backup, and left the Chinese site untouched. I handed the change to the vendor, who added the numbers to the footer template.

**Lesson:** a successful save is not a successful change. Read back what was stored.

## What I did and what the AI did

| Me | AI |
| --- | --- |
| Set goals and priorities | Drafted task specifications (Claude) |
| Designed roles, permissions and stop rules | Operated the admin panel (GPT) |
| Approved every deletion batch (on authority delegated by management) and all public wording | Compared before/after data, checked live pages (Claude) |
| Got facts from the business team; kept the master sheet as the source of truth | Drafted copy, researched, translated (Gemini) |
| Negotiated with the vendor; requested publishes | Wrote work logs and handoff notes |
| Checked staging pages in the browser where the executor was blocked by CAPTCHAs | |

## Limitations

Being specific about what this is not:

- **Orchestration is manual.** I carried every task ID from one agent to the next. This is a multi-agent workflow, not an automated multi-agent system.
- **Most rules are text, not code.** "Gemini never touches the admin panel" held because Gemini was never given credentials. "Only change the target field" held because the executor followed instructions and the reviewer checked the diff. Nothing technically prevented a wider change.
- **The same model planned and reviewed.** Reviewing from files instead of from the executor's chat removes some bias. It does not remove the blind spots of a single model, as incident 4 shows.
- **Review checks were written ad hoc.** There was no regression suite, so the same kind of check was rewritten, and sometimes gotten wrong, for each task.
- **"Models are replaceable" is a design goal, not a result.** I never ran the workflow with the roles swapped.

## What's next

| Planned | Status |
| --- | --- |
| A fixed review script run on every task: field-level diff against the allowed list, banned-claims list, read-back equals expected value | Planned |
| Route by risk: read-only and low-risk edits skip the full loop | Planned |
| Scripted dispatch: the planner calls the executor directly; a human approves only listed actions | Planned |
| Two planners drafting independently for large changes, then compared | Planned |
| Reproduce the five incidents against a mock admin panel as test cases | Planned |

The last item is the one I care about most. These five failures are a ready-made test set for any orchestrator I build next.

---

*Confidentiality: this case study is based on a real project. The company, platform, products, domains, people and backend details are withheld. No real contact details, IDs or screenshots are shown.*
