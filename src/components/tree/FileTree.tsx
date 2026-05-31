import { useState, useEffect, useCallback, useRef } from 'react';
import { FolderNode, MDFile } from '../../types';
import {
  ChevronRight,
  ChevronDown,
  FileText,
  FolderOpen,
  FolderClosed,
  Plus,
  Pencil,
  Trash2,
  Copy,
  FolderSearch,
  Check,
  X,
  GitCompare,
} from 'lucide-react';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface FileTreeProps {
  trees: FolderNode[];
  workspaceName?: string;
  currentFilePath: string | null;
  onSelectFile: (filePath: string) => void;
  onCreateFile: (folderPath: string, fileName: string) => void;
  onCreateFolder: (folderPath: string, folderName: string) => void;
  onRenameFile: (filePath: string, newName: string) => void;
  onRenameFolder: (folderPath: string, newName: string) => void;
  onDeleteFile: (filePath: string) => void;
  onDeleteFolder: (folderPath: string) => void;
  onRemoveFolderFromWorkspace?: (folderPath: string) => void;
  onCompareFile?: (filePath: string) => void;
  compareFilePaths?: string[];
  loading: boolean;
  emptyMessage?: string;
}

type TreeEntry =
  | { type: 'folder'; node: FolderNode }
  | { type: 'file'; file: MDFile };

interface ContextMenuState {
  type: 'file' | 'folder';
  path: string;
  name: string;
  canRemoveFromWorkspace?: boolean;
  x: number;
  y: number;
}

interface CreatingState {
  parentPath: string;
  kind: 'file' | 'folder';
}

interface RenamingState {
  type: 'file' | 'folder';
  path: string;
  originalName: string;
}

type ConfirmState =
  | { type: 'remove-folder'; path: string; name: string }
  | { type: 'delete'; itemType: 'file' | 'folder'; path: string; name: string; label: string };

function compareName(left: string, right: string): number {
  return left.localeCompare(right, 'zh-Hans-CN', { sensitivity: 'base' });
}

function fileCreatedAt(file: MDFile): number {
  const time = new Date(file.createdAt || 0).getTime();
  return Number.isFinite(time) ? time : 0;
}

function sortedEntries(node: FolderNode): TreeEntry[] {
  const folders = node.children
    .map(child => ({ type: 'folder' as const, node: child }))
    .sort((left, right) => compareName(left.node.name, right.node.name));
  const files = node.files
    .map(file => ({ type: 'file' as const, file }))
    .sort((left, right) => fileCreatedAt(left.file) - fileCreatedAt(right.file) || compareName(left.file.name, right.file.name));

  return [...folders, ...files];
}

