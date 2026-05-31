import { useState, useEffect, useCallback, type MouseEvent } from 'react';
import { useWorkspaces } from './hooks/useWorkspaces';
import { useTheme } from './hooks/useTheme';
import { useFiles } from './hooks/useFiles';
import { db } from './services/database';
import { generateId } from './utils';
import { WorkspaceList } from './components/sidebar/WorkspaceList';
import { FileTree } from './components/tree/FileTree';
import { MarkdownEditor } from './components/editor/MarkdownEditor';
import { DocumentCompare } from './components/editor/DocumentCompare';
import { TocPanel } from './components/editor/TocPanel';
import { SettingsModal } from './components/settings/SettingsModal';
import { KnowledgeCenterModal } from './components/common/KnowledgeCenterModal';
import { Command, PanelLeftClose, Settings as SettingsIcon, Minus, Square, X, Pin, PinOff, Sun, Moon, Search } from 'lucide-react';
import { APP_NAME, APP_SLOGAN, APP_VERSION } from './constants/app';
import type { FolderNode } from './types';

const electronApi = (window as any).electronAPI;
const DEFAULT_WORKSPACE_NAME = '默认工作区';

function getParentPath(filePath: string): string {
  const separatorIndex = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return separatorIndex >= 0 ? filePath.substring(0, separatorIndex) : '';
}

