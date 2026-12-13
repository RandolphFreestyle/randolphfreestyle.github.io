---
title: "Rectifying a B2B Export Website with a Multi-AI Workflow"
description: "How I cleaned up an OEM manufacturer's bilingual product site with AI agents in separate planner, executor and verifier roles, and every backend change checked against a before/after diff."
pubDate: 2026-12-13
role: "Project Lead · AI-Assisted Workflow Designer"
stack: ["project management", "AI agents", "data integrity", "QA"]
order: 0
---

## Context

A small Shenzhen-based OEM manufacturer had an English and a Chinese export website. A third-party B2B site-builder hosted both sites. Years of bulk uploads had left them in poor shape: duplicate product pages, made-up specifications, certification claims the company could not back up, and template text nobody had reviewed.

The company has no IT department, so on the client side I was the only person working on the site. Product facts lived in the heads of the sales staff and management, and the vendor controlled publishing to the live site.

## My role

I owned the project: requirements, the rules, every decision put to management, and the sign-off on each change. Generative AI tools did the implementation work: backend operations, scripts and draft copy. My job was to make that work reliable.

## The core idea: roles, not tools

The workflow rests on four roles. The roles are the design; which tool fills each one is a cost decision.

![Diagram of the workflow: the human approves, the planner writes a task with pass/fail checks, the executor runs it, and a fresh verifier session checks the before/after diff. All roles share state through files on disk: AGENTS.md, TASKS.md, handoff notes and JSON backups.](../../assets/roles-not-tools-workflow.svg)

| Role | Job | Rule |
|---|---|---|
| Human (me) | Decides and approves | Only the human approves anything irreversible |
| Planner | Turns a decision into a written task with a scope and pass/fail checks | Writes to files, not chat |
| Executor | Runs the task | Does only what the task says |
| Verifier | Checks the result against the task's checks | Never the executor's session; judges diffs, not reports |

**How I staffed it here.** I used three tools, a split set by quota and cost rather than by necessity. Claude planned and verified. GPT executed, because it was doing the backend work anyway. Gemini wrote drafts so the other two kept their quota, and it never got backend access.

**The minimum setup is one agent.** Run the planner, the executor and the verifier as separate sessions working on the same files. The verifier session sees only the rules, the task and the diff, never the executor's reasoning, so it can't be argued into a pass. A second model as verifier is better, because a same-model reviewer shares the executor's blind spots, but mechanical diff checks close most of that gap.

State lives on disk, never inside one chat. Three files hold it:

- **A rules file (`AGENTS.md`).** It held the agreed facts about each product family, banned claims, and the conventions for images and wording. Every agent read it before any task.
- **A task queue.** Each task had a numbered ID, a precise scope, and the checks it had to pass. I started a task with one line ("read AGENTS.md, run task Tn") instead of re-explaining it each time.
- **Dated handoff notes.** These let a new chat session pick up where the last one stopped, without losing decisions or open questions.

## Verification

None of the agents was trusted to report its own success:

1. **Backup first.** Every page's JSON was saved before it was edited.
2. **Diff after.** I flattened the before and after JSON and compared them field by field. A task passed only if the target fields, and nothing else, had changed. Fields the platform generates on its own, such as default SEO text, were listed as expected noise.
3. **Approve before deleting.** Deletion lists went to management first. After each delete, I checked the remaining pages against the expected set by ID.
4. **Check the live site after every vendor sync,** because the staging site and the live site can drift apart.

## Results

- **Catalogue:** about 100 duplicate or unsupportable product pages removed from each site. The listing went from 135 pages to 38 distinct products, with nothing deleted by mistake.
- **Structure:** products rebuilt into three top-level categories with subcategories. The homepage category cards now show real category descriptions instead of a random product's summary.
- **Compliance:** certification and regulatory claims removed wherever no document supported them. Going through the scanned company documents also turned up a real regulatory filing for one product line, which gave the site a claim it could make.
- **Consistency:** brand fields unified across 72 pages. Misleading trade terms such as a wrongly listed L/C payment option were cleared. Product attributes were made consistent across both sites.
- **New content:** new product pages, a factory/OEM page, and exhibition news in both languages.

## What went wrong, and the rule each failure produced

- **An agent reported "done" when it wasn't.** Checkbox selections carried over between batches in the admin UI. → New rule: refresh and re-count after every batch.
- **An agent checked the live site instead of staging,** and reported a problem that had already been fixed. → New rule: every check must state the exact URL it was run on.
- **The admin's paginated "deleted" list silently dropped items at page boundaries.** → New rule: reconcile counts against the UI total, and recover any missing item with an exact-ID lookup.
- **Marketplace "specs" turned out to be shipping-box dimensions** (one small part was listed at 10 kg). → New rule: marketplace parameters are never used as product data.
- **AI-generated product photos showed up in the source material.** → New rule: real photos only. Anything watermarked or suspected of being AI-generated is rejected.

## What I'd do differently

Get a single product master sheet, owned by the sales team, signed off before touching the site. Most of the back-and-forth in this project came from product facts being scattered across people. That was also the first thing I proposed to management.

## Takeaway

AI agents did the work quickly. The project only worked because the rules were written down, each agent's scope was narrow, and every claim of success had to survive a diff.
