## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## Task handoff (Claude ↔ executors)

- Task briefs from Claude live in `tasks/inbox/`. When asked to run one, read the whole file before starting and follow its guardrails.
- Write your report to `tasks/outbox/<brief-name>-report.md`: files changed, commits, key build output, screenshot paths, and anything you stopped on.
- `tasks/` is git-ignored. Never commit it or anything inside it.
- Do not push to `main` unless the brief says so.
