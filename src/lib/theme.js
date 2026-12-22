export const THEME_STORAGE_KEY = 'vertice:theme';
export const PALETTE_STORAGE_KEY = 'vertice:palette';
export const THEME_CHANGE_EVENT = 'vertice:theme-change';
export const PALETTE_CHANGE_EVENT = 'vertice:palette-change';
export const THEMES = ['light', 'dark', 'system'];
export const PALETTES = ['verde', 'classico', 'essencial'];
export const DEFAULT_PALETTE = 'verde';

function readPreference(key) {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveLocalPreference(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // A aparência segue ativa nesta página mesmo com o armazenamento bloqueado.
  }
}

// 'system' means "no explicit choice" — no data-theme attribute, so
// globals.css's @media (prefers-color-scheme) block decides. See that
// file's own comment on the theme block for how 'light'/'dark' override it.
export function getStoredTheme() {
  const stored = readPreference(THEME_STORAGE_KEY);
  return THEMES.includes(stored) ? stored : 'system';
}

export function applyTheme(theme, { persist = true } = {}) {
  if (typeof document === 'undefined' || !THEMES.includes(theme)) return;
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') {
    root.setAttribute('data-theme', theme);
  } else {
    root.removeAttribute('data-theme');
  }
  if (persist) saveLocalPreference(THEME_STORAGE_KEY, theme);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function getStoredPalette() {
  const stored = readPreference(PALETTE_STORAGE_KEY);
  return PALETTES.includes(stored) ? stored : DEFAULT_PALETTE;
}

export function applyPalette(palette, { persist = true } = {}) {
  if (typeof document === 'undefined' || !PALETTES.includes(palette)) return;
  document.documentElement.setAttribute('data-palette', palette);
  if (persist) saveLocalPreference(PALETTE_STORAGE_KEY, palette);
  window.dispatchEvent(new Event(PALETTE_CHANGE_EVENT));
}

// Inlined verbatim into a beforeInteractive <Script> in layout.jsx (must be
// a plain string, not an imported function call, since that script tag runs
// before any app JS — including this module — is loaded) so the stored
// appearance preferences apply before first paint.
//
// Também migra, uma vez, as chaves do nome antigo do produto
// (`canvastools:*` → `vertice:*`) — roda antes de qualquer código do app em
// toda página, então nenhum leitor chega a ver a chave antiga. Não
// sobrescreve uma chave nova que já exista.
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    var legacy = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf('canvastools:') === 0) legacy.push(k);
    }
    for (var j = 0; j < legacy.length; j++) {
      var next = 'vertice:' + legacy[j].slice('canvastools:'.length);
      if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(legacy[j]));
      localStorage.removeItem(legacy[j]);
    }
  } catch (e) {}
  try {
    var t = localStorage.getItem('${THEME_STORAGE_KEY}');
    if (t === 'light' || t === 'dark') {
      document.documentElement.setAttribute('data-theme', t);
    }
    var palette = localStorage.getItem('${PALETTE_STORAGE_KEY}');
    if (${JSON.stringify(PALETTES)}.includes(palette)) {
      document.documentElement.setAttribute('data-palette', palette);
    }
  } catch (e) {}
})();
`;
