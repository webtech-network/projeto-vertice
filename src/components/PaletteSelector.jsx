'use client';

import { useEffect, useState } from 'react';
import { applyPalette, DEFAULT_PALETTE, PALETTE_CHANGE_EVENT } from '@/lib/theme';
import AppearanceOptions from './AppearanceOptions';
import { saveAppearancePreference } from './UiPreferencesSync';

const OPTIONS = [
  { value: 'verde', label: 'Verde' },
  { value: 'classico', label: 'Clássico' },
  { value: 'essencial', label: 'Essencial' },
];

export default function PaletteSelector() {
  const [palette, setPalette] = useState(DEFAULT_PALETTE);

  useEffect(() => {
    const update = () => setPalette(document.documentElement.dataset.palette || DEFAULT_PALETTE);
    update();
    window.addEventListener(PALETTE_CHANGE_EVENT, update);
    return () => window.removeEventListener(PALETTE_CHANGE_EVENT, update);
  }, []);

  function handleSelect(value) {
    applyPalette(value);
    saveAppearancePreference({ theme_palette: value });
  }

  return <AppearanceOptions label="Tema da interface" options={OPTIONS} value={palette} onChange={handleSelect} />;
}
