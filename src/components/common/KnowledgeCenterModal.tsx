import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, CheckSquare, Command, FileText, Hash, Link2, Loader2, Paperclip, Search, Tag, X } from 'lucide-react';
import { FolderNode, MDFile } from '../../types';
import { readFile, writeFile } from '../../services/filesystem';

interface KnowledgeCenterModalProps {
  open: boolean;
  trees: FolderNode[];
  workspaceName?: string;
  onClose: () => void;
  onSelectFile: (filePath: string) => void;
  onSelectSearchMatch: (filePath: string, query: string, matchIndex: number, lineNumber?: number) => void;
  onApplyTemplate: (content: string) => void;
  onOpenSettings: () => void;
  onRefresh: () => void;
}

interface IndexedFile extends MDFile {
  displayPath: string;
  title: string;
  content: string;
}

type KnowledgeTab = 'search' | 'links' | 'tags' | 'tasks' | 'assets' | 'templates' | 'commands';

interface SearchMatch {
  id: string;
  file: IndexedFile;
  lineNumber: number;
  lineText: string;
  startInLine: number;
  endInLine: number;
  matchIndex: number;
}

interface TagHit {
  file: IndexedFile;
  lineNumber: number;
  lineText: string;
}

interface TagItem {
  tag: string;
  files: IndexedFile[];
  hits: TagHit[];
}

interface TaskItem {
  id: string;
  file: IndexedFile;
  lineNumber: number;
  checked: boolean;
  text: string;
  lineText: string;
}

interface AssetItem {
  id: string;
  file: IndexedFile;
  lineNumber: number;
  label: string;
  target: string;
  image: boolean;
}

interface WikiLinkItem {
  id: string;
  file: IndexedFile;
  lineNumber: number;
  label: string;
  target?: IndexedFile;
}

const tabs: { key: KnowledgeTab; label: string; icon: typeof Search }[] = [
  { key: 'search', label: '全文搜索', icon: Search },
  { key: 'links', label: '双链', icon: Link2 },
  { key: 'tags', label: '标签', icon: Tag },
  { key: 'tasks', label: '任务', icon: CheckSquare },
  { key: 'assets', label: '附件', icon: Paperclip },
  { key: 'templates', label: '模板', icon: Archive },
  { key: 'commands', label: '命令', icon: Command },
];

const templates = [
  {
    name: '日记模板',
    description: '记录今日计划、复盘和灵感。',
    content: `# {{date}} 日记\n\n## 今日重点\n- \n\n## 完成事项\n- [ ] \n\n## 复盘\n\n## 灵感/想法\n`,
  },
  {
    name: '会议纪要',
    description: '整理议题、结论、待办和负责人。',
    content: `# 会议纪要\n\n- 时间：{{date}}\n- 参会人：\n\n## 议题\n1. \n\n## 结论\n- \n\n## 待办\n- [ ] 事项 @负责人 截止：\n`,
  },
  {
    name: '项目方案',
    description: '快速生成项目背景、目标和计划。',
    content: `# 项目方案\n\n## 背景\n\n## 目标\n- \n\n## 范围\n\n## 里程碑\n- [ ] \n\n## 风险\n`,
  },
  {
    name: '读书笔记',
    description: '记录摘录、观点和行动。',
    content: `# 读书笔记：\n\n## 基本信息\n- 作者：\n- 日期：{{date}}\n\n## 核心观点\n- \n\n## 摘录\n> \n\n## 我的思考\n\n## 行动清单\n- [ ] \n`,
  },
];

