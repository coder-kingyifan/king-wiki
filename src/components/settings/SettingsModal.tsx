import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Brain,
  FileText,
  ListChecks,
  Newspaper,
  PenLine,
  Bot,
  CheckCircle2,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  FolderOpen,
  Github,
  Heart,
  Info,
  Loader2,
  RefreshCw,
  Settings,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import { db } from '../../services/database';
import { getWorkspaceRoot, moveWorkspaceRoot, selectFolder } from '../../services/filesystem';
import { listLocalAiModelPresets } from '../../services/localAiConfigs';
import { runAiTextAction, runWebSearch, testAiConnection } from '../../services/ai';
import { cloudSyncPull, cloudSyncPush, getCloudSyncConfig, saveCloudSyncConfig } from '../../services/cloudSync';
import { APP_ALIPAY_DONATE_IMAGE, APP_AUTHOR, APP_LICENSE, APP_NAME, APP_OFFICIAL_ACCOUNT_IMAGE, APP_OFFICIAL_ACCOUNT_NAME, APP_REPOSITORY_URL, APP_VERSION, APP_WECHAT_DONATE_IMAGE } from '../../constants/app';
import { WorkspaceMode, AiProvider, AiModelConfig, AiModelPreset, AiModelSource, AiAgentConfig, AiWebSearchConfig, CloudSyncConfig, CloudSyncProvider } from '../../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onCloudPulled?: () => void;
}

type SettingsTab = 'general' | 'model' | 'shortcuts' | 'cloud' | 'about';

const providerOptions: { value: AiProvider; label: string; description: string; defaultBaseUrl: string; defaultModel: string }[] = [
  { value: 'openai', label: 'OpenAI 兼容', description: 'OpenAI 或兼容 /chat/completions 的服务', defaultBaseUrl: 'https://api.openai.com/v1', defaultModel: '' },
  { value: 'anthropic', label: 'Anthropic', description: 'Claude /v1/messages 接口', defaultBaseUrl: 'https://api.anthropic.com', defaultModel: '' },
  { value: 'custom', label: '自定义', description: '手动填写第三方接口地址与模型', defaultBaseUrl: '', defaultModel: '' },
];

const tabs: { value: SettingsTab; label: string; icon: LucideIcon }[] = [
  { value: 'general', label: '通用', icon: Settings },
  { value: 'model', label: 'AI模型配置', icon: Bot },
  { value: 'shortcuts', label: 'AI快捷方式', icon: Sparkles },
  { value: 'cloud', label: 'Git同步', icon: Cloud },
  { value: 'about', label: '关于king-wiki', icon: Info },
];

const defaultCloudSync: CloudSyncConfig = {
  enabled: false,
  autoSync: false,
  provider: 'github',
  owner: '',
  repo: 'king-wiki-data',
  token: '',
  hasToken: false,
  lastSyncAt: null,
  lastError: null,
};
const cloudTokenGuides: Record<CloudSyncProvider, { url: string; linkLabel: string; steps: string[]; permissions: string[]; note: string }> = {
  github: {
    url: 'https://github.com/settings/tokens',
    linkLabel: '打开 GitHub Token 页面',
    steps: [
      '进入 GitHub 头像菜单 → Settings → Developer settings → Personal access tokens。',
      '推荐新建 Fine-grained token，并把 Repository access 限制到 king-wiki-data 仓库。',
      '如果希望应用自动创建私有仓库，可先手动创建仓库，或使用 classic token 勾选 repo 权限。',
      '生成后立即复制 Token，粘贴到上方输入框并保存配置。',
    ],
    permissions: ['Contents: Read and write', 'Metadata: Read-only', 'classic token: repo'],
    note: 'Fine-grained token 更安全；classic token 权限更大，仅在需要自动创建仓库时使用。',
  },
  gitee: {
    url: 'https://gitee.com/profile/personal_access_tokens',
    linkLabel: '打开 Gitee 私人令牌页面',
    steps: [
      '进入 Gitee 头像菜单 → 设置 → 安全设置 → 私人令牌。',
      '点击生成新令牌，填写用途说明和过期时间。',
      '勾选 user_info 与 projects 权限，用于读取当前用户、创建仓库和推送同步内容。',
      '提交后复制私人令牌，粘贴到上方输入框并保存配置。',
    ],
    permissions: ['user_info', 'projects'],
    note: 'Gitee 令牌只显示一次，请复制后妥善保存；后续遗失需要重新生成。',
  },
};


interface SupportCard {
  title: string;
  description: string;
  image: string;
  actionText: string;
}

const supportCards: SupportCard[] = [
  {
    title: '微信',
    description: '',
    image: APP_WECHAT_DONATE_IMAGE,
    actionText: '微信打赏 kingyifan',
  },
  {
    title: '支付宝',
    description: '',
    image: APP_ALIPAY_DONATE_IMAGE,
    actionText: '支付宝打赏 kingyifan',
  },
  {
    title: '联系我们',
    description: '',
    image: APP_OFFICIAL_ACCOUNT_IMAGE,
    actionText: `公众号：${APP_OFFICIAL_ACCOUNT_NAME}`,
  },
];
const defaultManualAi: AiModelConfig = {
  source: 'manual',
  provider: 'openai',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  model: '',
};

const defaultAgents: AiAgentConfig[] = [];

const defaultWebSearch: AiWebSearchConfig = { enabled: false, provider: 'tavily', endpoint: 'https://api.tavily.com/search', apiKey: '', maxResults: 8 };

const shortcutIconAliases: Record<string, string> = {
  sparkles: 'Sparkles',
  search: 'Search',
  news: 'Newspaper',
  contract: 'FileText',
  summary: 'Brain',
  polish: 'PenLine',
  todo: 'ListChecks',
  docs: 'BookOpen',
};

const preferredShortcutIconNames = ['Sparkles', 'Search', 'Newspaper', 'FileText', 'Brain', 'PenLine', 'ListChecks', 'BookOpen', 'MessageSquare', 'Languages', 'Clipboard', 'CalendarDays', 'Mail', 'Send', 'Lightbulb', 'Rocket', 'Target', 'ChartNoAxesColumn', 'FolderOpen', 'Settings'];
const shortcutIdeaSeeds = [
  '搜索当日重要新闻，按类别整理成 Markdown 文档',
  '根据会议记录整理结论、待办和风险',
  '把选中内容润色成专业文档表达',
  '生成合同模板，包含条款、风险提示和补充信息清单',
  '解释选中名词，给出通俗解释和使用场景',
  '翻译选中内容，保留 Markdown 结构和专业语气',
  '生成项目行动计划，包含目标、步骤、责任和时间节点',
  '搜索行业最新动态，总结趋势、机会和可跟进问题',
];
const shortcutIdeaPlaceholder = [
  '\u8f93\u5165\u4f60\u60f3\u8ba9 AI \u505a\u7684\u4e8b\uff0c\u7b80\u5355\u4e00\u53e5\u8bdd\u5c31\u884c\u3002',
  '',
  '\u53ef\u4ee5\u8fd9\u6837\u5199\uff1a',
  ...shortcutIdeaSeeds.map(item => '\u00b7 ' + item),
].join('\n');
const lucideIconModule = LucideIcons as unknown as Record<string, LucideIcon>;
const allShortcutIconOptions = Object.entries(lucideIconModule)
  .filter(([name, value]) => /^[A-Z]/.test(name) && !name.endsWith('Icon') && !['Icon', 'LucideIcon', 'DynamicIcon'].includes(name) && (typeof value === 'function' || typeof value === 'object'))
  .map(([name, icon]) => ({ value: name, label: name.replace(/([a-z0-9])([A-Z])/g, '$1 $2'), icon }))
  .sort((a, b) => {
    const ai = preferredShortcutIconNames.indexOf(a.value);
    const bi = preferredShortcutIconNames.indexOf(b.value);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    return a.label.localeCompare(b.label);
  });

function normalizeShortcutIconName(value?: string): string {
  if (!value) return 'Sparkles';
  return shortcutIconAliases[value] || value;
}

function getShortcutIconOption(value?: string) {
  const normalized = normalizeShortcutIconName(value);
  return allShortcutIconOptions.find(item => item.value === normalized) || allShortcutIconOptions[0];
}

