import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useWorkspaces } from '../../hooks/useWorkspaces';
import { FolderOpen, Edit3, Check, FolderPlus, Plus, X, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface WorkspaceListProps {
  activeTree?: ReactNode;
  activeWorkspaceId?: string | null;
  onWorkspaceSynced?: (workspaceId: string) => void;
}

interface WorkspaceContextMenuState {
  workspaceId: string;
  workspaceName: string;
  x: number;
  y: number;
}

const TEXT = {
    workspace: '工作区',
    newWorkspace: '新建',
    workspaceName: '工作区名称',
    deleteWorkspace: '删除',
    renameWorkspace: '重命名',
    folderCount: '个文件夹',
    addFolder: '添加文件夹',
    addFolderFailed: '添加文件夹失败',
    createHint: '点击',
};

export function WorkspaceList({ onWorkspaceSynced, activeTree, activeWorkspaceId }: WorkspaceListProps) {
  const {
    workspaces,
    currentWorkspaceId: localCurrentWorkspaceId,
    addWorkspace,
    updateWorkspaceName,
    deleteWorkspace,
    selectWorkspace,
    addFolderToWorkspace,
  } = useWorkspaces();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [addingFolderTo, setAddingFolderTo] = useState<string | null>(null);
  const [collapsedWorkspaceIds, setCollapsedWorkspaceIds] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<WorkspaceContextMenuState | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ workspaceId: string; workspaceName: string } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const createInputRef = useRef<HTMLInputElement>(null);
  const currentWorkspaceId = activeWorkspaceId ?? localCurrentWorkspaceId;

  useEffect(() => {
    if (!isCreating) return;
    requestAnimationFrame(() => createInputRef.current?.focus());
  }, [isCreating]);

  useEffect(() => {
    if (!contextMenu) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(event.target as Node)) {
        setContextMenu(null);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [contextMenu]);

  const handleStartCreate = () => {
    setIsCreating(true);
    setNewName('');
  };

  const handleConfirmCreate = () => {
    const name = newName.trim();
    if (!name) return;
    const workspace = addWorkspace(name, []);
    selectWorkspace(workspace.id);
    setCollapsedWorkspaceIds(prev => {
      const next = new Set(prev);
      next.delete(workspace.id);
      return next;
    });
    setIsCreating(false);
    setNewName('');
  };

  const handleCancelCreate = () => {
    setIsCreating(false);
    setNewName('');
  };

  const handleSaveEdit = () => {
    if (editingId && editingName.trim()) updateWorkspaceName(editingId, editingName.trim());
    setEditingId(null);
    setEditingName('');
  };

  const handleToggleWorkspace = (id: string) => {
    if (currentWorkspaceId !== id) {
      selectWorkspace(id);
      setCollapsedWorkspaceIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      return;
    }

    setCollapsedWorkspaceIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleContextMenu = (event: React.MouseEvent, workspaceId: string, workspaceName: string) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ workspaceId, workspaceName, x: event.clientX, y: event.clientY });
  };

  const handleStartRename = () => {
    if (!contextMenu) return;
    setEditingId(contextMenu.workspaceId);
    setEditingName(contextMenu.workspaceName);
    setContextMenu(null);
  };

  const handleDeleteWorkspace = () => {
    if (!contextMenu) return;
    const { workspaceId, workspaceName } = contextMenu;
    setContextMenu(null);
    setDeleteConfirm({ workspaceId, workspaceName });
  };

  const handleAddFolder = async (workspaceId: string) => {
    setAddingFolderTo(workspaceId);
    try {
      await addFolderToWorkspace(workspaceId);
      onWorkspaceSynced?.(workspaceId);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : TEXT.addFolderFailed);
    } finally {
      setAddingFolderTo(null);
    }
  };

  const renderContextMenu = () => {
    if (!contextMenu) return null;
    return (
      <div
        ref={contextMenuRef}
        className="context-menu"
        style={{ top: contextMenu.y, left: contextMenu.x }}
        onClick={event => event.stopPropagation()}
      >
        <button className="context-menu-item" onClick={handleStartRename}>
          <Edit3 size={14} /> {TEXT.renameWorkspace}
        </button>
        <button className="context-menu-item text-red-600 dark:text-red-400" onClick={handleDeleteWorkspace}>
          <Trash2 size={14} /> {TEXT.deleteWorkspace}
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-xs font-semibold text-text-light-secondary dark:text-text-dark-secondary uppercase tracking-wider">{TEXT.workspace}</span>
        <button className="btn-icon" onClick={handleStartCreate} disabled={isCreating} title={TEXT.newWorkspace}>
          <Plus size={15} />
        </button>
      </div>

      <div className="px-1">
        {isCreating && (
          <div className="tree-item items-start cursor-default" onMouseDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
            <FolderOpen size={15} className="shrink-0 mt-0.5 text-primary-500" />
            <div className="flex items-center gap-1 flex-1 min-w-0">
              <input
                ref={createInputRef}
                className="input-base min-w-0 flex-1 text-xs py-0.5"
                value={newName}
                onChange={event => setNewName(event.currentTarget.value)}
                onInput={event => setNewName(event.currentTarget.value)}
                onMouseDown={event => event.stopPropagation()}
                onKeyDown={event => {
                  event.stopPropagation();
                  if (event.key === 'Enter') handleConfirmCreate();
                  if (event.key === 'Escape') handleCancelCreate();
                }}
                onClick={event => event.stopPropagation()}
                placeholder={TEXT.workspaceName}
                autoFocus
              />
              <button className="btn-icon p-0.5 shrink-0" onClick={handleConfirmCreate} disabled={!newName.trim()}>
                <Check size={12} />
              </button>
              <button className="btn-icon p-0.5 shrink-0" onClick={handleCancelCreate}>
                <X size={12} />
              </button>
            </div>
          </div>
        )}

        {workspaces.map(workspace => {
          const hasMissingFolder = workspace.folders.some(folder => folder.isMissing);
          const isActive = currentWorkspaceId === workspace.id;
          const isCollapsed = collapsedWorkspaceIds.has(workspace.id);
          const itemClass = [
            'tree-item group items-start',
            isActive ? 'tree-item-active' : '',
            hasMissingFolder ? 'opacity-80' : '',
          ].filter(Boolean).join(' ');

          return (
            <div key={workspace.id}>
              <div
                className={itemClass}
                onClick={() => handleToggleWorkspace(workspace.id)}
                onContextMenu={event => handleContextMenu(event, workspace.id, workspace.name)}
              >
                <FolderOpen size={15} className="shrink-0 mt-0.5 text-primary-500" />

                {editingId === workspace.id ? (
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    <input
                      className="input-base text-xs py-0.5"
                      value={editingName}
                      onChange={event => setEditingName(event.currentTarget.value)}
                      onInput={event => setEditingName(event.currentTarget.value)}
                      onMouseDown={event => event.stopPropagation()}
                      onKeyDown={event => {
                        if (event.key === 'Enter') handleSaveEdit();
                        if (event.key === 'Escape') setEditingId(null);
                      }}
                      onClick={event => event.stopPropagation()}
                      autoFocus
                    />
                    <button className="btn-icon p-0.5 shrink-0" onClick={(event) => { event.stopPropagation(); handleSaveEdit(); }}>
                      <Check size={12} />
                    </button>
                  </div>
                ) : (
                  <span className="flex-1 min-w-0 break-all text-sm leading-snug">
                    {workspace.name}
                    {workspace.folders.length > 0 && (
                      <span className="ml-1 text-[10px] opacity-60">{workspace.folders.length} {TEXT.folderCount}</span>
                    )}
                  </span>
                )}
              </div>

              {isActive && !isCollapsed && (
                <div className="ml-4 border-l border-border-light/70 pl-1 dark:border-border-dark/70">
                  {activeTree}
                  <div className="tree-item items-start pl-2">
                    <button
                      className="flex items-center gap-1 text-xs text-primary-500 hover:text-primary-600 dark:text-primary-400 dark:hover:text-primary-300 py-0.5"
                      onClick={() => handleAddFolder(workspace.id)}
                      disabled={addingFolderTo === workspace.id}
                    >
                      <FolderPlus size={12} className={addingFolderTo === workspace.id ? 'animate-spin' : ''} />
                      <span>{TEXT.addFolder}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {workspaces.length === 0 && !isCreating && (
          <div className="px-3 py-6 text-center text-text-light-secondary dark:text-text-dark-secondary text-xs leading-relaxed">
            {TEXT.createHint} <Plus size={11} className="inline" /> {TEXT.newWorkspace}
          </div>
        )}
      </div>
      {renderContextMenu()}
      <ConfirmDialog
        open={deleteConfirm !== null}
        title="删除工作区"
        message={deleteConfirm ? `删除工作区「${deleteConfirm.workspaceName}」吗？` : ''}
        description="文件不会被删除，只会从工作区列表中移除。"
        confirmText="删除"
        tone="danger"
        onCancel={() => setDeleteConfirm(null)}
        onConfirm={() => {
          if (!deleteConfirm) return;
          const { workspaceId } = deleteConfirm;
          deleteWorkspace(workspaceId);
          setCollapsedWorkspaceIds(prev => {
            const next = new Set(prev);
            next.delete(workspaceId);
            return next;
          });
          setDeleteConfirm(null);
        }}
      />
    </div>
  );
}

