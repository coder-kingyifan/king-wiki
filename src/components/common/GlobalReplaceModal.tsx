import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { GlobalReplaceResult } from '../../types';
import { readFile, writeFile } from '../../services/filesystem';
import { ConfirmDialog } from './ConfirmDialog';

interface GlobalReplaceModalProps {
  open: boolean;
  currentFilePath: string | null;
  onClose: () => void;
  onCompleted: (result: GlobalReplaceResult, changedPaths: string[]) => void;
}

const text = {
  title: '\u5355\u6587\u4ef6\u66ff\u6362',
  close: '\u5173\u95ed',
  findLabel: '\u67e5\u627e\u5185\u5bb9',
  findPlaceholderWildcard: '\u4f8b\uff1a\u5f85\u529e*\u5b8c\u6210 \u6216 \u7b2c?\u7ae0',
  findPlaceholder: '\u8f93\u5165\u8981\u67e5\u627e\u7684\u6587\u672c',
  replacementLabel: '\u66ff\u6362\u4e3a',
  replacementPlaceholder: '\u8f93\u5165\u66ff\u6362\u540e\u7684\u5185\u5bb9\uff0c\u53ef\u7559\u7a7a\u8868\u793a\u5220\u9664',
  wildcardLabel: '\u542f\u7528\u901a\u914d\u7b26\uff08* \u5339\u914d\u540c\u4e00\u884c\u4efb\u610f\u5b57\u7b26\uff0c? \u5339\u914d\u540c\u4e00\u884c\u5355\u4e2a\u5b57\u7b26\uff09',
  caseLabel: '\u533a\u5206\u5927\u5c0f\u5199',
  noFile: '\u8bf7\u5148\u6253\u5f00\u4e00\u4e2a\u6587\u4ef6\u3002',
  currentOnly: '\u5c06\u53ea\u66ff\u6362\u5f53\u524d\u6253\u5f00\u7684\u6587\u4ef6\u3002',
  emptyQuery: '\u8bf7\u8f93\u5165\u8981\u67e5\u627e\u7684\u5185\u5bb9\u3002',
  invalidWildcard: '\u901a\u914d\u7b26\u67e5\u627e\u4e0d\u80fd\u53ea\u5305\u542b *\uff0c\u8bf7\u52a0\u5165\u81f3\u5c11\u4e00\u4e2a\u786e\u5b9a\u5b57\u7b26\u6216 ?\u3002',
  working: '\u6b63\u5728\u66ff\u6362...',
  cancel: '\u53d6\u6d88',
  start: '\u5f00\u59cb\u66ff\u6362',
  replacing: '\u66ff\u6362\u4e2d...',
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wildcardToRegExp(value: string): string {
  return Array.from(value).map(char => {
    if (char === '*') return '[^\\n]*?';
    if (char === '?') return '[^\\n]';
    return escapeRegExp(char);
  }).join('');
}

function buildSearchRegExp(query: string, wildcard: boolean, caseSensitive: boolean): RegExp {
  const source = wildcard ? wildcardToRegExp(query) : escapeRegExp(query);
  return new RegExp(source, `g${caseSensitive ? '' : 'i'}`);
}

function replaceContent(content: string, pattern: RegExp, replacement: string): { content: string; count: number } {
  let count = 0;
  const nextContent = content.replace(pattern, () => {
    count += 1;
    return replacement;
  });
  return { content: nextContent, count };
}

export function GlobalReplaceModal({ open, currentFilePath, onClose, onCompleted }: GlobalReplaceModalProps) {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [wildcard, setWildcard] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');
  const [pendingReplaceQuery, setPendingReplaceQuery] = useState<string | null>(null);

  useEffect(() => {
    if (!open || working || pendingReplaceQuery) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose, open, pendingReplaceQuery, working]);
  if (!open) return null;

  const runReplace = async (confirmed = false) => {
    if (!currentFilePath) {
      setMessage(text.noFile);
      return;
    }

    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setMessage(text.emptyQuery);
      return;
    }

    if (wildcard && trimmedQuery.replace(/\*/g, '').length === 0) {
      setMessage(text.invalidWildcard);
      return;
    }

    if (!confirmed) {
      setPendingReplaceQuery(trimmedQuery);
      return;
    }

    setWorking(true);
    setMessage(text.working);

    try {
      const pattern = buildSearchRegExp(trimmedQuery, wildcard, caseSensitive);
      const content = await readFile(currentFilePath);
      const replaced = replaceContent(content, pattern, replacement);
      const changedPaths: string[] = [];

      if (replaced.count > 0) {
        await writeFile(currentFilePath, replaced.content);
        changedPaths.push(currentFilePath);
      }

      const result: GlobalReplaceResult = {
        filesScanned: 1,
        filesChanged: changedPaths.length,
        replacements: replaced.count,
      };

      setMessage(replaced.count > 0 ? `\u5df2\u66ff\u6362 ${replaced.count} \u5904\u3002` : '\u5f53\u524d\u6587\u4ef6\u672a\u627e\u5230\u5339\u914d\u5185\u5bb9\u3002');
      onCompleted(result, changedPaths);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '\u5355\u6587\u4ef6\u66ff\u6362\u5931\u8d25\u3002');
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-lg rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-light dark:border-border-dark px-4 py-3">
          <div className="flex items-center gap-2 font-semibold">
            <Search size={17} className="text-primary-500" />
            {text.title}
          </div>
          <button className="btn-icon" onClick={onClose} title={text.close}>
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4 px-4 py-4 text-sm">
          <div>
            <label className="mb-1.5 block font-medium">{text.findLabel}</label>
            <input
              className="input-base w-full"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={wildcard ? text.findPlaceholderWildcard : text.findPlaceholder}
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1.5 block font-medium">{text.replacementLabel}</label>
            <textarea
              className="input-base min-h-24 w-full resize-y"
              value={replacement}
              onChange={event => setReplacement(event.target.value)}
              placeholder={text.replacementPlaceholder}
            />
          </div>

          <div className="grid gap-2 rounded-lg bg-surface-light-alt dark:bg-surface-dark-alt p-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={wildcard} onChange={event => setWildcard(event.target.checked)} />
              <span>{text.wildcardLabel}</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={caseSensitive} onChange={event => setCaseSensitive(event.target.checked)} />
              <span>{text.caseLabel}</span>
            </label>
          </div>

          <div className="text-xs text-text-light-secondary dark:text-text-dark-secondary">
            {currentFilePath ? text.currentOnly : text.noFile}
          </div>

          {message && (
            <div className="rounded-lg border border-border-light dark:border-border-dark bg-surface-light-alt dark:bg-surface-dark-alt px-3 py-2 text-xs">
              {message}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border-light dark:border-border-dark px-4 py-3">
          <button className="btn-ghost" onClick={onClose} disabled={working}>{text.cancel}</button>
          <button className="btn-primary" onClick={() => void runReplace()} disabled={working || !currentFilePath}>
            {working ? text.replacing : text.start}
          </button>
        </div>
      </div>
    </div>
    <ConfirmDialog
      open={pendingReplaceQuery !== null}
      title="确认替换"
      message="将在当前文件中执行替换，是否继续？"
      description={pendingReplaceQuery ? `查找内容：${pendingReplaceQuery}` : undefined}
      confirmText="开始替换"
      tone="danger"
      onCancel={() => setPendingReplaceQuery(null)}
      onConfirm={() => {
        setPendingReplaceQuery(null);
        void runReplace(true);
      }}
    />
    </>
  );
}

