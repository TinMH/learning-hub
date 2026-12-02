'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';

const STORAGE_KEY = 'hub-theme';

function currentEffectiveTheme(): 'light' | 'dark' {
  const attr = document.documentElement.dataset.theme;
  if (attr === 'dark' || attr === 'light') return attr;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Quick light/dark toggle in the top bar (learning-hub#189). Lets visitors and members
 * switch theme without opening /settings; persists locally so reloads keep the choice.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(currentEffectiveTheme() === 'dark');
  }, []);

  function toggle() {
    const next = currentEffectiveTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private browsing / disabled storage: still switch for this view.
    }
    setDark(next === 'dark');
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      title={dark ? 'Giao diện sáng' : 'Giao diện tối'}
      className="press grid min-h-11 min-w-11 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-brand-500 hover:text-[var(--text)] sm:min-h-9 sm:min-w-9"
    >
      <Icon name={dark ? 'themeLight' : 'themeDark'} size="sm" />
    </button>
  );
}
