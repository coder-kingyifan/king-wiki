<p align="center">
  <img src="resources/logo.png" width="132" alt="king-wiki logo" />
</p>

<h1 align="center">king-wiki</h1>

<p align="center">
  <strong>陪你走过笔尖的岁月</strong>
</p>

<p align="center">
  本地优先的桌面 Markdown 知识库，把笔记、资料、项目记录、双链和 AI 写作都放回你自己的电脑里。
</p>

<p align="center">
  <strong>中文</strong>
  ·
  <a href="README_EN.md">English</a>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-1.0.0-4c6ef5?style=flat-square" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-33-47848f?style=flat-square&logo=electron&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react&logoColor=111827" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/license-CC--BY--NC--SA--4.0-f59e0b?style=flat-square" />
</p>

![king-wiki 首页](resources/doc/readme/首页.jpg)

## 这是什么

**king-wiki** 是一个面向个人知识管理的桌面 Markdown 应用。它的核心想法很朴素：文档应该是你能直接看见、迁移、备份的本地 Markdown 文件；应用只负责把写作、整理、检索、预览、AI 辅助和同步体验做好。

它适合这些场景：

- 写日常笔记、读书摘录、灵感速记和长期 Wiki。
- 管理项目资料、会议纪要、任务清单、合同模板和知识沉淀。
- 在一个界面里完成 Markdown 编辑、预览、演示、打印和 PDF 导出。
- 用 Codex / Claude Code / OpenAI 兼容接口辅助校对、翻译、续写、总结和生成结构化内容。
- 把本地知识库快照同步到 GitHub 或 Gitee 私有仓库，但不把日常写作强绑定到云端。

## 为什么做它

很多笔记工具要么太重，要么数据格式不够透明，要么离开账号和云端就很难安心。king-wiki 选择另一条路：默认本地、Markdown 明文、桌面能力优先，再把 AI 和云同步作为可选增强。

你的知识库可以只是一个文件夹，也可以是多个工作区；你可以把已有 Markdown 目录直接挂载进工作区，继续保留原有目录结构。需要 AI 时接入模型，不需要时它仍然是一个安静、完整的本地知识库。

## 功能亮点

| 能力 | 说明 |
| --- | --- |
| 本地优先知识库 | 文档以 Markdown 文件保存，默认工作区为 `king-data`，桌面端数据位于应用目录下的 `data/king-wiki.sqlite` 与 `data/md`。 |
| 多工作区与多目录挂载 | 支持创建、重命名、删除工作区；每个工作区可直接挂载多个本地目录，并能提示缺失目录。 |
| Markdown 写作工作台 | 支持编辑、预览、分栏三种视图，GFM 表格、任务列表、代码高亮、标题目录、字数统计、查找替换、格式刷和快捷工具栏。 |
| 图片与附件管理 | 支持插入和粘贴图片，自动保存到当前文档目录的 `images`；普通附件会保存到 `attachments` 并生成相对链接。 |
| 知识中心 | 通过 `Ctrl + Shift + F` 打开全文搜索、双链、标签、待办、附件、模板和命令面板。 |
| 双链与标签 | 支持 `[[文档名]]` 双链跳转、缺失双链提示、反向链接、`#tag` 标签聚合。 |
| AI 写作辅助 | 支持 OpenAI 兼容接口、Anthropic、自定义接口、本机 Codex / Claude Code 配置读取；内置校对、翻译、续写、问答、摘要、提纲、脑图、待办、润色、名词解释、合同模板等动作。 |
| AI 快捷方式 | 设置中心可维护快捷提示词、图标、联网总结开关、测试连接和发布状态；编辑器提供常用 AI 工具栏与快速指令输入。 |
| AI 搜索配置 | 支持 Tavily 和自定义搜索接口的配置与连通性测试，方便后续扩展联网资料流。 |
| 历史版本 | 保存时记录本地版本，单文件最多保留最近 50 个版本，可查看版本差异并恢复。 |
| 文档对比 | 从文件树把多个 Markdown 加入对比，按行展示差异，适合比较版本、方案和资料改动。 |
| 演示与阅读 | 预览支持缩放、全屏、目录、拖拽浏览、激光笔和批注模式。 |
| 打印与 PDF | 支持导出 PDF，也提供桌面打印预览，可配置打印机、纸张、方向、页码、份数、单双面、颜色、边距和缩放。 |
| Git 云同步 | 支持 GitHub / Gitee 私有仓库，手动推送、拉取和保存后自动同步；同步内容包括 SQLite 数据库和 Markdown 工作区快照。 |
| 桌面集成 | Electron 桌面端支持自定义标题栏、浅色/深色主题、窗口置顶、系统外链打开、Markdown 文件关联和资源管理器定位。 |

## 界面预览

| 首页 | 深色主题 |
| --- | --- |
| ![首页](resources/doc/readme/首页.jpg) | ![黑色主题](resources/doc/readme/黑色主题.jpg) |

| 写作工具栏 | AI 工具栏 |
| --- | --- |
| ![工具栏](resources/doc/readme/工具栏jpg.jpg) | ![AI 工具栏](resources/doc/readme/ai工具栏.jpg) |

| 打印预览                                   | 更多功能                                   |
|----------------------------------------|----------------------------------------|
| ![打印预览](resources/doc/readme/打印预览.jpg) | ![打印预览](resources/doc/readme/更多功能.jpg) |

| 模型配置 | AI 快捷方式配置 |
| --- | --- |
| ![模型配置](resources/doc/readme/模型配置.jpg) | ![设置中心](resources/doc/readme/设置中心.jpg) |

