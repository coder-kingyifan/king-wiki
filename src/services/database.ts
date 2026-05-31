import { Workspace, WorkspaceFolder, MDFile, AppSettings, AiModelConfig, FileVersion, AiAgentConfig, AiWebSearchConfig } from '../types';
import { generateId } from '../utils';

const WORKSPACES_KEY = 'kingwiki_workspaces';
const SETTINGS_KEY = 'kingwiki_settings';
const FILE_VERSIONS_KEY = 'kingwiki_file_versions';

type ElectronDatabaseApi = {
  loadDatabase?: () => Promise<PersistedDatabase>;
  saveDatabase?: (data: PersistedDatabase) => Promise<PersistedDatabase>;
};

interface PersistedDatabase {
  version: number;
  workspaces: Workspace[];
  settings: AppSettings | null;
  fileVersions: Record<string, FileVersion[]>;
  updatedAt?: string;
}

const defaultAiModel: AiModelConfig = {
  source: 'manual',
  provider: 'openai',
  apiKey: '',
  authToken: '',
  baseUrl: 'https://api.openai.com/v1',
  model: '',
};

const defaultAiAgents: AiAgentConfig[] = [];

const defaultAiWebSearch: AiWebSearchConfig = { enabled: false, provider: 'tavily', endpoint: 'https://api.tavily.com/search', apiKey: '', maxResults: 8 };

const defaultSettings: AppSettings = {
  theme: 'light',
  currentWorkspaceId: null,
  currentFilePath: null,
  workspaceMode: 'direct',
  aiModel: { ...defaultAiModel },
  aiAgents: defaultAiAgents,
  activeAiAgentId: '',
  aiWebSearch: { ...defaultAiWebSearch },
};

function electronDatabaseApi(): ElectronDatabaseApi | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { electronAPI?: ElectronDatabaseApi }).electronAPI || null;
}

function safeDate(value: string | undefined | null, fallback: string): string {
  if (!value) return fallback;
  return Number.isNaN(new Date(value).getTime()) ? fallback : value;
}

function normalizeAiAgents(value: unknown): AiAgentConfig[] {
  const items = Array.isArray(value) ? value : [];
  const normalized = items
    .filter(item => item && typeof item === 'object')
    .map((item: any) => ({
      id: String(item.id || generateId()),
      name: String(item.name || '自定义 Agent'),
      prompt: String(item.prompt || '根据用户要求生成 Markdown 内容。'),
      useWebSearch: Boolean(item.useWebSearch),
      published: Boolean(item.published),
      icon: String(item.icon || 'Sparkles'),
    }));
  return normalized;
}

function mergeSettings(settings?: Partial<AppSettings> | null): AppSettings {
  const aiModel = settings?.aiModel;
  const aiAgents = normalizeAiAgents(settings?.aiAgents);
  const activeAiAgentId = settings?.activeAiAgentId && aiAgents.some(agent => agent.id === settings.activeAiAgentId)
    ? settings.activeAiAgentId
    : aiAgents[0]?.id || '';

  return {
    ...defaultSettings,
    ...(settings || {}),
    aiAgents,
    activeAiAgentId,
    aiWebSearch: { ...defaultAiWebSearch, ...(settings?.aiWebSearch || {}), provider: settings?.aiWebSearch?.provider || (String(settings?.aiWebSearch?.endpoint || '').includes('tavily.com') ? 'tavily' : settings?.aiWebSearch?.endpoint ? 'custom' : 'tavily') },
    aiModel: aiModel?.source && aiModel.source !== 'manual'
      ? {
          source: aiModel.source,
          provider: aiModel.provider || 'custom',
          apiKey: aiModel.apiKey || '',
          authToken: aiModel.authToken || '',
          baseUrl: aiModel.baseUrl || '',
          model: aiModel.model || '',
          authHeader: aiModel.authHeader,
          wireApi: aiModel.wireApi,
          queryParams: aiModel.queryParams,
        }
      : {
          ...defaultAiModel,
          ...(aiModel || {}),
          source: 'manual',
        },
  };
}

function normalizeWorkspace(workspace: Workspace): Workspace {
  const now = new Date().toISOString();
  return {
    ...workspace,
    folders: Array.isArray(workspace.folders)
      ? workspace.folders.map(f => ({
          ...f,
          id: f.id || generateId(),
          mode: f.mode || 'direct',
          sourcePath: f.sourcePath || f.path,
          isMissing: Boolean(f.isMissing),
        }))
      : [],
    createdAt: safeDate(workspace.createdAt, now),
    updatedAt: safeDate(workspace.updatedAt, workspace.createdAt || now),
  };
}

/** Migrate old single-folder workspace format to new multi-folder format */
function migrateLegacyWorkspace(workspace: any): Workspace {
  if (Array.isArray(workspace.folders)) return normalizeWorkspace(workspace);

  // Old format: { id, name, path, sourcePath, mode, isMissing, ... }
  const folder: WorkspaceFolder = {
    id: workspace.id || generateId(),
    path: workspace.path || '',
    sourcePath: workspace.sourcePath || workspace.path,
    mode: workspace.mode || 'direct',
    isMissing: Boolean(workspace.isMissing),
  };

  return normalizeWorkspace({
    id: workspace.id,
    name: workspace.name || '未命名',
    folders: [folder],
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
  });
}

