import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
  showLabel?: boolean;
}

export function ThemeToggle({ theme, onToggle, showLabel = false }: ThemeToggleProps) {
  const title = theme === 'light' ? '\u5207\u6362\u6df1\u8272\u6a21\u5f0f' : '\u5207\u6362\u6d45\u8272\u6a21\u5f0f';
  const icon = theme === 'light' ? <Moon size={showLabel ? 14 : 16} /> : <Sun size={showLabel ? 14 : 16} />;

  return (
    <button
      className={showLabel ? 'btn-ghost inline-flex h-8 items-center justify-center gap-1.5 px-2' : 'btn-icon'}
      onClick={onToggle}
      title={title}
    >
      {icon}
      {showLabel && <span>{'\u4e3b\u9898'}</span>}
    </button>
  );
}