function todayText(): string {
  const date = new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function applyTemplateVariables(content: string): string {
  return content.replace(/\{\{date\}\}/g, todayText());
}

function normalizePath(value: string): string {
  return value.replace(/\\/g, '/').replace(/\/+/g, '/');
}

function collectFilesFromTree(node: FolderNode, rootPath = node.path): IndexedFile[] {
  const root = normalizePath(rootPath).replace(/\/$/, '');
  const files = node.files.map(file => {
    const normalizedPath = normalizePath(file.path);
    const displayPath = normalizedPath.startsWith(`${root}/`) ? normalizedPath.slice(root.length + 1) : normalizedPath;
    return { ...file, displayPath, title: file.name || file.fileName.replace(/\.md$/i, ''), content: file.content || '' };
  });
  return files.concat(node.children.flatMap(child => collectFilesFromTree(child, rootPath)));
}

function titleFromContent(file: IndexedFile, content: string): string {
  const heading = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
  return heading || file.name || file.fileName.replace(/\.md$/i, '');
}

function lineStartIndexes(content: string): number[] {
  const starts = [0];
  for (let index = 0; index < content.length; index += 1) {
    if (content[index] === '\n') starts.push(index + 1);
  }
  return starts;
}

function lineIndexForPosition(starts: number[], position: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (starts[mid] <= position) low = mid;
    else high = mid - 1;
  }
  return low;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function trimLineSnippet(line: string, start: number, end: number): { text: string; start: number; end: number } {
  const maxLength = 180;
  if (line.length <= maxLength) return { text: line, start, end };
  const center = Math.floor((start + end) / 2);
  const snippetStart = Math.max(0, Math.min(line.length - maxLength, center - Math.floor(maxLength / 2)));
  const snippetEnd = Math.min(line.length, snippetStart + maxLength);
  const prefix = snippetStart > 0 ? '…' : '';
  const suffix = snippetEnd < line.length ? '…' : '';
  return {
    text: `${prefix}${line.slice(snippetStart, snippetEnd)}${suffix}`,
    start: start - snippetStart + prefix.length,
    end: end - snippetStart + prefix.length,
  };
}

function buildSearchMatches(files: IndexedFile[], query: string, caseSensitive: boolean): SearchMatch[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const pattern = new RegExp(escapeRegExp(trimmed), `g${caseSensitive ? '' : 'i'}`);
  const results: SearchMatch[] = [];

  for (const file of files) {
    const starts = lineStartIndexes(file.content);
    const lines = file.content.split(/\r?\n/);
    let match: RegExpExecArray | null;
    let matchIndex = 0;
    pattern.lastIndex = 0;
    while ((match = pattern.exec(file.content)) !== null) {
      if (!match[0]) {
        pattern.lastIndex += 1;
        continue;
      }
      const lineIndex = lineIndexForPosition(starts, match.index);
      const lineStart = starts[lineIndex] ?? 0;
      const line = lines[lineIndex] ?? '';
      const startInLine = match.index - lineStart;
      const snippet = trimLineSnippet(line, startInLine, startInLine + match[0].length);
      results.push({
        id: `${file.path}:${match.index}`,
        file,
        lineNumber: lineIndex + 1,
        lineText: snippet.text,
        startInLine: Math.max(0, snippet.start),
        endInLine: Math.max(snippet.start, snippet.end),
        matchIndex,
      });
      matchIndex += 1;
      if (results.length >= 500) return results;
    }
  }
  return results;
}

function createTitleIndex(files: IndexedFile[]): Map<string, IndexedFile> {
  const index = new Map<string, IndexedFile>();
  for (const file of files) {
    [file.title, file.name, file.fileName.replace(/\.md$/i, '')].forEach(name => {
      const key = name.trim().toLowerCase();
      if (key && !index.has(key)) index.set(key, file);
    });
  }
  return index;
}

function parseWikiLinks(files: IndexedFile[]): WikiLinkItem[] {
  const titleIndex = createTitleIndex(files);
  const links: WikiLinkItem[] = [];
  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    lines.forEach((line, lineIndex) => {
      for (const match of line.matchAll(/\[\[([^\]]+)\]\]/g)) {
        const label = String(match[1] || '').trim();
        if (!label) continue;
        links.push({ id: `${file.path}:${lineIndex}:${label}`, file, lineNumber: lineIndex + 1, label, target: titleIndex.get(label.toLowerCase()) });
      }
    });
  }
  return links;
}

