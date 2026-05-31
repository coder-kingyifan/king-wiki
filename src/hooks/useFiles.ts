import { useState, useEffect, useCallback, useRef } from 'react';
import { db } from '../services/database';
import {
  scanFolder,
  readFile,
  getFileMetadata,
  writeFile,
  createFile,
  duplicateFile,
  deleteFile as deleteFsFile,
  createFolder as createFsFolder,
  deleteFolder as deleteFsFolder,
  renamePath,
} from '../services/filesystem';
import { MDFile, FolderNode } from '../types';

function pathSeparator(folderPath: string): string {
  return folderPath.includes('/') ? '/' : '\\';
}

function joinPath(folderPath: string, name: string): string {
  return `${folderPath}${pathSeparator(folderPath)}${name}`;
}

function parentPath(filePath: string): string {
  const separatorIndex = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return separatorIndex >= 0 ? filePath.substring(0, separatorIndex) : '';
}

function findFileInTree(node: FolderNode, filePath: string): boolean {
  return node.files.some(file => file.path === filePath) || node.children.some(child => findFileInTree(child, filePath));
}

function findFileInTrees(trees: FolderNode[], filePath: string): boolean {
  return trees.some(tree => findFileInTree(tree, filePath));
}

function defaultFilePrefix(filePath: string): string | null {
  const fileName = filePath.split(/[/\\]/).pop() || '';
  const prefix = fileName.match(/^(\d{2})-/)?.[1] || null;
  return prefix;
}

function findFileByPrefixInTree(node: FolderNode, prefix: string): string | null {
  const file = node.files.find(item => (item.fileName || item.name || '').startsWith(prefix + '-'));
  if (file) return file.path;

  for (const child of node.children) {
    const childPath = findFileByPrefixInTree(child, prefix);
    if (childPath) return childPath;
  }

  return null;
}

function findDefaultFilePathInTrees(trees: FolderNode[], filePath: string): string | null {
  const prefix = defaultFilePrefix(filePath);
  if (!prefix) return null;

  for (const tree of trees) {
    const matchedPath = findFileByPrefixInTree(tree, prefix);
    if (matchedPath) return matchedPath;
  }

  return null;
}