class DatabaseService {
  private workspaces: Map<string, Workspace> = new Map();
  private fileCache: Map<string, MDFile> = new Map();
  private fileVersions: Map<string, FileVersion[]> = new Map();
  private settings: AppSettings = mergeSettings();
  private initialized = false;
  private initializing: Promise<void> | null = null;

  constructor() {
    if (!electronDatabaseApi()) this.applyLocalStorageSnapshot();
  }

  initialize(): Promise<void> {
    if (this.initialized) return Promise.resolve();
    if (this.initializing) return this.initializing;

    this.initializing = this.loadFromDatabase()
      .catch(error => {
        console.error('Failed to initialize local database:', error);
      })
      .finally(() => {
        this.initialized = true;
        this.initializing = null;
        this.emitChange();
      });

    return this.initializing;
  }

  async reloadFromStorage(): Promise<void> {
    await this.loadFromDatabase();
    this.initialized = true;
    this.emitChange();
  }

  private async loadFromDatabase() {
    const api = electronDatabaseApi();
    if (!api?.loadDatabase || !api?.saveDatabase) {
      this.applyLocalStorageSnapshot();
      return;
    }

    const persisted = this.normalizePersistedDatabase(await api.loadDatabase());

    this.applySnapshot(persisted);
    await api.saveDatabase(this.snapshot());
  }

  private normalizePersistedDatabase(data?: Partial<PersistedDatabase> | null): PersistedDatabase {
    return {
      version: 1,
      workspaces: Array.isArray(data?.workspaces)
        ? data.workspaces.map(ws => migrateLegacyWorkspace(ws))
        : [],
      settings: data?.settings ? mergeSettings(data.settings) : null,
      fileVersions: this.normalizeFileVersions(data?.fileVersions),
      updatedAt: data?.updatedAt,
    };
  }

  private normalizeFileVersions(data?: Record<string, FileVersion[]> | null): Record<string, FileVersion[]> {
    if (!data || typeof data !== 'object') return {};

    return Object.fromEntries(
      Object.entries(data).map(([filePath, versions]) => {
        const normalized = Array.isArray(versions)
          ? versions
              .filter(version => version && typeof version.content === 'string')
              .map(version => ({
                id: version.id || generateId(),
                filePath: version.filePath || filePath,
                content: version.content,
                label: version.label || '保存版本',
                createdAt: safeDate(version.createdAt, new Date().toISOString()),
              }))
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .slice(0, 50)
          : [];
        return [filePath, normalized];
      }).filter(([, versions]) => versions.length > 0)
    );
  }

  private readLocalStorageSnapshot(): PersistedDatabase | null {
    try {
      if (typeof localStorage === 'undefined') return null;

      const wsData = localStorage.getItem(WORKSPACES_KEY);
      const settingsData = localStorage.getItem(SETTINGS_KEY);
      const versionsData = localStorage.getItem(FILE_VERSIONS_KEY);

      if (!wsData && !settingsData && !versionsData) return null;

      return this.normalizePersistedDatabase({
        version: 1,
        workspaces: wsData ? JSON.parse(wsData) as Workspace[] : [],
        settings: settingsData ? JSON.parse(settingsData) as AppSettings : null,
        fileVersions: versionsData ? JSON.parse(versionsData) as Record<string, FileVersion[]> : {},
      });
    } catch {
      return null;
    }
  }

  private applyLocalStorageSnapshot() {
    const snapshot = this.readLocalStorageSnapshot();
    if (snapshot) this.applySnapshot(snapshot);
  }

  private clearLocalStorageSnapshot() {
    try {
      localStorage.removeItem(WORKSPACES_KEY);
      localStorage.removeItem(SETTINGS_KEY);
      localStorage.removeItem(FILE_VERSIONS_KEY);
    } catch {
      // Ignore cleanup errors; the local database is already saved.
    }
  }

  private isEmptySnapshot(data: PersistedDatabase): boolean {
    return data.workspaces.length === 0 && !data.settings && Object.keys(data.fileVersions).length === 0;
  }

  private snapshot(): PersistedDatabase {
    return {
      version: 1,
      workspaces: Array.from(this.workspaces.values()).map(normalizeWorkspace),
      settings: mergeSettings(this.settings),
      fileVersions: Object.fromEntries(this.fileVersions),
      updatedAt: new Date().toISOString(),
    };
  }

  private applySnapshot(data: PersistedDatabase) {
    this.workspaces.clear();
    data.workspaces.forEach(ws => this.workspaces.set(ws.id, normalizeWorkspace(ws)));
    this.fileVersions.clear();
    Object.entries(data.fileVersions).forEach(([filePath, items]) => this.fileVersions.set(filePath, items));
    this.settings = mergeSettings(data.settings);
  }

