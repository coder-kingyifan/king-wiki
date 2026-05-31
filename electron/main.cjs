const { app, BrowserWindow, dialog, ipcMain, protocol, net, Menu, screen, shell } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { fileURLToPath } = require('url');
const initSqlJs = require('sql.js');
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const nodeNet = require('net');
const iconv = require('iconv-lite');

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'dist', 'release', '.vite', 'cloud-sync']);
const MARKDOWN_EXTENSIONS = new Set(['.md', '.markdown', '.mdown']);
const DEFAULT_MARKDOWN_FILE_NAMES = new Map([
  ['00', '00-欢迎使用 king-wiki.md'],
  ['01', '01-Markdown 基础示例.md'],
  ['02', '02-知识库使用示例.md'],
  ['03', '03-AI 与打印功能示例.md'],
  ['04', '04-打赏与反馈.md'],
]);
const DEFAULT_SUPPORT_ASSETS = [
  'wechatpay.jpg',
  'alipay.jpg',
  'gzhqcode.jpg',
];

let mainWindow = null;
let viteProcess = null;
let vitePort = 5173;
let pendingMarkdownFilePath = null;

function normalizeLaunchFilePath(value) {
  if (!value || typeof value !== 'string') return null;
  let filePath = value.trim();
  if (!filePath || filePath.startsWith('--')) return null;
  if ((filePath.startsWith('"') && filePath.endsWith('"')) || (filePath.startsWith("'") && filePath.endsWith("'"))) {
    filePath = filePath.slice(1, -1);
  }
  if (/^file:\/\//i.test(filePath)) {
    try {
      filePath = fileURLToPath(filePath);
    } catch {
      return null;
    }
  }
  return filePath;
}

function isMarkdownFile(filePath) {
  try {
    return Boolean(
      filePath
      && MARKDOWN_EXTENSIONS.has(path.extname(filePath).toLowerCase())
      && fs.existsSync(filePath)
      && fs.statSync(filePath).isFile()
    );
  } catch {
    return false;
  }
}

function markdownFileFromArgv(argv) {
  for (const arg of argv || []) {
    const filePath = normalizeLaunchFilePath(arg);
    if (isMarkdownFile(filePath)) return filePath;
  }
  return null;
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function sendPendingMarkdownFile() {
  if (!pendingMarkdownFilePath || !mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.webContents.isLoading()) return;
  mainWindow.webContents.send('open-markdown-file', pendingMarkdownFilePath);
}

function queueMarkdownFileOpen(filePath) {
  if (!isMarkdownFile(filePath)) return;
  pendingMarkdownFilePath = filePath;
  focusMainWindow();
  sendPendingMarkdownFile();
}

const initialMarkdownFilePath = markdownFileFromArgv(process.argv);
if (initialMarkdownFilePath) pendingMarkdownFilePath = initialMarkdownFilePath;

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
} else {
  app.on('second-instance', (_event, argv) => {
    const filePath = markdownFileFromArgv(argv);
    if (filePath) queueMarkdownFileOpen(filePath);
    else focusMainWindow();
  });
}

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  queueMarkdownFileOpen(filePath);
});

app.commandLine.appendSwitch('disk-cache-dir', path.join(os.tmpdir(), 'king-wiki-cache-' + process.pid));
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
if (process.platform === 'win32') app.setAppUserModelId('com.kingwiki.app');

function getAppIconPath() {
  return ['icon.ico', 'icon.png']
    .map(fileName => path.join(__dirname, '..', 'resources', fileName))
    .find(filePath => fs.existsSync(filePath));
}

function appWindowOptions() {
  const iconPath = getAppIconPath();
  return iconPath ? { icon: iconPath } : {};
}

function createWindow() {
  const devUrl = `http://127.0.0.1:${vitePort}`;
  const primaryDisplay = screen.getPrimaryDisplay();
  const { x: workAreaX, y: workAreaY, width: screenWidth, height: screenHeight } = primaryDisplay.workArea;
  const windowWidth = Math.min(1280, screenWidth);
  const windowHeight = Math.min(820, screenHeight);
  mainWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: Math.round(workAreaX + (screenWidth - windowWidth) / 2),
    y: Math.round(workAreaY + (screenHeight - windowHeight) / 2),
    minWidth: 800,
    minHeight: 600,
    resizable: true,
    movable: true,
    title: 'king-wiki',
    frame: false,
    ...appWindowOptions(),
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  Menu.setApplicationMenu(null);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  mainWindow.webContents.once('did-finish-load', () => {
    sendPendingMarkdownFile();
  });

  if (isDev()) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function isDev() {
  return !app.isPackaged;
}

function findAvailablePort(startPort) {
  return new Promise((resolve) => {
    const tryPort = (port) => {
      const server = nodeNet.createServer();
      server.unref();
      server.on('error', () => tryPort(port + 1));
      server.listen(port, '127.0.0.1', () => {
        const address = server.address();
        server.close(() => resolve(typeof address === 'object' && address ? address.port : port));
      });
    };
    tryPort(startPort);
  });
}

function waitForVite(maxRetries = 30, interval = 1000) {
  return new Promise((resolve) => {
    let retries = 0;
    const check = () => {
      http.get(`http://127.0.0.1:${vitePort}`, (res) => {
        res.resume();
        resolve(true);
      }).on('error', () => {
        retries++;
        if (retries < maxRetries) {
          setTimeout(check, interval);
        } else {
          console.error('[King Wiki] Timed out waiting for Vite dev server');
          resolve(false);
        }
      });
    };
    check();
  });
}

async function startViteDevServer() {
  vitePort = await findAvailablePort(5173);
  return new Promise((resolve) => {
    const projectRoot = path.join(__dirname, '..');

    console.log(`[King Wiki] Starting Vite dev server on http://127.0.0.1:${vitePort} ...`);
    viteProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort', '--clearScreen', 'false'], {
      cwd: projectRoot,
      stdio: ['ignore', 'ignore', 'pipe'],
      shell: true,
      windowsHide: true,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    });

    viteProcess.stderr.on('data', (data) => {
      const message = data.toString().trim();
      if (message) console.error('[Vite]', message);
    });

    viteProcess.on('error', (err) => {
      console.error('[King Wiki] Failed to start Vite:', err);
    });

    viteProcess.on('close', (code) => {
      console.log(`[Vite] Process exited with code ${code}`);
      viteProcess = null;
    });

    waitForVite().then(resolve);
  });
}

function stopViteDevServer() {
  if (viteProcess) {
    console.log('[King Wiki] Stopping Vite dev server...');
    // On Windows, kill the entire process tree
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(viteProcess.pid), '/T', '/F'], { shell: true });
    } else {
      viteProcess.kill();
    }
    viteProcess = null;
  }
}

