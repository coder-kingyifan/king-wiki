import { AiModelConfig, AiWebSearchConfig } from '../types';

type AiAction =
  | 'proofread'
  | 'proofread-review'
  | 'translate'
  | 'continue'
  | 'ask'
  | 'contract-template'
  | 'summary'
  | 'outline'
  | 'mindmap'
  | 'todo'
  | 'rewrite-polish'
  | 'explain'
  | 'explain-term'
  | 'custom-generate';

interface AiTextActionInput {
  action: AiAction;
  text: string;
  context?: string;
  targetLanguage?: string;
  config: AiModelConfig;
  signal?: AbortSignal;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function trimTrailingSlash(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function openAiCompatibleBaseUrl(config: AiModelConfig): string {
  const fallback = config.provider === 'custom' ? '' : 'https://api.openai.com/v1';
  const rawBaseUrl = trimTrailingSlash(config.baseUrl || fallback);
  if (!rawBaseUrl) throw new Error('请先填写 API 接口地址。');
  return rawBaseUrl.replace(/\/chat\/completions$/i, '');
}

function anthropicBaseUrl(config: AiModelConfig): string {
  const rawBaseUrl = trimTrailingSlash(config.baseUrl || 'https://api.anthropic.com');
  return rawBaseUrl.replace(/\/v1$/i, '');
}

function actionPrompt(action: AiAction, targetLanguage?: string): string {
  if (action === 'proofread') {
    return 'You are a professional Markdown editor. Correct typos, missing or extra words, grammar, punctuation, unclear wording, awkward sentences, and inconsistent terminology. Preserve the original meaning, language, Markdown structure, links, tables, and code blocks. Return only valid Markdown, with no explanation.';
  }
  if (action === 'proofread-review') {
    return 'You are a strict Markdown proofreading reviewer. Review the document paragraph by paragraph, including Chinese text. Find typos, wrong characters, missing words, extra words, grammar errors, punctuation errors, awkward sentences, unclear wording, word-order problems, inconsistent terms, and unnatural expressions. Do not ignore issues just because the text is understandable. Return JSON only, no Markdown fence, no explanation. JSON shape: {"issues":[{"original":"an exact source fragment that can be found in the original text","reason":"用中文说明此处为什么有问题或不够通顺","suggestion":"replacement fragment","category":"typo/grammar/punctuation/expression/term/format"}],"revisedMarkdown":"full Markdown after applying every suggestion"}. If there are no issues, return {"issues":[],"revisedMarkdown":"original text"}. Preserve Markdown structure, links, tables, and code blocks. The "reason" field must be written in Chinese.';
  }
  if (action === 'translate') {
    return 'You are a professional translator. Translate the user text into ' + (targetLanguage || 'English') + '. Preserve Markdown structure, links, tables, and code blocks. Keep paragraph count and order as close to the original as possible so the result can be compared paragraph by paragraph. Return only valid Markdown translation, with no explanation.';
  }
  if (action === 'ask') {
    return 'You are a knowledge Q&A assistant. Answer mainly based on the selected Markdown text. Return valid Markdown, concise and accurate. Use headings, lists, or code blocks when helpful.';
  }
  if (action === 'contract-template') {
    return 'You are a senior contract drafting assistant. Generate a practical Chinese contract template in Markdown. Include title, parties, definitions if needed, subject matter, term, fees/payment, delivery/acceptance, rights and obligations, confidentiality, intellectual property, breach liability, termination, force majeure, dispute resolution, notices, appendices, and signature blocks. Use clear placeholders like \u3010\u7532\u65b9\u540d\u79f0\u3011. Add a short non-legal-advice reminder. Return only valid Markdown.';
  }
  if (action === 'summary') {
    return 'You are a concise Markdown summarizer. Summarize the document into: key points, important details, risks/questions, and a one-sentence conclusion. Preserve factual meaning. Return only valid Markdown.';
  }
  if (action === 'outline') {
    return 'You are a document architect. Turn the content or topic into a clear Markdown outline with hierarchical headings and bullet points. Add missing sections that would make the document complete. Return only valid Markdown.';
  }
  if (action === 'mindmap') {
    return 'You are a mind-map assistant. Convert the content into a Markdown mind map using nested bullet lists. Keep wording concise and structured from core topic to branches to details. Return only valid Markdown.';
  }
  if (action === 'todo') {
    return 'You are an action item extraction assistant. Extract concrete tasks from the text into a Markdown checklist. Include owner, deadline, priority, and notes when inferable; use placeholders when missing. Return only valid Markdown.';
  }
  if (action === 'rewrite-polish') {
    return 'You are a professional Chinese writing assistant. Rewrite and polish the selected Markdown to be clearer, more formal, more logical, and easier to read. Preserve the original meaning, Markdown structure, links, tables, and code blocks. Return only valid Markdown.';
  }
  if (action === 'explain') {
    return 'You are a patient explainer. Explain the selected content in Chinese with plain-language explanation, key concepts, examples if useful, and possible misunderstandings. Return only valid Markdown.';
  }
  if (action === 'explain-term') {
    return 'You are a terminology explainer. Explain the selected term or noun in Chinese. Return Markdown with: definition, plain-language explanation, usage context, example, related terms, and common misunderstandings. Keep it focused on the selected term. Return only valid Markdown.';
  }
  if (action === 'custom-generate') {
    return 'You are a flexible Markdown generation assistant. Follow the user instruction exactly. If reference text is provided, use it as context; otherwise generate from scratch. Return only valid Markdown content, with no extra explanation unless requested.';
  }
  return 'You are a writing continuation assistant. Continue the given Markdown naturally, matching the original language, style, terminology, and format. Return only valid Markdown continuation. Do not repeat existing text and do not explain.';
}

function userPrompt(input: AiTextActionInput): string {
  if (input.action === 'continue') return 'Continue writing from the end of this Markdown content:\n\n' + (input.context || input.text);
  if (input.action === 'ask') return input.context ? input.context + '\n\nSelected text:\n' + input.text : input.text;
  if (input.action === 'contract-template') {
    const source = (input.text || input.context || '').trim();
    return source
      ? 'Generate a contract template based on this topic/context:\n\n' + source
      : 'Generate a general-purpose business cooperation contract template.';
  }
  if (input.action === 'custom-generate') {
    return 'User instruction:\n' + (input.context || 'Generate useful Markdown content.') + '\n\nReference text, if any:\n' + (input.text || '');
  }
  return input.text;
}

function buildMessages(input: AiTextActionInput): ChatMessage[] {
  return [
    { role: 'system', content: actionPrompt(input.action, input.targetLanguage) },
    { role: 'user', content: userPrompt(input) },
  ];
}

async function requestOpenAiCompatible(config: AiModelConfig, messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
  const baseUrl = openAiCompatibleBaseUrl(config);
  const res = await fetch(baseUrl + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + config.apiKey,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.2,
    }),
    signal,
  });
  if (!res.ok) throw new Error(await readAiError(res));
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

