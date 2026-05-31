import { useState, useEffect, useCallback } from 'react';
import { db } from '../services/database';
import { Workspace, WorkspaceFolder } from '../types';
import { generateId } from '../utils';
import { createFile, deleteFile, fileExists, getWorkspaceRoot, readFile, selectFolder, scanFolder } from '../services/filesystem';

const DEFAULT_WORKSPACE_NAME = 'king-data';
let defaultWorkspaceInitPromise: Promise<void> | null = null;

const defaultMarkdownFiles = [
  {
    fileName: "00-欢迎使用 king-wiki.md",
    content: "# King Wiki — 陪你走过笔尖的岁月\n\n> 一个本地优先、轻量好用的 Markdown 知识库。把想法、资料、项目记录和长期沉淀，都安静地放在你自己的电脑里。\n\n## 产品介绍\n\n**king-wiki** 是一个面向个人知识管理的桌面 Markdown 工具，默认工作区叫 **king-data**，默认文档目录是当前应用目录下的 `data/md`。\n\n它适合这些场景：\n\n- 写日常笔记、读书摘录、灵感速记。\n- 管理项目资料、会议纪要、任务清单。\n- 用 Markdown 维护一套可以长期积累的个人 Wiki。\n- 把文档直接预览、演示、导出 PDF 或打印。\n- 结合 Codex / Claude Code 等工具做校对、翻译、续写和问答。\n\n## 作者与项目\n\n| 项目 | 信息 |\n| --- | --- |\n| 作者 | kingyifan |\n| 开源地址 | https://github.com/coder-kingyifan/king-wiki |\n| 许可证 | CC-BY-NC-SA-4.0 |\n| 数据目录 | `data/king-wiki.sqlite` 与 `data/md` |\n\n## 快速开始\n\n1. 在左侧文件树中新建文件夹，例如「项目」「读书」「生活」。\n2. 新建 Markdown 文件，把一个主题写进一个文件。\n3. 使用右侧预览/编辑区写作，`Ctrl + S` 保存。\n4. 拖入图片或点击工具栏图片按钮，图片会进入当前文档目录的 `images` 文件夹。\n5. 需要演示时切换全屏；需要纸质材料时先预览再打印。\n\n## 建议的目录结构\n\n```text\nking-data\n├─ 00-欢迎使用 king-wiki.md\n├─ 项目\n│  ├─ 项目A-计划.md\n│  └─ 项目A-会议纪要.md\n├─ 读书\n│  └─ 《一本书》摘录.md\n└─ 生活\n   └─ 旅行清单.md\n```\n\n## 支持作者\n\n如果这个工具帮你节省了时间，欢迎打赏或给项目点一个 Star。\n\n![微信打赏](images/wechatpay.jpg)\n\n![支付宝打赏](images/alipay.jpg)\n\n> 示例文件可以删除；删除后不影响应用使用。"
  },
  {
    fileName: "01-Markdown 基础示例.md",
    content: "# Markdown 基础示例\n\n这篇文档展示常用 Markdown 写法，你可以直接复制到自己的笔记里。\n\n## 标题\n\n`#` 到 `######` 表示 1 到 6 级标题。建议一篇文档只保留一个一级标题。\n\n## 常用格式\n\n- **加粗**：重要结论、关键词。\n- *斜体*：轻微强调。\n- ~~删除线~~：废弃方案或历史记录。\n- `行内代码`：命令、变量、路径。\n- [开源地址](https://github.com/coder-kingyifan/king-wiki)：普通链接。\n\n## 清单\n\n- 普通事项\n- 可以分层\n  - 子事项 A\n  - 子事项 B\n\n## 任务清单\n\n- [ ] 写下今天最重要的三件事\n- [ ] 整理一个知识主题\n- [x] 创建第一篇 Markdown 文档\n\n## 表格\n\n| 场景 | 推荐写法 | 备注 |\n| --- | --- | --- |\n| 知识整理 | 标题 + 列表 | 结构清晰 |\n| 项目推进 | 任务清单 + 日期 | 方便复盘 |\n| 会议纪要 | 结论 + 待办 | 避免遗漏 |\n\n## 引用\n\n> 把重要结论、灵感或摘录放在引用块里，回看时更醒目。\n\n## 代码块\n\n```bash\nnpm run dev\nnpm run build\n```\n\n## 图片\n\n把图片放到当前文档旁边的 `images` 目录，然后这样引用：\n\n```markdown\n![图片说明](images/example.png)\n```\n\n这里是公众号/支持二维码示例：\n\n![公众号二维码](images/gzhqcode.jpg)"
  },
  {
    fileName: "02-知识库使用示例.md",
    content: "# 知识库使用示例\n\n这篇文档给你几个可以直接套用的写作模板。\n\n## 每日速记\n\n### 今天关注\n\n- 想法：\n- 资料：\n- 待确认：\n\n### 今天完成\n\n- [ ] \n- [ ] \n- [ ] \n\n### 明天继续\n\n- \n\n## 项目笔记模板\n\n### 背景\n\n这个项目要解决什么问题？为什么现在要做？\n\n### 目标\n\n- 目标一：明确最终交付物。\n- 目标二：列出关键里程碑。\n- 目标三：记录风险、依赖和负责人。\n\n### 计划\n\n| 阶段 | 内容 | 截止时间 | 状态 |\n| --- | --- | --- | --- |\n| 需求 | 梳理范围 |  | 未开始 |\n| 实现 | 完成功能 |  | 未开始 |\n| 验收 | 测试与发布 |  | 未开始 |\n\n### 下一步\n\n- [ ] 梳理需求\n- [ ] 补充资料\n- [ ] 和相关人员确认时间\n\n## 会议纪要模板\n\n- 时间：\n- 参与人：\n- 主题：\n\n### 结论\n\n1. \n2. \n3. \n\n### 待办\n\n| 待办 | 负责人 | 截止时间 |\n| --- | --- | --- |\n| 示例任务 | 我 | 本周五 |\n\n## 读书笔记模板\n\n- 书名：\n- 作者：\n- 阅读日期：\n\n### 摘录\n\n> \n\n### 我的理解\n\n\n\n### 可以行动的一件事\n\n- [ ] "
  },
  {
    fileName: "03-AI 与打印功能示例.md",
    content: "# AI 与打印功能示例\n\n## AI 助手\n\n选中一段文字后，可以在右键菜单或工具栏中使用 AI 功能，例如：\n\n- 智能校对：修正错别字、语病和标点。\n- 智能翻译：把选中文本翻译成目标语言。\n- 智能续写：根据上下文继续写一段。\n- 针对选中文本提问：让 AI 只围绕当前内容回答。\n\n## 配置说明\n\nking-wiki 会尽量读取 Codex / Claude Code 的默认配置，包括 Key、Base URL、模型名等；你也可以在设置中心手动填写。\n\n建议原则：\n\n1. 模型名以你本地配置为准，不要在应用里写死。\n2. Key 只放在本机配置或环境变量里，不要写进文档。\n3. 如果接口报错，先检查设置中心读取到的 provider、baseUrl、model、apiKey 是否完整。\n\n## 打印流程\n\n1. 先进入预览，确认图片、表格和分页效果。\n2. 打开打印设置，选择纸张、方向、边距和缩放。\n3. 需要省纸时选择双面打印：长边翻页适合竖向文档，短边翻页适合横向材料。\n4. 需要黑白材料时选择黑白，预览也会跟着变成黑白。\n5. 最后再调用系统打印。\n\n## 演示模式\n\n全屏预览适合会议和课堂演示：\n\n- 目录可以快速跳转。\n- 激光笔用于指示重点。\n- Esc 可以关闭弹框或退出全屏。\n- 激光笔模式下不会误选中文字。"
  },
  {
    fileName: "04-打赏与反馈.md",
    content: "# 打赏与反馈\n\n如果 king-wiki 对你有帮助，可以用下面几种方式支持项目。\n\n## 给项目一个 Star\n\n开源地址：\n\nhttps://github.com/coder-kingyifan/king-wiki\n\n## 打赏支持\n\n微信：\n\n![微信打赏](images/wechatpay.jpg)\n\n支付宝：\n\n![支付宝打赏](images/alipay.jpg)\n\n## 关注与交流\n\n公众号二维码：\n\n![公众号二维码](images/gzhqcode.jpg)\n\n## 反馈建议\n\n你可以在 GitHub Issues 里反馈问题，也可以按下面格式整理复现信息：\n\n| 项目 | 内容 |\n| --- | --- |\n| 系统 | Windows / macOS / Linux |\n| 版本 | king-wiki 版本号 |\n| 操作步骤 | 1. 先做什么；2. 再做什么 |\n| 期望结果 | 你希望它怎么表现 |\n| 实际结果 | 当前出现了什么问题 |\n\n感谢你使用 king-wiki。愿它陪你走过笔尖的岁月。"
  }
];

