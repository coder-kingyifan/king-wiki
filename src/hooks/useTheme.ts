import { useState, useEffect, useCallback } from 'react';
import { db } from '../services/database';

export function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const settings = db.getSettings();
    return settings.theme;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    db.updateSettings({ theme });
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  return { theme, toggleTheme };
}