  private saveToLocalStorage() {
    localStorage.setItem(WORKSPACES_KEY, JSON.stringify(Array.from(this.workspaces.values())));
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    localStorage.setItem(FILE_VERSIONS_KEY, JSON.stringify(Object.fromEntries(this.fileVersions)));
  }

  private saveToDatabase() {
    const api = electronDatabaseApi();
    if (!api?.saveDatabase) return;

    api.saveDatabase(this.snapshot()).catch(error => {
      console.error('Failed to save local database:', error);
    });
  }

  private emitChange() {
    window.dispatchEvent(new Event('kingwiki-storage-change'));
  }

  private saveToStorage() {
    if (electronDatabaseApi()?.saveDatabase) this.saveToDatabase();
    else this.saveToLocalStorage();
    this.emitChange();
  }

  // 鈹€鈹€ Workspace operations 鈹€鈹€

  getWorkspaces(): Workspace[] {
    return Array.from(this.workspaces.values());
  }

  getWorkspace(id: string): Workspace | null {
    return this.workspaces.get(id) || null;
  }

  addWorkspace(name: string, folders: WorkspaceFolder[]): Workspace {
    const now = new Date().toISOString();
    const workspace: Workspace = {
      id: generateId(),
      name,
      folders,
      createdAt: now,
      updatedAt: now,
    };
    this.workspaces = new Map([[workspace.id, normalizeWorkspace(workspace)], ...this.workspaces.entries()]);
    this.saveToStorage();
    return workspace;
  }

  updateWorkspaceName(id: string, name: string): Workspace | null {
    const ws = this.workspaces.get(id);
    if (!ws) return null;
    ws.name = name;
    ws.updatedAt = new Date().toISOString();
    this.workspaces.set(id, normalizeWorkspace(ws));
    this.saveToStorage();
    return ws;
  }

  deleteWorkspace(id: string): boolean {
    this.workspaces.delete(id);
    if (this.settings.currentWorkspaceId === id) {
      this.settings.currentWorkspaceId = null;
      this.settings.currentFilePath = null;
    }
    this.saveToStorage();
    return true;
  }

  addFolderToWorkspace(workspaceId: string, folder: WorkspaceFolder): Workspace | null {
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;
    ws.folders.push({ ...folder, id: folder.id || generateId() });
    ws.updatedAt = new Date().toISOString();
    this.workspaces.set(workspaceId, normalizeWorkspace(ws));
    this.saveToStorage();
    return ws;
  }

  removeFolderFromWorkspace(workspaceId: string, folderId: string): Workspace | null {
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;
    ws.folders = ws.folders.filter(f => f.id !== folderId);
    ws.updatedAt = new Date().toISOString();
    this.workspaces.set(workspaceId, normalizeWorkspace(ws));
    this.saveToStorage();
    return ws;
  }

  updateFolderInWorkspace(workspaceId: string, folderId: string, updates: Partial<WorkspaceFolder>): Workspace | null {
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;
    const folder = ws.folders.find(f => f.id === folderId);
    if (!folder) return null;
    Object.assign(folder, updates);
    ws.updatedAt = new Date().toISOString();
    this.workspaces.set(workspaceId, normalizeWorkspace(ws));
    this.saveToStorage();
    return ws;
  }

  setFolderMissing(workspaceId: string, folderId: string, isMissing: boolean): Workspace | null {
    return this.updateFolderInWorkspace(workspaceId, folderId, { isMissing });
  }

  // 鈹€鈹€ Settings 鈹€鈹€

  getSettings(): AppSettings {
    return this.settings;
  }

  updateSettings(updates: Partial<AppSettings>): AppSettings {
    this.settings = mergeSettings({ ...this.settings, ...updates });
    this.saveToStorage();
    return this.settings;
  }

  // 鈹€鈹€ File cache 鈹€鈹€

  cacheFile(file: MDFile) {
    this.fileCache.set(file.path, file);
  }

  getCachedFile(path: string): MDFile | null {
    return this.fileCache.get(path) || null;
  }

  // 鈹€鈹€ File versions 鈹€鈹€

  getFileVersions(filePath: string): FileVersion[] {
    return [...(this.fileVersions.get(filePath) || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  addFileVersion(filePath: string, content: string, label = '保存版本'): FileVersion | null {
    const existing = this.getFileVersions(filePath);
    if (existing[0]?.content === content) return null;

    const version: FileVersion = {
      id: generateId(),
      filePath,
      content,
      label,
      createdAt: new Date().toISOString(),
    };

    this.fileVersions.set(filePath, [version, ...existing].slice(0, 50));
    this.saveToStorage();
    return version;
  }

  moveFileVersions(oldPath: string, newPath: string) {
    const versions = this.fileVersions.get(oldPath);
    if (!versions) return;
    this.fileVersions.delete(oldPath);
    this.fileVersions.set(newPath, versions.map(version => ({ ...version, filePath: newPath })));
    this.saveToStorage();
  }

  deleteFileVersions(filePath: string) {
    if (!this.fileVersions.delete(filePath)) return;
    this.saveToStorage();
  }
}

export const db = new DatabaseService();



