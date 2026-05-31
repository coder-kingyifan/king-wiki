import { AiModelPreset } from '../types';

type ElectronLocalConfigApi = {
  listAiModelPresets?: () => Promise<AiModelPreset[]>;
};

function electronApi(): ElectronLocalConfigApi | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { electronAPI?: ElectronLocalConfigApi }).electronAPI || null;
}

export async function listLocalAiModelPresets(): Promise<AiModelPreset[]> {
  const api = electronApi();
  if (!api) throw new Error('当前未检测到桌面端能力，无法读取用户目录配置');
  if (!api.listAiModelPresets) throw new Error('桌面端未加载配置读取接口，请完全退出并重新打开应用');
  return api.listAiModelPresets();
}
