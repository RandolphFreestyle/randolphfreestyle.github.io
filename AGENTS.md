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

## 内容约定

- 只有一种语言的博客文章或笔记，一律放在 `src/content/blog/` 根目录作为默认版本，即使正文是中文。中文标题应包含汉字，页面和 RSS 会据此识别语言。
- 有译文时，用相同的文件名放在对应语言子目录中，例如 `src/content/blog/zh-hans/`。
- 短记录在 frontmatter 中设 `kind: note`。省略 `kind` 时默认为 `post`。如果 note 有译文，译文的 frontmatter 里也要写 `kind: note`。

## 开发新功能之前

从头开发一个不熟悉的功能之前，先在 GitHub 上找类似的开源项目：

- 确认项目仍在积极维护，并且有明确的许可证。
- 比较它们的实现方式、依赖项，以及遇到过哪些问题。
- 借鉴有效的设计。许可证不兼容，或者无法确认代码来源时，不要复制代码。
- 小功能不用查：自己写几十行就够、做法也清楚的，直接写。

## Task handoff (Claude ↔ executors)

- Task briefs from Claude live in `tasks/inbox/`. When asked to run one, read the whole file before starting and follow its guardrails.
- Write your report to `tasks/outbox/<brief-name>-report.md`: files changed, commits, key build output, screenshot paths, and anything you stopped on.
- `tasks/` is git-ignored. Never commit it or anything inside it.
- Do not push to `main` unless the brief says so.
