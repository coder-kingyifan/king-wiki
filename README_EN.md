<p align="center">
  <img src="resources/logo.png" width="132" alt="king-wiki logo" />
</p>

<h1 align="center">king-wiki</h1>

<p align="center">
  <strong>Walk with you through the years written at the tip of the pen.</strong>
</p>

<p align="center">
  A local-first desktop Markdown knowledge base for notes, project records, backlinks, AI writing, printing, and Git-based sync.
</p>

<p align="center">
  <a href="README.md">中文</a>
  ·
  <strong>English</strong>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-1.0.0-4c6ef5?style=flat-square" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-33-47848f?style=flat-square&logo=electron&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react&logoColor=111827" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/license-CC--BY--NC--SA--4.0-f59e0b?style=flat-square" />
</p>

![king-wiki home](resources/doc/readme/首页.jpg)

## What Is king-wiki

**king-wiki** is a local-first desktop Markdown knowledge base. It keeps your notes as plain Markdown files, stores workspace metadata locally, and adds the things a daily writing desk needs: fast navigation, live preview, backlinks, search, AI assistance, version history, comparison, printing, PDF export, and optional GitHub / Gitee sync.

It is designed for:

- Personal Wikis, reading notes, journals, meeting notes, and project documents.
- Markdown-first writing with a polished desktop UI.
- Local folders that can be moved, backed up, opened in other editors, or synced by Git.
- Optional AI workflows for proofreading, translation, summarization, outlining, continuation, Q&A, terminology explanations, contract templates, and custom generation.
- Optional cloud sync without making the cloud the center of your writing workflow.

## Why Build It

Many note-taking tools are either heavy, too cloud-centered, or not transparent enough about where your data lives. king-wiki takes a quieter path: Markdown files first, local storage first, desktop capabilities first, then AI and cloud sync as optional enhancements.

Your knowledge base can be a single folder or several workspaces. You can mount existing Markdown folders directly and keep their original structure. When you need AI, connect a model provider; when you do not, king-wiki remains a complete local Markdown knowledge base.

## Highlights

| Area | Details |
| --- | --- |
| Local-first storage | Markdown files live on disk; the desktop app stores settings, workspace metadata, and file versions in `data/king-wiki.sqlite`. |
| Workspaces | Create multiple workspaces and mount multiple local folders while preserving their original structure. |
| Markdown editor | Edit, preview, and split modes; GFM tables and task lists; syntax highlighting; table insertion; slash commands; formatting toolbar; word stats; find and replace. |
| Images and attachments | Paste or insert images into the current document's `images` folder; save regular files into `attachments` and insert relative links. |
| Knowledge center | Full-text search, wiki links, backlinks, tags, tasks, assets, templates, and quick commands in one panel. |
| Wiki links and tags | Navigate `[[Document Name]]` links, detect missing links, inspect backlinks, and aggregate `#tag` references. |
| AI assistant | OpenAI-compatible APIs, Anthropic, custom endpoints, local Codex / Claude Code presets, cancellable requests, built-in AI actions, and quick prompt workflows. |
| AI shortcuts | Configure shortcut prompts, icons, web-summary switches, connection tests, and publish states in Settings; use built-in AI tools and the quick prompt box in the editor. |
| AI search config | Configure and test Tavily or custom search APIs, leaving room for web-aware AI workflows. |
| Versions and compare | Keep up to 50 local versions per file and compare multiple Markdown documents side by side. |
| Presentation and print | Fullscreen preview with TOC, zoom, pan, laser pointer, annotations, PDF export, and system print preview. |
| Git sync | Push and pull snapshots to private GitHub or Gitee repositories, with optional auto-sync after local saves. |
| Desktop integration | Frameless Electron window, light/dark themes, always-on-top, Markdown file association, explorer reveal, and external link handling. |

## Screenshots

| Home | Dark Theme |
| --- | --- |
| ![Home](resources/doc/readme/首页.jpg) | ![Dark theme](resources/doc/readme/黑色主题.jpg) |

| Writing Toolbar | AI Toolbar |
| --- | --- |
| ![Toolbar](resources/doc/readme/工具栏jpg.jpg) | ![AI toolbar](resources/doc/readme/ai工具栏.jpg) |

| Print Preview                                   | More features                                   |
|----------------------------------------|----------------------------------------|
| ![Print Preview](resources/doc/readme/打印预览.jpg) | ![More features](resources/doc/readme/更多功能.jpg) |

| Model Config | AI Shortcut Config |
| --- | --- |
| ![Model config](resources/doc/readme/模型配置.jpg) | ![Settings](resources/doc/readme/设置中心.jpg) |

| More Panel | Command Panel |
| --- | --- |
| ![More](resources/doc/readme/更多.jpg) | ![Commands](resources/doc/readme/更多-命令.jpg) |

