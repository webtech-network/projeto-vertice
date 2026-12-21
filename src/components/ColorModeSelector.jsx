'use client';

import { useEffect, useState } from 'react';
import { Sun, Moon, MonitorSmartphone } from 'lucide-react';
import {
  applyPalette,
  applyTheme,
  getStoredPalette,
  getStoredTheme,
  PALETTE_STORAGE_KEY,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
} from '@/lib/theme';
import AppearanceOptions from './AppearanceOptions';
import { ensureUiPreferencesSynced, saveAppearancePreference } from './UiPreferencesSync';

const OPTIONS = [
  { value: 'light', label: 'Claro', Icon: Sun },
  { value: 'dark', label: 'Escuro', Icon: Moon },
  { value: 'system', label: 'Sistema', Icon: MonitorSmartphone },
];

export default function ColorModeSelector({ compact = false }) {
  const [mode, setMode] = useState('system');

  useEffect(() => {
    const update = () => setMode(document.documentElement.dataset.theme || 'system');
    const onStorage = ({ key }) => {
      if (key === THEME_STORAGE_KEY || key === null) applyTheme(getStoredTheme(), { persist: false });
      if (key === PALETTE_STORAGE_KEY || key === null) applyPalette(getStoredPalette(), { persist: false });
    };
    update();
    window.addEventListener('storage', onStorage);
    window.addEventListener(THEME_CHANGE_EVENT, update);
    ensureUiPreferencesSynced().catch(() => {});
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(THEME_CHANGE_EVENT, update);
    };
  }, []);

  function handleSelect(value) {
    applyTheme(value);
    saveAppearancePreference({ theme: value });
  }

  return <AppearanceOptions label="Modo de cor" options={OPTIONS} value={mode} onChange={handleSelect} compact={compact} />;
}