function normalizeComparablePath(filePath: string): string {
  return filePath.replace(/[\\/]+$/g, '').replace(/\//g, '\\').toLowerCase();
}

function isFileInFolder(filePath: string, folderPath: string): boolean {
  const normalizedFile = normalizeComparablePath(filePath);
  const normalizedFolder = normalizeComparablePath(folderPath);
  return normalizedFile === normalizedFolder || normalizedFile.startsWith(`${normalizedFolder}\\`);
}

function normalizeWikiTitle(value: string): string {
  return value.trim().replace(/\.md$/i, '').toLowerCase();
}

function sanitizeWikiFileName(label: string): string {
  return label.trim().replace(/[<>:"/\\|?*\x00-\x1F]+/g, '-').replace(/\s+/g, ' ').replace(/^-+|-+$/g, '') || '未命名';
}

function findWikiFilePathInTrees(trees: FolderNode[], label: string): string | null {
  const wanted = normalizeWikiTitle(label);
  if (!wanted) return null;

  const visit = (nodes: FolderNode[]): string | null => {
    for (const node of nodes) {
      for (const file of node.files) {
        const candidates = [file.name, file.fileName, file.fileName.replace(/\.md$/i, '')].map(normalizeWikiTitle);
        if (candidates.includes(wanted)) return file.path;
      }
      const childResult = visit(node.children);
      if (childResult) return childResult;
    }
    return null;
  };

  return visit(trees);
}

function ensureDefaultWorkspaceForFile(filePath: string): string | null {
  const folderPath = getParentPath(filePath);
  if (!folderPath) return null;

  const workspaces = db.getWorkspaces();
  let workspace = workspaces.find(item => item.folders.some(folder => isFileInFolder(filePath, folder.path)))
    || workspaces.find(item => item.name === DEFAULT_WORKSPACE_NAME)
    || db.addWorkspace(DEFAULT_WORKSPACE_NAME, []);

  const hasContainingFolder = workspace.folders.some(folder => isFileInFolder(filePath, folder.path));
  if (!hasContainingFolder) {
    workspace = db.addFolderToWorkspace(workspace.id, {
      id: generateId(),
      path: folderPath,
      sourcePath: folderPath,
      mode: 'direct',
      isMissing: false,
    }) || workspace;
  }

  db.updateSettings({ currentWorkspaceId: workspace.id, currentFilePath: filePath });
  return workspace.id;
}

function App() {
  const { workspaces, currentWorkspaceId, setFolderMissing, removeFolderFromWorkspace } = useWorkspaces();
  const { theme, toggleTheme } = useTheme();
  const {
    trees,
    currentFilePath,
    currentFile,
    loading,
    openFile,
    saveFile,
    createNewFile,
    createFileCopy,
    createNewFolder,
    renameFile,
    renameFolder,
    deleteExistingFile,
    deleteExistingFolder,
    refreshTree,
  } = useFiles(currentWorkspaceId, setFolderMissing);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tocCollapsed, setTocCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [tocWidth, setTocWidth] = useState(260);
  const [headingTargetId, setHeadingTargetId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [knowledgeCenterOpen, setKnowledgeCenterOpen] = useState(false);
  const [searchTarget, setSearchTarget] = useState<{ query: string; matchIndex: number; lineNumber?: number; token: number } | null>(null);
  const [wikiLinkNotice, setWikiLinkNotice] = useState<{ label: string; lineNumber?: number } | null>(null);
  const [pendingExternalFilePath, setPendingExternalFilePath] = useState<string | null>(null);
  const [compareFilePaths, setCompareFilePaths] = useState<string[]>([]);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isAlwaysOnTop, setIsAlwaysOnTop] = useState(false);
  const currentWorkspace = workspaces.find(ws => ws.id === currentWorkspaceId);

  if (electronApi?.setTheme) {
    electronApi.setTheme(theme);
  }

  useEffect(() => {
    if (electronApi?.windowIsMaximized) {
      electronApi.windowIsMaximized().then(setIsMaximized);
    }
    if (electronApi?.windowIsAlwaysOnTop) {
      electronApi.windowIsAlwaysOnTop().then(setIsAlwaysOnTop);
    }
  }, []);

  const handleExternalMarkdownFile = useCallback(async (filePath: string | null) => {
    if (!filePath) return;

    try {
      await db.initialize();
      const workspaceId = ensureDefaultWorkspaceForFile(filePath);
      if (!workspaceId) return;
      setPendingExternalFilePath(filePath);
    } catch (error) {
      console.error('Failed to open external markdown file:', error);
      window.alert(error instanceof Error ? error.message : '打开 Markdown 文件失败。');
    }
  }, []);

  useEffect(() => {
    if (!electronApi) return;

    let disposed = false;
    const handleFile = (filePath: string) => {
      void handleExternalMarkdownFile(filePath);
    };

    const pendingFilePromise = electronApi.getPendingMarkdownFile?.();
    pendingFilePromise?.then((filePath: string | null) => {
      if (!disposed && filePath) handleFile(filePath);
    });

    const unsubscribe = electronApi.onOpenMarkdownFile?.(handleFile);
    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [handleExternalMarkdownFile]);

  useEffect(() => {
    if (!pendingExternalFilePath || !currentWorkspaceId) return;
    if (db.getSettings().currentWorkspaceId !== currentWorkspaceId) return;

    let canceled = false;
    void (async () => {
      await refreshTree();
      if (canceled) return;
      await openFile(pendingExternalFilePath);
      if (canceled) return;
      await electronApi?.clearPendingMarkdownFile?.(pendingExternalFilePath);
      setPendingExternalFilePath(current => current === pendingExternalFilePath ? null : current);
    })();

    return () => {
      canceled = true;
    };
  }, [currentWorkspaceId, openFile, pendingExternalFilePath, refreshTree]);

  const handleMinimize = useCallback(() => { electronApi?.windowMinimize?.(); }, []);
  const handleMaximize = useCallback(async () => {
    if (electronApi?.windowMaximize) {
      const result = await electronApi.windowMaximize();
      setIsMaximized(result);
    }
  }, []);
  const handleClose = useCallback(() => { electronApi?.windowClose?.(); }, []);
  const handleAlwaysOnTop = useCallback(async () => {
    if (electronApi?.windowSetAlwaysOnTop) {
      const next = !isAlwaysOnTop;
      await electronApi.windowSetAlwaysOnTop(next);
      setIsAlwaysOnTop(next);
    }
  }, [isAlwaysOnTop]);


  const handleSelectFile = useCallback(async (filePath: string) => {
    setCompareFilePaths([]);
    setSearchTarget({ query: '', matchIndex: 0, token: Date.now() });
    await openFile(filePath);
  }, [openFile]);

  const handleSelectKnowledgeMatch = useCallback(async (filePath: string, query: string, matchIndex: number, lineNumber?: number) => {
    setCompareFilePaths([]);
    setKnowledgeCenterOpen(false);
    await openFile(filePath);
    setSearchTarget({ query, matchIndex, lineNumber, token: Date.now() });
  }, [openFile]);

  const handleOpenWikiLink = useCallback(async (label: string, lineNumber?: number) => {
    const targetPath = findWikiFilePathInTrees(trees, label);
    if (!targetPath) {
      setWikiLinkNotice({ label, lineNumber });
      return;
    }
    await handleSelectFile(targetPath);
  }, [handleSelectFile, trees]);

  const handleCreateMissingWikiFile = useCallback(async () => {
    if (!wikiLinkNotice || !currentFile?.folderPath) return;
    const fileName = sanitizeWikiFileName(wikiLinkNotice.label);
    setWikiLinkNotice(null);
    await createNewFile(currentFile.folderPath, fileName);
  }, [createNewFile, currentFile?.folderPath, wikiLinkNotice]);

  const handleRemoveMissingWikiLink = useCallback(() => {
    if (!wikiLinkNotice || !currentFile?.path) return;
    window.dispatchEvent(new CustomEvent('kingwiki-remove-wiki-link', { detail: { filePath: currentFile.path, label: wikiLinkNotice.label, lineNumber: wikiLinkNotice.lineNumber } }));
    setWikiLinkNotice(null);
  }, [currentFile?.path, wikiLinkNotice]);

  const handleApplyKnowledgeTemplate = useCallback((content: string) => {
    setKnowledgeCenterOpen(false);
    window.dispatchEvent(new CustomEvent('kingwiki-insert-template', { detail: { content } }));
  }, []);

  useEffect(() => {
    const handleKnowledgeShortcut = (event: KeyboardEvent) => {
      const modifier = event.ctrlKey || event.metaKey;
      if (!modifier || !event.shiftKey || event.key.toLowerCase() !== 'f') return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setKnowledgeCenterOpen(true);
    };
    window.addEventListener('keydown', handleKnowledgeShortcut, true);
    return () => window.removeEventListener('keydown', handleKnowledgeShortcut, true);
  }, []);

  const handleAddCompareFile = useCallback((filePath: string) => {
    setCompareFilePaths(current => {
      if (current.includes(filePath)) return current;
      if (current.length === 0 && currentFilePath && currentFilePath !== filePath) {
        return [currentFilePath, filePath];
      }
      return [...current, filePath];
    });
  }, [currentFilePath]);

  const handleRemoveCompareFile = useCallback((filePath: string) => {
    setCompareFilePaths(current => current.filter(path => path !== filePath));
  }, []);

  const handleCloseCompare = useCallback(() => {
    setCompareFilePaths([]);
  }, []);

  const handleRemoveFolderFromWorkspace = useCallback(async (folderPath: string) => {
    if (!currentWorkspaceId || !currentWorkspace) return;
    const folder = currentWorkspace.folders.find(item => item.path === folderPath);
    if (!folder) return;
    removeFolderFromWorkspace(currentWorkspaceId, folder.id);
    await refreshTree();
  }, [currentWorkspace, currentWorkspaceId, refreshTree, removeFolderFromWorkspace]);


  const startResize = (
    event: MouseEvent<HTMLDivElement>,
    width: number,
    setWidth: (width: number) => void,
    minWidth: number,
    maxWidth: number,
  ) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;

    const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
      const nextWidth = Math.min(maxWidth, Math.max(minWidth, startWidth + moveEvent.clientX - startX));
      setWidth(nextWidth);
    };

    const handleMouseUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <>
      <div className="h-screen flex flex-col overflow-hidden">
        <div className="flex h-9 shrink-0 select-none items-center border-b border-border-light bg-surface-light [-webkit-app-region:drag] dark:border-border-dark dark:bg-surface-dark">
          <div className="flex min-w-0 flex-1 items-center gap-2 px-3">
            <img src={`${import.meta.env.BASE_URL}icon.png`} alt="" className="h-5 w-5 shrink-0 object-contain" />
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-xs font-semibold text-text-light dark:text-text-dark">{APP_NAME}</span>
              <span className="truncate text-[10px] text-text-light-secondary dark:text-text-dark-secondary">{APP_SLOGAN}</span>
            </div>
            <span className="rounded-full bg-primary-50 px-1.5 py-0.5 text-[10px] font-semibold text-primary-700 dark:bg-primary-900/30 dark:text-primary-200">{APP_VERSION}</span>
          </div>
          <div className="flex h-full shrink-0 items-center [-webkit-app-region:no-drag]">
            <button className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" onClick={() => setKnowledgeCenterOpen(true)} title="知识中心 Ctrl+Shift+F">
              <Search size={14} />
            </button>
            <button className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" onClick={toggleTheme} title={theme === 'light' ? '切换深色主题' : '切换浅色主题'}>
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
            </button>
            <button className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" onClick={handleAlwaysOnTop} title={isAlwaysOnTop ? '取消置顶' : '置顶'}>
              {isAlwaysOnTop ? <PinOff size={13} className="text-primary-500" /> : <Pin size={13} />}
            </button>
            <button className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" onClick={handleMinimize} title="最小化">
              <Minus size={14} />
            </button>
            <button className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors" onClick={handleMaximize} title={isMaximized ? '还原' : '最大化'}>
              <Square size={11} />
            </button>
            <button className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-red-500 hover:text-white transition-colors" onClick={handleClose} title="关闭">
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden min-h-0">
        {!sidebarCollapsed && (
          <div className="relative sidebar flex flex-col shrink-0" style={{ width: sidebarWidth }}>
            <button
              className="btn-icon absolute right-10 top-2 z-10"
              onClick={() => setSidebarCollapsed(true)}
              title="隐藏侧边栏"
            >
              <PanelLeftClose size={15} />
            </button>

            <div className="flex-1 overflow-auto">
              <WorkspaceList
                activeWorkspaceId={currentWorkspaceId}
                onWorkspaceSynced={() => refreshTree()}
                activeTree={currentWorkspaceId ? (
                  <FileTree
                    trees={trees}
                    workspaceName={currentWorkspace?.name}
                    currentFilePath={currentFilePath}
                    onSelectFile={handleSelectFile}
                    onCreateFile={createNewFile}
                    onCreateFolder={createNewFolder}
                    onRenameFile={renameFile}
                    onRenameFolder={renameFolder}
                    onDeleteFile={deleteExistingFile}
                    onDeleteFolder={deleteExistingFolder}
                    onRemoveFolderFromWorkspace={handleRemoveFolderFromWorkspace}
                    onCompareFile={handleAddCompareFile}
                    compareFilePaths={compareFilePaths}
                    loading={loading}
                    emptyMessage="还没有添加文件夹，点击下方添加文件夹"
                  />
                ) : null}
              />
            </div>

            <div className="border-t border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark px-3 py-2">
              <button
                className="mb-1 flex h-8 w-full items-center gap-2 rounded-lg px-2 text-xs text-text-light-secondary transition-colors hover:bg-surface-light-alt hover:text-text-light dark:text-text-dark-secondary dark:hover:bg-surface-dark-alt dark:hover:text-text-dark"
                onClick={() => setKnowledgeCenterOpen(true)}
                title="更多 Ctrl+Shift+F"
              >
                <Command size={14} />
                <span>更多</span>
              </button>
              <button
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-xs text-text-light-secondary transition-colors hover:bg-surface-light-alt hover:text-text-light dark:text-text-dark-secondary dark:hover:bg-surface-dark-alt dark:hover:text-text-dark"
                onClick={() => setSettingsOpen(true)}
                title="设置中心"
              >
                <SettingsIcon size={14} />
                <span>设置中心</span>
              </button>
            </div>


            <div
              className="resize-handle resize-handle-right"
              onMouseDown={(event) => startResize(event, sidebarWidth, setSidebarWidth, 220, 560)}
              title="拖动调整文件栏宽度"
            />
          </div>
        )}

        {!tocCollapsed && currentFile && compareFilePaths.length < 2 && (
          <div
            className="relative border-r border-border-light dark:border-border-dark bg-surface-light-alt dark:bg-surface-dark-alt shrink-0 flex flex-col"
            style={{ width: tocWidth }}
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-border-light dark:border-border-dark">
              <span className="text-xs font-semibold text-text-light-secondary dark:text-text-dark-secondary uppercase tracking-wider">目录</span>
              <button className="btn-icon p-0.5" onClick={() => setTocCollapsed(true)} title="隐藏目录">
                <PanelLeftClose size={13} />
              </button>
            </div>
            <div className="flex-1 overflow-auto">
              <TocPanel content={currentFile.content} onJumpToHeading={setHeadingTargetId} />
            </div>

            <div
              className="resize-handle resize-handle-right"
              onMouseDown={(event) => startResize(event, tocWidth, setTocWidth, 180, 460)}
              title="拖拽调整目录宽度"
            />
          </div>
        )}

        <div className="flex-1 flex flex-col h-full min-w-0">
          {compareFilePaths.length >= 2 ? (
            <DocumentCompare
              filePaths={compareFilePaths}
              onClose={handleCloseCompare}
              onRemoveFile={handleRemoveCompareFile}
            />
          ) : (
            <MarkdownEditor
              file={currentFile}
              onSave={saveFile}
              onCreateCopy={createFileCopy}
              headingTargetId={headingTargetId}
              onHeadingTargetHandled={() => setHeadingTargetId(null)}
              sidebarCollapsed={sidebarCollapsed}
              tocCollapsed={tocCollapsed}
              onToggleSidebar={() => setSidebarCollapsed(value => !value)}
              onToggleToc={() => setTocCollapsed(value => !value)}
              searchTarget={searchTarget}
              onOpenWikiLink={handleOpenWikiLink}
            />
          )}
        </div>
      </div>
      </div>
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-full border border-border-light/70 bg-white/75 px-3 py-1 text-[11px] text-text-light-secondary shadow-sm backdrop-blur dark:border-border-dark/70 dark:bg-surface-dark/75 dark:text-text-dark-secondary">
        Copyright © 2026 By kingyifan
      </div>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} onCloudPulled={() => void refreshTree()} />
      {wikiLinkNotice && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 px-4 py-6 backdrop-blur-md" onMouseDown={() => setWikiLinkNotice(null)}>
          <div className="relative w-full max-w-md overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)] dark:border-white/10 dark:bg-surface-dark" onMouseDown={event => event.stopPropagation()}>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(circle_at_top_left,rgba(76,110,245,0.22),transparent_36%),linear-gradient(135deg,rgba(240,244,255,0.96),rgba(255,255,255,0)_76%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(92,124,250,0.22),transparent_36%),linear-gradient(135deg,rgba(54,79,199,0.18),rgba(26,27,30,0)_76%)]" />
            <div className="relative z-10 flex items-start justify-between gap-4 px-5 pt-5">
              <div className="min-w-0">
                <h2 className="text-base font-bold tracking-tight text-slate-950 dark:text-text-dark">未找到双链文档</h2>
                <p className="mt-1 text-sm leading-6 text-text-light dark:text-text-dark">没有找到「{wikiLinkNotice.label}」对应的 Markdown 文档。</p>
              </div>
              <button className="btn-icon rounded-full bg-white/70 shadow-sm hover:bg-white dark:bg-white/10 dark:hover:bg-white/15" onClick={() => setWikiLinkNotice(null)} title="关闭"><X size={16} /></button>
            </div>
            <div className="relative z-10 mx-5 mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/75 px-4 py-3 text-xs leading-5 text-text-light-secondary dark:border-white/10 dark:bg-white/5 dark:text-text-dark-secondary">
              你可以新增同名文档，也可以把当前这个 [[双链]] 还原成普通文字。
            </div>
            <div className="relative z-10 mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-4 dark:border-white/10 dark:bg-surface-dark-alt/40">
              <button className="btn-ghost" onClick={() => setWikiLinkNotice(null)}>保留</button>
              <button className="btn-ghost text-rose-600 hover:text-rose-700 dark:text-rose-300" onClick={handleRemoveMissingWikiLink}>取消双链</button>
              <button className="btn-primary" onClick={handleCreateMissingWikiFile} disabled={!currentFile?.folderPath}>新增文件</button>
            </div>
          </div>
        </div>
      )}
      <KnowledgeCenterModal
        open={knowledgeCenterOpen}
        trees={trees}
        workspaceName={currentWorkspace?.name}
        onClose={() => setKnowledgeCenterOpen(false)}
        onSelectFile={handleSelectFile}
        onSelectSearchMatch={handleSelectKnowledgeMatch}
        onApplyTemplate={handleApplyKnowledgeTemplate}
        onOpenSettings={() => { setKnowledgeCenterOpen(false); setSettingsOpen(true); }}
        onRefresh={() => { void refreshTree(); }}
      />

    </>
  );
}

export default App;
