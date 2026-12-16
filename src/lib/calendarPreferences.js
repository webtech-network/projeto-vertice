import { DEFAULT_POINT_THRESHOLDS, normalizePointThresholds } from './dashboard';

export const CALENDAR_POINT_THRESHOLDS_KEY = 'vertice:calendar-point-thresholds';

export function getStoredPointThresholds() {
  if (typeof window === 'undefined') return { ...DEFAULT_POINT_THRESHOLDS };
  try {
    const raw = window.localStorage.getItem(CALENDAR_POINT_THRESHOLDS_KEY);
    if (!raw) return { ...DEFAULT_POINT_THRESHOLDS };
    return normalizePointThresholds(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_POINT_THRESHOLDS };
  }
}

export function setStoredPointThresholds(thresholds) {
  const normalized = normalizePointThresholds(thresholds);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CALENDAR_POINT_THRESHOLDS_KEY, JSON.stringify(normalized));
    } catch {
      // best-effort
    }
  }
  return normalized;
}
