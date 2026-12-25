---
title: "Rectifying a B2B Export Website with a Multi-AI Workflow"
description: "I led the cleanup of an OEM manufacturer's English and Chinese product sites, cutting each from 218 listings to 38 product pages with nothing deleted by mistake. AI agents planned, executed and reviewed the work, and every backend change was checked against a before/after diff."
pubDate: 2026-12-13
updatedDate: '2026-12-25'
role: "Project Lead · AI-Assisted Workflow Designer"
stack: ["project management", "AI agents", "data integrity", "QA"]
status: "archived"   
models: ["Claude Opus 5.5", "GPT-6.3 Astra", "Gemini 4 Neon"]   
aiScope: "Claude planned the tasks and reviewed every change; GPT carried them out; Gemini only drafted copy, with no backend access."
verification: "Every backend change checked against a before/after diff, with JSON backups."
order: 2
---

## Context

A small Shenzhen-based OEM manufacturer had an English and a Chinese export website. A third-party B2B site-builder hosted both sites. Years of bulk uploads had left them in poor shape: duplicate product pages, made-up specifications, certification claims the company could not back up, and template text nobody had reviewed.

The company has no IT department, so on the client side I was the only person working on the site. Product facts lived in the heads of the sales staff and management, and the vendor controlled publishing to the live site.

## My role

I owned the project: requirements, the rules, every decision put to management, and the sign-off on each change. Management reviewed the deletion plan and then delegated approval of each deletion batch to me. Generative AI tools did the implementation work: backend operations, scripts and draft copy. My job was to make that work reliable.

## How the work was organised

I split the work by role, not by tool. I decided and approved. A planner turned each decision into a written task with pass/fail checks, an executor carried it out, and a reviewer checked the before/after data. Claude did both the planning and the review, so the reviewer was not independent of the planner. GPT executed, and Gemini drafted copy without ever getting backend access. All state lived in files on disk, not inside any one chat.

![Diagram of the workflow: the human approves, the planner writes a task with pass/fail checks, the executor runs it, and a fresh verifier session checks the before/after diff. All roles share state through files on disk: AGENTS.md, TASKS.md, handoff notes and JSON backups.](../../assets/roles-not-tools-workflow.svg)

The full workflow, the five incidents it caught, and where it fell short are in [Roles, Not Tools](/blog/roles-not-tools/).

## Results

<div class="noted">

- **Catalogue:** each site went from 218 product listings to 38 product pages over two rounds of deletion (218 → 135 → 38), removing 180 duplicate or unsupportable listings per site with nothing deleted by mistake.
- **Structure:** products rebuilt into three top-level categories with subcategories. The homepage category cards now show real category descriptions instead of a random product's summary.
- **Compliance:** certification and regulatory claims removed wherever no document supported them. Going through the scanned company documents also turned up a real regulatory filing for one product line, which gave the site a claim it could make.
- **Consistency:** brand fields unified across 72 pages. Misleading trade terms such as a wrongly listed L/C payment option were cleared. Product attributes were made consistent across both sites.
- **New content:** new product pages, a factory/OEM page, and exhibition news in both languages.

<aside><strong>Evidence</strong> Every page was backed up before deletion, and each batch was checked ID by ID. <a href="/blog/roles-not-tools/#what-the-records-show">What the records show</a></aside>

</div>

## Rules about the source data

Two problems came from the data itself, not from the workflow:

- **Marketplace "specs" turned out to be shipping-box dimensions** (one small part was listed at 10 kg). → New rule: marketplace parameters are never used as product data.
- **AI-generated product photos showed up in the source material.** → New rule: real photos only. Anything watermarked or suspected of being AI-generated is rejected.

## What I'd do differently

Get a single product master sheet, owned by the sales team, signed off before touching the site. Most of the back-and-forth in this project came from product facts being scattered across people. That was also the first thing I proposed to management.

## Takeaway

AI agents did the work quickly. The project only worked because the rules were written down, each agent's scope was narrow, and every claim of success had to survive a diff.
