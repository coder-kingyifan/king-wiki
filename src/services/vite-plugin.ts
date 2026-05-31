import { Plugin } from 'vite';
import fs from 'fs';
import path from 'path';
import os from 'os';

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'dist', 'release', '.vite']);

export function fsApiPlugin(): Plugin {
  return {
    name: 'fs-api-plugin',
    configureServer(server) {
      server.middlewares.use('/api/fs/scan', (req, res) => route(req, res, ({ folderPath, workspaceId }) => scanDirectory(folderPath, workspaceId)));
      server.middlewares.use('/api/fs/read', (req, res) => route(req, res, ({ filePath }) => ({ content: fs.readFileSync(filePath, 'utf-8') })));
      server.middlewares.use('/api/fs/metadata', (req, res) => route(req, res, ({ filePath }) => getFileMetadata(filePath)));
      server.middlewares.use('/api/fs/read-asset', (req, res) => route(req, res, ({ filePath }) => ({ dataUrl: readAssetDataUrl(filePath) })));
      server.middlewares.use('/api/fs/save-image', (req, res) => route(req, res, ({ folderPath, dataUrl, fileName }) => saveImageAsset(folderPath, dataUrl, fileName)));
  server.middlewares.use('/api/fs/save-file', (req, res) => route(req, res, ({ folderPath, dataUrl, fileName }) => saveFileAsset(folderPath, dataUrl, fileName)));
      server.middlewares.use('/api/fs/write', (req, res) => route(req, res, ({ filePath, content }) => { ensureParent(filePath); fs.writeFileSync(filePath, content, 'utf-8'); return { success: true }; }));
      server.middlewares.use('/api/fs/create', (req, res) => route(req, res, ({ filePath, content }) => { ensureParent(filePath); fs.writeFileSync(filePath, content || '', 'utf-8'); return { success: true }; }));
      server.middlewares.use('/api/fs/duplicate', (req, res) => route(req, res, ({ filePath }) => ({ path: duplicateMarkdownFile(filePath) }))); 
      server.middlewares.use('/api/fs/delete', (req, res) => route(req, res, ({ filePath }) => { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); return { success: true }; }));
      server.middlewares.use('/api/fs/create-folder', (req, res) => route(req, res, ({ folderPath }) => { fs.mkdirSync(folderPath, { recursive: true }); return { success: true }; }));
      server.middlewares.use('/api/fs/delete-folder', (req, res) => route(req, res, ({ folderPath }) => { if (fs.existsSync(folderPath)) fs.rmSync(folderPath, { recursive: true, force: true }); return { success: true }; }));
      server.middlewares.use('/api/fs/rename', (req, res) => route(req, res, ({ oldPath, newPath }) => { renameFsPath(oldPath, newPath); return { path: newPath }; }));
      server.middlewares.use('/api/fs/import-workspace', (req, res) => route(req, res, ({ sourcePath, workspaceId }) => {
        const targetPath = path.join(workspaceRoot(), workspaceId);
        fs.mkdirSync(targetPath, { recursive: true });
        copyMarkdownTree(sourcePath, targetPath);
        return { path: targetPath, sourcePath };
      }));
      server.middlewares.use('/api/fs/sync-workspace', (req, res) => route(req, res, ({ sourcePath, targetPath }) => ({ copied: copyMarkdownTree(sourcePath, targetPath), path: targetPath })));
      // Image proxy 闁?GET request, serves local files to the browser
      server.middlewares.use('/api/fs/image', (req, res) => {
        try {
          // req.url may be just the query string or the full path depending on middleware mounting
          const rawUrl = req.url || '';
          const fullUrl = rawUrl.startsWith('/') ? rawUrl : `/api/fs/image${rawUrl.startsWith('?') ? rawUrl : '/' + rawUrl}`;
          const url = new URL(fullUrl, `http://${req.headers.host || 'localhost'}`);
          const filePath = url.searchParams.get('path');
          if (!filePath) {
            res.statusCode = 400;
            res.end('缺少路径参数');
            return;
          }

          // Normalize path separators for Windows compatibility
          const normalizedPath = filePath.replace(/\//g, path.sep);

          if (!fs.existsSync(normalizedPath)) {
            res.statusCode = 404;
            res.end('文件不存在：' + normalizedPath);
            return;
          }

          const stat = fs.statSync(normalizedPath);
          if (!stat.isFile()) {
            res.statusCode = 400;
            res.end('不是文件');
            return;
          }

          const ext = path.extname(normalizedPath).toLowerCase();
          const mimeMap: Record<string, string> = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.gif': 'image/gif',
            '.svg': 'image/svg+xml',
            '.webp': 'image/webp',
            '.bmp': 'image/bmp',
            '.ico': 'image/x-icon',
          };

          const contentType = mimeMap[ext] || 'application/octet-stream';
          const data = fs.readFileSync(normalizedPath);
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(data);
        } catch (err: any) {
          res.statusCode = 500;
          res.end(err.message || 'Internal server error');
        }
      });

      server.middlewares.use('/api/fs/workspace-root', (req, res) => route(req, res, () => ({ path: workspaceRoot() })));
    },
  };
}

