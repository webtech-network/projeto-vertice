import { upsertUiPreferences } from '@/lib/uiPreferences';

export const COURSE_TABS_ORDER_KEY = 'vertice:course-tabs-order';
export const DEFAULT_COURSE_TABS_ORDER = [
  'notas-aluno',
  'notas',
  'atividades',
  'consolidacao',
  'mensagens',
  'alunos',
  'arquivos',
];

const VALID_KEYS = new Set(DEFAULT_COURSE_TABS_ORDER);
let userChangedCourseTabsOrder = false;
let syncTimer = null;

export function hasUserChangedCourseTabsOrder() {
  return userChangedCourseTabsOrder;
}

export function normalizeCourseTabsOrder(order) {
  const seen = new Set();
  const result = [];
  if (Array.isArray(order)) {
    for (const key of order) {
      if (VALID_KEYS.has(key) && !seen.has(key)) {
        seen.add(key);
        result.push(key);
      }
    }
  }
  for (const key of DEFAULT_COURSE_TABS_ORDER) {
    if (!seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }
  return result;
}

export function getStoredCourseTabsOrder() {
  if (typeof window === 'undefined') return [...DEFAULT_COURSE_TABS_ORDER];
  try {
    const raw = window.localStorage.getItem(COURSE_TABS_ORDER_KEY);
    if (!raw) return [...DEFAULT_COURSE_TABS_ORDER];
    return normalizeCourseTabsOrder(JSON.parse(raw));
  } catch {
    return [...DEFAULT_COURSE_TABS_ORDER];
  }
}

export function setStoredCourseTabsOrder(order, { syncRemote = true } = {}) {
  if (typeof window === 'undefined') return;
  const normalized = normalizeCourseTabsOrder(order);
  try {
    window.localStorage.setItem(COURSE_TABS_ORDER_KEY, JSON.stringify(normalized));
  } catch {
    // best-effort
  }
  if (syncRemote) {
    userChangedCourseTabsOrder = true;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      upsertUiPreferences({ course_tabs_order: normalized }).catch(() => {});
    }, 450);
  }
  window.dispatchEvent(new Event('vertice:course-tabs-order-change'));
}
