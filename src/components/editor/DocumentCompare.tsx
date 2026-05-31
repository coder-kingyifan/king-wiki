import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { GitCompare, RotateCw, X } from 'lucide-react';
import { readAssetDataUrl, readFile } from '../../services/filesystem';

interface DocumentCompareProps {
  filePaths: string[];
  onClose: () => void;
  onRemoveFile: (filePath: string) => void;
}

interface ComparedFile {
  path: string;
  name: string;
  content: string;
  loading: boolean;
  error: string | null;
}

type DiffKind = 'same' | 'changed' | 'added' | 'removed';

function fileNameFromPath(filePath: string): string {
  return filePath.split(/[/\\]/).pop() || filePath;
}

function parentPath(filePath: string): string {
  const separatorIndex = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return separatorIndex >= 0 ? filePath.substring(0, separatorIndex) : '';
}

function splitLines(content: string): string[] {
  if (!content) return [''];
  return content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

function isExternalImage(src: string): boolean {
  return /^(https?:|data:|blob:)/i.test(src);
}

function decodeMarkdownAssetPath(src: string): string {
  const value = String(src || '').trim();
  if (!/%[0-9a-fA-F]{2}/.test(value)) return value;
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function normalizeLocalAssetPath(filePath: string): string {
  const value = String(filePath || '').replace(/\\/g, '/');
  const prefixMatch = value.match(/^([a-zA-Z]:\/|[a-zA-Z]:|\/\/[^/]+\/[^/]+|\/)/);
  const prefix = prefixMatch?.[0] || '';
  const rest = prefix ? value.slice(prefix.length) : value;
  const parts: string[] = [];

  rest.split('/').forEach(part => {
    if (!part || part === '.') return;
    if (part === '..') {
      if (parts.length && parts[parts.length - 1] !== '..') parts.pop();
      else if (!prefix) parts.push(part);
      return;
    }
    parts.push(part);
  });

  const normalized = `${prefix}${parts.join('/')}`;
  return /^[a-zA-Z]:/.test(normalized) ? normalized.replace(/\//g, '\\') : normalized;
}

function resolveImagePath(src: string, folderPath: string): string {
  const value = decodeMarkdownAssetPath(src);
  if (!value || isExternalImage(value)) return value;
  if (/^[a-zA-Z]:[\\/]/.test(value) || value.startsWith('\\\\') || value.startsWith('/')) return normalizeLocalAssetPath(value);
  return normalizeLocalAssetPath(`${String(folderPath || '').replace(/[\\/]$/, '')}/${value}`);
}

function getCellKind(_baseLine: string | undefined, line: string | undefined, _isBaseColumn: boolean, hasRowDiff: boolean): DiffKind {
  if (!hasRowDiff) return 'same';
  return line === undefined ? 'removed' : 'changed';
}

function markerForKind(_kind: DiffKind): string {
  return '';
}

function compareLineClass(kind: DiffKind): string {
  if (kind === 'changed') return 'compare-line compare-line-changed';
  if (kind === 'added') return 'compare-line compare-line-added';
  if (kind === 'removed') return 'compare-line compare-line-removed';
  return 'compare-line compare-line-same';
}

function CompareImage({ src, alt, folderPath }: { src?: string; alt?: string; folderPath: string }) {
  const [imageSrc, setImageSrc] = useState(src || '');

  useEffect(() => {
    const resolved = resolveImagePath(src || '', folderPath);
    if (!resolved || isExternalImage(resolved)) {
      setImageSrc(resolved);
      return;
    }

    let canceled = false;
    readAssetDataUrl(resolved).then(dataUrl => {
      if (!canceled) setImageSrc(dataUrl);
    }).catch(() => {
      if (!canceled) setImageSrc('');
    });

    return () => {
      canceled = true;
    };
  }, [folderPath, src]);

  if (!imageSrc) return <span className="compare-empty-line">图片加载失败</span>;
  return <img className="compare-preview-image" src={imageSrc} alt={alt || ''} />;
}

function renderPreviewLine(line: string | undefined, folderPath: string) {
  if (line === undefined) return <span className="compare-empty-line">此处无内容</span>;
  if (!line.trim()) return <span className="compare-empty-line">空行</span>;

  const isTableLikeLine = line.includes('|') && !/^!\[/.test(line.trim());
  if (isTableLikeLine) return <span className="compare-table-line">{line}</span>;

  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      p: ({ children }: any) => <p>{children}</p>,
      a: ({ children }: any) => <span className="compare-preview-link">{children}</span>,
      img: ({ src, alt }: any) => <CompareImage src={src} alt={alt} folderPath={folderPath} />,
      table: ({ children }: any) => <div className="compare-table-wrap"><table>{children}</table></div>,
    }}>
      {line}
    </ReactMarkdown>
  );
}

export function DocumentCompare({ filePaths, onClose, onRemoveFile }: DocumentCompareProps) {
  const [files, setFiles] = useState<ComparedFile[]>([]);

  useEffect(() => {
    let canceled = false;
    const initialFiles = filePaths.map(path => ({
      path,
      name: fileNameFromPath(path),
      content: '',
      loading: true,
      error: null,
    }));

    setFiles(initialFiles);

    void Promise.all(filePaths.map(async path => {
      try {
        return { path, content: await readFile(path), error: null };
      } catch (error) {
        return { path, content: '', error: error instanceof Error ? error.message : '读取失败。' };
      }
    })).then(results => {
      if (canceled) return;
      const resultMap = new Map(results.map(result => [result.path, result]));
      setFiles(initialFiles.map(file => {
        const result = resultMap.get(file.path);
        return {
          ...file,
          content: result?.content ?? '',
          loading: false,
          error: result?.error ?? null,
        };
      }));
    });

    return () => {
      canceled = true;
    };
  }, [filePaths]);

  const lineSets = useMemo(() => files.map(file => splitLines(file.content)), [files]);
  const rowCount = useMemo(() => Math.max(1, ...lineSets.map(lines => lines.length)), [lineSets]);
  const diffRowIndexes = useMemo(() => {
    const indexes: number[] = [];
    const baseLines = lineSets[0] || [];

    for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      const baseLine = baseLines[rowIndex];
      if (lineSets.some(lines => lines[rowIndex] !== baseLine)) indexes.push(rowIndex);
    }

    return indexes;
  }, [lineSets, rowCount]);
  const stats = useMemo(() => {
    if (lineSets.length < 2) return { changed: 0, added: 0, removed: 0 };
    let changed = 0;
    let added = 0;
    let removed = 0;
    const baseLines = lineSets[0] || [];

    for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      const baseLine = baseLines[rowIndex];
      for (let fileIndex = 1; fileIndex < lineSets.length; fileIndex += 1) {
        const line = lineSets[fileIndex]?.[rowIndex];
        if (baseLine === undefined && line !== undefined) added += 1;
        else if (baseLine !== undefined && line === undefined) removed += 1;
        else if (baseLine !== line) changed += 1;
      }
    }

    return { changed, added, removed };
  }, [lineSets, rowCount]);

  if (filePaths.length < 2) {
    return (
      <div className="relative flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <div className="compare-empty">
          <GitCompare size={34} />
          <div className="text-base font-semibold text-text-light dark:text-text-dark">请选择至少 2 个文档进行对比</div>
          <div className="text-xs text-text-light-secondary dark:text-text-dark-secondary">在左侧文件树右键 Markdown 文件，选择“加入文档对比”。</div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex-1 flex flex-col h-full min-h-0 overflow-hidden min-w-0 bg-surface-light dark:bg-surface-dark">
      <div className="compare-header">
        <div className="flex min-w-0 items-center gap-2">
          <GitCompare size={16} className="text-primary-500" />
          <span className="font-semibold text-text-light dark:text-text-dark">文档对比</span>
          <span className="diff-badge">{files.length} 个文档</span>
          <span className="diff-badge diff-badge-changed">变更 {stats.changed}</span>

        </div>
        <button className="btn-icon" onClick={onClose} title="退出对比">
          <X size={16} />
        </button>
      </div>

      <div className="compare-grid" style={{ gridTemplateColumns: `repeat(${files.length}, minmax(360px, 1fr))` }}>
        {files.map((file, fileIndex) => (
          <div key={file.path} className="compare-column">
            <div className="compare-column-header">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{fileIndex === 0 ? '基准：' : ''}{file.name}</div>
                <div className="truncate text-[11px] text-text-light-secondary dark:text-text-dark-secondary">{file.path}</div>
              </div>
              <button className="btn-icon shrink-0" onClick={() => onRemoveFile(file.path)} title="移出对比">
                <X size={13} />
              </button>
            </div>

            {file.loading ? (
              <div className="compare-message"><RotateCw size={14} className="animate-spin" /> 正在读取...</div>
            ) : file.error ? (
              <div className="compare-message text-red-600 dark:text-red-400">{file.error}</div>
            ) : (
              <div className="compare-lines">
                {Array.from({ length: rowCount }, (_, rowIndex) => {
                  const baseLine = lineSets[0]?.[rowIndex];
                  const line = lineSets[fileIndex]?.[rowIndex];
                  const hasRowDiff = lineSets.some(lines => lines[rowIndex] !== baseLine);
                  const kind = getCellKind(baseLine, line, fileIndex === 0, hasRowDiff);
                  return (
                    <div key={rowIndex} className={compareLineClass(kind)}>
                      <span className="compare-line-number">{line === undefined ? '' : rowIndex + 1}</span>
                      <span className="compare-line-marker">{markerForKind(kind)}</span>
                      <div className="compare-preview-line">{renderPreviewLine(line, parentPath(file.path))}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
