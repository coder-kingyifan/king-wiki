import { useState, useEffect, useCallback } from 'react';
import { Minus, Square, X, Pin, PinOff } from 'lucide-react';

const electronApi = (window as any).electronAPI;

export function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(true);
  const [isAlwaysOnTop, setIsAlwaysOnTop] = useState(false);

  useEffect(() => {
    if (electronApi?.windowIsMaximized) {
      electronApi.windowIsMaximized().then(setIsMaximized);
    }
    if (electronApi?.windowIsAlwaysOnTop) {
      electronApi.windowIsAlwaysOnTop().then(setIsAlwaysOnTop);
    }
  }, []);

  const handleMinimize = useCallback(() => {
    electronApi?.windowMinimize?.();
  }, []);

  const handleMaximize = useCallback(async () => {
    if (electronApi?.windowMaximize) {
      const result = await electronApi.windowMaximize();
      setIsMaximized(result);
    }
  }, []);

  const handleClose = useCallback(() => {
    electronApi?.windowClose?.();
  }, []);

  const handleAlwaysOnTop = useCallback(async () => {
    if (electronApi?.windowSetAlwaysOnTop) {
      const next = !isAlwaysOnTop;
      await electronApi.windowSetAlwaysOnTop(next);
      setIsAlwaysOnTop(next);
    }
  }, [isAlwaysOnTop]);

  return (
    <div className="flex h-8 shrink-0 select-none items-center justify-between border-b border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark">
      <div className="flex items-center gap-1.5 px-3">
        <span className="text-xs font-semibold text-text-light dark:text-text-dark">King Wiki</span>
      </div>
      <div className="flex h-full items-center">
        <button
          className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          onClick={handleAlwaysOnTop}
          title={isAlwaysOnTop ? '取消置顶' : '置顶'}
        >
          {isAlwaysOnTop ? <PinOff size={13} className="text-primary-500" /> : <Pin size={13} />}
        </button>
        <button
          className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          onClick={handleMinimize}
          title="最小化"
        >
          <Minus size={14} />
        </button>
        <button
          className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          onClick={handleMaximize}
          title={isMaximized ? '还原' : '最大化'}
        >
          <Square size={11} />
        </button>
        <button
          className="inline-flex h-full w-9 items-center justify-center text-text-light-secondary dark:text-text-dark-secondary hover:bg-red-500 hover:text-white transition-colors"
          onClick={handleClose}
          title="关闭"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
