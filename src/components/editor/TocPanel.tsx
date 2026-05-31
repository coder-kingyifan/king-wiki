import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';

export interface TocItem {
  level: number;
  text: string;
  id: string;
}

interface TocNode extends TocItem {
  key: string;
  children: TocNode[];
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '');
}

export function parseToc(content: string): TocItem[] {
  const items: TocItem[] = [];
  const lines = content.split('\n');

  for (const line of lines) {
    const match = line.match(/^(#{1,6})\s+(.+)/);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/[*_`~\[\]()#]/g, '').trim();
      items.push({ level, text, id: slugify(text) });
    }
  }

  return items;
}

function buildTocTree(items: TocItem[]): TocNode[] {
  const roots: TocNode[] = [];
  const stack: Array<{ level: number; children: TocNode[] }> = [{ level: 0, children: roots }];

  items.forEach((item, index) => {
    const node: TocNode = { ...item, key: `${item.id}-${index}`, children: [] };

    while (stack.length > 1 && stack[stack.length - 1].level >= node.level) {
      stack.pop();
    }

    stack[stack.length - 1].children.push(node);
    stack.push(node);
  });

  return roots;
}

function filterTocTree(nodes: TocNode[], query: string): TocNode[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return nodes;

  return nodes.reduce<TocNode[]>((result, node) => {
    const children = filterTocTree(node.children, normalizedQuery);

    if (node.text.toLowerCase().includes(normalizedQuery) || children.length > 0) {
      result.push({ ...node, children });
    }

    return result;
  }, []);
}

interface TocPanelProps {
  content: string;
  onJumpToHeading?: (id: string) => void;
}

export function TocPanel({ content, onJumpToHeading }: TocPanelProps) {
  const toc = useMemo(() => parseToc(content), [content]);
  const tocTree = useMemo(() => buildTocTree(toc), [toc]);
  const [search, setSearch] = useState('');
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(new Set());

  const filteredTree = useMemo(() => filterTocTree(tocTree, search), [tocTree, search]);
  const hasSearch = search.trim().length > 0;

  const handleJump = (id: string) => {
    if (onJumpToHeading) {
      onJumpToHeading(id);
      return;
    }

    const heading = document.getElementById(id);
    if (heading) {
      heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
      heading.classList.add('heading-highlight');
      window.setTimeout(() => heading.classList.remove('heading-highlight'), 1500);
    }
  };

  const toggleCollapsed = (key: string) => {
    setCollapsedKeys(prev => {
      const next = new Set(prev);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  };

  const renderNodes = (nodes: TocNode[], depth = 0): JSX.Element[] => nodes.map(node => {
    const hasChildren = node.children.length > 0;
    const collapsed = !hasSearch && collapsedKeys.has(node.key);

    return (
      <div key={node.key}>
        <div className='toc-tree-row' style={{ paddingLeft: `${depth * 14 + 2}px` }}>
          {hasChildren ? (
            <button type='button' className='toc-tree-toggle' onClick={() => toggleCollapsed(node.key)} title={collapsed ? '展开' : '折叠'}>
              {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            <span className='h-6 w-5 shrink-0' />
          )}
          <button type='button' className={`toc-tree-title ${hasChildren ? 'text-[13px] font-semibold' : 'text-xs font-medium'}`} onClick={() => handleJump(node.id)} title={node.text}>
            {node.text}
          </button>
        </div>
        {hasChildren && !collapsed && (
          <div className='mt-0.5'>
            {renderNodes(node.children, depth + 1)}
          </div>
        )}
      </div>
    );
  });

  if (toc.length === 0) {
    return (
      <div className="px-3 py-3 text-text-light-secondary dark:text-text-dark-secondary text-xs">
        无标题
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-2 py-1.5">
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-border-light dark:border-border-dark bg-white dark:bg-surface-dark">
          <Search size={13} className="text-text-light-secondary dark:text-text-dark-secondary shrink-0" />
          <input
            className="w-full text-xs bg-transparent outline-none text-text-light dark:text-text-dark placeholder:text-text-light-secondary dark:placeholder:text-text-dark-secondary"
            placeholder="搜索标题..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto px-1 py-1">
        {filteredTree.length === 0 ? (
          <div className="px-3 py-2 text-xs text-text-light-secondary dark:text-text-dark-secondary">
            无匹配结果
          </div>
        ) : (
          <div className="space-y-0.5">
            {renderNodes(filteredTree)}
          </div>
        )}
      </div>
    </div>
  );
}

