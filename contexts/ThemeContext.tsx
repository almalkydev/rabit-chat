import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  ThemeMode,
  ThemePreset,
  themePresets,
  applyThemeColors,
  setDarkClass,
} from '@/lib/themes';

interface ThemeState {
  themeId: string;
  mode: ThemeMode;
  resolvedDark: boolean;
}

interface ThemeContextValue extends ThemeState {
  setTheme: (themeId: string) => void;
  setMode: (mode: ThemeMode) => void;
  presets: ThemePreset[];
  currentPreset: ThemePreset;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY_THEME = 'rabit-theme-id';
const STORAGE_KEY_MODE = 'rabit-theme-mode';

function getSystemDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'system') return getSystemDark();
  return mode === 'dark';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeId, setThemeIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_THEME) || 'default';
    } catch {
      return 'default';
    }
  });

  const [mode, setModeState] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem(STORAGE_KEY_MODE) as ThemeMode) || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [resolvedDark, setResolvedDark] = useState(() => resolveIsDark(mode));

  const currentPreset = useMemo(
    () => themePresets.find((t) => t.id === themeId) || themePresets[0],
    [themeId],
  );

  // Apply theme whenever themeId, mode, or system preference changes
  const applyCurrentTheme = useCallback(
    (isDark: boolean) => {
      setDarkClass(isDark);
      if (currentPreset.id === 'default') {
        // Default theme uses CSS rules from index.css; clear overrides
        applyThemeColors(null);
      } else {
        applyThemeColors(isDark ? currentPreset.dark : currentPreset.light);
      }
    },
    [currentPreset],
  );

  // React to theme / mode changes
  useEffect(() => {
    const dark = resolveIsDark(mode);
    setResolvedDark(dark);
    applyCurrentTheme(dark);
  }, [mode, applyCurrentTheme]);

  // Listen for system theme changes when mode === 'system'
  useEffect(() => {
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setResolvedDark(e.matches);
      applyCurrentTheme(e.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [mode, applyCurrentTheme]);

  const setTheme = useCallback((id: string) => {
    setThemeIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, id);
    } catch { /* noop */ }
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    try {
      localStorage.setItem(STORAGE_KEY_MODE, m);
    } catch { /* noop */ }
  }, []);

  const value: ThemeContextValue = useMemo(
    () => ({
      themeId,
      mode,
      resolvedDark,
      setTheme,
      setMode,
      presets: themePresets,
      currentPreset,
    }),
    [themeId, mode, resolvedDark, setTheme, setMode, currentPreset],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