| 更多入口 | 命令面板 |
| --- | --- |
| ![更多](resources/doc/readme/更多.jpg) | ![更多命令](resources/doc/readme/更多-命令.jpg) |

| 模板 | 待办 |
| --- | --- |
| ![模板](resources/doc/readme/模板.jpg) | ![待办](resources/doc/readme/待办.jpg) |

| 查找替换 | 附件管理 |
| --- | --- |
| ![查找替换](resources/doc/readme/查找替换.jpg) | ![附件管理](resources/doc/readme/附件管理.jpg) |

| 文档对比 | 对比页面 |
| --- | --- |
| ![文档对比](resources/doc/readme/文档对比.jpg) | ![对比页面](resources/doc/readme/对比页面.jpg) |

| 云同步 | 关于 |
| --- | --- |
| ![云同步](resources/doc/readme/云同步.jpg) | ![关于](resources/doc/readme/关于.jpg) |

## 快速开始

环境要求：

- Node.js 18 或更高版本。
- npm。
- 如需 GitHub / Gitee 云同步，请确保本机可执行 `git --version`。

安装依赖：

```bash
npm install
```

启动桌面开发版：

```bash
npm run dev
```

该命令会启动 Electron 应用。开发模式下主进程会自动启动 Vite 开发服务。

启动 Web 预览：

```bash
npm run dev:web
```

Web 预览适合调试前端界面。涉及本地文件选择、PDF、打印、云同步、读取 Codex / Claude Code 配置等 Electron 能力时，请使用桌面版。

构建前端产物：

```bash
npm run build
```

打包桌面应用：

```bash
npm run electron:build
```

打包产物默认输出到 `release/`。当前配置包含 Windows NSIS、macOS DMG 和 Linux AppImage 目标。

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动 Electron 桌面开发版。 |
| `npm run dev:web` | 启动 Vite Web 预览。 |
| `npm run build` | 执行 TypeScript 检查并构建前端产物。 |
| `npm run preview` | 预览 Vite 构建产物。 |
| `npm run clean:release` | 清理 `release/` 打包目录。 |
| `npm run electron:build` | 清理、构建并调用 electron-builder 打包。 |

## 技术栈

- 桌面端：Electron 33。
- 前端：React 18、TypeScript、Vite 6。
- 样式：Tailwind CSS、PostCSS、Autoprefixer。
- Markdown：react-markdown、remark-gfm、rehype-highlight、highlight.js。
- 图标：lucide-react。
- 本地数据：sql.js + Electron 文件持久化；Web 预览模式使用 localStorage 保存元数据。
- 打包：electron-builder。

## 数据与隐私

king-wiki 默认把主要数据放在本机：

| 数据 | 位置 |
| --- | --- |
| 本地数据库 | `data/king-wiki.sqlite` |
| 默认 Markdown 工作区 | `data/md` |
| 云同步配置 | `data/cloud-sync.json` |
| 云同步缓存 | `data/cloud-sync/` |
| Web 预览工作区 | `.king-wiki-workspaces/` |
| 支持作者图片资源 | `public/support/` |
| 应用图标与打包资源 | `resources/` |

AI 功能默认不会启用。只有在你配置模型、API Key 或选择读取本机 Codex / Claude Code 配置后，相关文本才会发送到对应模型服务。云同步也需要你主动配置 GitHub / Gitee Token 后才会工作。

## 项目结构

```text
king-wiki/
├─ electron/                 # Electron 主进程与 preload API
│  ├─ main.cjs               # 窗口、IPC、本地文件、AI、打印、云同步
│  └─ preload.cjs            # 安全暴露 renderer 可用 API
├─ src/
│  ├─ components/
│  │  ├─ common/             # 通用弹窗、知识中心、全局替换、标题栏
│  │  ├─ editor/             # Markdown 编辑器、目录、文档对比
│  │  ├─ settings/           # 设置中心、AI、云同步、关于
│  │  ├─ sidebar/            # 工作区列表
│  │  └─ tree/               # 文件树
│  ├─ hooks/                 # 工作区、文件、主题 hooks
│  ├─ services/              # 数据库、文件系统、AI、云同步、Vite 文件 API
│  ├─ styles/                # 全局样式
│  ├─ types/                 # TypeScript 类型
│  └─ utils/                 # 通用工具函数
├─ public/                   # Vite 静态资源
├─ resources/                # 应用图标、Logo、README 截图、打包资源
├─ build/                    # electron-builder / NSIS 辅助脚本
├─ data/                     # 本地开发数据与默认 Markdown 示例
├─ package.json              # 脚本、依赖、electron-builder 配置
├─ vite.config.ts            # Vite 配置和本地文件 API 插件
├─ README.md                 # 中文说明
└─ README_EN.md              # English README
```

## 开源与反馈

- 作者：`kingyifan`
- 仓库：`https://github.com/coder-kingyifan/king-wiki`
- 协议：`CC BY-NC-SA 4.0`

欢迎提交 Issue、建议和 PR。反馈问题时建议带上系统版本、king-wiki 版本、复现步骤、期望结果和实际结果。涉及 AI 或同步问题时，请隐藏 Token、API Key、私有仓库地址和文档敏感内容。

如果这个项目帮你节省了时间，欢迎给仓库一个 Star。也可以在应用内的“关于 king-wiki”页面查看支持作者和公众号信息。

<p align="center">
  如果这个项目对你有帮助，欢迎给一个 Star
</p>

<p align="center">
  <a href="https://www.star-history.com/#coder-kingyifan/king-wiki&type=date&legend=top-left">
    <img src="https://api.star-history.com/svg?repos=coder-kingyifan/king-wiki&type=date&legend=top-left" width="600" alt="Star History" />
  </a>
</p>