function parseTags(files: IndexedFile[]): TagItem[] {
  const map = new Map<string, { files: Map<string, IndexedFile>; hits: TagHit[] }>();
  for (const file of files) {
    file.content.split(/\r?\n/).forEach((line, lineIndex) => {
      for (const match of line.matchAll(/(^|\s)#([\p{L}\p{N}_-]{1,40})/gu)) {
        const tag = String(match[2] || '').trim();
        if (!tag) continue;
        if (!map.has(tag)) map.set(tag, { files: new Map(), hits: [] });
        const item = map.get(tag);
        item?.files.set(file.path, file);
        item?.hits.push({ file, lineNumber: lineIndex + 1, lineText: line.trim() });
      }
    });
  }
  return Array.from(map.entries())
    .map(([tag, item]) => ({ tag, files: Array.from(item.files.values()), hits: item.hits }))
    .sort((a, b) => b.hits.length - a.hits.length || b.files.length - a.files.length || a.tag.localeCompare(b.tag));
}

function parseTasks(files: IndexedFile[]): TaskItem[] {
  const tasks: TaskItem[] = [];
  for (const file of files) {
    file.content.split(/\r?\n/).forEach((line, lineIndex) => {
      const match = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/);
      if (!match) return;
      tasks.push({ id: `${file.path}:${lineIndex}`, file, lineNumber: lineIndex + 1, checked: match[1].toLowerCase() === 'x', text: match[2].trim(), lineText: line });
    });
  }
  return tasks;
}

