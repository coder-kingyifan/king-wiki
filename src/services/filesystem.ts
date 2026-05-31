import { MDFile, FolderNode, SavedImageAsset, FileMetadata } from '../types';

const API_BASE = '/api/fs';

declare global {
  interface Window {
    showDirectoryPicker?: () => Promise<{ name: string }>;
  }
}

function isElectron(): boolean {
  return !!(window as any).electronAPI;
}

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return data.error || res.statusText;
  } catch {
    return res.statusText;
  }
}

async function postJson<T>(endpoint: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function scanFolder(folderPath: string, workspaceId: string): Promise<FolderNode> {
  if (isElectron()) return (window as any).electronAPI.scanFolder(folderPath, workspaceId);
  return postJson<FolderNode>('scan', { folderPath, workspaceId });
}

export async function readFile(filePath: string): Promise<string> {
  if (isElectron()) return (window as any).electronAPI.readFile(filePath);
  const data = await postJson<{ content: string }>('read', { filePath });
  return data.content;
}

export async function fileExists(filePath: string): Promise<boolean> {
  if (isElectron()) return (window as any).electronAPI.fileExists(filePath);
  try {
    await postJson<{ content: string }>('read', { filePath });
    return true;
  } catch {
    return false;
  }
}
export async function getFileMetadata(filePath: string): Promise<FileMetadata> {
  if (isElectron()) return (window as any).electronAPI.getFileMetadata(filePath);
  return postJson<FileMetadata>('metadata', { filePath });
}

export async function writeFile(filePath: string, content: string): Promise<boolean> {
  if (isElectron()) return (window as any).electronAPI.writeFile(filePath, content);
  await postJson<{ success: boolean }>('write', { filePath, content });
  return true;
}

export async function createFile(filePath: string, content: string = ''): Promise<boolean> {
  if (isElectron()) return (window as any).electronAPI.createFile(filePath, content);
  await postJson<{ success: boolean }>('create', { filePath, content });
  return true;
}

export async function duplicateFile(filePath: string): Promise<string> {
  if (isElectron()) return (window as any).electronAPI.duplicateFile(filePath);
  const data = await postJson<{ path: string }>('duplicate', { filePath });
  return data.path;
}

export async function deleteFile(filePath: string): Promise<boolean> {
  if (isElectron()) return (window as any).electronAPI.deleteFile(filePath);
  await postJson<{ success: boolean }>('delete', { filePath });
  return true;
}

export async function createFolder(folderPath: string): Promise<boolean> {
  if (isElectron()) return (window as any).electronAPI.createFolder(folderPath);
  await postJson<{ success: boolean }>('create-folder', { folderPath });
  return true;
}

export async function deleteFolder(folderPath: string): Promise<boolean> {
  if (isElectron()) return (window as any).electronAPI.deleteFolder(folderPath);
  await postJson<{ success: boolean }>('delete-folder', { folderPath });
  return true;
}

export async function renamePath(oldPath: string, newPath: string): Promise<string> {
  if (isElectron()) return (window as any).electronAPI.renamePath(oldPath, newPath);
  const data = await postJson<{ path: string }>('rename', { oldPath, newPath });
  return data.path;
}

export async function importWorkspace(sourcePath: string, workspaceId: string): Promise<{ path: string; sourcePath: string }> {
  if (isElectron()) return (window as any).electronAPI.importWorkspace(sourcePath, workspaceId);
  return postJson<{ path: string; sourcePath: string }>('import-workspace', { sourcePath, workspaceId });
}

export async function syncWorkspace(sourcePath: string, targetPath: string): Promise<{ copied: number; path: string }> {
  if (isElectron()) return (window as any).electronAPI.syncWorkspace(sourcePath, targetPath);
  return postJson<{ copied: number; path: string }>('sync-workspace', { sourcePath, targetPath });
}


export async function readAssetDataUrl(filePath: string): Promise<string> {
  if (isElectron()) return (window as any).electronAPI.readAssetDataUrl(filePath);
  const data = await postJson<{ dataUrl: string }>('read-asset', { filePath });
  return data.dataUrl;
}

export async function saveImageAsset(folderPath: string, dataUrl: string, fileName?: string): Promise<SavedImageAsset> {
  if (isElectron()) return (window as any).electronAPI.saveImageAsset(folderPath, dataUrl, fileName);
  return postJson<SavedImageAsset>('save-image', { folderPath, dataUrl, fileName });
}

export async function saveFileAsset(folderPath: string, dataUrl: string, fileName?: string): Promise<SavedImageAsset> {
  if (isElectron()) return (window as any).electronAPI.saveFileAsset(folderPath, dataUrl, fileName);
  return postJson<SavedImageAsset>('save-file', { folderPath, dataUrl, fileName });
}
export async function getDatabasePath(): Promise<string | null> {
  if (isElectron()) return (window as any).electronAPI.getDatabasePath();
  return null;
}

export async function getWorkspaceRoot(): Promise<string | null> {
  if (isElectron()) return (window as any).electronAPI.getWorkspaceRoot();
  const data = await postJson<{ path: string }>('workspace-root', {});
  return data.path;
}

export async function moveWorkspaceRoot(targetPath: string): Promise<{ path: string; previousPath: string; moved: number }> {
  if (isElectron()) return (window as any).electronAPI.moveWorkspaceRoot(targetPath);
  throw new Error('仅桌面版支持修改应用工作目录。');
}

export async function openInExplorer(filePath: string): Promise<boolean> {
  if (isElectron()) return (window as any).electronAPI.openInExplorer(filePath);
  // Browser mode: not supported
  return false;
}

export async function selectFolder(): Promise<string | null> {
  if (isElectron()) return (window as any).electronAPI.selectFolder();

  if (window.showDirectoryPicker) {
    await window.showDirectoryPicker();
    window.alert('浏览器安全限制无法获取本地真实路径。请使用桌面版运行，才能选择并管理本地目录。');
    return null;
  }

  window.alert('当前浏览器不支持目录选择。请使用桌面版运行。');
  return null;
}

export function buildFolderTree(files: MDFile[]): FolderNode {
  const root: FolderNode = { name: 'root', path: '', files: [], children: [], isExpanded: true };

  files.forEach(file => {
    const parts = file.folderPath.split(/[\\/]/).filter(Boolean);
    let current = root;

    parts.forEach(part => {
      let child = current.children.find(c => c.name === part);
      if (!child) {
        child = { name: part, path: '', files: [], children: [], isExpanded: true };
        current.children.push(child);
      }
      current = child;
    });

    current.files.push(file);
  });

  const sortNode = (node: FolderNode) => {
    node.children.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN', { sensitivity: 'base' }));
    node.files.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN', { sensitivity: 'base' }));
    node.children.forEach(sortNode);
  };
  sortNode(root);

  return root;
}
