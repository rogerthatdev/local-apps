# Folio — Local Focus-Mode Markdown Studio

A quiet, local-first Markdown writing studio for macOS. Every draft is saved directly to disk as a standard `.md` file with YAML frontmatter (plus local images in `assets/`), ready to plug into Astro, Hugo, Eleventy, Next.js/MDX, Jekyll, or any custom blog publishing pipeline.

## Quick Start

```bash
npm install
npm run dev
```

Open **http://localhost:4321** in Safari, Arc, Chrome, or Firefox.

For a production build:

```bash
npm run build
npm start
```

You can also point Folio at a specific folder on launch:

```bash
CONTENT_DIR=~/my-blog/content/posts npm run dev
```

Or switch folders anytime from the folder path button at the bottom of the left sidebar.

## On-Disk Structure (Blog Pipeline Ready)

```text
posts/
├── assets/
│   └── cover-image.png
└── my-article.md
```

Each `.md` file uses clean, standard YAML frontmatter (preserving any custom keys your static site generator adds):

```markdown
---
title: "My Article"
slug: "my-article"
date: "2026-12-15"
status: "draft"
tags:
  - writing
  - engineering
description: "A concise summary for RSS and blog cards."
---

Article body in GitHub-Flavored Markdown...
```

## Keyboard Shortcuts (macOS)

| Shortcut | Action |
| --- | --- |
| `⌘ ⇧ F` | Toggle Zen Focus Mode (fades chrome while typing) |
| `⌘ \` | Toggle Posts Sidebar |
| `⌘ ;` | Toggle Post Metadata & Pipeline Inspector |
| `⌘ ⇧ E` | Toggle Focus Paragraph / Sentence Dimming |
| `⌥ ⌘ T` | Toggle Typewriter Scrolling |
| `⌥ ⌘ 1 / 2 / 3` | Switch Write / Split / Preview view |
| `⌥ ⌘ N` | New Markdown Post |
| `⌘ J` | Quick Switcher |
| `⌘ S` | Save immediately (auto-saves continuously) |
| `⌘ B / I / K / E` | Bold / Italic / Link / Inline Code |
| `⌘ /` | Keyboard Shortcuts Reference |