function sourceConfig(source: AiModelSource, current: AiModelConfig): AiModelConfig {
  if (source === 'codex') return { ...current, source, provider: 'custom', apiKey: '', baseUrl: '', model: '' };
  if (source === 'claude') return { ...current, source, provider: 'anthropic', apiKey: '', baseUrl: '', model: '' };
  return { ...defaultManualAi, ...current, source };
}

function cloudMessageClass(type: 'success' | 'error' | 'info') {
  if (type === 'success') return 'bg-green-50 text-green-700 dark:bg-green-900/25 dark:text-green-300';
  if (type === 'error') return 'bg-red-50 text-red-700 dark:bg-red-900/25 dark:text-red-300';
  return 'bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300';
}

function AiSourceLogo({ source }: { source: AiModelSource }) {
  if (source === 'codex') {
    return (
      <div className="settings-source-logo" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}logos/codex.svg`} alt="" />
      </div>
    );
  }

  if (source === 'claude') {
    return (
      <div className="settings-source-logo" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}logos/claude.svg`} alt="" />
      </div>
    );
  }

  return (
    <div className="settings-source-logo settings-source-logo-manual" aria-hidden="true">
      <span>API</span>
    </div>
  );
}

export function SettingsModal({ open, onClose, onCloudPulled }: SettingsModalProps) {
  const [mode, setMode] = useState<WorkspaceMode>('direct');
  const [workspaceRoot, setWorkspaceRoot] = useState<string | null>(null);
  const [movingWorkspace, setMovingWorkspace] = useState(false);
  const [workspaceMoveMessage, setWorkspaceMoveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [ai, setAi] = useState<AiModelConfig>(defaultManualAi);
  const [aiAgents, setAiAgents] = useState<AiAgentConfig[]>(defaultAgents);
  const [activeAiAgentId, setActiveAiAgentId] = useState('');
  const [aiWebSearch, setAiWebSearch] = useState<AiWebSearchConfig>(defaultWebSearch);
  const [shortcutIconQuery, setShortcutIconQuery] = useState('');
  const [activeIconPickerAgentId, setActiveIconPickerAgentId] = useState<string | null>(null);
  const [shortcutPromptDrafts, setShortcutPromptDrafts] = useState<Record<string, string>>({});
  const [showApiKey, setShowApiKey] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [testingAi, setTestingAi] = useState(false);
  const [testingWebSearch, setTestingWebSearch] = useState(false);
  const [shortcutAiBusy, setShortcutAiBusy] = useState<string | null>(null);
  const [loadingPresets, setLoadingPresets] = useState(false);
  const [localPresets, setLocalPresets] = useState<AiModelPreset[]>([]);
  const [presetLoadError, setPresetLoadError] = useState<string | null>(null);
  const [aiTestMessage, setAiTestMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [cloudConfig, setCloudConfig] = useState<CloudSyncConfig>(defaultCloudSync);
  const [cloudToken, setCloudToken] = useState('');
  const [cloudBusy, setCloudBusy] = useState<'save' | 'push' | 'pull' | null>(null);
  const [cloudMessage, setCloudMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [previewSupportCard, setPreviewSupportCard] = useState<SupportCard | null>(null);

  const localStatus = useMemo(() => ({
    codex: localPresets.find(item => item.source === 'codex'),
    claude: localPresets.find(item => item.source === 'claude'),
  }), [localPresets]);

  const loadCloudConfig = async () => {
    try {
      setCloudConfig({ ...defaultCloudSync, ...(await getCloudSyncConfig()) });
    } catch (error) {
      setCloudMessage({ type: 'error', text: error instanceof Error ? error.message : '读取云同步配置失败。' });
    }
  };

  const updateCloudConfig = <K extends keyof CloudSyncConfig>(key: K, value: CloudSyncConfig[K]) => {
    setCloudConfig(prev => key === 'provider'
      ? { ...prev, [key]: value, hasToken: false }
      : { ...prev, [key]: value });
    if (key === 'provider') setCloudToken('');
    setCloudMessage(null);
  };

  const saveCloudConfig = async () => {
    setCloudBusy('save');
    setCloudMessage({ type: 'info', text: '正在保存云同步配置...' });
    try {
      const next = await saveCloudSyncConfig({ ...cloudConfig, token: cloudToken });
      setCloudConfig({ ...defaultCloudSync, ...next });
      setCloudToken('');
      setCloudMessage({ type: 'success', text: '云同步配置已保存。' });
    } catch (error) {
      setCloudMessage({ type: 'error', text: error instanceof Error ? error.message : '保存云同步配置失败。' });
    } finally {
      setCloudBusy(null);
    }
  };

  const runCloudPush = async () => {
    setCloudBusy('push');
    setCloudMessage({ type: 'info', text: '正在同步到云端...' });
    try {
      await saveCloudSyncConfig({ ...cloudConfig, token: cloudToken });
      await cloudSyncPush();
      setCloudToken('');
      await loadCloudConfig();
      setCloudMessage({ type: 'success', text: '已同步到云端。' });
    } catch (error) {
      setCloudMessage({ type: 'error', text: error instanceof Error ? error.message : '同步到云端失败。' });
    } finally {
      setCloudBusy(null);
    }
  };

  const runCloudPull = async () => {
    setCloudBusy('pull');
    setCloudMessage({ type: 'info', text: '正在从云端拉取...' });
    try {
      await saveCloudSyncConfig({ ...cloudConfig, token: cloudToken });
      await cloudSyncPull();
      setCloudToken('');
      await db.reloadFromStorage();
      onCloudPulled?.();
      await loadCloudConfig();
      setCloudMessage({ type: 'success', text: '已从云端拉取，本地索引已刷新。' });
    } catch (error) {
      setCloudMessage({ type: 'error', text: error instanceof Error ? error.message : '从云端拉取失败。' });
    } finally {
      setCloudBusy(null);
    }
  };

  const refreshLocalPresets = async () => {
    setLoadingPresets(true);
    setPresetLoadError(null);
    try {
      setLocalPresets(await listLocalAiModelPresets());
    } catch (error) {
      setLocalPresets([]);
      setPresetLoadError(error instanceof Error ? error.message : '检测本地模型配置失败。');
    } finally {
      setLoadingPresets(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (previewSupportCard) {
        setPreviewSupportCard(null);
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose, open, previewSupportCard]);
  useEffect(() => {
    if (!open) return;

    const settings = db.getSettings();
    const settingsAi = settings.aiModel || defaultManualAi;
    const nextAi = settingsAi.source && settingsAi.source !== 'manual'
      ? { ...settingsAi }
      : { ...defaultManualAi, ...settingsAi, source: 'manual' as AiModelSource };
    setMode(settings.workspaceMode || 'direct');
    setAi(nextAi);
    setAiAgents((settings.aiAgents || defaultAgents).map(agent => agent.prompt === '\u6839\u636e\u7528\u6237\u8981\u6c42\u751f\u6210 Markdown \u5185\u5bb9\u3002' ? { ...agent, prompt: '' } : agent));
    setActiveAiAgentId(settings.activeAiAgentId || settings.aiAgents?.[0]?.id || '');
    setAiWebSearch({ ...defaultWebSearch, ...(settings.aiWebSearch || {}) });
    setWorkspaceMoveMessage(null);
    setAiTestMessage(null);
    setCloudMessage(null);
    setCloudToken('');

    getWorkspaceRoot().then(setWorkspaceRoot).catch(() => setWorkspaceRoot(null));
    refreshLocalPresets();
    loadCloudConfig();
  }, [open]);

  if (!open) return null;

  const updateAi = <K extends keyof AiModelConfig>(key: K, value: AiModelConfig[K]) => {
    setAi(prev => ({ ...prev, [key]: value }));
    setAiTestMessage(null);
  };

  const selectAiSource = (source: AiModelSource) => {
    const preset = source === 'manual' ? null : localPresets.find(item => item.source === source && item.available);
    const next = preset ? { ...preset.config, source } : sourceConfig(source, ai);
    setAi(next);
    db.updateSettings({ aiModel: next });
    setAiTestMessage(null);
  };

  const applyProvider = (provider: AiProvider) => {
    const preset = providerOptions.find(item => item.value === provider);
    const next = {
      ...ai,
      source: 'manual' as AiModelSource,
      provider,
      baseUrl: preset?.defaultBaseUrl ?? ai.baseUrl,
      model: ai.model || preset?.defaultModel || '',
    };
    setAi(next);
    setAiTestMessage(null);
  };

  const updateAgent = <K extends keyof AiAgentConfig>(id: string, key: K, value: AiAgentConfig[K]) => {
    setAiAgents(prev => prev.map(agent => agent.id === id ? { ...agent, [key]: value } : agent));
  };



  const buildAgentPrompt = (description: string) => {
    const requirement = description.trim() || '根据用户输入生成高质量 Markdown 内容';
    return [
      '你是 king-wiki 的文档生成助手。请严格按照下面要求执行：',
      '',
      '## 任务目标',
      requirement,
      '',
      '## 输出要求',
      '1. 使用简体中文输出。',
      '2. 使用结构清晰的 Markdown 格式。',
      '3. 先给出摘要或结论，再展开细节。',
      '4. 内容要可直接写入文档，不要输出无关解释。',
      '5. 如果信息不足，请列出需要用户补充的问题。',
      '',
      '## 内容结构',
      '- 标题',
      '- 摘要',
      '- 关键要点',
      '- 详细内容',
      '- 后续行动或检查清单',
    ].join('\n');
  };

  const inferShortcutIcon = (description: string) => {
    if (/新闻|当日|动态|搜索/.test(description)) return 'Newspaper';
    if (/合同|模板|条款|文书/.test(description)) return 'FileText';
    if (/润色|改写|表达/.test(description)) return 'PenLine';
    if (/翻译|英文|中文/.test(description)) return 'Languages';
    if (/解释|名词|概念/.test(description)) return 'Brain';
    if (/行动|计划|待办|检查/.test(description)) return 'ListChecks';
    if (/邮件|通知|话术/.test(description)) return 'Mail';
    return 'Sparkles';
  };

  const inferShortcutName = (description: string) => {
    if (/新闻|当日/.test(description)) return '新闻整理';
    if (/合同/.test(description)) return '合同模板';
    if (/润色|改写/.test(description)) return '内容润色';
    if (/翻译/.test(description)) return '选中翻译';
    if (/解释|名词/.test(description)) return '名词解释';
    if (/行动|计划|待办/.test(description)) return '行动计划';
    return description.replace(/[，。,.].*$/, '').slice(0, 8) || '新快捷方式';
  };

  const polishShortcutDescription = (description: string) => {
    const raw = description.trim();
    if (!raw) return shortcutIdeaSeeds[Math.floor(Math.random() * shortcutIdeaSeeds.length)];
    if (/输出|Markdown|摘要|要点/.test(raw)) return raw;
    return raw + '，请输出结构清晰、可直接写入文档的 Markdown 内容';
  };

  const updateAgentPrompt = (agent: AiAgentConfig, value: string) => {
    const description = value.trim();
    setAiAgents(prev => prev.map(item => item.id === agent.id ? {
      ...item,
      prompt: value,
      name: description && (!item.name.trim() || item.name === '\u65b0\u5feb\u6377\u65b9\u5f0f') ? inferShortcutName(description) : item.name,
      icon: description && (!item.icon || item.icon === 'Sparkles') ? inferShortcutIcon(description) : item.icon,
      useWebSearch: description && /\u8054\u7f51|\u641c\u7d22|\u65b0\u95fb|\u6700\u65b0|\u8d44\u6599|\u7f51\u9875|\u884c\u60c5|\u653f\u7b56|\u6cd5\u89c4/.test(description) ? true : item.useWebSearch,
    } : item));
  };

  const applyAgentIdea = (agent: AiAgentConfig, description: string) => {
    const polished = polishShortcutDescription(description);
    const shouldUseWebSearch = /联网|搜索|新闻|最新|资料|网页|行情|政策|法规/.test(polished);
    setShortcutPromptDrafts(prev => ({ ...prev, [agent.id]: polished }));
    setAiAgents(prev => prev.map(item => item.id === agent.id ? {
      ...item,
      name: inferShortcutName(polished),
      icon: inferShortcutIcon(polished),
      prompt: buildAgentPrompt(polished),
      useWebSearch: shouldUseWebSearch || item.useWebSearch,
    } : item));
  };

  const polishAgentPrompt = async (agent: AiAgentConfig) => {
    if (shortcutAiBusy) return;
    setShortcutAiBusy(agent.id + ':polish');
    setAiTestMessage({ type: 'info', text: '\u6b63\u5728\u8ba9 AI \u6da6\u8272\u63d0\u793a\u8bcd...' });
    try {
      const source = (agent.prompt || shortcutPromptDrafts[agent.id] || agent.name).trim();
      const result = await runAiTextAction({
        action: 'custom-generate',
        text: source,
        context: [
          '\u8bf7\u628a\u4e0b\u9762\u7684 AI \u5feb\u6377\u65b9\u5f0f\u9700\u6c42\u6da6\u8272\u6210\u4e00\u4efd\u53ef\u76f4\u63a5\u6267\u884c\u7684\u7cfb\u7edf\u63d0\u793a\u8bcd\u3002',
          '\u8981\u6c42\uff1a\u7b80\u4f53\u4e2d\u6587\uff0c\u4fdd\u7559\u7528\u6237\u76ee\u6807\uff0c\u660e\u786e\u8f93\u51fa Markdown\uff0c\u4e0d\u8981\u89e3\u91ca\u4f60\u7684\u4fee\u6539\u8fc7\u7a0b\uff0c\u53ea\u8fd4\u56de\u6da6\u8272\u540e\u7684\u63d0\u793a\u8bcd\u3002',
          '',
          '\u539f\u59cb\u9700\u6c42\uff1a',
          source || '\u751f\u6210\u4e00\u6bb5\u53ef\u76f4\u63a5\u5199\u5165\u6587\u6863\u7684 Markdown \u5185\u5bb9',
        ].join('\n'),
        config: ai,
      });
      const polished = result.trim();
      if (!polished) throw new Error('AI \u6ca1\u6709\u8fd4\u56de\u6da6\u8272\u7ed3\u679c\u3002');
      const shouldUseWebSearch = /\u8054\u7f51|\u641c\u7d22|\u65b0\u95fb|\u6700\u65b0|\u8d44\u6599|\u7f51\u9875|\u884c\u60c5|\u653f\u7b56|\u6cd5\u89c4/.test(polished);
      setAiAgents(prev => prev.map(item => item.id === agent.id ? {
        ...item,
        name: inferShortcutName(polished),
        icon: inferShortcutIcon(polished),
        prompt: polished,
        useWebSearch: shouldUseWebSearch || item.useWebSearch,
      } : item));
      setAiTestMessage({ type: 'success', text: 'AI \u5df2\u6da6\u8272\u63d0\u793a\u8bcd\u3002' });
    } catch (error) {
      setAiTestMessage({ type: 'error', text: error instanceof Error ? error.message : '\u6da6\u8272\u63d0\u793a\u8bcd\u5931\u8d25\u3002' });
    } finally {
      setShortcutAiBusy(null);
    }
  };

  const generateRandomAgentIdea = async (agent: AiAgentConfig) => {
    if (shortcutAiBusy) return;
    setShortcutAiBusy(agent.id + ':idea');
    setAiTestMessage({ type: 'info', text: '\u6b63\u5728\u8ba9 AI \u8bbe\u8ba1\u4e00\u4e2a\u5b9e\u7528\u5feb\u6377\u65b9\u5f0f...' });
    try {
      const result = await runAiTextAction({
        action: 'custom-generate',
        text: '',
        context: [
          '\u4f60\u662f king-wiki \u7684 AI \u5feb\u6377\u65b9\u5f0f\u4ea7\u54c1\u7ecf\u7406\u3002\u8bf7\u8bbe\u8ba1\u4e00\u4e2a\u771f\u6b63\u6709\u7528\u3001\u9002\u5408\u4f5c\u4e3a\u5de5\u5177\u680f\u6309\u94ae\u7684 AI \u5feb\u6377\u65b9\u5f0f\u3002',
          '\u8fd9\u4e2a\u5de5\u5177\u652f\u6301\uff1a1) \u5927\u6a21\u578b\u751f\u6210 Markdown \u6587\u6863\uff1b2) \u53ef\u9009\u8054\u7f51\u641c\u7d22\uff0c\u5148\u7531 AI \u63d0\u70bc\u641c\u7d22\u8bcd\uff0c\u518d\u8054\u7f51\u641c\u7d22\uff0c\u6700\u540e\u7531 AI \u603b\u7ed3\u6210\u6587\u6863\u3002',
          '\u4f18\u5148\u9009\u62e9\u9ad8\u9891\u3001\u4e13\u4e1a\u3001\u6709\u660e\u786e\u4ea7\u51fa\u7684\u573a\u666f\uff0c\u4f8b\u5982\uff1a\u6bcf\u65e5\u65b0\u95fb\u901f\u62a5\u3001\u884c\u4e1a\u52a8\u6001\u8ffd\u8e2a\u3001\u653f\u7b56/\u6cd5\u89c4\u66f4\u65b0\u89e3\u8bfb\u3001\u7ade\u54c1\u8d44\u6599\u8c03\u7814\u3001\u4f1a\u8bae\u7eaa\u8981\u5230\u884c\u52a8\u9879\u3001\u5408\u540c/\u65b9\u6848/\u90ae\u4ef6\u6a21\u677f\u3001\u9009\u4e2d\u5185\u5bb9\u7ffb\u8bd1/\u6da6\u8272/\u89e3\u91ca\u3002',
          '\u4e0d\u8981\u751f\u6210\u201c\u751f\u6210 Markdown\u201d\u8fd9\u79cd\u7a7a\u6cdb\u80fd\u529b\uff0c\u8981\u50cf\u4e00\u4e2a\u771f\u5b9e\u53ef\u7528\u7684\u5de5\u5177\u3002',
          '\u8bf7\u53ea\u8fd4\u56de JSON\uff0c\u4e0d\u8981 Markdown \u4ee3\u7801\u5757\u3002\u683c\u5f0f\uff1a{"name":"4-8\u4e2a\u5b57\u7684\u5de5\u5177\u540d","description":"\u4e00\u53e5\u8bdd\u8bf4\u660e\u80fd\u505a\u4ec0\u4e48","prompt":"\u53ef\u76f4\u63a5\u6267\u884c\u7684\u8be6\u7ec6\u63d0\u793a\u8bcd","useWebSearch":true,"icon":"Newspaper"}',
          '\u5982\u679c\u9700\u8981\u6700\u65b0\u4fe1\u606f\u3001\u65b0\u95fb\u3001\u653f\u7b56\u3001\u884c\u60c5\u3001\u7ade\u54c1\u6216\u884c\u4e1a\u52a8\u6001\uff0cuseWebSearch \u5fc5\u987b\u4e3a true\u3002',
          '\u907f\u514d\u548c\u5f53\u524d\u5feb\u6377\u65b9\u5f0f\u91cd\u590d\uff1a' + (agent.prompt || agent.name),
        ].join('\n'),
        config: ai,
      });
      const fence = String.fromCharCode(96).repeat(3);
      const raw = result.trim().replace(new RegExp("^" + fence + "json\\s*", "i"), "").replace(new RegExp(fence + "$", "g"), "").trim();
      let idea: { name?: string; description?: string; prompt?: string; useWebSearch?: boolean; icon?: string };
      try {
        idea = JSON.parse(raw.includes('{') ? raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1) : raw);
      } catch {
        idea = { description: raw, prompt: buildAgentPrompt(raw), useWebSearch: /\u8054\u7f51|\u641c\u7d22|\u65b0\u95fb|\u6700\u65b0|\u653f\u7b56|\u884c\u60c5|\u7ade\u54c1|\u884c\u4e1a/.test(raw) };
      }
      const description = (idea.description || idea.name || '').trim();
      const prompt = (idea.prompt || buildAgentPrompt(description)).trim();
      if (!prompt) throw new Error('AI \u6ca1\u6709\u8fd4\u56de\u53ef\u7528\u65b9\u6848\u3002');
      setAiAgents(prev => prev.map(item => item.id === agent.id ? {
        ...item,
        name: (idea.name || inferShortcutName(description || prompt)).slice(0, 12),
        icon: getShortcutIconOption(idea.icon).value || inferShortcutIcon(description || prompt),
        prompt,
        useWebSearch: Boolean(idea.useWebSearch) || /\u8054\u7f51|\u641c\u7d22|\u65b0\u95fb|\u6700\u65b0|\u653f\u7b56|\u884c\u60c5|\u7ade\u54c1|\u884c\u4e1a/.test(prompt),
      } : item));
      setAiTestMessage({ type: 'success', text: 'AI \u5df2\u8bbe\u8ba1\u597d\u4e00\u4e2a\u53ef\u7528\u7684\u5feb\u6377\u65b9\u5f0f\u3002' });
    } catch (error) {
      setAiTestMessage({ type: 'error', text: error instanceof Error ? error.message : '\u751f\u6210\u60f3\u6cd5\u5931\u8d25\u3002' });
    } finally {
      setShortcutAiBusy(null);
    }
  };

  const addAgent = () => {
    const id = 'agent-' + Date.now();
    setAiAgents(prev => [...prev, { id, name: '', prompt: '', useWebSearch: false, published: false, icon: 'Sparkles' }]);
    setActiveAiAgentId(id);
  };

  const removeAgent = (id: string) => {
    setAiAgents(prev => {
      const next = prev.filter(agent => agent.id !== id);
      const nextActiveAgentId = activeAiAgentId === id ? next[0]?.id || '' : activeAiAgentId;
      if (activeAiAgentId === id) setActiveAiAgentId(nextActiveAgentId);
      if (activeIconPickerAgentId === id) setActiveIconPickerAgentId(null);
      setShortcutPromptDrafts(drafts => {
        const nextDrafts = { ...drafts };
        delete nextDrafts[id];
        return nextDrafts;
      });
      db.updateSettings({
        aiAgents: next,
        activeAiAgentId: next.some(agent => agent.id === nextActiveAgentId) ? nextActiveAgentId : next[0]?.id || '',
        aiWebSearch,
      });
      return next;
    });
  };

  const changeAgentIcon = (id: string, icon: string) => {
    setAiAgents(prev => {
      const next = prev.map(agent => agent.id === id ? { ...agent, icon } : agent);
      db.updateSettings({
        aiAgents: next,
        activeAiAgentId: next.some(agent => agent.id === activeAiAgentId) ? activeAiAgentId : next[0]?.id || '',
        aiWebSearch,
      });
      return next;
    });
    setActiveIconPickerAgentId(null);
  };

  const publishAgent = (id: string) => {
    const nextAgents = aiAgents.map(agent => agent.id === id ? { ...agent, published: !agent.published } : agent);
    const target = nextAgents.find(agent => agent.id === id);
    setAiAgents(nextAgents);
    db.updateSettings({
      aiAgents: nextAgents,
      activeAiAgentId: nextAgents.some(agent => agent.id === activeAiAgentId) ? activeAiAgentId : nextAgents[0]?.id || '',
      aiWebSearch,
    });
    setAiTestMessage({ type: 'success', text: target?.published ? '\u5df2\u53d1\u5e03\u5230\u7f16\u8f91\u5668\u9876\u90e8 AI \u5de5\u5177\u680f\uff0c\u968f\u65f6\u53ef\u70b9\u51fb\u4f7f\u7528\u3002' : '\u5df2\u4ece AI \u5de5\u5177\u680f\u79fb\u9664\u3002' });
  };

  const saveSettings = () => {
    const normalizedAgents = aiAgents;
    db.updateSettings({
      workspaceMode: mode,
      aiModel: { ...ai, source: ai.source || 'manual' },
      aiAgents: normalizedAgents,
      activeAiAgentId: normalizedAgents.some(agent => agent.id === activeAiAgentId) ? activeAiAgentId : normalizedAgents[0]?.id || '',
      aiWebSearch,
    });
    onClose();
  };

  const testConnection = async () => {
    setTestingAi(true);
    setAiTestMessage({ type: 'info', text: '正在测试连接...' });
    try {
      await testAiConnection(ai);
      setAiTestMessage({ type: 'success', text: '连接成功。' });
    } catch (error) {
      setAiTestMessage({ type: 'error', text: error instanceof Error ? error.message : '连接失败。' });
    } finally {
      setTestingAi(false);
    }
  };

  const testWebSearch = async () => {
    setTestingWebSearch(true);
    setAiTestMessage({ type: 'info', text: '正在测试联网搜索...' });
    try {
      const result = await runWebSearch('今天的重要新闻', { ...aiWebSearch, enabled: true });
      const preview = result.replace(/\s+/g, ' ').slice(0, 80);
      setAiTestMessage({ type: 'success', text: '联网搜索测试成功。' + (preview ? ' 示例：' + preview : '') });
    } catch (error) {
      setAiTestMessage({ type: 'error', text: error instanceof Error ? error.message : '联网搜索测试失败。' });
    } finally {
      setTestingWebSearch(false);
    }
  };
  const openRepositoryInBrowser = () => {
    const api = (window as any).electronAPI;
    if (api?.openExternal) {
      api.openExternal(APP_REPOSITORY_URL);
      return;
    }
    window.open(APP_REPOSITORY_URL, '_blank', 'noopener,noreferrer');
  };

  const changeWorkspaceRoot = async () => {
    setMovingWorkspace(true);
    setWorkspaceMoveMessage(null);
    try {
      const targetPath = await selectFolder();
      if (!targetPath) return;
      const result = await moveWorkspaceRoot(targetPath);
      setWorkspaceRoot(result.path);
      setWorkspaceMoveMessage({ type: 'success', text: `应用工作目录已移动到 ${result.path}` });
    } catch (error) {
      setWorkspaceMoveMessage({ type: 'error', text: error instanceof Error ? error.message : '移动应用工作目录失败。' });
    } finally {
      setMovingWorkspace(false);
    }
  };

  const shortcutIconSearch = shortcutIconQuery.trim().toLowerCase();
  const filteredShortcutIcons = shortcutIconSearch
    ? allShortcutIconOptions.filter(item => (item.value + ' ' + item.label).toLowerCase().includes(shortcutIconSearch)).slice(0, 160)
    : allShortcutIconOptions.slice(0, 48);

  const source = ai.source || 'manual';
  const visibleTabs = tabs;
  const visibleActiveTab = visibleTabs.some(tab => tab.value === activeTab) ? activeTab : 'model';
  const activeTabMeta = visibleTabs.find(tab => tab.value === visibleActiveTab) || visibleTabs[0];
  const ActiveIcon = activeTabMeta.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 py-6 backdrop-blur-md">
      <div className="relative flex h-[760px] max-h-[calc(100vh-3rem)] w-full max-w-7xl overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)] dark:border-white/10 dark:bg-surface-dark">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(circle_at_top_left,rgba(76,110,245,0.22),transparent_34%),linear-gradient(135deg,rgba(240,244,255,0.96),rgba(255,255,255,0)_72%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(92,124,250,0.22),transparent_36%),linear-gradient(135deg,rgba(54,79,199,0.18),rgba(26,27,30,0)_76%)]" />

        <aside className="relative z-10 hidden w-56 shrink-0 flex-col border-r border-slate-200/80 bg-white/65 p-4 backdrop-blur-xl dark:border-border-dark dark:bg-surface-dark-alt/60 md:flex">
          <div className="mb-6 flex items-center gap-3 px-2 pt-1">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-lg shadow-primary-600/25">
              <Settings size={21} />
            </div>
            <div className="min-w-0">
              <div className="text-lg font-bold tracking-tight text-slate-950 dark:text-text-dark">设置中心</div>
              <p className="text-xs text-text-light-secondary dark:text-text-dark-secondary">偏好、模型、同步与支持</p>
            </div>
          </div>

          <nav className="space-y-2">
            {visibleTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = visibleActiveTab === tab.value;
              return (
                <button
                  key={tab.value}
                  className={`settings-nav-item ${isActive ? 'settings-nav-item-active' : ''}`}
                  onClick={() => setActiveTab(tab.value)}
                >
                  <span className="settings-nav-icon"><Icon size={17} /></span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl border border-primary-100 bg-primary-50/70 p-4 text-xs leading-5 text-primary-800 dark:border-primary-900/50 dark:bg-primary-900/20 dark:text-primary-200">
            <div className="mb-1 font-semibold">安全提示</div>
            API Key 与同步 Token 只保存在本机，不会展示明文内容。
          </div>
        </aside>

        <main className="relative z-10 flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-start justify-between gap-4 px-6 py-6 md:px-10">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-100 text-primary-700 dark:bg-primary-900/35 dark:text-primary-200 md:hidden">
                  <Settings size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-950 dark:text-text-dark">
                    <ActiveIcon size={21} className="hidden text-primary-600 dark:text-primary-300 md:block" />
                    {activeTabMeta.label}
                  </div>
                  <p className="mt-1 text-sm text-text-light-secondary dark:text-text-dark-secondary">管理工作目录、模型来源、云端备份和版本支持。</p>
                </div>
              </div>
            </div>
            <button className="rounded-full p-2 text-text-light-secondary transition hover:bg-slate-100 hover:text-slate-900 dark:text-text-dark-secondary dark:hover:bg-white/10 dark:hover:text-white" onClick={onClose} aria-label="关闭设置">
              <X size={20} />
            </button>
          </div>

          <div className="shrink-0 px-5 md:hidden">
            <div className="settings-mobile-tabs">
              {visibleTabs.map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.value}
                    className={`settings-mobile-tab ${visibleActiveTab === tab.value ? 'settings-mobile-tab-active' : ''}`}
                    onClick={() => setActiveTab(tab.value)}
                  >
                    <Icon size={15} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3 md:px-7">
          {visibleActiveTab === 'general' && (
            <div className="space-y-4">
              <section className="settings-section-card">
                <div className="settings-section-title">
                  <FolderOpen size={17} />
                  <div>
                    <div>应用工作目录</div>
                    <p>本地数据库、导入副本和云同步缓存都会保存在这里。</p>
                  </div>
                </div>
                <div className="mt-4 rounded-xl bg-white px-3 py-2 text-xs text-text-light-secondary dark:bg-surface-dark dark:text-text-dark-secondary">
                  {workspaceRoot || '正在读取...'}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button className="btn-ghost" onClick={changeWorkspaceRoot} disabled={movingWorkspace}>
                    {movingWorkspace ? '移动中...' : '修改目录'}
                  </button>
                </div>
                {workspaceMoveMessage && (
                  <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${workspaceMoveMessage.type === 'success' ? 'bg-green-50 text-green-700 dark:bg-green-900/25 dark:text-green-300' : 'bg-red-50 text-red-700 dark:bg-red-900/25 dark:text-red-300'}`}>
                    {workspaceMoveMessage.text}
                  </div>
                )}
              </section>

              <section className="settings-section-card">
                <div className="settings-section-title">
                  <Copy size={17} />
                  <div>
                    <div>工作区文件模式</div>
                    <p>选择直接读取原目录，或导入一份副本再编辑。</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <label className={`settings-option ${mode === 'direct' ? 'settings-option-active' : ''}`}>
                    <input type="radio" className="settings-radio" checked={mode === 'direct'} onChange={() => setMode('direct')} />
                    <div>
                      <div className="font-semibold">直接读取</div>
                      <div className="mt-1 text-xs text-text-light-secondary dark:text-text-dark-secondary">保持原目录结构，适合已有 Markdown 项目。</div>
                    </div>
                  </label>
                  <label className={`settings-option ${mode === 'copy' ? 'settings-option-active' : ''}`}>
                    <input type="radio" className="settings-radio" checked={mode === 'copy'} onChange={() => setMode('copy')} />
                    <div>
                      <div className="font-semibold">导入副本</div>
                      <div className="mt-1 text-xs text-text-light-secondary dark:text-text-dark-secondary">把文件复制到应用工作目录，适合统一管理。</div>
                    </div>
                  </label>
                </div>
              </section>
            </div>
          )}

          {visibleActiveTab === 'model' && (
            <div className="space-y-4">
              <section className="settings-section-card">
                <div className="settings-section-title">
                  <Bot size={17} />
                  <div>
                    <div>模型来源</div>
                    <p>本地读取 Codex / Claude Code，或手动配置接口。</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <button className={`settings-option settings-source-card ${source === 'codex' ? 'settings-option-active' : ''}`} onClick={() => selectAiSource('codex')} disabled={!localStatus.codex?.available}>
                    <div className="settings-source-brand">
                      <AiSourceLogo source="codex" />
                      <div className="min-w-0">
                        <div className="settings-source-name">Codex</div>
                        <div className="settings-source-vendor">OpenAI</div>
                      </div>
                    </div>
                    <div className={`settings-source-status ${localStatus.codex?.available ? 'settings-source-status-ok' : ''}`}>{localStatus.codex?.available ? '可用' : '未检测到'}</div>
                    <div className="settings-source-desc">读取本机 Codex 配置，保持官方接口配置。</div>
                  </button>
                  <button className={`settings-option settings-source-card ${source === 'claude' ? 'settings-option-active' : ''}`} onClick={() => selectAiSource('claude')} disabled={!localStatus.claude?.available}>
                    <div className="settings-source-brand">
                      <AiSourceLogo source="claude" />
                      <div className="min-w-0">
                        <div className="settings-source-name">Claude Code</div>
                        <div className="settings-source-vendor">Anthropic</div>
                      </div>
                    </div>
                    <div className={`settings-source-status ${localStatus.claude?.available ? 'settings-source-status-ok' : ''}`}>{localStatus.claude?.available ? '可用' : '未检测到'}</div>
                    <div className="settings-source-desc">读取本机 Claude Code 配置，直接连接使用。</div>
                  </button>
                  <button className={`settings-option settings-source-card ${source === 'manual' ? 'settings-option-active' : ''}`} onClick={() => selectAiSource('manual')}>
                    <div className="settings-source-brand">
                      <AiSourceLogo source="manual" />
                      <div className="min-w-0">
                        <div className="settings-source-name">自行配置</div>
                        <div className="settings-source-vendor">Custom API</div>
                      </div>
                    </div>
                    <div className="settings-source-status settings-source-status-ok">手动</div>
                    <div className="settings-source-desc">填写服务地址、模型名称和密钥。</div>
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 text-xs text-text-light-secondary dark:text-text-dark-secondary">
                  <span>{loadingPresets ? '正在检测本地配置...' : '检测只显示是否可用，不展示本地配置内容。'}</span>
                  <button className="btn-ghost py-1 text-xs" onClick={refreshLocalPresets} disabled={loadingPresets}>
                    <RefreshCw size={13} className={loadingPresets ? 'animate-spin' : ''} />
                    重新检测
                  </button>
                </div>
                {presetLoadError && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-900/25 dark:text-red-300">{presetLoadError}</div>}
              </section>

              {source === 'manual' && (
                <section className="settings-section-card">
                  <div className="settings-section-title">
                    <Settings size={17} />
                    <div>
                      <div>手动模型配置</div>
                      <p>用于 AI 改写、翻译、续写和问答。</p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="settings-field">
                      <span>服务类型</span>
                      <select value={ai.provider} onChange={(event) => applyProvider(event.target.value as AiProvider)} className="input-base">
                        {providerOptions.map(provider => <option key={provider.value} value={provider.value}>{provider.label}</option>)}
                      </select>
                      <em>{providerOptions.find(item => item.value === ai.provider)?.description}</em>
                    </label>
                    <label className="settings-field">
                      <span>模型名称</span>
                      <input value={ai.model} onChange={(event) => updateAi('model', event.target.value)} placeholder="例如 gpt5.5 / sonnet-4.6" className="input-base" />
                    </label>
                    <label className="settings-field sm:col-span-2">
                      <span>接口地址</span>
                      <input value={ai.baseUrl} onChange={(event) => updateAi('baseUrl', event.target.value)} placeholder="例如 https://api.openai.com/v1" className="input-base" />
                    </label>
                    <label className="settings-field sm:col-span-2">
                      <span>API Key</span>
                      <div className="relative">
                        <input type={showApiKey ? 'text' : 'password'} value={ai.apiKey} onChange={(event) => updateAi('apiKey', event.target.value)} placeholder="sk-..." className="input-base pr-10" />
                        <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-text-light-secondary dark:text-text-dark-secondary" onClick={() => setShowApiKey(value => !value)}>
                          {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </label>
                  </div>
                </section>
              )}

              <section className="settings-section-card">
                <div className="flex flex-wrap items-center gap-2">
                  <button className="btn-primary" onClick={testConnection} disabled={testingAi}>
                    {testingAi ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                    测试连接
                  </button>
                  <span className="text-xs text-text-light-secondary dark:text-text-dark-secondary">测试成功只显示连接状态，不展示模型返回内容。</span>
                </div>
                {aiTestMessage && (
                  <div className={`mt-3 flex gap-2 rounded-lg px-3 py-2 text-xs ${cloudMessageClass(aiTestMessage.type)}`}>
                    {aiTestMessage.type === 'success' ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <AlertCircle size={14} className="mt-0.5 shrink-0" />}
                    <span>{aiTestMessage.text}</span>
                  </div>
                )}
              </section>

              <section className="settings-section-card web-search-panel">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="settings-section-title">
                    <ExternalLink size={17} />
                    <div>
                      <div>联网搜索</div>
                      <p>配置联网搜索服务。Tavily 推荐用于新闻整理、资料检索和 AI 总结。</p>
                    </div>
                  </div>
                  <button type="button" className="btn-primary" onClick={testWebSearch} disabled={testingWebSearch}>
                    {testingWebSearch ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                    测试搜索
                  </button>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <label className="settings-field">
                    <span>启用状态</span>
                    <button type="button" className={aiWebSearch.enabled ? 'web-search-toggle is-on' : 'web-search-toggle'} onClick={() => setAiWebSearch(prev => ({ ...prev, enabled: !prev.enabled }))}>
                      <CheckCircle2 size={16} />
                      {aiWebSearch.enabled ? '已启用联网搜索' : '未启用，点击开启'}
                    </button>
                  </label>
                  <label className="settings-field">
                    <span>搜索服务</span>
                    <select value={aiWebSearch.provider || 'tavily'} onChange={(event) => setAiWebSearch(prev => ({ ...prev, provider: event.target.value as AiWebSearchConfig['provider'], endpoint: event.target.value === 'tavily' ? 'https://api.tavily.com/search' : prev.endpoint }))} className="input-base">
                      <option value="tavily">Tavily Search（推荐）</option>
                      <option value="custom">自定义搜索 API</option>
                    </select>
                  </label>

                  {(aiWebSearch.provider || 'tavily') === 'custom' && (
                    <label className="settings-field md:col-span-2">
                      <span>搜索接口地址</span>
                      <input value={aiWebSearch.endpoint} onChange={(event) => setAiWebSearch(prev => ({ ...prev, endpoint: event.target.value }))} className="input-base" placeholder="https://api.example.com/search?q={query}" />
                      <em>可使用 {'{query}'} 占位符；没有占位符时自动追加 q 参数。</em>
                    </label>
                  )}

                  <label className="settings-field">
                    <span>{(aiWebSearch.provider || 'tavily') === 'tavily' ? 'Tavily API Key' : '搜索 API Key（可选）'}</span>
                    <input type="password" value={aiWebSearch.apiKey || ''} onChange={(event) => setAiWebSearch(prev => ({ ...prev, apiKey: event.target.value }))} className="input-base" placeholder={(aiWebSearch.provider || 'tavily') === 'tavily' ? 'tvly-...' : '如果需要鉴权，填这里'} />
                  </label>
                  <label className="settings-field">
                    <span>结果数量</span>
                    <input type="number" min={1} max={20} value={aiWebSearch.maxResults || 8} onChange={(event) => setAiWebSearch(prev => ({ ...prev, maxResults: Number(event.target.value) || 8 }))} className="input-base" />
                    <em>建议 5–10 条。</em>
                  </label>
                </div>
              </section>

            </div>
          )}

          {visibleActiveTab === 'shortcuts' && (
            <div className="space-y-5">
              <section className="settings-section-card ai-shortcuts-panel">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="settings-section-title">
                    <Sparkles size={17} />
                    <div>
                      <div>AI 快捷方式</div>
                      <p>把常用 AI 能力做成工具按钮。这里只配置快捷方式；模型和联网搜索在 AI 模型配置里管理。</p>
                    </div>
                  </div>
                  <button type="button" className="btn-primary" onClick={addAgent}>新增快捷方式</button>
                </div>

                <div className="mt-6 space-y-5">
                  {!aiAgents.length && (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-text-light-secondary dark:border-border-dark dark:bg-slate-900/30 dark:text-text-dark-secondary">
                      还没有快捷方式。点击右上角“新增快捷方式”创建自己的 AI 工具。
                    </div>
                  )}
                  {aiAgents.map(agent => {
                    const iconOption = getShortcutIconOption(agent.icon);
                    const Icon = iconOption.icon;
                    return (
                      <div key={agent.id} className="ai-shortcut-card ai-shortcut-card-wide">
                        <div className="ai-shortcut-compact-head">
                          <button type="button" className="ai-shortcut-card-icon" onClick={() => { setActiveIconPickerAgentId(agent.id); setShortcutIconQuery(''); }} title={'\u66f4\u6362\u5feb\u6377\u65b9\u5f0f\u56fe\u6807'} aria-label={'\u66f4\u6362\u5feb\u6377\u65b9\u5f0f\u56fe\u6807'}><Icon size={16} /></button>
                          <input value={agent.name} onChange={(event) => updateAgent(agent.id, 'name', event.target.value)} className="ai-shortcut-name-input" placeholder={'AI \u5feb\u6377\u540d\u79f0'} />
                        </div>

                        <div className="ai-shortcut-editor-box">
                          <textarea value={agent.prompt} onChange={(event) => updateAgentPrompt(agent, event.target.value)} className="ai-shortcut-main-input" placeholder={shortcutIdeaPlaceholder} />
                          <div className="ai-shortcut-floating-actions">
                            <button type="button" onClick={() => void polishAgentPrompt(agent)} disabled={Boolean(shortcutAiBusy)}>{shortcutAiBusy === agent.id + ':polish' ? '\u6da6\u8272\u4e2d' : '\u6da6\u8272\u63d0\u793a\u8bcd'}</button>
                            <button type="button" onClick={() => void generateRandomAgentIdea(agent)} disabled={Boolean(shortcutAiBusy)}>{shortcutAiBusy === agent.id + ':idea' ? '\u751f\u6210\u4e2d' : 'AI \u60f3\u4e00\u4e2a'}</button>
                          </div>
                        </div>

                        <div className="ai-shortcut-quiet-row">
                          <label className={agent.useWebSearch ? 'ai-shortcut-toggle is-on' : 'ai-shortcut-toggle'}>
                            <input type="checkbox" checked={Boolean(agent.useWebSearch)} onChange={(event) => updateAgent(agent.id, 'useWebSearch', event.target.checked)} />
                            <span>{'\u8054\u7f51\u540e\u603b\u7ed3'}</span>
                          </label>
                          <div className="ai-shortcut-actions">
                            <button type="button" className="ai-shortcut-test-link" onClick={async () => {
                              setTestingAi(true);
                              setAiTestMessage({ type: 'info', text: '\u6b63\u5728\u6d4b\u8bd5\u5feb\u6377\u65b9\u5f0f...' });
                              try {
                                if (agent.useWebSearch && (!aiWebSearch.enabled || !aiWebSearch.endpoint.trim())) throw new Error('\u8fd9\u4e2a\u5feb\u6377\u65b9\u5f0f\u5f00\u542f\u4e86\u8054\u7f51\uff0c\u8bf7\u5148\u5230 AI \u6a21\u578b\u914d\u7f6e\u91cc\u542f\u7528\u5e76\u586b\u5199\u641c\u7d22\u63a5\u53e3\u3002');
                                if (agent.useWebSearch) await runWebSearch(agent.name || 'AI shortcut test', aiWebSearch);
                                await testAiConnection(ai);
                                setAiTestMessage({ type: 'success', text: (agent.name || '\u8fd9\u4e2a\u5feb\u6377\u65b9\u5f0f') + ' \u6d4b\u8bd5\u901a\u8fc7\uff0c\u53ef\u4ee5\u53d1\u5e03\u3002' });
                              } catch (error) {
                                setAiTestMessage({ type: 'error', text: error instanceof Error ? error.message : '\u5feb\u6377\u65b9\u5f0f\u6d4b\u8bd5\u5931\u8d25\u3002' });
                              } finally {
                                setTestingAi(false);
                              }
                            }} disabled={testingAi}>{'\u6d4b\u8bd5\u8fde\u63a5'}</button>
                            <button type="button" className={agent.published ? 'ai-shortcut-publish is-published' : 'ai-shortcut-publish'} onClick={() => publishAgent(agent.id)}>
                              {agent.published ? '\u53d6\u6d88\u53d1\u5e03' : '\u53d1\u5e03\u5230\u5de5\u5177\u680f'}
                            </button>
                            <button type="button" className="ai-shortcut-delete-button" onClick={() => removeAgent(agent.id)}>{'\u5220\u9664'}</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {aiTestMessage && (
                <div className={'flex gap-2 rounded-2xl px-4 py-3 text-sm ' + cloudMessageClass(aiTestMessage.type)}>
                  {aiTestMessage.type === 'success' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
                  <span>{aiTestMessage.text}</span>
                </div>
              )}
            </div>
          )}

          {visibleActiveTab === 'about' && (
            <div className="space-y-4">
              <section className="settings-section-card">
                <div className="settings-section-title">
                  <Info size={17} />
                  <div>
                    <div>关于 {APP_NAME}</div>
                    <p>本地优先的 Markdown wiki 与编辑器，专注私有知识库整理。</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-border-dark dark:bg-surface-dark">
                    <div className="text-xs text-text-light-secondary dark:text-text-dark-secondary">当前版本</div>
                    <div className="mt-1 text-lg font-black text-slate-950 dark:text-text-dark">{APP_VERSION}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-border-dark dark:bg-surface-dark">
                    <div className="text-xs text-text-light-secondary dark:text-text-dark-secondary">作者</div>
                    <div className="mt-1 text-lg font-black text-slate-950 dark:text-text-dark">{APP_AUTHOR}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-border-dark dark:bg-surface-dark">
                    <div className="text-xs text-text-light-secondary dark:text-text-dark-secondary">开源协议</div>
                    <div className="mt-1 text-lg font-black text-slate-950 dark:text-text-dark">{APP_LICENSE}</div>
                  </div>
                </div>
              </section>

              <section className="settings-section-card">
                <div className="settings-section-title">
                  <Heart size={17} />
                  <div>
                    <div>支持作者</div>
                    <p>觉得好用？请kingyifan喝杯咖啡 ☕</p>
                  </div>
                </div>

                <div className="mt-4 grid items-stretch gap-4 md:grid-cols-3">
                  {supportCards.map(card => (
                    <div key={card.title} className="flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white/85 p-5 shadow-sm shadow-slate-950/5 dark:border-border-dark dark:bg-surface-dark">
                      <div className="text-center">
                        <div className="text-lg font-black leading-tight text-slate-950 dark:text-text-dark">{card.title}</div>
                        {card.description && (
                          <div className="mx-auto mt-2 max-w-[13rem] text-sm leading-5 text-text-light-secondary dark:text-text-dark-secondary">{card.description}</div>
                        )}
                      </div>
                      <button type="button" className="mx-auto mt-3 flex aspect-square w-full max-w-[220px] items-center justify-center rounded-3xl bg-slate-50 p-4 transition hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10" onClick={() => setPreviewSupportCard(card)} title={`放大查看${card.title}`}>
                        <img src={card.image} alt={card.title} className="h-full w-full rounded-2xl bg-white object-contain p-2 shadow-sm" />
                      </button>
                      <div className="mt-4">
                        <div className="rounded-full bg-primary-50 px-3 py-2 text-center text-xs font-bold text-primary-700 dark:bg-primary-900/25 dark:text-primary-200">{card.actionText}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="settings-section-card">
                <div className="settings-section-title">
                  <Github size={17} />
                  <div>
                    <div>开源项目</div>
                    <p>欢迎 Star、Fork 或提交 Issue，一起完善 King Wiki。</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button className="btn-primary" type="button" onClick={openRepositoryInBrowser}>
                    打开 GitHub 仓库
                    <ExternalLink size={14} />
                  </button>
                  <span className="text-xs text-text-light-secondary dark:text-text-dark-secondary">Copyright (c) 2026 By {APP_AUTHOR}</span>
                </div>
              </section>
            </div>
          )}
          {visibleActiveTab === 'cloud' && (
            <div className="space-y-4">
              <section className="settings-section-card">
                <div className="settings-section-title">
                  <Cloud size={17} />
                  <div>
                    <div>云同步</div>
                    <p>同步到 GitHub 或 Gitee 的 king-wiki 仓库；没有仓库时自动创建。</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="settings-field">
                    <span>同步平台</span>
                    <select value={cloudConfig.provider} onChange={(event) => updateCloudConfig('provider', event.target.value as CloudSyncProvider)} className="input-base">
                      <option value="github">GitHub</option>
                      <option value="gitee">Gitee</option>
                    </select>
                  </label>
                  <label className="settings-field">
                    <span>仓库名</span>
                    <input value={cloudConfig.repo} onChange={(event) => updateCloudConfig('repo', event.target.value)} placeholder="king-wiki-data" className="input-base" />
                  </label>
                  <label className="settings-field">
                    <span>用户名 / Owner</span>
                    <input value={cloudConfig.owner} onChange={(event) => updateCloudConfig('owner', event.target.value)} placeholder="留空则自动读取当前授权用户" className="input-base" />
                  </label>
                  <label className="settings-field">
                    <span>Token</span>
                    <input type="password" value={cloudToken} onChange={(event) => setCloudToken(event.target.value)} placeholder={cloudConfig.hasToken ? '已保存，留空表示不修改' : '请输入 GitHub/Gitee Token'} className="input-base" />
                    <em>Token 仅保存在本机，用于创建和访问私有 king-wiki 仓库。</em>
                  </label>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <label className={`settings-option ${cloudConfig.enabled ? 'settings-option-active' : ''}`}>
                    <input type="checkbox" className="settings-radio" checked={cloudConfig.enabled} onChange={(event) => updateCloudConfig('enabled', event.target.checked)} />
                    <div><div className="font-semibold">启用云同步</div><div className="mt-1 text-xs text-text-light-secondary dark:text-text-dark-secondary">本地仍可独立使用，可随时手动同步。</div></div>
                  </label>
                  <label className={`settings-option ${cloudConfig.autoSync ? 'settings-option-active' : ''}`}>
                    <input type="checkbox" className="settings-radio" checked={cloudConfig.autoSync} onChange={(event) => updateCloudConfig('autoSync', event.target.checked)} />
                    <div><div className="font-semibold">实时自动同步</div><div className="mt-1 text-xs text-text-light-secondary dark:text-text-dark-secondary">本地保存后约 5 秒自动推送到云端。</div></div>
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="btn-primary" onClick={saveCloudConfig} disabled={cloudBusy !== null}>{cloudBusy === 'save' ? '保存中...' : '保存配置'}</button>
                  <button className="btn-ghost" onClick={runCloudPush} disabled={cloudBusy !== null}>{cloudBusy === 'push' ? '同步中...' : '同步到云端'}</button>
                  <button className="btn-ghost" onClick={runCloudPull} disabled={cloudBusy !== null}>{cloudBusy === 'pull' ? '拉取中...' : '从云端拉取'}</button>
                </div>

                <div className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-text-light-secondary dark:bg-surface-dark dark:text-text-dark-secondary">
                  {cloudConfig.lastSyncAt ? `上次同步：${new Date(cloudConfig.lastSyncAt).toLocaleString()}` : '尚未同步'}
                  {cloudConfig.lastError ? `；最近错误：${cloudConfig.lastError}` : ''}
                </div>
                {cloudMessage && (
                  <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${cloudMessageClass(cloudMessage.type)}`}>
                    {cloudMessage.text}
                  </div>
                )}
              </section>
              <section className="settings-section-card">
                <div className="settings-section-title">
                  <CheckCircle2 size={17} />
                  <div>
                    <div>如何获取 Token</div>
                    <p>当前选择 {cloudConfig.provider === 'github' ? 'GitHub' : 'Gitee'}，Token 仅保存在本机，用于访问你的私有同步仓库。</p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs leading-6 text-text-light-secondary dark:border-border-dark dark:bg-surface-dark dark:text-text-dark-secondary">
                  <ol className="list-decimal space-y-1 pl-4">
                    {cloudTokenGuides[cloudConfig.provider].steps.map(step => <li key={step}>{step}</li>)}
                  </ol>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {cloudTokenGuides[cloudConfig.provider].permissions.map(permission => (
                      <span key={permission} className="rounded-full bg-white px-2.5 py-1 font-mono text-[11px] text-slate-700 shadow-sm dark:bg-slate-800 dark:text-slate-200">{permission}</span>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a className="font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-300" href={cloudTokenGuides[cloudConfig.provider].url} target="_blank" rel="noreferrer">
                      {cloudTokenGuides[cloudConfig.provider].linkLabel}
                    </a>
                    <span>{cloudTokenGuides[cloudConfig.provider].note}</span>
                  </div>
                  <div className="mt-2 text-[11px]">同步依赖本机 Git 命令；如果同步失败，请先确认命令行中可以执行 git --version。</div>
                </div>
              </section>
            </div>
          )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200/80 bg-white/80 px-5 py-4 backdrop-blur-xl dark:border-border-dark dark:bg-surface-dark/80 md:px-7">
            <span className="hidden text-xs text-text-light-secondary dark:text-text-dark-secondary sm:inline">修改后点击保存，当前窗口会立即关闭。</span>
            <div className="ml-auto flex items-center gap-2">
              <button className="btn-ghost" onClick={onClose}>取消</button>
              <button className="btn-primary" onClick={saveSettings}>保存设置</button>
            </div>
          </div>

          {previewSupportCard && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/70 p-6 backdrop-blur-sm" onClick={() => setPreviewSupportCard(null)}>
              <div className="w-full max-w-md rounded-[28px] border border-white/20 bg-white p-5 shadow-2xl dark:bg-surface-dark" onClick={(event) => event.stopPropagation()}>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-black text-slate-950 dark:text-text-dark">{previewSupportCard.title}</div>
                    <div className="mt-1 text-xs text-text-light-secondary dark:text-text-dark-secondary">{previewSupportCard.actionText}</div>
                  </div>
                  <button className="rounded-full p-2 text-text-light-secondary transition hover:bg-slate-100 hover:text-slate-900 dark:text-text-dark-secondary dark:hover:bg-white/10 dark:hover:text-white" onClick={() => setPreviewSupportCard(null)} aria-label="关闭预览">
                    <X size={20} />
                  </button>
                </div>
                <div className="rounded-3xl bg-slate-50 p-4 dark:bg-white/5">
                  <img src={previewSupportCard.image} alt={previewSupportCard.title} className="max-h-[70vh] w-full rounded-2xl bg-white object-contain p-2" />
                </div>
              </div>
            </div>
          )}

          {activeIconPickerAgentId && (
            <div className="settings-icon-picker-backdrop" onMouseDown={() => setActiveIconPickerAgentId(null)}>
              <div className="settings-icon-picker-modal settings-icon-picker-modal-compact" onMouseDown={(event) => event.stopPropagation()}>
                <div className="settings-icon-picker-grid settings-icon-picker-grid-compact">
                  {allShortcutIconOptions.slice(0, 120).map(option => {
                    const OptionIcon = option.icon;
                    return (
                      <button key={option.value} type="button" className="settings-icon-picker-item settings-icon-picker-item-compact" onClick={() => changeAgentIcon(activeIconPickerAgentId, option.value)} title={option.value} aria-label={option.value}>
                        <OptionIcon size={17} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