export function useFiles(
  workspaceId: string | null,
  onFolderMissingChange?: (workspaceId: string, folderId: string, isMissing: boolean) => void,
) {
  const [trees, setTrees] = useState<FolderNode[]>([]);
  const [currentFilePath, setCurrentFilePath] = useState<string | null>(null);
  const [currentFile, setCurrentFile] = useState<MDFile | null>(null);
  const [loading, setLoading] = useState(false);
  const scanRequestRef = useRef(0);
  const fileRequestRef = useRef(0);

  const refreshTree = useCallback(async () => {
    const requestId = ++scanRequestRef.current;

    if (!workspaceId) {
      setTrees([]);
      setCurrentFile(null);
      setCurrentFilePath(null);
      setLoading(false);
      return;
    }

    const ws = db.getWorkspace(workspaceId);
    if (!ws || ws.folders.length === 0) {
      setTrees([]);
      setCurrentFile(null);
      setCurrentFilePath(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      // Scan all folders in the workspace in parallel
      const folderResults = await Promise.all(
        ws.folders.map(async (folder) => {
          try {
            const tree = await scanFolder(folder.path, workspaceId);
            return { folderId: folder.id, tree };
          } catch (err) {
            return {
              folderId: folder.id,
              tree: {
                name: folder.path.split(/[/\\]/).filter(Boolean).pop() || folder.path,
                path: folder.path,
                files: [],
                children: [],
                isMissing: true,
                error: err instanceof Error ? err.message : '文件夹读取失败。',
              } as FolderNode,
            };
          }
        })
      );

      if (requestId !== scanRequestRef.current) return;

      const scannedTrees: FolderNode[] = [];
      for (const { folderId, tree } of folderResults) {
        scannedTrees.push(tree);
        if (tree.isMissing) {
          onFolderMissingChange?.(workspaceId, folderId, true);
        } else {
          onFolderMissingChange?.(workspaceId, folderId, false);
        }
      }

      setTrees(scannedTrees);

      // If all folders are missing, clear current file
      if (scannedTrees.every(t => t.isMissing)) {
        db.updateSettings({ currentFilePath: null });
      }
    } catch (err) {
      if (requestId !== scanRequestRef.current) return;
      console.error('Failed to scan workspace folders:', err);
      setTrees([]);
    } finally {
      if (requestId === scanRequestRef.current) setLoading(false);
    }
  }, [workspaceId, onFolderMissingChange]);

  useEffect(() => {
    refreshTree();
  }, [refreshTree]);

  // Refresh tree when window gains focus (to detect external file changes)
  useEffect(() => {
    const handleFocus = () => { void refreshTree(); };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refreshTree]);

  useEffect(() => {
    setCurrentFile(null);
    setCurrentFilePath(null);
  }, [workspaceId]);

  const openFile = useCallback(async (filePath: string) => {
    if (!workspaceId) return;

    const requestId = ++fileRequestRef.current;

    try {
      const [content, metadata] = await Promise.all([readFile(filePath), getFileMetadata(filePath)]);
      if (requestId !== fileRequestRef.current) return;

      const fileName = filePath.split(/[/\\]/).pop() || 'unknown.md';
      const file: MDFile = {
        id: filePath,
        name: fileName.replace(/\.md$/i, ''),
        fileName,
        path: filePath,
        folderPath: parentPath(filePath),
        workspaceId,
        content,
        creator: metadata.creator,
        createdAt: metadata.createdAt,
        updatedAt: metadata.updatedAt,
        size: metadata.size,
      };

      db.cacheFile(file);
      setCurrentFile(file);
      setCurrentFilePath(filePath);
      db.updateSettings({ currentFilePath: filePath });
    } catch (err) {
      if (requestId !== fileRequestRef.current) return;

      console.error('Failed to read file:', err);
      setCurrentFile(null);
      setCurrentFilePath(null);
      db.updateSettings({ currentFilePath: null });
    }
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId || trees.length === 0 || currentFile) return;

    const settings = db.getSettings();
    const savedPath = settings.currentWorkspaceId === workspaceId ? settings.currentFilePath : null;
    if (!savedPath) return;

    const resolvedPath = findFileInTrees(trees, savedPath) ? savedPath : findDefaultFilePathInTrees(trees, savedPath);
    if (!resolvedPath) return;

    openFile(resolvedPath);
  }, [workspaceId, trees, currentFile, openFile]);

  const saveFile = useCallback(async (filePath: string, content: string) => {
    try {
      await writeFile(filePath, content);
      const cached = db.getCachedFile(filePath);
      if (cached) {
        cached.content = content;
        cached.updatedAt = new Date().toISOString();
        cached.size = new Blob([content]).size;
        db.cacheFile(cached);
      }
      setCurrentFile(current => current?.path === filePath ? { ...current, content, updatedAt: new Date().toISOString(), size: new Blob([content]).size } : current);
    } catch (err) {
      console.error('Failed to save file:', err);
    }
  }, []);

  const createNewFile = useCallback(async (folderPath: string, fileName: string) => {
    const normalizedName = fileName.toLowerCase().endsWith('.md') ? fileName : `${fileName}.md`;
    const filePath = joinPath(folderPath, normalizedName);

    try {
      await createFile(filePath);
      await refreshTree();
      await openFile(filePath);
    } catch (err) {
      console.error('Failed to create file:', err);
      window.alert(err instanceof Error ? err.message : '操作失败。');
    }
  }, [refreshTree, openFile]);

  const createFileCopy = useCallback(async (filePath: string) => {
    try {
      const copiedPath = await duplicateFile(filePath);
      await refreshTree();
      await openFile(copiedPath);
      return copiedPath;
    } catch (err) {
      console.error('Failed to duplicate file:', err);
      window.alert(err instanceof Error ? err.message : '操作失败。');
      return null;
    }
  }, [refreshTree, openFile]);
  const createNewFolder = useCallback(async (folderPath: string, folderName: string) => {
    try {
      await createFsFolder(joinPath(folderPath, folderName));
      await refreshTree();
    } catch (err) {
      console.error('Failed to create folder:', err);
      window.alert(err instanceof Error ? err.message : '操作失败。');
    }
  }, [refreshTree]);

  const renameFile = useCallback(async (filePath: string, newName: string) => {
    const normalizedName = newName.toLowerCase().endsWith('.md') ? newName : `${newName}.md`;
    const newPath = joinPath(parentPath(filePath), normalizedName);

    try {
      const renamedPath = await renamePath(filePath, newPath);
      db.moveFileVersions(filePath, renamedPath);
      if (currentFilePath === filePath) await openFile(renamedPath);
      await refreshTree();
    } catch (err) {
      console.error('Failed to rename file:', err);
      window.alert(err instanceof Error ? err.message : '操作失败。');
    }
  }, [currentFilePath, openFile, refreshTree]);

  const renameFolder = useCallback(async (folderPath: string, newName: string) => {
    const newPath = joinPath(parentPath(folderPath), newName);

    try {
      const renamedPath = await renamePath(folderPath, newPath);
      if (currentFilePath?.startsWith(`${folderPath}${pathSeparator(folderPath)}`)) {
        setCurrentFile(null);
        setCurrentFilePath(null);
        db.updateSettings({ currentFilePath: null });
      }
      await refreshTree();
      return renamedPath;
    } catch (err) {
      console.error('Failed to rename folder:', err);
      window.alert(err instanceof Error ? err.message : '操作失败。');
      return null;
    }
  }, [currentFilePath, refreshTree]);

  const deleteExistingFile = useCallback(async (filePath: string) => {
    try {
      await deleteFsFile(filePath);
      db.deleteFileVersions(filePath);
      if (currentFilePath === filePath) {
        setCurrentFile(null);
        setCurrentFilePath(null);
        db.updateSettings({ currentFilePath: null });
      }
      await refreshTree();
    } catch (err) {
      console.error('Failed to delete file:', err);
      window.alert(err instanceof Error ? err.message : '操作失败。');
    }
  }, [currentFilePath, refreshTree]);

  const deleteExistingFolder = useCallback(async (folderPath: string) => {
    try {
      await deleteFsFolder(folderPath);
      if (currentFilePath?.startsWith(`${folderPath}${pathSeparator(folderPath)}`)) {
        setCurrentFile(null);
        setCurrentFilePath(null);
        db.updateSettings({ currentFilePath: null });
      }
      await refreshTree();
    } catch (err) {
      console.error('Failed to delete folder:', err);
      window.alert(err instanceof Error ? err.message : '操作失败。');
    }
  }, [currentFilePath, refreshTree]);

  return {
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
  };
}