export function FileTree({
  trees,
  currentFilePath,
  onSelectFile,
  onCreateFile,
  onCreateFolder,
  onRenameFile,
  onRenameFolder,
  onDeleteFile,
  onDeleteFolder,
  onRemoveFolderFromWorkspace,
  onCompareFile,
  compareFilePaths = [],
  loading,
  emptyMessage = '\u8fd8\u6ca1\u6709\u6dfb\u52a0\u6587\u4ef6\u5939\uff0c\u70b9\u51fb\u4e0b\u65b9\u6dfb\u52a0\u6587\u4ef6\u5939',
}: FileTreeProps) {
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [creating, setCreating] = useState<CreatingState | null>(null);
  const [renaming, setRenaming] = useState<RenamingState | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [confirmRequest, setConfirmRequest] = useState<ConfirmState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  // Auto-expand root folders on first render
  useEffect(() => {
    const rootPaths = trees.map(t => t.path).filter(Boolean);
    if (rootPaths.length > 0) {
      setExpandedPaths(prev => {
        const next = new Set(prev);
        rootPaths.forEach(p => next.add(p));
        return next;
      });
    }
  }, [trees]);

  // Close context menu on click outside
  useEffect(() => {
    if (!contextMenu) return;
    const handler = (event: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(event.target as Node)) {
        setContextMenu(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [contextMenu]);

  const toggleFolder = useCallback((folderPath: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  }, []);

  const handleContextMenu = useCallback((event: React.MouseEvent, type: 'file' | 'folder', path: string, name: string, canRemoveFromWorkspace = false) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ type, path, name, canRemoveFromWorkspace, x: event.clientX, y: event.clientY });
  }, []);

  const handleCopyPath = useCallback((path: string) => {
    setContextMenu(null);
    navigator.clipboard.writeText(path).catch(() => {});
  }, []);

  const handleOpenInExplorer = useCallback((path: string) => {
    setContextMenu(null);
    const api = (window as any).electronAPI;
    if (api?.openInExplorer) api.openInExplorer(path);
  }, []);

  const handleRemoveFromWorkspace = useCallback(() => {
    if (!contextMenu || !onRemoveFolderFromWorkspace) return;
    const name = contextMenu.name || contextMenu.path.split(/[/\\]/).pop() || contextMenu.path;
    setContextMenu(null);
    setConfirmRequest({ type: 'remove-folder', path: contextMenu.path, name });
  }, [contextMenu, onRemoveFolderFromWorkspace]);

  const startCreate = useCallback((kind: 'file' | 'folder', parentPath: string) => {
    setContextMenu(null);
    setCreating({ parentPath, kind });
    setNewItemName('');
  }, []);

  const confirmCreate = useCallback(() => {
    if (!creating || !newItemName.trim()) return;
    if (creating.kind === 'file') {
      onCreateFile(creating.parentPath, newItemName.trim());
    } else {
      onCreateFolder(creating.parentPath, newItemName.trim());
    }
    setCreating(null);
    setNewItemName('');
  }, [creating, newItemName, onCreateFile, onCreateFolder]);

  const startRename = useCallback((type: 'file' | 'folder', path: string, name: string) => {
    setContextMenu(null);
    setRenaming({ type, path, originalName: name });
    setNewItemName(name);
  }, []);

  const confirmRename = useCallback(() => {
    if (!renaming || !newItemName.trim() || newItemName.trim() === renaming.originalName) {
      setRenaming(null);
      setNewItemName('');
      return;
    }
    if (renaming.type === 'file') {
      onRenameFile(renaming.path, newItemName.trim());
    } else {
      onRenameFolder(renaming.path, newItemName.trim());
    }
    setRenaming(null);
    setNewItemName('');
  }, [renaming, newItemName, onRenameFile, onRenameFolder]);

  const handleCompareFile = useCallback((path: string) => {
    setContextMenu(null);
    onCompareFile?.(path);
  }, [onCompareFile]);

  const handleDelete = useCallback((type: 'file' | 'folder', path: string) => {
    setContextMenu(null);
    const name = path.split(/[/\\]/).pop() || path;
    const label = type === 'file' ? '文件' : '文件夹';
    setConfirmRequest({ type: 'delete', itemType: type, path, name, label });
  }, [onDeleteFile, onDeleteFolder]);

  const renderFile = (file: MDFile, depth: number) => {
    const isActive = currentFilePath === file.path;
    const isInCompare = compareFilePaths.includes(file.path);
    const isRenamingThis = renaming?.type === 'file' && renaming.path === file.path;

    return (
      <div
        key={file.path}
        className={`tree-item ${isActive ? 'tree-item-active' : ''} ${isInCompare ? 'tree-item-compare' : ''}`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => onSelectFile(file.path)}
        onContextMenu={(event) => handleContextMenu(event, 'file', file.path, file.name)}
      >
        <FileText size={14} className="shrink-0 text-text-light-secondary dark:text-text-dark-secondary" />
        {isRenamingThis ? (
          <div className="flex items-center gap-1 flex-1 min-w-0" onClick={event => event.stopPropagation()}>
            <input
              className="input-base text-xs py-0.5 flex-1 min-w-0"
              value={newItemName}
              onChange={event => setNewItemName(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter') confirmRename(); if (event.key === 'Escape') setRenaming(null); }}
              autoFocus
            />
            <button className="btn-icon p-0.5 shrink-0" onClick={confirmRename}><Check size={10} /></button>
          </div>
        ) : (
          <>
            <span className="flex-1 min-w-0 truncate text-sm">{file.name}</span>
            {isInCompare && <span className="rounded bg-primary-100 px-1 text-[10px] text-primary-700 dark:bg-primary-900/40 dark:text-primary-200">对比</span>}
          </>
        )}
      </div>
    );
  };

  const renderFolder = (node: FolderNode, depth = 0) => {
    const isRenaming = renaming?.type === 'folder' && renaming.path === node.path;
    const isCreatingHere = creating?.parentPath === node.path;
    const isExpanded = expandedPaths.has(node.path);
    const entries = sortedEntries(node);

    return (
      <div key={node.path || node.name}>
        <div
          className={`tree-item group ${node.isMissing ? 'text-gray-400 dark:text-gray-500 opacity-70' : ''}`}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => toggleFolder(node.path)}
          onContextMenu={(event) => handleContextMenu(event, 'folder', node.path, node.name, depth === 0 && Boolean(onRemoveFolderFromWorkspace))}
        >
          {isExpanded ? <ChevronDown size={14} className="shrink-0" /> : <ChevronRight size={14} className="shrink-0" />}
          {isExpanded ? <FolderOpen size={14} className="shrink-0 text-primary-500" /> : <FolderClosed size={14} className="shrink-0 text-primary-500" />}
          {isRenaming ? (
            <div className="flex items-center gap-1 flex-1 min-w-0" onClick={event => event.stopPropagation()}>
              <input
                className="input-base text-xs py-0.5 flex-1 min-w-0"
                value={newItemName}
                onChange={event => setNewItemName(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') confirmRename(); if (event.key === 'Escape') setRenaming(null); }}
                autoFocus
              />
              <button className="btn-icon p-0.5 shrink-0" onClick={confirmRename}><Check size={10} /></button>
            </div>
          ) : (
            <span className="flex-1 min-w-0 truncate text-sm font-medium">{node.name}</span>
          )}
        </div>

        {isExpanded && (
          <div>
            {entries.map(entry => entry.type === 'folder' ? renderFolder(entry.node, depth + 1) : renderFile(entry.file, depth + 1))}
            {isCreatingHere && creating && renderCreateInput(depth + 1)}
          </div>
        )}
      </div>
    );
  };

  const renderCreateInput = (depth: number) => (
    <div className="tree-item" style={{ paddingLeft: `${depth * 16 + 8}px` }}>
      {creating?.kind === 'file' ? (
        <FileText size={14} className="shrink-0 text-text-light-secondary dark:text-text-dark-secondary" />
      ) : (
        <FolderClosed size={14} className="shrink-0 text-primary-500" />
      )}
      <div className="flex items-center gap-1 flex-1 min-w-0">
        <input
          className="input-base text-xs py-0.5 flex-1 min-w-0"
          value={newItemName}
          onChange={event => setNewItemName(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') confirmCreate();
            if (event.key === 'Escape') setCreating(null);
          }}
          placeholder={creating?.kind === 'file' ? '文件名' : '文件夹名'}
          autoFocus
        />
        <button className="btn-icon p-0.5 shrink-0" onClick={confirmCreate}><Check size={10} /></button>
      </div>
    </div>
  );

  const confirmTitle = confirmRequest?.type === 'delete' ? `删除${confirmRequest.label}` : '移除文件夹';
  const confirmMessage = confirmRequest?.type === 'delete'
    ? `确定删除${confirmRequest.label}「${confirmRequest.name}」吗？`
    : confirmRequest ? `从工作区移除文件夹「${confirmRequest.name}」吗？`
    : '';
  const confirmDescription = confirmRequest?.type === 'delete'
    ? '此操作不可撤销，请确认后再继续。'
    : '文件不会被删除，只会从当前工作区中移除。';

  const handleConfirmRequest = useCallback(() => {
    if (!confirmRequest) return;
    if (confirmRequest.type === 'remove-folder') {
      onRemoveFolderFromWorkspace?.(confirmRequest.path);
    } else if (confirmRequest.itemType === 'file') {
      onDeleteFile(confirmRequest.path);
    } else {
      onDeleteFolder(confirmRequest.path);
    }
    setConfirmRequest(null);
  }, [confirmRequest, onDeleteFile, onDeleteFolder, onRemoveFolderFromWorkspace]);

  const renderContextMenu = () => {
    if (!contextMenu) return null;
    const isFolder = contextMenu.type === 'folder';
    return (
      <div
        ref={contextMenuRef}
        className="context-menu"
        style={{ top: contextMenu.y, left: contextMenu.x }}
        onClick={(event) => event.stopPropagation()}
      >
        {isFolder && (
          <>
            {contextMenu.canRemoveFromWorkspace && (
              <button className="context-menu-item" onClick={handleRemoveFromWorkspace}>
                <X size={14} /> 从工作区移除
              </button>
            )}
            {contextMenu.canRemoveFromWorkspace && <div className="context-menu-divider" />}
            <button className="context-menu-item" onClick={() => startCreate('file', contextMenu.path)}>
              <Plus size={14} /> 新建文件
            </button>
            <button className="context-menu-item" onClick={() => startCreate('folder', contextMenu.path)}>
              <Plus size={14} /> 新建文件夹
            </button>
            <div className="context-menu-divider" />
          </>
        )}
        {!isFolder && onCompareFile && (
          <button className="context-menu-item" onClick={() => handleCompareFile(contextMenu.path)}>
            <GitCompare size={14} /> {compareFilePaths.includes(contextMenu.path) ? '已加入对比' : '加入文档对比'}
          </button>
        )}
        {!isFolder && onCompareFile && <div className="context-menu-divider" />}
        <button className="context-menu-item" onClick={() => startRename(contextMenu.type, contextMenu.path, contextMenu.name)}>
          <Pencil size={14} /> 重命名
        </button>
        {!contextMenu.canRemoveFromWorkspace && (
          <button className="context-menu-item text-red-600 dark:text-red-400" onClick={() => handleDelete(contextMenu.type, contextMenu.path)}>
            <Trash2 size={14} /> 删除
          </button>
        )}
        <div className="context-menu-divider" />
        <button className="context-menu-item" onClick={() => handleCopyPath(contextMenu.path)}>
          <Copy size={14} /> 复制路径
        </button>
        <button className="context-menu-item" onClick={() => handleOpenInExplorer(contextMenu.path)}>
          <FolderSearch size={14} /> 在资源管理器中打开
        </button>
      </div>
    );
  };

  if (loading && trees.length === 0) {
    return (
      <div className="px-3 py-4 text-center text-text-light-secondary dark:text-text-dark-secondary text-xs">
        加载中...
      </div>
    );
  }

  return (
    <div className="select-none px-1 py-1">
      {trees.map(tree => renderFolder(tree))}
      {renderContextMenu()}
      <ConfirmDialog
        open={confirmRequest !== null}
        title={confirmTitle}
        message={confirmMessage}
        description={confirmDescription}
        confirmText={confirmRequest?.type === 'delete' ? '删除' : '移除'}
        tone="danger"
        onCancel={() => setConfirmRequest(null)}
        onConfirm={handleConfirmRequest}
      />
    </div>
  );
}
