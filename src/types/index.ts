export type WorkspaceMode = 'direct' | 'copy';

export interface WorkspaceFolder {
  id: string;
  path: string;
  sourcePath?: string;
  mode?: WorkspaceMode;
  isMissing?: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  folders: WorkspaceFolder[];
  createdAt: string;
  updatedAt: string;
}

export interface MDFile {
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
  size?: number;
}

export interface FileMetadata {
  creator: string;
  createdAt: string;
  updatedAt: string;
  size: number;
}

export interface FileVersion {
  id: string;
  filePath: string;
  content: string;
  label: string;
  createdAt: string;
}

export interface FolderNode {
  name: string;
  path: string;
  files: MDFile[];
  children: FolderNode[];
  isExpanded?: boolean;
  isMissing?: boolean;
  error?: string;
}

export type AiProvider = 'openai' | 'anthropic' | 'custom';
export type AiModelSource = 'manual' | 'codex' | 'claude';

export interface AiModelConfig {
  source?: AiModelSource;
  provider: AiProvider;
  apiKey: string;
  authToken?: string;
  baseUrl: string;
  model: string;
  authHeader?: 'x-api-key' | 'authorization' | 'api-key';
  wireApi?: 'chat' | 'responses';
  queryParams?: Record<string, string>;
}

export interface AiAgentConfig {
  id: string;
  name: string;
  prompt: string;
  useWebSearch?: boolean;
  published?: boolean;
  icon?: string;
}

export type AiWebSearchProvider = 'custom' | 'tavily';

export interface AiWebSearchConfig {
  enabled: boolean;
  provider?: AiWebSearchProvider;
  endpoint: string;
  apiKey?: string;
  maxResults?: number;
}

export interface AiModelPreset {
  id: string;
  source: Exclude<AiModelSource, 'manual'>;
  label: string;
  description: string;
  available: boolean;
  path?: string;
  config: AiModelConfig;
  hasApiKey: boolean;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  currentWorkspaceId: string | null;
  currentFilePath: string | null;
  workspaceMode: WorkspaceMode;
  aiModel: AiModelConfig;
  aiAgents: AiAgentConfig[];
  activeAiAgentId?: string;
  aiWebSearch: AiWebSearchConfig;
}


export interface GlobalReplaceOptions {
  query: string;
  replacement: string;
  wildcard: boolean;
  caseSensitive: boolean;
}

export interface GlobalReplaceResult {
  filesScanned: number;
  filesChanged: number;
  replacements: number;
}

export interface SavedImageAsset {
  filePath: string;
  markdownPath: string;
}

export type CloudSyncProvider = 'github' | 'gitee';

export interface CloudSyncConfig {
  enabled: boolean;
  autoSync: boolean;
  provider: CloudSyncProvider;
  owner: string;
  repo: string;
  token?: string;
  hasToken?: boolean;
  lastSyncAt?: string | null;
  lastError?: string | null;
}

export interface CloudSyncResult {
  ok: boolean;
  action: 'push' | 'pull';
  path: string;
  changed?: boolean;
}