function pathDirname(filePath: string): string | null {
  const index = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return index >= 0 ? filePath.slice(0, index) : null;
}

function joinPath(folderPath: string, fileName: string): string {
  const separator = folderPath.includes('\\') ? '\\' : '/';
  return `${folderPath.replace(/[\\/]+$/g, '')}${separator}${fileName}`;
}

function normalizeComparablePath(filePath: string): string {
  return filePath.replace(/[\\/]+$/g, '').replace(/\//g, '\\').toLowerCase();
}

function samePath(left: string | null | undefined, right: string | null | undefined): boolean {
  return Boolean(left && right && normalizeComparablePath(left) === normalizeComparablePath(right));
}

function defaultFileFromAnyName(fileName: string): typeof defaultMarkdownFiles[number] | null {
  const match = String(fileName || '').match(/^(\d{2})-/);
  if (!match) return null;
  return defaultMarkdownFiles.find(file => file.fileName.startsWith(`${match[1]}-`)) || null;
}

function normalizeDefaultCurrentFilePath(filePath: string | null, dataDir: string): string | null {
  const fileName = filePath ? filePath.split(/[\\/]/).pop() || '' : '';
  const defaultFile = defaultFileFromAnyName(fileName);
  return defaultFile ? joinPath(dataDir, defaultFile.fileName) : filePath;
}

async function ensureDefaultFiles(targetDir: string, legacyDir?: string | null): Promise<void> {
  await Promise.all(defaultMarkdownFiles.map(async file => {
    const targetPath = joinPath(targetDir, file.fileName);
    if (await fileExists(targetPath)) return;
    {
      let content = file.content;
      if (legacyDir && !samePath(legacyDir, targetDir)) {
        try {
          const legacyPath = joinPath(legacyDir, file.fileName);
          if (await fileExists(legacyPath)) content = await readFile(legacyPath);
        } catch {
          content = file.content;
        }
      }
      await createFile(targetPath, content);
    }
  }));

  if (!legacyDir || samePath(legacyDir, targetDir)) return;
  await Promise.all(defaultMarkdownFiles.map(async file => {
    try {
      await deleteFile(joinPath(legacyDir, file.fileName));
    } catch {}
  }));
}

async function runDefaultWorkspaceInit(): Promise<void> {
  const dataDir = await getWorkspaceRoot();
  if (!dataDir) return;

  const dataRoot = pathDirname(dataDir);
  const workspaces = db.getWorkspaces();
  const defaultWorkspaces = workspaces.filter(workspace => workspace.name === DEFAULT_WORKSPACE_NAME);
  const preferredWorkspace = defaultWorkspaces.find(workspace => workspace.folders.some(folder => samePath(folder.path, dataDir)))
    || defaultWorkspaces.find(workspace => workspace.folders.some(folder => dataRoot && samePath(folder.path, dataRoot)))
    || defaultWorkspaces[0]
    || null;
  const legacyDefaultFolder = preferredWorkspace?.folders.find(folder => dataRoot && samePath(folder.path, dataRoot));

  await ensureDefaultFiles(dataDir, legacyDefaultFolder?.path || dataRoot);

  if (workspaces.length === 0 || !preferredWorkspace) {
    const workspace = db.addWorkspace(DEFAULT_WORKSPACE_NAME, [{
      id: generateId(),
      path: dataDir,
      sourcePath: dataDir,
      mode: 'direct',
      isMissing: false,
    }]);

    db.updateSettings({
      currentWorkspaceId: workspace.id,
      currentFilePath: joinPath(dataDir, defaultMarkdownFiles[0].fileName),
    });
    return;
  }

  const targetFolder = preferredWorkspace.folders[0];
  if (targetFolder) {
    db.updateFolderInWorkspace(preferredWorkspace.id, targetFolder.id, {
      path: dataDir,
      sourcePath: dataDir,
      isMissing: false,
    });
  } else {
    db.addFolderToWorkspace(preferredWorkspace.id, {
      id: generateId(),
      path: dataDir,
      sourcePath: dataDir,
      mode: 'direct',
      isMissing: false,
    });
  }

  defaultWorkspaces
    .filter(workspace => workspace.id !== preferredWorkspace.id)
    .forEach(workspace => db.deleteWorkspace(workspace.id));

  const settings = db.getSettings();
  const currentFilePath = normalizeDefaultCurrentFilePath(settings.currentFilePath, dataDir);
  const nextCurrentWorkspaceId = defaultWorkspaces.some(workspace => workspace.id === settings.currentWorkspaceId)
    ? preferredWorkspace.id
    : settings.currentWorkspaceId;
  const shouldSelectDefaultFile = settings.currentWorkspaceId === preferredWorkspace.id && !currentFilePath;

  db.updateSettings({
    currentWorkspaceId: nextCurrentWorkspaceId,
    currentFilePath: shouldSelectDefaultFile ? joinPath(dataDir, defaultMarkdownFiles[0].fileName) : currentFilePath,
  });
}

async function ensureDefaultWorkspace(): Promise<void> {
  if (!defaultWorkspaceInitPromise) {
    defaultWorkspaceInitPromise = runDefaultWorkspaceInit().finally(() => {
      defaultWorkspaceInitPromise = null;
    });
  }
  return defaultWorkspaceInitPromise;
}

export function useWorkspaces() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setWorkspaces(db.getWorkspaces());
    setCurrentWorkspaceId(db.getSettings().currentWorkspaceId);
  }, []);

  useEffect(() => {
    refresh();

    const handler = () => refresh();
    window.addEventListener('kingwiki-storage-change', handler);
    return () => window.removeEventListener('kingwiki-storage-change', handler);
  }, [refresh]);

  // Initialize database on first render
  useEffect(() => {
    let canceled = false;
    db.initialize()
      .then(() => ensureDefaultWorkspace())
      .then(() => {
        if (!canceled) refresh();
      })
      .catch(err => console.error('Database init failed:', err));
    return () => {
      canceled = true;
    };
  }, [refresh]);

  const addWorkspace = useCallback((name: string, folders: WorkspaceFolder[]): Workspace => {
    const ws = db.addWorkspace(name, folders);
    refresh();
    return ws;
  }, [refresh]);

  const updateWorkspaceName = useCallback((id: string, name: string) => {
    db.updateWorkspaceName(id, name);
    refresh();
  }, [refresh]);

  const deleteWorkspace = useCallback((id: string) => {
    db.deleteWorkspace(id);
    refresh();
  }, [refresh]);

  const selectWorkspace = useCallback((id: string | null) => {
    db.updateSettings({ currentWorkspaceId: id, currentFilePath: null });
    refresh();
  }, [refresh]);

  const addFolderToWorkspace = useCallback(async (workspaceId: string): Promise<Workspace | null> => {
    const folderPath = await selectFolder();
    if (!folderPath) return null;
    const folderId = generateId();

    // Check if the folder is already in the workspace
    const ws = db.getWorkspace(workspaceId);
    if (ws?.folders.some(f => f.path === folderPath)) {
      window.alert('该文件夹已在此工作区中');
      return null;
    }

    // Scan to detect if folder exists
    let isMissing = false;
    try {
      const tree = await scanFolder(folderPath, workspaceId);
      isMissing = Boolean(tree.isMissing);
    } catch {
      isMissing = true;
    }

    const folder: WorkspaceFolder = {
      id: folderId,
      path: folderPath,
      sourcePath: folderPath,
      mode: 'direct',
      isMissing,
    };

    const updated = db.addFolderToWorkspace(workspaceId, folder);
    refresh();
    return updated;
  }, [refresh]);

  const removeFolderFromWorkspace = useCallback((workspaceId: string, folderId: string) => {
    db.removeFolderFromWorkspace(workspaceId, folderId);
    refresh();
  }, [refresh]);

  const setFolderMissing = useCallback((workspaceId: string, folderId: string, isMissing: boolean) => {
    db.setFolderMissing(workspaceId, folderId, isMissing);
    refresh();
  }, [refresh]);

  const syncFolder = useCallback(async (workspaceId: string, folderId: string) => {
    const ws = db.getWorkspace(workspaceId);
    if (!ws) return;
    const folder = ws.folders.find(f => f.id === folderId);
    if (!folder || folder.mode !== 'copy' || !folder.sourcePath) return;

    const { syncWorkspace } = await import('../services/filesystem');
    await syncWorkspace(folder.sourcePath, folder.path);
  }, []);

  return {
    workspaces,
    currentWorkspaceId,
    addWorkspace,
    updateWorkspaceName,
    deleteWorkspace,
    selectWorkspace,
    addFolderToWorkspace,
    removeFolderFromWorkspace,
    setFolderMissing,
    syncFolder,
  };
}