async function requestAnthropic(config: AiModelConfig, messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
  const baseUrl = anthropicBaseUrl(config);
  const system = messages.find(message => message.role === 'system')?.content || '';
  const userMessages = messages.filter(message => message.role !== 'system');
  const res = await fetch(baseUrl + '/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 4096,
      system,
      messages: userMessages,
    }),
    signal,
  });
  if (!res.ok) throw new Error(await readAiError(res));
  const data = await res.json();
  return (data.content || [])
    .filter((part: { type?: string; text?: string }) => part.type === 'text' && part.text)
    .map((part: { text: string }) => part.text)
    .join('\n')
    .trim();
}

async function readAiError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return data.error?.message || data.message || res.statusText;
  } catch {
    return res.statusText;
  }
}

async function requestByRenderer(input: AiTextActionInput): Promise<string> {
  const messages = buildMessages(input);
  if (input.config.provider === 'anthropic') return requestAnthropic(input.config, messages, input.signal);
  return requestOpenAiCompatible(input.config, messages, input.signal);
}

async function requestByElectron(electronApi: any, input: AiTextActionInput): Promise<string> {
  const requestId = 'ai-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  const cancel = () => void electronApi.aiCancel?.(requestId);
  if (input.signal?.aborted) throw new Error('AI 生成已取消。');
  input.signal?.addEventListener('abort', cancel, { once: true });
  try {
    const { signal, ...request } = input;
    return await electronApi.aiComplete({ ...request, requestId, messages: buildMessages(input) });
  } catch (error) {
    if (input.signal?.aborted || String((error as Error)?.message || error).toLowerCase().includes('abort')) {
      throw new Error('AI 生成已取消。');
    }
    throw error;
  } finally {
    input.signal?.removeEventListener('abort', cancel);
  }
}