| Templates | Tasks |
| --- | --- |
| ![Templates](resources/doc/readme/模板.jpg) | ![Tasks](resources/doc/readme/待办.jpg) |

| Find And Replace | Attachments |
| --- | --- |
| ![Find and replace](resources/doc/readme/查找替换.jpg) | ![Attachments](resources/doc/readme/附件管理.jpg) |

| Document Compare | Compare View |
| --- | --- |
| ![Document compare](resources/doc/readme/文档对比.jpg) | ![Compare view](resources/doc/readme/对比页面.jpg) |

| Cloud Sync | About |
| --- | --- |
| ![Cloud sync](resources/doc/readme/云同步.jpg) | ![About](resources/doc/readme/关于.jpg) |

![More features](resources/doc/readme/更多功能.jpg)

## Quick Start

Requirements:

- Node.js 18 or newer.
- npm.
- Git, if you want GitHub / Gitee sync.

Install dependencies:

```bash
npm install
```

Run the desktop app in development:

```bash
npm run dev
```

Run the web preview:

```bash
npm run dev:web
```

Build the frontend:

```bash
npm run build
```

Package the desktop app:

```bash
npm run electron:build
```

Build artifacts are written to `release/`. The current electron-builder configuration targets Windows NSIS, macOS DMG, and Linux AppImage.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Electron desktop app. |
| `npm run dev:web` | Start the Vite web preview. |
| `npm run build` | Run TypeScript checks and build the frontend. |
| `npm run preview` | Preview the Vite production build. |
| `npm run clean:release` | Remove the `release/` directory. |
| `npm run electron:build` | Clean, build, and package with electron-builder. |

## Tech Stack

- Desktop: Electron 33.
- Frontend: React 18, TypeScript, Vite 6.
- Styling: Tailwind CSS, PostCSS, Autoprefixer.
- Markdown: react-markdown, remark-gfm, rehype-highlight, highlight.js.
- Icons: lucide-react.
- Local data: sql.js plus Electron file persistence; browser preview falls back to localStorage for metadata.
- Packaging: electron-builder.

## Data And Privacy

king-wiki is designed to work offline by default.

| Data | Location |
| --- | --- |
| Local database | `data/king-wiki.sqlite` |
| Default Markdown workspace | `data/md` |
| Cloud sync config | `data/cloud-sync.json` |
| Cloud sync cache | `data/cloud-sync/` |
| Web preview workspace | `.king-wiki-workspaces/` |
| Support images | `public/support/` |
| App icons and packaging assets | `resources/` |

AI providers and cloud sync are opt-in features:

- AI text is sent only after you configure a model provider or choose a local Codex / Claude Code preset.
- GitHub / Gitee sync starts only after you save a token and trigger or enable sync.
- Tokens and sync metadata are stored locally in the app data directory.
- Before commercial use or redistribution, read the current `LICENSE` because the project uses `CC BY-NC-SA 4.0`.

## Project Structure

```text
king-wiki/
├─ electron/                 # Electron main process and preload API
│  ├─ main.cjs               # Window, IPC, local files, AI, printing, cloud sync
│  └─ preload.cjs            # Safely exposed renderer APIs
├─ src/
│  ├─ components/
│  │  ├─ common/             # Common modals, knowledge center, title bar
│  │  ├─ editor/             # Markdown editor, TOC, document compare
│  │  ├─ settings/           # Settings, AI, cloud sync, about
│  │  ├─ sidebar/            # Workspace list
│  │  └─ tree/               # File tree
│  ├─ hooks/                 # Workspace, file, theme hooks
│  ├─ services/              # Database, filesystem, AI, cloud sync, Vite file API
│  ├─ styles/                # Global styles
│  ├─ types/                 # TypeScript types
│  └─ utils/                 # Utilities
├─ public/                   # Vite static assets
├─ resources/                # App icons, logo, README screenshots, packaging assets
├─ build/                    # electron-builder / NSIS helper scripts
├─ data/                     # Local development data and default Markdown examples
├─ package.json              # Scripts, dependencies, electron-builder config
├─ vite.config.ts            # Vite config and local file API plugin
├─ README.md                 # Chinese README
└─ README_EN.md              # English README
```

## Contributing

Issues, ideas, and pull requests are welcome. Useful reports include your OS, app version, reproduction steps, expected behavior, and actual behavior. Please redact API keys, tokens, repository URLs, and private document content before sharing logs or screenshots.

## License

`CC BY-NC-SA 4.0`

Copyright (c) 2026 By kingyifan.

<p align="center">
  If this project is helpful to you, feel free to give it a Star
</p>

<p align="center">
  <a href="https://www.star-history.com/#coder-kingyifan/king-wiki&type=date&legend=top-left">
    <img src="https://api.star-history.com/svg?repos=coder-kingyifan/king-wiki&type=date&legend=top-left" width="600" alt="Star History" />
  </a>
</p>
