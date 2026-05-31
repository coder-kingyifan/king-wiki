import { CloudSyncConfig, CloudSyncResult } from '../types';

type ElectronCloudSyncApi = {
  getCloudSyncConfig?: () => Promise<CloudSyncConfig>;
  saveCloudSyncConfig?: (data: Partial<CloudSyncConfig>) => Promise<CloudSyncConfig>;
  cloudSyncPush?: () => Promise<CloudSyncResult>;
  cloudSyncPull?: () => Promise<CloudSyncResult>;
};

function electronApi(): ElectronCloudSyncApi | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { electronAPI?: ElectronCloudSyncApi }).electronAPI || null;
}

function requireApi(): Required<ElectronCloudSyncApi> {
  const api = electronApi();
  if (!api?.getCloudSyncConfig || !api.saveCloudSyncConfig || !api.cloudSyncPush || !api.cloudSyncPull) {
    throw new Error('云同步仅桌面版可用，请重启应用后再试。');
  }
  return api as Required<ElectronCloudSyncApi>;
}

export async function getCloudSyncConfig(): Promise<CloudSyncConfig> {
  return requireApi().getCloudSyncConfig();
}

export async function saveCloudSyncConfig(data: Partial<CloudSyncConfig>): Promise<CloudSyncConfig> {
  return requireApi().saveCloudSyncConfig(data);
}

export async function cloudSyncPush(): Promise<CloudSyncResult> {
  return requireApi().cloudSyncPush();
}

export async function cloudSyncPull(): Promise<CloudSyncResult> {
  return requireApi().cloudSyncPull();
}