export async function runAiTextAction(input: AiTextActionInput): Promise<string> {
  const config = input.config;
  const electronApi = (window as any).electronAPI;
  if (config.source && config.source !== 'manual') {
    if (!electronApi?.aiComplete) throw new Error('本地模型配置仅桌面版可用。');
    const text = await requestByElectron(electronApi, input);
    return String(text || '').trim();
  }
  if (!config.apiKey.trim()) throw new Error('请先在设置里填写 API Key。');
  if (!config.model.trim()) throw new Error('请先在设置里填写模型名称。');
  if (electronApi?.aiComplete) {
    const text = await requestByElectron(electronApi, input);
    return String(text || '').trim();
  }
  return requestByRenderer(input);
}

export async function testAiConnection(config: AiModelConfig): Promise<string> {
  const result = await runAiTextAction({ action: 'proofread', text: 'Hello, this is a test.', config });
  return result || 'OK';
}


function searchUrl(endpoint: string, query: string): string {
  const trimmed = endpoint.trim();
  if (!trimmed) throw new Error('请先在设置里填写联网搜索接口地址。');
  if (trimmed.includes('{query}')) return trimmed.replace(/{query}/g, encodeURIComponent(query));
  const separator = trimmed.includes('?') ? '&' : '?';
  return trimmed + separator + 'q=' + encodeURIComponent(query);
}

function normalizeSearchItems(data: any): Array<{ title: string; url: string; snippet: string }> {
  const raw = Array.isArray(data) ? data : data?.results || data?.items || data?.webPages?.value || data?.organic_results || [];
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 8).map((item: any, index: number) => ({
    title: String(item.title || item.name || item.heading || '搜索结果 ' + (index + 1)),
    url: String(item.url || item.link || item.href || ''),
    snippet: String(item.snippet || item.description || item.summary || item.content || item.text || ''),
  })).filter(item => item.title || item.snippet || item.url);
}

async function requestTavilySearch(query: string, config: AiWebSearchConfig, signal?: AbortSignal): Promise<any> {
  if (!config.apiKey?.trim()) throw new Error('请先填写 Tavily API Key。');
  const endpoint = config.endpoint?.trim() || 'https://api.tavily.com/search';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + config.apiKey.trim(),
    },
    body: JSON.stringify({
      query,
      max_results: Math.max(1, Math.min(Number(config.maxResults) || 8, 20)),
      include_answer: true,
      include_raw_content: false,
    }),
    signal,
  });
  if (!response.ok) throw new Error(await readAiError(response));
  return response.json();
}

export async function runWebSearch(query: string, config: AiWebSearchConfig, signal?: AbortSignal): Promise<string> {
  if (!config?.enabled) throw new Error('请先在设置里启用联网搜索。');
  const provider = config.provider || (String(config.endpoint || '').includes('tavily.com') ? 'tavily' : 'custom');
  let data: any;
  let textResult = '';

  if (provider === 'tavily') {
    data = await requestTavilySearch(query, config, signal);
  } else {
    const response = await fetch(searchUrl(config.endpoint, query), {
      headers: config.apiKey ? { Authorization: 'Bearer ' + config.apiKey } : undefined,
      signal,
    });
    if (!response.ok) throw new Error(await readAiError(response));
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) textResult = (await response.text()).slice(0, 6000);
    else data = await response.json();
  }

  if (textResult) return textResult;
  const items = normalizeSearchItems(data);
  const answer = String(data?.answer || '').trim();
  const body = items.length
    ? items.map((item, index) => [
        '### 结果 ' + (index + 1) + '：' + item.title,
        item.url ? '- 链接：' + item.url : '',
        item.snippet ? '- 摘要：' + item.snippet : '',
      ].filter(Boolean).join('\n')).join('\n\n')
    : JSON.stringify(data).slice(0, 6000);
  return answer ? '## 搜索答案\n' + answer + '\n\n' + body : body;
}