function isLocalAsset(target: string): boolean {
  const rawTarget = target.trim().replace(/^<|>$/g, '').replace(/\s+(["']).*(["'])\s*$/, '');
  const cleanTarget = rawTarget.split(/[?#]/)[0].trim();
  if (!cleanTarget) return false;
  if (/^(https?:|mailto:|#|data:|javascript:|king-wiki-)/i.test(cleanTarget)) return false;
  if (/king-wiki-(color|bg|align|size|font|decor|bookmark|comment):/i.test(target)) return false;
  const extension = cleanTarget.match(/\.([a-z0-9]{1,12})$/i)?.[1]?.toLowerCase() || '';
  const fileExtensions = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'avif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'json', 'zip', 'rar', '7z', 'md', 'markdown']);
  return fileExtensions.has(extension);
}

function parseAssets(files: IndexedFile[]): AssetItem[] {
  const assets: AssetItem[] = [];
  for (const file of files) {
    file.content.split(/\r?\n/).forEach((line, lineIndex) => {
      for (const match of line.matchAll(/(!)?\[([^\]]*)\]\(([^)]+)\)/g)) {
        const target = String(match[3] || '').trim();
        if (!isLocalAsset(target)) continue;
        assets.push({ id: `${file.path}:${lineIndex}:${target}`, file, lineNumber: lineIndex + 1, label: String(match[2] || target), target, image: Boolean(match[1]) });
      }
    });
  }
  return assets;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function downloadTextFile(fileName: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildStaticSite(files: IndexedFile[], links: WikiLinkItem[], tags: TagItem[], tasks: TaskItem[]): string {
  const nav = files.map(file => `<li><a href="#${escapeHtml(file.path)}">${escapeHtml(file.title)}</a><small>${escapeHtml(file.displayPath)}</small></li>`).join('');
  const body = files.map(file => `<article id="${escapeHtml(file.path)}"><h2>${escapeHtml(file.title)}</h2><p class="path">${escapeHtml(file.displayPath)}</p><pre>${escapeHtml(file.content)}</pre></article>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>king-wiki export</title><style>body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;margin:0;color:#111827;background:#f8fafc;}header{position:sticky;top:0;background:#111827;color:white;padding:16px 24px;}main{display:grid;grid-template-columns:280px 1fr;gap:24px;padding:24px;}aside{position:sticky;top:76px;align-self:start;max-height:calc(100vh - 100px);overflow:auto;background:white;border-radius:16px;padding:16px;box-shadow:0 8px 30px #0f172a14;}article{background:white;border-radius:16px;padding:24px;margin-bottom:20px;box-shadow:0 8px 30px #0f172a14;}pre{white-space:pre-wrap;line-height:1.7;font-size:14px;}a{color:#2563eb;text-decoration:none;}li{margin:8px 0;}small,.path{display:block;color:#64748b;font-size:12px;} .stats{color:#cbd5e1;font-size:13px;margin-top:6px;}</style></head><body><header><h1>king-wiki 静态导出</h1><div class="stats">文件 ${files.length} · 双链 ${links.length} · 标签 ${tags.length} · 任务 ${tasks.length}</div></header><main><aside><h3>目录</h3><ul>${nav}</ul></aside><section>${body}</section></main></body></html>`;
}

function buildSnapshot(files: IndexedFile[], links: WikiLinkItem[], tags: TagItem[], tasks: TaskItem[], assets: AssetItem[]): string {
  return JSON.stringify({ exportedAt: new Date().toISOString(), files: files.map(file => ({ path: file.path, title: file.title, displayPath: file.displayPath, content: file.content })), links: links.map(link => ({ from: link.file.path, to: link.target?.path || null, label: link.label, lineNumber: link.lineNumber })), tags: tags.map(tag => ({ tag: tag.tag, files: tag.files.map(file => file.path) })), tasks: tasks.map(task => ({ file: task.file.path, lineNumber: task.lineNumber, checked: task.checked, text: task.text })), assets: assets.map(asset => ({ file: asset.file.path, lineNumber: asset.lineNumber, target: asset.target, image: asset.image })) }, null, 2);
}

function HighlightedLine({ text, start, end }: { text: string; start: number; end: number }) {
  return <>{text.slice(0, start)}<mark className="rounded bg-yellow-200 px-0.5 text-yellow-950 dark:bg-yellow-400/80 dark:text-yellow-950">{text.slice(start, end)}</mark>{text.slice(end)}</>;
}

export function KnowledgeCenterModal({ open, trees, workspaceName, onClose, onSelectFile, onSelectSearchMatch, onApplyTemplate, onOpenSettings, onRefresh }: KnowledgeCenterModalProps) {
  const [activeTab, setActiveTab] = useState<KnowledgeTab>('search');
  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [files, setFiles] = useState<IndexedFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const baseFiles = useMemo(() => trees.flatMap(tree => collectFilesFromTree(tree)), [trees]);

  useEffect(() => {
    if (!open || activeTab !== 'search') return;
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [activeTab, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose, open]);

  useEffect(() => {
    if (!open) return;
    let canceled = false;
    setLoading(true);
    setMessage('正在建立知识索引...');
    void (async () => {
      try {
        const loaded = await Promise.all(baseFiles.map(async file => {
          const content = await readFile(file.path);
          return { ...file, content, title: titleFromContent(file, content) };
        }));
        if (canceled) return;
        setFiles(loaded);
        setMessage(`已索引 ${loaded.length} 个 Markdown 文件。`);
      } catch (error) {
        if (canceled) return;
        setMessage(error instanceof Error ? error.message : '建立知识索引失败。');
      } finally {
        if (!canceled) setLoading(false);
      }
    })();
    return () => { canceled = true; };
  }, [baseFiles, open]);

  const searchMatches = useMemo(() => buildSearchMatches(files, query, caseSensitive), [caseSensitive, files, query]);
  const wikiLinks = useMemo(() => parseWikiLinks(files), [files]);
  const tags = useMemo(() => parseTags(files), [files]);
  const tasks = useMemo(() => parseTasks(files), [files]);
  const assets = useMemo(() => parseAssets(files), [files]);
  const unresolvedLinks = wikiLinks.filter(link => !link.target);
  const completedTasks = tasks.filter(task => task.checked).length;
  const commandQuery = '';

  const commands = [
    { name: '刷新当前工作区', description: '重新扫描文件树和知识索引。', run: onRefresh },
    { name: '打开设置中心', description: '配置 AI、同步和应用设置。', run: onOpenSettings },
    { name: '打开双链图谱', description: '查看文档之间的双链和反向链接。', run: () => setActiveTab('links' as KnowledgeTab) },
    { name: '检查同步冲突标记', description: '搜索 Git 合并冲突标记 <<<<<<<。', run: () => { setActiveTab('search'); setQuery('<<<<<<<'); } },
    { name: '导出知识库快照 JSON', description: '备份文件内容、双链、标签、任务和附件索引。', run: () => downloadTextFile(`king-wiki-snapshot-${todayText()}.json`, buildSnapshot(files, wikiLinks, tags, tasks, assets), 'application/json;charset=utf-8') },
    { name: '插入日记模板', description: '向当前文档插入日记模板。', run: () => onApplyTemplate(applyTemplateVariables(templates[0].content)) },
    { name: '插入会议纪要模板', description: '向当前文档插入会议纪要。', run: () => onApplyTemplate(applyTemplateVariables(templates[1].content)) },
  ].filter(command => !commandQuery || `${command.name} ${command.description}`.toLowerCase().includes(commandQuery));

  const locateTag = (tag: string, file: IndexedFile) => {
    onSelectSearchMatch(file.path, '#' + tag, 0, file.content.split(/\r?\n/).findIndex(line => line.includes('#' + tag)) + 1);
  };

  const locateLineText = (file: IndexedFile, text: string) => {
    onSelectSearchMatch(file.path, text, 0, file.content.split(/\r?\n/).findIndex(line => line.includes(text)) + 1);
  };

  const locateAsset = (asset: AssetItem) => {
    onSelectSearchMatch(asset.file.path, asset.target, 0, asset.lineNumber);
  };

  const locateTagHit = (tag: string, hit: TagHit) => {
    onSelectSearchMatch(hit.file.path, '#' + tag, 0, hit.lineNumber);
  };

  const locateWikiLink = (link: WikiLinkItem) => {
    onSelectSearchMatch(link.file.path, '[[' + link.label + ']]', 0, link.lineNumber);
  };

  const openWikiLinkTarget = (link: WikiLinkItem) => {
    if (link.target) {
      onSelectFile(link.target.path);
      onClose();
      return;
    }
    locateWikiLink(link);
  };
  const toggleTask = async (task: TaskItem) => {
    const lines = task.file.content.split(/\r?\n/);
    const index = task.lineNumber - 1;
    const line = lines[index];
    if (typeof line !== 'string') return;
    const nextLine = line.replace(/^(\s*[-*+]\s+\[)[ xX](\]\s+.*)$/, '$1' + (task.checked ? ' ' : 'x') + '$2');
    if (nextLine === line) return;
    lines[index] = nextLine;
    const nextContent = lines.join('\n');
    await writeFile(task.file.path, nextContent);
    window.dispatchEvent(new CustomEvent('kingwiki-file-content-updated', { detail: { filePath: task.file.path, content: nextContent } }));
    setFiles(current => current.map(file => file.path === task.file.path ? { ...file, content: nextContent } : file));
    setMessage(task.checked ? '任务已标记为未完成。' : '任务已标记为完成。');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[7vh]">
      <div className="flex h-[86vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border-light bg-surface-light shadow-2xl dark:border-border-dark dark:bg-surface-dark">
        <div className="flex items-center justify-between border-b border-border-light px-4 py-3 dark:border-border-dark">
          <div className="flex items-center gap-2 font-semibold text-text-light dark:text-text-dark">
            <Command size={18} className="text-primary-500" />
            知识中心
            {workspaceName && <span className="text-xs font-normal text-text-light-secondary dark:text-text-dark-secondary">/ {workspaceName}</span>}
          </div>
          <button className="btn-icon" onClick={onClose} title="关闭"><X size={16} /></button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[190px_minmax(0,1fr)]">
          <aside className="min-h-0 overflow-auto border-r border-border-light bg-surface-light-alt p-3 dark:border-border-dark dark:bg-surface-dark-alt">
            <div className="space-y-1">
              {tabs.map(tab => {
                const Icon = tab.icon;
                return (
                  <button key={tab.key} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${activeTab === tab.key ? 'bg-primary-500 text-white' : 'text-text-light-secondary hover:bg-white dark:text-text-dark-secondary dark:hover:bg-white/10'}`} onClick={() => setActiveTab(tab.key)}>
                    <Icon size={15} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-2 rounded-xl border border-border-light bg-white/70 p-3 text-xs text-text-light-secondary dark:border-border-dark dark:bg-surface-dark/70 dark:text-text-dark-secondary">
              <div>文件：{files.length}</div>
              <div>双链：{wikiLinks.length} / 未创建 {unresolvedLinks.length}</div>
              <div>标签：{tags.length}</div>
              <div>任务：{completedTasks}/{tasks.length}</div>
              <div>附件：{assets.length}</div>
            </div>
          </aside>

          <main className="flex min-h-0 overflow-hidden flex-col">
            {(activeTab === 'search' || loading) && (
              <div className="border-b border-border-light px-4 py-3 dark:border-border-dark">
                {activeTab === 'search' && (
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-light-secondary dark:text-text-dark-secondary" />
                      <input ref={inputRef} className="input-base w-full pl-9" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索当前工作区 Markdown 正文..." />
                    </div>
                    <label className="flex shrink-0 items-center gap-2 rounded-xl border border-border-light px-3 py-2 text-xs text-text-light-secondary dark:border-border-dark dark:text-text-dark-secondary">
                      <input type="checkbox" checked={caseSensitive} onChange={event => setCaseSensitive(event.target.checked)} /> 区分大小写
                    </label>
                  </div>
                )}
                <div className={activeTab === 'search' ? "mt-2 flex items-center gap-2 text-xs text-text-light-secondary dark:text-text-dark-secondary" : "flex items-center gap-2 text-xs text-text-light-secondary dark:text-text-dark-secondary"}>
                  {loading && <Loader2 size={13} className="animate-spin" />}
                  <span>{activeTab === 'search' && query.trim() ? `找到 ${searchMatches.length} 处匹配。` : message}</span>
                </div>
              </div>
            )}

            <div className="king-knowledge-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4">
              {activeTab === 'search' && (
                <div className="space-y-1">
                  {searchMatches.length === 0 ? <EmptyState icon={Search} text="输入关键词后搜索当前工作区所有 Markdown。" /> : searchMatches.map(match => (
                    <button key={match.id} type="button" className="w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-surface-light-alt dark:hover:bg-surface-dark-alt" onClick={() => onSelectSearchMatch(match.file.path, query.trim(), match.matchIndex, match.lineNumber)}>
                      <MetaLine icon={FileText} title={match.file.title} right={`第 ${match.lineNumber} 行`} subtitle={match.file.displayPath} />
                      <div className="mt-1 whitespace-pre-wrap break-words font-mono text-xs leading-5 text-text-light dark:text-text-dark"><HighlightedLine text={match.lineText} start={match.startInLine} end={match.endInLine} /></div>
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'links' && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Panel title="双链关系" empty={!wikiLinks.length} emptyText="还没有 [[双链]]。">
                    {wikiLinks.map(link => (
                      <div key={link.id} className="rounded-xl border border-border-light bg-white/70 p-2 transition-colors hover:border-primary-300 hover:bg-primary-50/70 dark:border-border-dark dark:bg-surface-dark-alt dark:hover:border-primary-700 dark:hover:bg-primary-900/20">
                        <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => openWikiLinkTarget(link)} title={link.target ? '打开链接文档' : '未创建文档，点击定位引用位置'}>
                          <Link2 size={16} className="mt-0.5 shrink-0 text-primary-500" />
                          <span className="min-w-0 flex-1">
                            <span className="block break-words text-sm font-semibold text-text-light dark:text-text-dark">{`[[${link.label}]]`}</span>
                            <span className="mt-1 block line-clamp-2 break-words text-xs text-text-light-secondary dark:text-text-dark-secondary">
                              {link.target ? `打开：${link.target.title} · 引用：${link.file.title} 第 ${link.lineNumber} 行` : `未创建文档 · 引用：${link.file.title} 第 ${link.lineNumber} 行`}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-200">{link.target ? '打开文档' : '未创建'}</span>
                        </button>
                        <button type="button" className="mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-text-light-secondary transition-colors hover:bg-white hover:text-primary-600 dark:text-text-dark-secondary dark:hover:bg-white/10 dark:hover:text-primary-300" onClick={(event) => { event.stopPropagation(); locateWikiLink(link); }}>
                          <Search size={12} />
                          定位引用
                        </button>
                      </div>
                    ))}
                  </Panel>
                  <Panel title="反向链接" empty={!files.length} emptyText="暂无文件。">
                    {files.map(file => {
                      const backlinks = wikiLinks.filter(link => link.target?.path === file.path);
                      if (!backlinks.length) return null;
                      return <ResultButton key={file.path} icon={FileText} title={file.title} subtitle={`${backlinks.length} 个反向链接`} onClick={() => { onSelectFile(file.path); onClose(); }} />;
                    })}
                  </Panel>
                </div>
              )}

              {activeTab === 'tags' && (
                <div className="grid auto-rows-max gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                  {tags.length === 0 ? <EmptyState icon={Hash} text="还没有 #标签。" /> : tags.map(item => (
                    <section key={item.tag} className="min-w-0 rounded-xl border border-border-light bg-white/70 p-2.5 dark:border-border-dark dark:bg-surface-dark-alt">
                      <div className="mb-2 flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-xs font-bold text-primary-600 dark:bg-primary-900/30 dark:text-primary-200">#</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text-light dark:text-text-dark" title={`#${item.tag}`}>#{item.tag}</span>
                        <span className="shrink-0 rounded-full bg-surface-light-alt px-2 py-0.5 text-[11px] font-medium text-text-light-secondary dark:bg-surface-dark dark:text-text-dark-secondary">{item.hits.length} 次 / {item.files.length} 篇</span>
                      </div>
                      <div className="max-h-44 space-y-1.5 overflow-auto pr-1">
                        {item.hits.map(hit => (
                          <button key={`${hit.file.path}:${hit.lineNumber}`} type="button" className="flex h-12 w-full items-center gap-2 rounded-lg border border-border-light bg-white/60 px-2.5 text-left transition-colors hover:border-primary-300 hover:bg-primary-50/70 dark:border-border-dark dark:bg-surface-dark/60 dark:hover:border-primary-700 dark:hover:bg-primary-900/20" onClick={() => locateTagHit(item.tag, hit)} title="定位到这个标签段落">
                            <FileText size={14} className="shrink-0 text-primary-500" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold text-text-light dark:text-text-dark">{hit.file.title} · 第 {hit.lineNumber} 行</span>
                              <span className="block truncate text-[11px] text-text-light-secondary dark:text-text-dark-secondary">{hit.lineText || hit.file.displayPath}</span>
                            </span>
                            <span className="shrink-0 rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-200">定位</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}

              {activeTab === 'tasks' && (
                <div className="space-y-2">
                  {tasks.length === 0 ? <EmptyState icon={CheckSquare} text="还没有 Markdown 待办任务。" /> : tasks.map(task => (
                    <button key={task.id} type="button" className="w-full rounded-xl border border-border-light bg-white/70 px-3 py-3 text-left transition-colors hover:border-primary-300 hover:bg-primary-50/70 dark:border-border-dark dark:bg-surface-dark-alt dark:hover:border-primary-700 dark:hover:bg-primary-900/20" onClick={() => locateLineText(task.file, task.text)}>
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0"
                          checked={task.checked}
                          onChange={event => { event.stopPropagation(); void toggleTask(task); }}
                          onClick={event => event.stopPropagation()}
                          title="点击直接更新 Markdown 任务状态"
                        />
                        <div className="min-w-0 flex-1">
                          <div className={'break-words text-sm font-semibold ' + (task.checked ? 'text-text-light-secondary line-through dark:text-text-dark-secondary' : 'text-text-light dark:text-text-dark')}>{task.text}</div>
                          <div className="mt-1 text-xs text-text-light-secondary dark:text-text-dark-secondary">{task.file.title} · 第 {task.lineNumber} 行 · 点击行可定位</div>
                        </div>
                        <span className="shrink-0 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-200">{task.checked ? '已完成' : '待完成'}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'assets' && (
                <div className="space-y-2">
                  {assets.length === 0 ? <EmptyState icon={Paperclip} text="还没有本地图片或附件引用。" /> : assets.map(asset => <ResultButton key={asset.id} icon={asset.image ? Archive : Paperclip} title={asset.label || asset.target} subtitle={asset.file.title + ' · 第 ' + asset.lineNumber + ' 行 · ' + asset.target} badge={asset.image ? '定位图片' : '定位附件'} onClick={() => locateAsset(asset)} />)}
                </div>
              )}

              {activeTab === 'templates' && (
                <div className="grid gap-3 md:grid-cols-2">
                  {templates.map(template => <ResultButton key={template.name} icon={Archive} title={template.name} subtitle={template.description} badge="插入" onClick={() => onApplyTemplate(applyTemplateVariables(template.content))} />)}
                </div>
              )}

              {activeTab === 'commands' && (
                <div className="space-y-2">
                  {commands.map(command => <ResultButton key={command.name} icon={Command} title={command.name} subtitle={command.description} onClick={command.run} />)}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, text }: { icon: typeof Search; text: string }) {
  return <div className="col-span-full flex h-44 flex-col items-center justify-center gap-2 text-sm text-text-light-secondary dark:text-text-dark-secondary"><Icon size={28} /><div>{text}</div></div>;
}

function MetaLine({ icon: Icon, title, subtitle, right }: { icon: typeof Search; title: string; subtitle?: string; right?: string }) {
  return <div className="flex items-center gap-2 text-xs text-text-light-secondary dark:text-text-dark-secondary"><Icon size={13} className="shrink-0 text-primary-500" /><span className="font-medium text-text-light dark:text-text-dark">{title}</span>{subtitle && <span className="truncate">{subtitle}</span>}{right && <span className="ml-auto shrink-0">{right}</span>}</div>;
}

function ResultButton({ icon: Icon, title, subtitle, badge, onClick }: { icon: typeof Search; title: string; subtitle?: string; badge?: string; onClick: () => void }) {
  return <button type="button" className="w-full rounded-xl border border-border-light bg-white/70 px-3 py-3 text-left transition-colors hover:border-primary-300 hover:bg-primary-50/70 dark:border-border-dark dark:bg-surface-dark-alt dark:hover:border-primary-700 dark:hover:bg-primary-900/20" onClick={onClick}><div className="flex items-start gap-3"><Icon size={16} className="mt-0.5 shrink-0 text-primary-500" /><div className="min-w-0 flex-1"><div className="break-words text-sm font-semibold text-text-light dark:text-text-dark">{title}</div>{subtitle && <div className="mt-1 line-clamp-2 break-words text-xs text-text-light-secondary dark:text-text-dark-secondary">{subtitle}</div>}</div>{badge && <span className="shrink-0 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-200">{badge}</span>}</div></button>;
}

function Panel({ title, empty, emptyText, children }: { title: string; empty: boolean; emptyText: string; children: React.ReactNode }) {
  return <section><h3 className="mb-2 text-sm font-semibold text-text-light dark:text-text-dark">{title}</h3><div className="space-y-2">{empty ? <div className="rounded-xl border border-dashed border-border-light px-4 py-8 text-center text-sm text-text-light-secondary dark:border-border-dark dark:text-text-dark-secondary">{emptyText}</div> : children}</div></section>;
}