interface ScanResult {
  name: string;
  path: string;
  files: {
    id: string;
    name: string;
    fileName: string;
    path: string;
    folderPath: string;
    workspaceId: string;
    content: string;
    creator?: string;
    createdAt: string;
    updatedAt: string;
    size: number;
  }[];
  children: ScanResult[];
  isMissing?: boolean;
  error?: string;
}

function route(
  req: { method?: string; on: (event: string, handler: (chunk?: Buffer) => void) => void },
  res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (body?: string) => void },
  handler: (body: any) => unknown,
) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }

  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    try {
      sendJson(res, handler(JSON.parse(body || '{}')));
    } catch (err: any) {
      res.statusCode = 500;
      sendJson(res, { error: err.message });
    }
  });
}

function sendJson(
  res: { setHeader: (name: string, value: string) => void; end: (body?: string) => void },
  data: unknown,
) {
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}


function mimeTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
    '.ico': 'image/x-icon',
  };
  return mimeMap[ext] || 'application/octet-stream';
}

function readAssetDataUrl(filePath: string): string {
  if (!fs.existsSync(filePath)) throw new Error(`文件不存在：${filePath}`);
  if (!fs.statSync(filePath).isFile()) throw new Error(`路径不是文件：${filePath}`);
  const data = fs.readFileSync(filePath);
  return `data:${mimeTypeFor(filePath)};base64,${data.toString('base64')}`;
}

function imageExtensionFromDataUrl(dataUrl: string, fileName?: string): string {
  const fileExt = fileName ? path.extname(fileName).toLowerCase() : '';
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'].includes(fileExt)) return fileExt;

  const mime = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/)?.[1].toLowerCase();
  const mimeMap: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/bmp': '.bmp',
    'image/svg+xml': '.svg',
  };
  return mimeMap[mime || ''] || '.png';
}

function saveImageAsset(folderPath: string, dataUrl: string, fileName?: string): { filePath: string; markdownPath: string } {
  if (!folderPath) throw new Error('缺少目标文件夹路径。');
  const match = dataUrl.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/);
  if (!match) throw new Error('图片数据无效。');

  const imagesDir = path.join(folderPath, 'images');
  fs.mkdirSync(imagesDir, { recursive: true });

  const ext = imageExtensionFromDataUrl(dataUrl, fileName);
  const baseName = (fileName ? path.basename(fileName, path.extname(fileName)) : 'pasted-image')
    .replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'pasted-image';
  let targetPath = path.join(imagesDir, `${baseName}-${Date.now()}${ext}`);
  let index = 1;
  while (fs.existsSync(targetPath)) {
    targetPath = path.join(imagesDir, `${baseName}-${Date.now()}-${index}${ext}`);
    index += 1;
  }

  fs.writeFileSync(targetPath, Buffer.from(match[1], 'base64'));
  return {
    filePath: targetPath,
    markdownPath: path.relative(folderPath, targetPath).split(path.sep).join('/'),
  };
}