function appDataDirectory() {
  const appDir = app.isPackaged ? path.dirname(app.getPath('exe')) : app.getAppPath();
  const dir = path.join(appDir, 'data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function workspaceRoot() {
  const dir = path.join(appDataDirectory(), 'md');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

let sqlModulePromise = null;

function getSqlModule() {
  if (!sqlModulePromise) {
    sqlModulePromise = initSqlJs({
      locateFile: file => file === 'sql-wasm.wasm'
        ? require.resolve('sql.js/dist/sql-wasm.wasm')
        : path.join(path.dirname(require.resolve('sql.js')), file),
    });
  }
  return sqlModulePromise;
}

function databasePath() {
  return path.join(appDataDirectory(), 'king-wiki.sqlite');
}

function appJsonDatabasePath() {
  return path.join(appDataDirectory(), 'king-wiki.sqlite.json');
}

function findBundledSupportAsset(fileName) {
  const candidates = [
    path.join(app.getAppPath(), 'public', 'support', fileName),
    path.join(app.getAppPath(), 'dist', 'support', fileName),
    path.join(process.resourcesPath || '', 'app.asar', 'dist', 'support', fileName),
    path.join(process.resourcesPath || '', 'app', 'dist', 'support', fileName),
  ];
  return candidates.find(candidate => candidate && fs.existsSync(candidate)) || null;
}

function ensureDefaultSupportAssets(targetRoot = workspaceRoot()) {
  const imagesDir = path.join(targetRoot, 'images');
  if (!fs.existsSync(imagesDir)) fs.mkdirSync(imagesDir, { recursive: true });

  for (const fileName of DEFAULT_SUPPORT_ASSETS) {
    const targetPath = path.join(imagesDir, fileName);
    if (fs.existsSync(targetPath)) continue;

    const sourcePath = findBundledSupportAsset(fileName);
    if (sourcePath) fs.copyFileSync(sourcePath, targetPath);
  }
}

function jsonDatabasePaths() {
  return [appJsonDatabasePath()];
}

function defaultDatabase() {
  return {
    version: 1,
    workspaces: [],
    settings: null,
    fileVersions: {},
    updatedAt: new Date().toISOString(),
  };
}

function normalizeDatabase(data) {
  const fallback = defaultDatabase();
  if (!data || typeof data !== 'object') return fallback;

  const workspaces = Array.isArray(data.workspaces) ? data.workspaces.map(ws => {
    if (Array.isArray(ws.folders)) return ws;
    return {
      id: ws.id,
      name: ws.name || 'Untitled',
      folders: [{
        id: ws.id || 'legacy-folder',
        path: ws.path || '',
        sourcePath: ws.sourcePath || ws.path,
        mode: ws.mode || 'direct',
        isMissing: Boolean(ws.isMissing),
      }],
      createdAt: ws.createdAt,
      updatedAt: ws.updatedAt,
    };
  }) : [];

  return {
    version: 1,
    workspaces,
    settings: data.settings && typeof data.settings === 'object' ? data.settings : null,
    fileVersions: data.fileVersions && typeof data.fileVersions === 'object' ? data.fileVersions : {},
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : fallback.updatedAt,
  };
}

function initializeSqlSchema(db) {
  db.run(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS workspace_folders (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      path TEXT NOT NULL,
      source_path TEXT,
      mode TEXT NOT NULL DEFAULT 'direct',
      is_missing INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS file_versions (
      id TEXT PRIMARY KEY,
      file_path TEXT NOT NULL,
      content TEXT NOT NULL,
      label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_workspace_folders_workspace_id ON workspace_folders(workspace_id, position);
    CREATE INDEX IF NOT EXISTS idx_file_versions_file_path ON file_versions(file_path, created_at DESC);
  `);
}

function queryRows(db, sql, params = []) {
  const stmt = db.prepare(sql);
  const rows = [];
  try {
    stmt.bind(params);
    while (stmt.step()) rows.push(stmt.getAsObject());
  } finally {
    stmt.free();
  }
  return rows;
}

function parseJsonValue(value, fallback) {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function createSqlDatabase(filePath) {
  const SQL = await getSqlModule();
  const db = fs.existsSync(filePath)
    ? new SQL.Database(fs.readFileSync(filePath))
    : new SQL.Database();
  initializeSqlSchema(db);
  return db;
}

function saveSqlDatabase(db, filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  fs.writeFileSync(tempPath, Buffer.from(db.export()));
  try {
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try {
      fs.copyFileSync(tempPath, filePath);
      fs.rmSync(tempPath, { force: true });
    } catch {
      try { fs.rmSync(tempPath, { force: true }); } catch {}
      throw error;
    }
  }
}

function readSqlDatabase(db) {
  const metaRows = queryRows(db, 'SELECT key, value FROM meta');
  const meta = Object.fromEntries(metaRows.map(row => [row.key, row.value]));
  const settingsRow = queryRows(db, 'SELECT data FROM settings WHERE id = 1')[0];
  const folderRows = queryRows(db, `
    SELECT
      id,
      workspace_id AS workspaceId,
      path,
      source_path AS sourcePath,
      mode,
      is_missing AS isMissing
    FROM workspace_folders
    ORDER BY workspace_id ASC, position ASC
  `);
  const foldersByWorkspace = new Map();

  for (const row of folderRows) {
    const workspaceId = String(row.workspaceId || '');
    if (!workspaceId) continue;
    const folder = {
      id: String(row.id || ''),
      path: String(row.path || ''),
      sourcePath: String(row.sourcePath || row.path || ''),
      mode: row.mode === 'copy' ? 'copy' : 'direct',
      isMissing: Boolean(row.isMissing),
    };
    foldersByWorkspace.set(workspaceId, [...(foldersByWorkspace.get(workspaceId) || []), folder]);
  }

  const workspaceRows = queryRows(db, `
    SELECT
      id,
      name,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM workspaces
    ORDER BY position ASC, updated_at DESC
  `);
  const workspaces = workspaceRows.map(row => ({
    id: String(row.id || ''),
    name: String(row.name || 'Untitled'),
    folders: foldersByWorkspace.get(String(row.id || '')) || [],
    createdAt: String(row.createdAt || meta.updatedAt || new Date().toISOString()),
    updatedAt: String(row.updatedAt || row.createdAt || meta.updatedAt || new Date().toISOString()),
  })).filter(workspace => workspace.id);

  const versionRows = queryRows(db, `
    SELECT
      id,
      file_path AS filePath,
      content,
      label,
      created_at AS createdAt
    FROM file_versions
    ORDER BY file_path ASC, created_at DESC
  `);
  const fileVersions = {};
  for (const row of versionRows) {
    const filePath = String(row.filePath || '');
    if (!filePath) continue;
    const version = {
      id: String(row.id || ''),
      filePath,
      content: String(row.content || ''),
      label: String(row.label || '保存版本'),
      createdAt: String(row.createdAt || meta.updatedAt || new Date().toISOString()),
    };
    fileVersions[filePath] = [...(fileVersions[filePath] || []), version];
  }

  return normalizeDatabase({
    version: Number(meta.version) || 1,
    workspaces,
    settings: parseJsonValue(settingsRow?.data, null),
    fileVersions,
    updatedAt: typeof meta.updatedAt === 'string' ? meta.updatedAt : undefined,
  });
}

async function writeSqlDatabase(data) {
  const filePath = databasePath();
  const next = normalizeDatabase({ ...data, updatedAt: new Date().toISOString() });
  const SQL = await getSqlModule();
  const db = new SQL.Database();

  try {
    initializeSqlSchema(db);
    db.run('BEGIN TRANSACTION');
    db.run('INSERT INTO meta (key, value) VALUES (?, ?)', ['version', String(next.version)]);
    db.run('INSERT INTO meta (key, value) VALUES (?, ?)', ['updatedAt', next.updatedAt]);

    if (next.settings) {
      db.run('INSERT INTO settings (id, data) VALUES (1, ?)', [JSON.stringify(next.settings)]);
    }

    next.workspaces.forEach((workspace, workspaceIndex) => {
      db.run(
        'INSERT INTO workspaces (id, name, created_at, updated_at, position) VALUES (?, ?, ?, ?, ?)',
        [workspace.id, workspace.name || 'Untitled', workspace.createdAt || next.updatedAt, workspace.updatedAt || workspace.createdAt || next.updatedAt, workspaceIndex]
      );

      const folders = Array.isArray(workspace.folders) ? workspace.folders : [];
      folders.forEach((folder, folderIndex) => {
        db.run(
          'INSERT INTO workspace_folders (id, workspace_id, path, source_path, mode, is_missing, position) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [folder.id, workspace.id, folder.path || '', folder.sourcePath || folder.path || '', folder.mode === 'copy' ? 'copy' : 'direct', folder.isMissing ? 1 : 0, folderIndex]
        );
      });
    });

    Object.entries(next.fileVersions).forEach(([filePath, versions]) => {
      if (!Array.isArray(versions)) return;
      versions.forEach(version => {
        db.run(
          'INSERT INTO file_versions (id, file_path, content, label, created_at) VALUES (?, ?, ?, ?, ?)',
          [version.id, version.filePath || filePath, version.content || '', version.label || '保存版本', version.createdAt || next.updatedAt]
        );
      });
    });

    db.run('COMMIT');
    saveSqlDatabase(db, filePath);
  } catch (error) {
    try { db.run('ROLLBACK'); } catch {}
    throw error;
  } finally {
    db.close();
  }

  return next;
}

function readJsonDatabase(filePath) {
  try {
    return normalizeDatabase(JSON.parse(fs.readFileSync(filePath, 'utf-8')));
  } catch (error) {
    const backupPath = `${filePath}.broken-${Date.now()}`;
    try {
      fs.copyFileSync(filePath, backupPath);
    } catch {}
    console.error('[King Wiki] Failed to read JSON database for migration:', error);
    return null;
  }
}

async function migrateJsonDatabaseIfNeeded() {
  const filePath = databasePath();
  if (fs.existsSync(filePath)) return filePath;

  for (const jsonPath of jsonDatabasePaths()) {
    if (!fs.existsSync(jsonPath)) continue;
    const data = readJsonDatabase(jsonPath);
    if (!data) continue;
    await writeSqlDatabase(data);
    return filePath;
  }

  return filePath;
}

async function readDatabase() {
  const filePath = await migrateJsonDatabaseIfNeeded();
  if (!fs.existsSync(filePath)) return defaultDatabase();

  let db = null;
  try {
    db = await createSqlDatabase(filePath);
    return readSqlDatabase(db);
  } catch (error) {
    const backupPath = `${filePath}.broken-${Date.now()}`;
    try {
      fs.copyFileSync(filePath, backupPath);
    } catch {}
    console.error('[King Wiki] Failed to read SQLite database:', error);
    return defaultDatabase();
  } finally {
    if (db) db.close();
  }
}

let writeDatabaseQueue = Promise.resolve();
async function writeDatabase(data) {
  writeDatabaseQueue = writeDatabaseQueue
    .catch(() => {})
    .then(async () => {
      await migrateJsonDatabaseIfNeeded();
      return writeSqlDatabase(data);
    });
  return writeDatabaseQueue;
}
function isSamePath(a, b) {
  return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
}

function copyDirectoryContents(sourceDir, targetDir) {
  if (!fs.existsSync(sourceDir)) return 0;
  fs.mkdirSync(targetDir, { recursive: true });
  let copied = 0;
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const sourcePath = path.join(sourceDir, entry.name);
    const targetPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyDirectoryContents(sourcePath, targetPath);
    } else if (entry.isFile()) {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.copyFileSync(sourcePath, targetPath);
      copied += 1;
    }
  }
  return copied;
}

function moveWorkspaceRoot() {
  const root = workspaceRoot();
  return { path: root, previousPath: root, moved: 0 };
}
function missingDirectory(dirPath, error) {
  return {
    name: path.basename(dirPath) || dirPath,
    path: dirPath,
    files: [],
    children: [],
    isMissing: true,
    error: error || '文件夹不存在，或已被移动/删除。',
  };
}

function scanDirectory(dirPath, workspaceId) {
  const result = {
    name: path.basename(dirPath),
    path: dirPath,
    files: [],
    children: [],
  };

  if (!fs.existsSync(dirPath)) return missingDirectory(dirPath);

  const stat = fs.statSync(dirPath);
  if (!stat.isDirectory()) return missingDirectory(dirPath, '路径不是文件夹。');

  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (error) {
    if (error && error.code === 'ENOENT') return missingDirectory(dirPath);
    throw error;
  }

  entries.sort((a, b) => a.name.localeCompare(b.name));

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
        creator: getFileMetadata(fullPath).creator,
        createdAt: getFileMetadata(fullPath).createdAt,
        updatedAt: getFileMetadata(fullPath).updatedAt,
        size: getFileMetadata(fullPath).size,
      });
    }
  }

  return result;
}

function copyMarkdownTree(sourcePath, targetPath) {
  if (!fs.existsSync(sourcePath)) throw new Error(`源文件夹不存在：${sourcePath}`);
  if (!fs.statSync(sourcePath).isDirectory()) throw new Error(`源路径不是文件夹：${sourcePath}`);

  let copied = 0;
  const walk = (sourceDir, targetDir) => {
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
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


function mimeTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap = {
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

function getFileMetadata(filePath) {
  const stat = fs.statSync(filePath);
  return {
    creator: os.userInfo().username || 'local user',
    createdAt: stat.birthtime.toISOString(),
    updatedAt: stat.mtime.toISOString(),
    size: stat.size,
  };
}

function duplicateMarkdownFile(filePath) {
  if (!fs.existsSync(filePath)) throw new Error('文件不存在。');
  if (!fs.statSync(filePath).isFile()) throw new Error('路径不是文件。');
  const dir = path.dirname(filePath);
  const ext = path.extname(filePath);
  const baseName = path.basename(filePath, ext);
  let targetPath = path.join(dir, `${baseName} copy${ext}`);
  let index = 2;
  while (fs.existsSync(targetPath)) {
    targetPath = path.join(dir, `${baseName} copy ${index}${ext}`);
    index += 1;
  }
  fs.copyFileSync(filePath, targetPath);
  return targetPath;
}
function fixUtf8Mojibake(value) {
  try {
    return iconv.encode(value, 'gbk').toString('utf8');
  } catch {
    return value;
  }
}
function normalizeAssetPath(filePath) {
  const value = String(filePath || '').trim();
  if (!value) return value;
  try {
    const decoded = /%[0-9a-fA-F]{2}/.test(value) ? decodeURI(value) : value;
    return path.normalize(decoded.replace(/^([a-zA-Z]):(?![\\/])/, (_match, drive) => drive + ':\\'));
  } catch {
    return path.normalize(value.replace(/^([a-zA-Z]):(?![\\/])/, (_match, drive) => drive + ':\\'));
  }
}
function resolveReadableAssetPath(filePath) {
  const normalizedPath = normalizeAssetPath(filePath);
  if (fs.existsSync(normalizedPath)) return normalizedPath;
  const fixedPath = normalizeAssetPath(fixUtf8Mojibake(normalizedPath));
  return fixedPath !== normalizedPath && fs.existsSync(fixedPath) ? fixedPath : normalizedPath;
}
function readAssetDataUrl(filePath) {
  const normalizedPath = resolveReadableAssetPath(filePath);
  if (!fs.existsSync(normalizedPath)) throw new Error(`文件不存在：${normalizedPath}`);
  if (!fs.statSync(normalizedPath).isFile()) throw new Error(`路径不是文件：${normalizedPath}`);
  const data = fs.readFileSync(normalizedPath);
  return `data:${mimeTypeFor(normalizedPath)};base64,${data.toString('base64')}`;
}

function imageExtensionFromDataUrl(dataUrl, fileName) {
  const fileExt = fileName ? path.extname(fileName).toLowerCase() : '';
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'].includes(fileExt)) return fileExt;

  const mime = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/)?.[1].toLowerCase();
  const mimeMap = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/bmp': '.bmp',
    'image/svg+xml': '.svg',
  };
  return mimeMap[mime || ''] || '.png';
}

function saveImageAsset(folderPath, dataUrl, fileName) {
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

function safePdfFileName(fileName) {
  const baseName = String(fileName || 'document')
    .replace(/[\/:*?"<>|]/g, '_')
    .replace(/\.md$/i, '')
    .replace(/\.pdf$/i, '')
    .trim() || 'document';
  return baseName + '.pdf';
}

async function exportPdfFromHtml(html, defaultFileName) {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '\u5bfc\u51fa PDF',
    defaultPath: safePdfFileName(defaultFileName),
    filters: [{ name: 'PDF \u6587\u4ef6', extensions: ['pdf'] }],
  });
  if (result.canceled || !result.filePath) return { canceled: true };

  const pdfWindow = new BrowserWindow({
    ...appWindowOptions(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  try {
    const dataUrl = 'data:text/html;charset=utf-8;base64,' + Buffer.from(String(html || ''), 'utf8').toString('base64');
    await pdfWindow.loadURL(dataUrl);
    const pdfData = await pdfWindow.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
    fs.writeFileSync(result.filePath, pdfData);
    return { canceled: false, filePath: result.filePath };
  } finally {
    if (!pdfWindow.isDestroyed()) pdfWindow.close();
  }
}

function parsePrintPageRanges(value) {
  const ranges = [];
  for (const part of String(value || '').split(',')) {
    const text = part.trim();
    if (!text) continue;
    const match = text.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) continue;
    const from = Math.max(1, Number(match[1]));
    const to = Math.max(from, Number(match[2] || match[1]));
    ranges.push({ from, to });
  }
  return ranges;
}

function marginMmToMicrons(value) {
  return Math.round(Math.max(0, Number(value) || 0) * 1000);
}

function normalizePrintOptions(options) {
  const data = options && typeof options === 'object' ? options : {};
  const margins = data.margins && typeof data.margins === 'object' ? data.margins : null;
  const printOptions = {
    silent: false,
    printBackground: true,
    color: data.color !== 'grayscale',
    landscape: data.orientation === 'landscape',
    collate: Boolean(data.collate),
    copies: Math.max(1, Math.min(99, Number(data.copies) || 1)),
    pagesPerSheet: Math.max(1, Math.min(16, Number(data.pagesPerSheet) || 1)),
  };

  if (typeof data.deviceName === 'string' && data.deviceName.trim()) printOptions.deviceName = data.deviceName.trim();
  if (typeof data.paper === 'string' && data.paper.trim()) printOptions.pageSize = data.paper.trim();
  if (['simplex', 'shortEdge', 'longEdge'].includes(data.duplexMode)) printOptions.duplexMode = data.duplexMode;
  if (data.pageRanges) printOptions.pageRanges = parsePrintPageRanges(data.pageRanges);
  if (margins) {
    printOptions.margins = {
      marginType: 'custom',
      top: marginMmToMicrons(margins.top),
      bottom: marginMmToMicrons(margins.bottom),
      left: marginMmToMicrons(margins.left),
      right: marginMmToMicrons(margins.right),
    };
  }

  return printOptions;
}

async function printCurrentWebContents(webContents, options) {
  const printOptions = normalizePrintOptions(options);
  return await new Promise((resolve, reject) => {
    webContents.print(printOptions, (success, failureReason) => {
      if (success) {
        resolve({ canceled: false });
        return;
      }
      if (!failureReason || /cancel/i.test(failureReason)) {
        resolve({ canceled: true });
        return;
      }
      reject(new Error(failureReason));
    });
  });
}
function escapePreviewHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPrintPreviewHtml(html, title) {
  const encodedHtml = Buffer.from(String(html || ''), 'utf8').toString('base64');
  const safeTitle = escapePreviewHtml(title || '打印预览');
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style id="page-style"></style>
<style>
  :root {
    color-scheme: dark;
    --surface: #1a1b1e;
    --surface-alt: #25262b;
    --surface-input: rgba(26, 27, 30, .92);
    --border: #373a40;
    --text: #c1c2c5;
    --text-strong: #f8f9fa;
    --text-muted: #909296;
    --primary: #4c6ef5;
    --primary-hover: #4263eb;
    --page-width: 210mm;
    --page-min-height: 297mm;
    --preview-scale: .78;
    --preview-filter: none;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; }
  body { background: var(--surface); color: var(--text); font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 13px; }
  button, input, select { font: inherit; }
  button { border: 0; cursor: pointer; }
  select, input { width: 100%; height: 34px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-input); color: var(--text-strong); padding: 0 10px; outline: none; }
  select:focus, input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(76,110,245,.14); }
  input::placeholder { color: var(--text-muted); }
  input[type="checkbox"] { width: 15px; height: 15px; accent-color: var(--primary); }
  input[type="range"] { padding: 0; accent-color: var(--primary); }
  .shell { display: grid; grid-template-columns: minmax(0, 1fr) 320px; height: 100vh; min-width: 0; background: var(--surface); }
  .sidebar { height: 100vh; overflow-y: auto; border-left: 1px solid var(--border); background: var(--surface-alt); padding: 14px; }
  .titlebar { padding: 4px 2px 14px; border-bottom: 1px solid var(--border); margin-bottom: 12px; }
  .title { color: var(--text-strong); font-size: 16px; font-weight: 750; line-height: 1.3; }
  .subtitle { margin-top: 4px; color: var(--text-muted); font-size: 12px; line-height: 1.45; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
  .btn { height: 36px; border-radius: 10px; font-size: 13px; font-weight: 700; }
  .btn-primary { background: var(--primary); color: #fff; }
  .btn-primary:hover { background: var(--primary-hover); }
  .btn-ghost { border: 1px solid var(--border); background: transparent; color: var(--text); }
  .btn-ghost:hover { background: rgba(255,255,255,.06); color: var(--text-strong); }
  .section { margin-top: 10px; border: 1px solid var(--border); border-radius: 14px; background: rgba(26,27,30,.54); padding: 12px; }
  .section-title { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; color: var(--text-strong); font-size: 13px; font-weight: 750; }
  .section-title small { color: var(--text-muted); font-size: 11px; font-weight: 600; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
  .field { display: grid; gap: 6px; min-width: 0; color: var(--text-muted); font-size: 12px; font-weight: 650; }
  .field.full { grid-column: 1 / -1; }
  .inline-check { height: 34px; display: flex; align-items: center; gap: 8px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-input); padding: 0 10px; color: var(--text); }
  .help { margin-top: 8px; color: var(--text-muted); font-size: 12px; line-height: 1.5; }
  .status { min-height: 18px; margin-top: 8px; color: #91a7ff; font-size: 12px; }
  .preview { height: 100vh; min-width: 0; overflow: auto; padding: 28px; background: #1a1b1e; }
  .preview-inner { width: max-content; min-width: 100%; display: flex; justify-content: center; }
  .page-wrap { width: calc(var(--page-width) * var(--preview-scale)); min-height: calc(var(--page-min-height) * var(--preview-scale)); }
  .print-page { width: var(--page-width); min-height: var(--page-min-height); margin: 0; padding: 18mm; background: #fff; color: #111827; box-shadow: 0 16px 42px rgba(0,0,0,.35); transform: scale(var(--preview-scale)); transform-origin: top left; filter: var(--preview-filter); }
  .print-page img { max-width: 100%; }
  .print-page pre { white-space: pre-wrap; word-break: break-word; }
  .print-page h1, .print-page h2, .print-page h3 { color: #0f172a; }
  @media print {
    :root { color-scheme: light; }
    html, body { height: auto; overflow: visible; background: #fff; }
    .shell { display: block; height: auto; background: #fff; }
    .sidebar { display: none !important; }
    .preview { height: auto; overflow: visible; padding: 0; background: #fff; }
    .preview-inner { display: block; width: auto; min-width: 0; }
    .page-wrap { width: auto; min-height: 0; margin: 0; }
    .print-page { width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; transform: none; }
  }
</style>
</head>
<body>
  <div class="shell">
    <main class="preview" id="previewArea"><div class="preview-inner"><div class="page-wrap"><article class="print-page" id="documentBody"></article></div></div></main>
    <aside class="sidebar">
      <div class="titlebar">
        <div class="title">打印预览</div>
        <div class="subtitle">${safeTitle}</div>
        <div class="actions">
          <button class="btn btn-primary" type="button" id="printButton">打印</button>
          <button class="btn btn-ghost" type="button" id="closeButton">关闭</button>
        </div>
      </div>

      <section class="section">
        <div class="section-title"><span>打印机</span><small id="printerState">检测中</small></div>
        <div class="grid">
          <label class="field full">设备<select id="printerSelect"><option value="">系统默认打印机</option></select></label>
          <label class="field">份数<input id="copiesInput" type="number" min="1" max="99" value="1" /></label>
          <label class="field">页码范围<input id="pageRangesInput" placeholder="如 1-3,5" /></label>
          <label class="field full"><span class="inline-check"><input id="collateInput" type="checkbox" checked />逐份打印</span></label>
        </div>
      </section>

      <section class="section">
        <div class="section-title"><span>纸张和版式</span></div>
        <div class="grid">
          <label class="field">纸张<select id="paperSelect"><option value="A4" data-width="210mm" data-height="297mm">A4</option><option value="A3" data-width="297mm" data-height="420mm">A3</option><option value="Letter" data-width="216mm" data-height="279mm">Letter</option><option value="Legal" data-width="216mm" data-height="356mm">Legal</option></select></label>
          <label class="field">方向<select id="orientationSelect"><option value="portrait">纵向</option><option value="landscape">横向</option></select></label>
          <label class="field">颜色<select id="colorSelect"><option value="color">彩色</option><option value="grayscale">黑白/灰度</option></select></label>
        </div>
      </section>

      <section class="section">
        <div class="section-title"><span>双面打印</span></div>
        <label class="field full">模式<select id="duplexSelect"><option value="simplex">单面打印</option><option value="longEdge">双面打印 - 长边翻转</option><option value="shortEdge">双面打印 - 短边翻转</option></select></label>
        <div class="help">长边翻转适合纵向文档；短边翻转适合横向文档或上翻页。</div>
      </section>

      <section class="section">
        <div class="section-title"><span>页边距和预览</span></div>
        <div class="grid">
          <label class="field">上(mm)<input id="marginTopInput" type="number" min="0" max="50" value="18" /></label>
          <label class="field">下(mm)<input id="marginBottomInput" type="number" min="0" max="50" value="18" /></label>
          <label class="field">左(mm)<input id="marginLeftInput" type="number" min="0" max="50" value="18" /></label>
          <label class="field">右(mm)<input id="marginRightInput" type="number" min="0" max="50" value="18" /></label>
          <label class="field full">缩放<input id="scaleInput" type="range" min="40" max="115" value="78" /></label>
        </div>
        <div class="status" id="statusText"></div>
      </section>
    </aside>


  </div>
<script>
(() => {
  const encoded = '${encodedHtml}';
  const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
  const sourceHtml = new TextDecoder('utf-8').decode(bytes);
  const parsed = new DOMParser().parseFromString(sourceHtml, 'text/html');
  const $ = (id) => document.getElementById(id);
  const documentBody = $('documentBody');
  const pageStyle = document.getElementById('page-style');
  const controls = {
    printer: $('printerSelect'), paper: $('paperSelect'), orientation: $('orientationSelect'), pagesPerSheet: $('pagesPerSheetSelect'),
    color: $('colorSelect'), duplex: $('duplexSelect'), copies: $('copiesInput'), pageRanges: $('pageRangesInput'), collate: $('collateInput'),
    marginTop: $('marginTopInput'), marginBottom: $('marginBottomInput'), marginLeft: $('marginLeftInput'), marginRight: $('marginRightInput'), scale: $('scaleInput')
  };

  documentBody.innerHTML = parsed.body ? parsed.body.innerHTML : sourceHtml;
  documentBody.querySelectorAll('style, script, link').forEach(node => node.remove());

  function numberValue(input, fallback) { const value = Number(input.value); return Number.isFinite(value) ? value : fallback; }
  function currentMargins() { return { top: numberValue(controls.marginTop, 18), bottom: numberValue(controls.marginBottom, 18), left: numberValue(controls.marginLeft, 18), right: numberValue(controls.marginRight, 18) }; }
  function currentOptions() {
    return {
      deviceName: controls.printer.value,
      paper: controls.paper.value,
      orientation: controls.orientation.value,
      pagesPerSheet: Number(controls.pagesPerSheet.value),
      color: controls.color.value,
      duplexMode: controls.duplex.value,
      copies: numberValue(controls.copies, 1),
      pageRanges: controls.pageRanges.value,
      collate: controls.collate.checked,
      margins: currentMargins()
    };
  }
  function fitScaleForPreview(width) {
    const preview = $('previewArea');
    const available = Math.max(260, preview.clientWidth - 56);
    const scale = Math.min(1, Math.max(.42, available / width));
    return Math.round(scale * 100);
  }
  function applyPrintSettings({ fit = false } = {}) {
    const option = controls.paper.selectedOptions[0];
    const portrait = controls.orientation.value === 'portrait';
    const width = portrait ? option.dataset.width : option.dataset.height;
    const height = portrait ? option.dataset.height : option.dataset.width;
    const paper = controls.paper.value + ' ' + controls.orientation.value;
    const margins = currentMargins();
    document.documentElement.style.setProperty('--page-width', width);
    document.documentElement.style.setProperty('--page-min-height', height);
    if (fit) {
      const mm = Number(String(width).replace('mm', '')) || 210;
      controls.scale.value = String(fitScaleForPreview(mm * 3.7795275591));
    }
    document.documentElement.style.setProperty('--preview-scale', String(Number(controls.scale.value) / 100));
    document.documentElement.style.setProperty('--preview-filter', controls.color.value === 'grayscale' ? 'grayscale(1)' : 'none');
    pageStyle.textContent = '@page { size: ' + paper + '; margin: ' + margins.top + 'mm ' + margins.right + 'mm ' + margins.bottom + 'mm ' + margins.left + 'mm; } @media screen { .print-page { padding: ' + margins.top + 'mm ' + margins.right + 'mm ' + margins.bottom + 'mm ' + margins.left + 'mm; } }';
  }
  async function loadPrinters() {
    try {
      const printers = await window.electronAPI?.listPrinters?.();
      if (!Array.isArray(printers) || !printers.length) { $('printerState').textContent = '默认'; return; }
      for (const printer of printers) {
        const option = document.createElement('option');
        option.value = printer.name || '';
        option.textContent = (printer.displayName || printer.name || '未命名打印机') + (printer.isDefault ? '（默认）' : '');
        controls.printer.appendChild(option);
        if (printer.isDefault) controls.printer.value = printer.name || '';
      }
      $('printerState').textContent = printers.length + ' 台';
    } catch {
      $('printerState').textContent = '默认';
    }
  }
  async function printNow() {
    applyPrintSettings();
    $('statusText').textContent = '正在打开系统打印窗口...';
    try {
      const result = await window.electronAPI?.printCurrentWindow?.(currentOptions());
      $('statusText').textContent = result?.canceled ? '已取消打印。' : '打印任务已发送。';
    } catch (error) {
      $('statusText').textContent = error instanceof Error ? error.message : '打印失败。';
    }
  }
  Object.values(controls).forEach(input => input?.addEventListener?.('input', () => applyPrintSettings()));
  controls.paper.addEventListener('change', () => applyPrintSettings({ fit: true }));
  controls.orientation.addEventListener('change', () => applyPrintSettings({ fit: true }));
  window.addEventListener('resize', () => applyPrintSettings({ fit: true }));
  $('printButton').addEventListener('click', printNow);
  $('closeButton').addEventListener('click', () => window.close());
  loadPrinters();
  requestAnimationFrame(() => applyPrintSettings({ fit: true }));
})();
</script>
</body>
</html>`;
}
async function printHtmlFromHtml(html, title) {
  const printWindow = new BrowserWindow({
    ...appWindowOptions(),
    width: 1180,
    height: 820,
    minWidth: 920,
    minHeight: 640,
    backgroundColor: '#1a1b1e',
    show: false,
    title: String(title || '打印预览'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const previewHtml = buildPrintPreviewHtml(html, title);
  const dataUrl = 'data:text/html;charset=utf-8;base64,' + Buffer.from(previewHtml, 'utf8').toString('base64');
  await printWindow.loadURL(dataUrl);
  printWindow.show();
  printWindow.focus();
  return { canceled: false };
}
function saveFileAsset(folderPath, dataUrl, fileName) {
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

function readJsonFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function readTomlString(content, key) {
  const match = content.match(new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, 'm'));
  return match ? match[1] : '';
}

function readTomlInlineString(content, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = content.match(new RegExp(`${escaped}\\s*=\\s*"([^"]*)"`));
  return match ? match[1] : '';
}

function readEnvironmentValue(...keys) {
  for (const key of keys) {
    if (key && process.env[key]) return process.env[key];
  }
  return '';
}

function readTomlSection(content, sectionName) {
  const escaped = sectionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`^\\s*\\[${escaped}\\]\\s*$`, 'm').exec(content);
  if (!match) return '';
  const rest = content.slice(match.index + match[0].length);
  const nextSection = rest.search(/\r?\n\s*\[/);
  return nextSection >= 0 ? rest.slice(0, nextSection) : rest;
}

function codexConfigPath(homeDir) {
  return path.join(homeDir, '.codex', 'config.toml');
}

function claudeSettingsPath(homeDir) {
  return path.join(homeDir, '.claude', 'settings.json');
}

function resolveCodexConfig(homeDir) {
  const configPath = codexConfigPath(homeDir);
  if (!fs.existsSync(configPath)) throw new Error('未找到 Codex 配置。');

  const content = fs.readFileSync(configPath, 'utf-8');
  const model = readTomlString(content, 'model');
  const providerKey = readTomlString(content, 'model_provider') || 'openai';
  const section = readTomlSection(content, `model_providers.${providerKey}`);
  const providerName = readTomlString(section, 'name') || providerKey;
  const baseUrl = readTomlString(section, 'base_url') || (providerKey === 'openai' ? 'https://api.openai.com/v1' : '');
  const envKey = readTomlString(section, 'env_key') || 'OPENAI_API_KEY';
  const wireApi = readTomlString(section, 'wire_api') || 'chat';
  const apiVersion = readTomlInlineString(section, 'api-version');
  const auth = readJsonFile(path.join(homeDir, '.codex', 'auth.json')) || {};
  const apiKey = readEnvironmentValue(envKey, 'AZURE_OPENAI_API_KEY', 'OPENAI_API_KEY') || auth[envKey] || auth.AZURE_OPENAI_API_KEY || auth.OPENAI_API_KEY || '';
  const lowerProvider = `${providerKey} ${providerName}`.toLowerCase();
  const provider = lowerProvider.includes('anthropic') ? 'anthropic' : lowerProvider.includes('openai') && !lowerProvider.includes('azure') ? 'openai' : 'custom';

  return { provider, apiKey, baseUrl, model, authHeader: lowerProvider.includes('azure') ? 'api-key' : 'authorization', wireApi, queryParams: apiVersion ? { 'api-version': apiVersion } : undefined };
}

function resolveClaudeConfig(homeDir) {
  const filePath = claudeSettingsPath(homeDir);
  if (!fs.existsSync(filePath)) throw new Error('未找到 Claude Code 配置。');

  const data = readJsonFile(filePath);
  const env = data?.env || {};
  const model = data?.model || env.ANTHROPIC_MODEL || env.CLAUDE_MODEL || env.ANTHROPIC_SMALL_FAST_MODEL || '';
  const baseUrl = data?.baseUrl || env.ANTHROPIC_BASE_URL || env.CLAUDE_CODE_ANTHROPIC_BASE_URL || 'https://api.anthropic.com';
  const authToken = env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_AUTH_TOKEN || '';
  const apiKey = env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || '';
  const authHeader = authToken ? 'authorization' : 'x-api-key';

  if (!model && !baseUrl && !apiKey && !authToken) throw new Error('Claude Code 配置里没有可用的模型连接信息。');
  return { provider: 'anthropic', apiKey, authToken, baseUrl, model, authHeader, configPath: filePath };
}

function createAiModelPreset(id, source, label, configPath, resolver) {
  try {
    const config = resolver(os.homedir());
    return {
      id,
      source,
      label,
      description: config.model ? `已检测到 ${label} 配置：${config.model}` : `已检测到 ${label} 配置`,
      available: true,
      path: configPath,
      config: { ...config, source },
      hasApiKey: Boolean(config.apiKey || config.authToken),
    };
  } catch (error) {
    return {
      id,
      source,
      label,
      description: fs.existsSync(configPath) ? (error instanceof Error ? error.message : String(error)) : `未找到本地 ${label} 配置`,
      available: false,
      path: configPath,
      config: source === 'claude'
        ? { source, provider: 'anthropic', apiKey: '', authToken: '', baseUrl: '', model: '' }
        : { source, provider: 'custom', apiKey: '', baseUrl: '', model: '' },
      hasApiKey: false,
    };
  }
}

function listAiModelPresets() {
  const homeDir = os.homedir();
  return [
    createAiModelPreset('codex', 'codex', 'Codex', codexConfigPath(homeDir), resolveCodexConfig),
    createAiModelPreset('claude', 'claude', 'Claude Code', claudeSettingsPath(homeDir), resolveClaudeConfig),
  ];
}

function resolveAiConfig(config) {
  if (config?.source === 'codex') return resolveCodexConfig(os.homedir());
  if (config?.source === 'claude') return resolveClaudeConfig(os.homedir());
  return config || {};
}
function trimTrailingSlash(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function openAiCompatibleBaseUrl(config) {
  const fallback = config.provider === 'custom' ? '' : 'https://api.openai.com/v1';
  const rawBaseUrl = trimTrailingSlash(config.baseUrl || fallback);
  if (!rawBaseUrl) throw new Error('请先填写 API 接口地址。');
  return rawBaseUrl.replace(/\/chat\/completions$/i, '');
}

function anthropicBaseUrl(config) {
  const rawBaseUrl = trimTrailingSlash(config.baseUrl || 'https://api.anthropic.com');
  return rawBaseUrl.replace(/\/v1$/i, '');
}

async function readAiError(response) {
  try {
    const data = await response.json();
    return data.error?.message || data.message || response.statusText;
  } catch {
    return response.statusText;
  }
}

function queryString(params) {
  const entries = Object.entries(params || {}).filter(([, value]) => value !== undefined && value !== null && value !== '');
  if (!entries.length) return '';
  return '?' + new URLSearchParams(entries).toString();
}

function textFromMessages(messages) {
  return messages
    .map(message => `${message.role}: ${message.content}`)
    .join('\n\n');
}

function openAiHeaders(config) {
  const headers = { 'Content-Type': 'application/json' };
  if (config.authHeader === 'api-key') headers['api-key'] = config.apiKey;
  else headers.Authorization = `Bearer ${config.apiKey}`;
  return headers;
}

function readResponsesText(data) {
  if (typeof data.output_text === 'string') return data.output_text.trim();
  if (Array.isArray(data.output)) {
    return data.output
      .flatMap(item => Array.isArray(item.content) ? item.content : [])
      .map(part => part.text || part.content || '')
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

async function requestOpenAiResponses(config, messages, signal) {
  const baseUrl = trimTrailingSlash(config.baseUrl || 'https://api.openai.com/v1');
  const response = await fetch(`${baseUrl}/responses${queryString(config.queryParams)}`, {
    method: 'POST',
    headers: openAiHeaders(config),
    body: JSON.stringify({
      model: config.model,
      input: textFromMessages(messages),
    }),
    signal,
  });

  if (!response.ok) throw new Error(await readAiError(response));
  const data = await response.json();
  return readResponsesText(data);
}

async function requestOpenAiCompatible(config, messages, signal) {
  if (config.wireApi === 'responses') return requestOpenAiResponses(config, messages, signal);

  const baseUrl = openAiCompatibleBaseUrl(config);
  const response = await fetch(`${baseUrl}/chat/completions${queryString(config.queryParams)}`, {
    method: 'POST',
    headers: openAiHeaders(config),
    body: JSON.stringify({
      model: config.model,
      messages,
    }),
    signal,
  });

  if (!response.ok) throw new Error(await readAiError(response));
  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

function anthropicHeaders(config) {
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': 'Anthropic/JS',
    'X-Stainless-Retry-Count': '0',
    'anthropic-version': '2023-06-01',
  };
  if (config.authToken || config.authHeader === 'authorization') headers.Authorization = `Bearer ${config.authToken || config.apiKey}`;
  else headers['x-api-key'] = config.apiKey;
  return headers;
}

async function requestAnthropic(config, messages, signal) {
  const baseUrl = anthropicBaseUrl(config);
  const system = messages.find(message => message.role === 'system')?.content || '';
  const userMessages = messages.filter(message => message.role !== 'system');
  const response = await fetch(`${baseUrl}/v1/messages`, {
    method: 'POST',
    headers: anthropicHeaders(config),
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2048,
      system,
      messages: userMessages,
    }),
    signal,
  });

  if (!response.ok) throw new Error(await readAiError(response));
  const data = await response.json();
  return (data.content || [])
    .filter(part => part.type === 'text' && part.text)
    .map(part => part.text)
    .join('\n')
    .trim();
}
const activeAiRequests = new Map();

async function completeWithAi(request) {
  const rawConfig = request?.config || {};
  const messages = request?.messages || [];
  const requestId = typeof request?.requestId === 'string' ? request.requestId : '';
  const controller = new AbortController();
  if (requestId) activeAiRequests.set(requestId, controller);

  try {
    const config = resolveAiConfig(rawConfig);
    if (!(config.apiKey || config.authToken) || !String(config.apiKey || config.authToken).trim()) throw new Error('请先配置 API Key。');
    if (!config.model || !String(config.model).trim()) throw new Error('请先配置模型名称。');
    if (config.provider === 'anthropic') return requestAnthropic(config, messages, controller.signal);
    return requestOpenAiCompatible(config, messages, controller.signal);
  } finally {
    if (requestId) activeAiRequests.delete(requestId);
  }
}
function ensureParent(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function cloudSyncConfigPath() {
  return path.join(appDataDirectory(), 'cloud-sync.json');
}

function defaultCloudSyncConfig() {
  return {
    enabled: false,
    autoSync: false,
    provider: 'github',
    owner: '',
    repo: 'king-wiki-data',
    token: '',
    lastSyncAt: null,
    lastError: null,
  };
}

function sanitizeCloudSyncConfig(config) {
  const next = { ...defaultCloudSyncConfig(), ...(config || {}) };
  next.provider = next.provider === 'gitee' ? 'gitee' : 'github';
  next.repo = String(next.repo || 'king-wiki-data').trim() || 'king-wiki-data';
  next.owner = String(next.owner || '').trim();
  next.token = String(next.token || '').trim();
  next.enabled = Boolean(next.enabled);
  next.autoSync = Boolean(next.autoSync);
  return next;
}

function publicCloudSyncConfig(config = readCloudSyncConfig()) {
  const next = sanitizeCloudSyncConfig(config);
  return { ...next, token: '', hasToken: Boolean(next.token) };
}

function readCloudSyncConfig() {
  try {
    const filePath = cloudSyncConfigPath();
    if (!fs.existsSync(filePath)) return defaultCloudSyncConfig();
    return sanitizeCloudSyncConfig(JSON.parse(fs.readFileSync(filePath, 'utf-8')));
  } catch {
    return defaultCloudSyncConfig();
  }
}

function writeCloudSyncConfig(updates) {
  const previous = readCloudSyncConfig();
  const providerChanged = typeof updates?.provider === 'string' && updates.provider !== previous.provider;
  const token = typeof updates?.token === 'string' && updates.token.trim()
    ? updates.token.trim()
    : providerChanged
      ? ''
      : previous.token;
  const next = sanitizeCloudSyncConfig({ ...previous, ...(updates || {}), token });
  fs.mkdirSync(path.dirname(cloudSyncConfigPath()), { recursive: true });
  fs.writeFileSync(cloudSyncConfigPath(), JSON.stringify(next, null, 2), 'utf-8');
  return publicCloudSyncConfig(next);
}

function cloudSyncBaseDir() {
  const dir = path.join(appDataDirectory(), 'cloud-sync');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeRemoteName(config) {
  return `${config.provider}-${config.owner || 'me'}-${config.repo}`.replace(/[^a-zA-Z0-9._-]+/g, '-');
}

function cloudSyncRepoDir(config) {
  return path.join(cloudSyncBaseDir(), safeRemoteName(config));
}

function git(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trim();
}

async function cloudFetch(config, endpoint, options = {}) {
  const isGithub = config.provider === 'github';
  const baseUrl = isGithub ? 'https://api.github.com' : 'https://gitee.com/api/v5';
  const headers = isGithub
    ? { Accept: 'application/vnd.github+json', Authorization: `Bearer ${config.token}`, 'User-Agent': 'King-Wiki' }
    : { Accept: 'application/json' };
  let url = `${baseUrl}${endpoint}`;
  let body = options.body;
  if (!isGithub) {
    const separator = url.includes('?') ? '&' : '?';
    url += `${separator}access_token=${encodeURIComponent(config.token)}`;
    if (body && !(body instanceof URLSearchParams)) {
      body = new URLSearchParams(Object.entries(body).map(([key, value]) => [key, String(value)]));
    }
  } else if (body && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(url, { ...options, headers: { ...headers, ...(options.headers || {}) }, body });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(data?.message || data?.error || response.statusText);
  return data;
}

async function resolveCloudOwner(config) {
  if (config.owner) return config.owner;
  const data = await cloudFetch(config, config.provider === 'github' ? '/user' : '/user');
  return data.login || data.username || data.name;
}

function cloudRemoteUrl(config) {
  if (config.provider === 'github') return `https://x-access-token:${encodeURIComponent(config.token)}@github.com/${config.owner}/${config.repo}.git`;
  return `https://oauth2:${encodeURIComponent(config.token)}@gitee.com/${config.owner}/${config.repo}.git`;
}

async function ensureCloudRepo(config) {
  const next = sanitizeCloudSyncConfig(config);
  if (!next.token) throw new Error('\u8bf7\u5148\u586b\u5199\u4e91\u540c\u6b65 Token\u3002');
  next.owner = await resolveCloudOwner(next);
  const repoPath = next.provider === 'github' ? `/repos/${next.owner}/${next.repo}` : `/repos/${next.owner}/${next.repo}`;
  try {
    await cloudFetch(next, repoPath);
  } catch {
    if (next.provider === 'github') {
      await cloudFetch(next, '/user/repos', { method: 'POST', body: { name: next.repo, private: true, auto_init: false } });
    } else {
      await cloudFetch(next, '/user/repos', { method: 'POST', body: { name: next.repo, private: 'true' } });
    }
  }
  writeCloudSyncConfig(next);
  return next;
}

function ensureLocalCloudClone(config) {
  const repoDir = cloudSyncRepoDir(config);
  const remoteUrl = cloudRemoteUrl(config);
  if (!fs.existsSync(path.join(repoDir, '.git'))) {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(repoDir), { recursive: true });
    try {
      git(['clone', remoteUrl, repoDir], path.dirname(repoDir));
    } catch {
      fs.mkdirSync(repoDir, { recursive: true });
      git(['init'], repoDir);
      git(['remote', 'add', 'origin', remoteUrl], repoDir);
    }
  } else {
    git(['remote', 'set-url', 'origin', remoteUrl], repoDir);
  }
  git(['config', 'user.name', 'King Wiki'], repoDir);
  git(['config', 'user.email', 'king-wiki@local'], repoDir);
  return repoDir;
}

function copyDirectory(sourceDir, targetDir) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  if (!fs.existsSync(sourceDir)) return;
  fs.mkdirSync(targetDir, { recursive: true });
  copyDirectoryContents(sourceDir, targetDir);
}

async function exportCloudSnapshot(repoDir) {
  await migrateJsonDatabaseIfNeeded();
  const dbPath = databasePath();
  fs.rmSync(path.join(repoDir, 'king-wiki.sqlite.json'), { force: true });
  fs.rmSync(path.join(repoDir, 'king-wiki.sqlite'), { force: true });
  if (fs.existsSync(dbPath)) fs.copyFileSync(dbPath, path.join(repoDir, 'king-wiki.sqlite'));
  copyDirectory(workspaceRoot(), path.join(repoDir, 'md-workspaces'));
  fs.writeFileSync(path.join(repoDir, 'README.md'), '# king-wiki\n\nKing Wiki cloud sync repository.\n', 'utf-8');
}

async function importCloudSnapshot(repoDir) {
  const remoteSqliteDb = path.join(repoDir, 'king-wiki.sqlite');
  const remoteJsonDb = path.join(repoDir, 'king-wiki.sqlite.json');

  if (fs.existsSync(remoteSqliteDb)) {
    fs.mkdirSync(path.dirname(databasePath()), { recursive: true });
    fs.copyFileSync(remoteSqliteDb, databasePath());
  } else if (fs.existsSync(remoteJsonDb)) {
    const data = readJsonDatabase(remoteJsonDb);
    if (data) await writeSqlDatabase(data);
  }

  const remoteWorkspaces = path.join(repoDir, 'md-workspaces');
  if (fs.existsSync(remoteWorkspaces)) copyDirectory(remoteWorkspaces, workspaceRoot());
}

async function cloudSyncPush(options = {}) {
  let config = await ensureCloudRepo(readCloudSyncConfig());
  const repoDir = ensureLocalCloudClone(config);
  try { git(['pull', '--rebase', '--autostash', 'origin', 'main'], repoDir); } catch {}
  await exportCloudSnapshot(repoDir);
  git(['add', '.'], repoDir);
  let changed = true;
  try { git(['diff', '--cached', '--quiet'], repoDir); changed = false; } catch { changed = true; }
  if (changed) git(['commit', '-m', `sync ${new Date().toISOString()}`], repoDir);
  try { git(['branch', '-M', 'main'], repoDir); } catch {}
  git(['push', '-u', 'origin', 'main'], repoDir);
  const next = readCloudSyncConfig();
  writeCloudSyncConfig({ ...next, enabled: true, lastSyncAt: new Date().toISOString(), lastError: null });
  return { ok: true, action: 'push', path: repoDir, changed, manual: Boolean(options.manual) };
}

async function cloudSyncPull() {
  const config = await ensureCloudRepo(readCloudSyncConfig());
  const repoDir = ensureLocalCloudClone(config);
  try { git(['pull', '--rebase', '--autostash', 'origin', 'main'], repoDir); } catch {}
  await importCloudSnapshot(repoDir);
  writeCloudSyncConfig({ ...readCloudSyncConfig(), enabled: true, lastSyncAt: new Date().toISOString(), lastError: null });
  return { ok: true, action: 'pull', path: repoDir };
}

let cloudSyncTimer = null;
let cloudSyncRunning = false;
function scheduleCloudSync() {
  const config = readCloudSyncConfig();
  if (!config.enabled || !config.autoSync || !config.token) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(async () => {
    if (cloudSyncRunning) return;
    cloudSyncRunning = true;
    try {
      await cloudSyncPush({ manual: false });
    } catch (error) {
      writeCloudSyncConfig({ ...readCloudSyncConfig(), lastError: error instanceof Error ? error.message : String(error) });
    } finally {
      cloudSyncRunning = false;
    }
  }, 5000);
}
// IPC handlers
ipcMain.handle('load-database', () => readDatabase());
ipcMain.handle('save-database', async (_event, data) => {
  const result = await writeDatabase(data);
  scheduleCloudSync();
  return result;
});
ipcMain.handle('database-path', () => databasePath());
ipcMain.handle('cloud-sync-config', () => publicCloudSyncConfig());
ipcMain.handle('cloud-sync-save-config', (_event, data) => writeCloudSyncConfig(data));
ipcMain.handle('cloud-sync-push', () => cloudSyncPush({ manual: true }));
ipcMain.handle('cloud-sync-pull', () => cloudSyncPull());

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('get-pending-markdown-file', () => pendingMarkdownFilePath);
ipcMain.handle('clear-pending-markdown-file', (_event, filePath) => {
  if (!filePath || pendingMarkdownFilePath === filePath) pendingMarkdownFilePath = null;
  return true;
});

ipcMain.handle('workspace-root', () => {
  const root = workspaceRoot();
  ensureDefaultSupportAssets(root);
  return root;
});
ipcMain.handle('move-workspace-root', (_event, targetDir) => moveWorkspaceRoot(targetDir));
ipcMain.handle('list-ai-model-presets', () => listAiModelPresets());
ipcMain.handle('scan-folder', (_event, folderPath, workspaceId) => scanDirectory(folderPath, workspaceId));
function resolveDefaultMarkdownFilePath(filePath) {
  const normalizedPath = path.normalize(String(filePath || ''));
  if (fs.existsSync(normalizedPath)) return normalizedPath;

  const prefix = path.basename(normalizedPath).match(/^(\d{2})-/)?.[1];
  const defaultName = prefix ? DEFAULT_MARKDOWN_FILE_NAMES.get(prefix) : null;
  if (!defaultName) return normalizedPath;

  const siblingPath = path.join(path.dirname(normalizedPath), defaultName);
  if (fs.existsSync(siblingPath)) return siblingPath;

  const defaultRootPath = path.join(workspaceRoot(), defaultName);
  if (fs.existsSync(defaultRootPath)) return defaultRootPath;

  const legacyRootPath = path.join(appDataDirectory(), defaultName);
  return fs.existsSync(legacyRootPath) ? legacyRootPath : normalizedPath;
}
ipcMain.handle('read-file', (_event, filePath) => fs.readFileSync(resolveDefaultMarkdownFilePath(filePath), 'utf-8'));
ipcMain.handle('file-exists', (_event, filePath) => fs.existsSync(resolveDefaultMarkdownFilePath(filePath)));
ipcMain.handle('get-file-metadata', (_event, filePath) => getFileMetadata(resolveDefaultMarkdownFilePath(filePath)));
ipcMain.handle('read-asset-data-url', (_event, filePath) => readAssetDataUrl(filePath));
ipcMain.handle('save-image-asset', (_event, folderPath, dataUrl, fileName) => saveImageAsset(folderPath, dataUrl, fileName));
ipcMain.handle('save-file-asset', (_event, folderPath, dataUrl, fileName) => saveFileAsset(folderPath, dataUrl, fileName));
ipcMain.handle('export-pdf', (_event, html, defaultFileName) => exportPdfFromHtml(html, defaultFileName));
ipcMain.handle('print-html', (_event, html, title) => printHtmlFromHtml(html, title));
ipcMain.handle('list-printers', async (event) => event.sender.getPrintersAsync());
ipcMain.handle('print-current-window', (event, options) => printCurrentWebContents(event.sender, options));
ipcMain.handle('write-file', (_event, filePath, content) => {
  ensureParent(filePath);
  fs.writeFileSync(filePath, content, 'utf-8');
  return true;
});
ipcMain.handle('create-file', (_event, filePath, content = '') => {
  ensureParent(filePath);
  fs.writeFileSync(filePath, content, 'utf-8');
  return true;
});
ipcMain.handle('duplicate-file', (_event, filePath) => duplicateMarkdownFile(filePath));
ipcMain.handle('delete-file', (_event, filePath) => {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  return true;
});
ipcMain.handle('create-folder', (_event, folderPath) => {
  fs.mkdirSync(folderPath, { recursive: true });
  return true;
});
ipcMain.handle('delete-folder', (_event, folderPath) => {
  if (fs.existsSync(folderPath)) fs.rmSync(folderPath, { recursive: true, force: true });
  return true;
});
ipcMain.handle('rename-path', (_event, oldPath, newPath) => {
  if (!fs.existsSync(oldPath)) throw new Error(`路径不存在：${oldPath}`);
  if (fs.existsSync(newPath)) throw new Error(`目标已存在：${newPath}`);
  ensureParent(newPath);
  fs.renameSync(oldPath, newPath);
  return newPath;
});
ipcMain.handle('import-workspace', (_event, sourcePath, workspaceId) => {
  const targetPath = path.join(workspaceRoot(), workspaceId);
  if (!fs.existsSync(targetPath)) fs.mkdirSync(targetPath, { recursive: true });
  copyMarkdownTree(sourcePath, targetPath);
  return { path: targetPath, sourcePath };
});
ipcMain.handle('sync-workspace', (_event, sourcePath, targetPath) => {
  const copied = copyMarkdownTree(sourcePath, targetPath);
  return { copied, path: targetPath };
});

// AI text completion
ipcMain.handle('ai-complete', (_event, request) => completeWithAi(request));
ipcMain.handle('ai-cancel', (_event, requestId) => {
  const controller = activeAiRequests.get(requestId);
  if (!controller) return false;
  controller.abort();
  activeAiRequests.delete(requestId);
  return true;
});

// Open folder in system file explorer
ipcMain.handle('open-external', (_event, url) => {
  if (typeof url !== 'string' || !/^(https?:\/\/|mailto:|tel:)/i.test(url)) return false;
  shell.openExternal(url);
  return true;
});

ipcMain.handle('open-in-explorer', (_event, filePath) => {
  const { shell } = require('electron');
  shell.showItemInFolder(filePath);
  return true;
});

// Window control IPC handlers
ipcMain.handle('window-minimize', () => { if (mainWindow) mainWindow.minimize(); return true; });
ipcMain.handle('window-maximize', () => { if (mainWindow) { if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize(); } return mainWindow?.isMaximized() ?? false; });
ipcMain.handle('window-close', () => { if (mainWindow) mainWindow.close(); return true; });
ipcMain.handle('window-is-maximized', () => mainWindow?.isMaximized() ?? false);
ipcMain.handle('window-set-always-on-top', (_event, flag) => { if (mainWindow) mainWindow.setAlwaysOnTop(flag); return true; });
ipcMain.handle('window-is-always-on-top', () => mainWindow?.isAlwaysOnTop() ?? false);

// Sync app theme to the window background. Titlebar overlay is not enabled for this window.
ipcMain.handle('set-theme', (_event, theme) => {
  if (!mainWindow) return true;
  mainWindow.setBackgroundColor(theme === 'dark' ? '#1e1e2e' : '#ffffff');
  return true;
});

app.whenReady().then(async () => {
  // Register a custom protocol to serve local files to the renderer
  protocol.handle('local-file', (request) => {
    const filePath = decodeURIComponent(request.url.replace('local-file://', ''));
    try {
      return net.fetch('file:///' + filePath.replace(/\\/g, '/'));
    } catch {
      return new Response('文件不存在', { status: 404 });
    }
  });

  // In dev mode, start Vite dev server internally before opening window
  if (isDev()) {
    await startViteDevServer();
  }

  createWindow();
});

app.on('window-all-closed', () => {
  stopViteDevServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  stopViteDevServer();
});