function saveFileAsset(folderPath: string, dataUrl: string, fileName?: string): { filePath: string; markdownPath: string } {
  if (!folderPath) throw new Error('缺少目标文件夹路径。');
  const match = String(dataUrl || '').match(/^data:[^;]*;base64,(.+)$/);
  if (!match) throw new Error('文件数据无效。');

  const filesDir = path.join(folderPath, 'attachments');
  fs.mkdirSync(filesDir, { recursive: true });

  const safeName = (fileName || 'attachment')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'attachment';
  const ext = path.extname(safeName);
  const baseName = path.basename(safeName, ext) || 'attachment';
  let targetPath = path.join(filesDir, `${baseName}-${Date.now()}${ext}`);
  let index = 1;
  while (fs.existsSync(targetPath)) {
    targetPath = path.join(filesDir, `${baseName}-${Date.now()}-${index}${ext}`);
    index += 1;
  }

  fs.writeFileSync(targetPath, Buffer.from(match[1], 'base64'));
  return {
    filePath: targetPath,
    markdownPath: path.relative(folderPath, targetPath).split(path.sep).join('/'),
  };
}
function workspaceRoot(): string {
  const dir = path.join(process.cwd(), '.king-wiki-workspaces');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function ensureParent(filePath: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function getFileMetadata(filePath: string) {
  const stat = fs.statSync(filePath);
  return {
    creator: os.userInfo().username || 'local user',
    createdAt: stat.birthtime.toISOString(),
    updatedAt: stat.mtime.toISOString(),
    size: stat.size,
  };
}

function duplicateMarkdownFile(filePath: string): string {
  if (!fs.existsSync(filePath)) throw new Error('文件不存在：' + filePath);
  if (!fs.statSync(filePath).isFile()) throw new Error('不是文件：' + filePath);
  const dir = path.dirname(filePath);
  const ext = path.extname(filePath);
  const baseName = path.basename(filePath, ext);
  let targetPath = path.join(dir, baseName + ' copy' + ext);
  let index = 2;
  while (fs.existsSync(targetPath)) {
    targetPath = path.join(dir, baseName + ' copy ' + index + ext);
    index += 1;
  }
  fs.copyFileSync(filePath, targetPath);
  return targetPath;
}
function renameFsPath(oldPath: string, newPath: string) {
  if (!fs.existsSync(oldPath)) throw new Error(`路径不存在：${oldPath}`);
  if (fs.existsSync(newPath)) throw new Error(`目标已存在：${newPath}`);
  ensureParent(newPath);
  fs.renameSync(oldPath, newPath);
}

function copyMarkdownTree(sourcePath: string, targetPath: string): number {
  if (!fs.existsSync(sourcePath)) throw new Error(`源文件夹不存在：${sourcePath}`);
  if (!fs.statSync(sourcePath).isDirectory()) throw new Error(`源路径不是文件夹：${sourcePath}`);

  let copied = 0;
  const walk = (sourceDir: string, targetDir: string) => {
    fs.mkdirSync(targetDir, { recursive: true });
    const entries = fs.readdirSync(sourceDir, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) continue;

      const sourceFullPath = path.join(sourceDir, entry.name);
      const targetFullPath = path.join(targetDir, entry.name);

      if (entry.isDirectory()) {
        walk(sourceFullPath, targetFullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        fs.mkdirSync(path.dirname(targetFullPath), { recursive: true });
        fs.copyFileSync(sourceFullPath, targetFullPath);
        copied += 1;
      }
    }
  };

  walk(sourcePath, targetPath);
  return copied;
}

function missingDirectory(dirPath: string, error?: string): ScanResult {
  return {
    name: path.basename(dirPath) || dirPath,
    path: dirPath,
    files: [],
    children: [],
    isMissing: true,
    error: error || '文件夹不存在。',
  };
}

function scanDirectory(dirPath: string, workspaceId: string): ScanResult {
  const result: ScanResult = {
    name: path.basename(dirPath),
    path: dirPath,
    files: [],
    children: [],
  };

  if (!fs.existsSync(dirPath)) return missingDirectory(dirPath);

  const stat = fs.statSync(dirPath);
  if (!stat.isDirectory()) return missingDirectory(dirPath, '路径不是文件夹。');

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (err: any) {
    if (err?.code === 'ENOENT') return missingDirectory(dirPath);
    throw err;
  }

  entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  for (const entry of entries) {
    if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) continue;

    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      const childResult = scanDirectory(fullPath, workspaceId);
      if (!childResult.isMissing && (childResult.files.length > 0 || childResult.children.length > 0)) {
        result.children.push(childResult);
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      result.files.push({
        id: fullPath,
        name: entry.name.replace(/\.md$/i, ''),
        fileName: entry.name,
        path: fullPath,
        folderPath: dirPath,
        workspaceId,
        content: '',
        createdAt: getFileMetadata(fullPath).createdAt,
        updatedAt: getFileMetadata(fullPath).updatedAt,
        size: getFileMetadata(fullPath).size,
      });
    }
  }

  return result;
}
