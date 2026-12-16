import { useCallback, useSyncExternalStore } from 'react';
import { upsertUiPreferences } from '@/lib/uiPreferences';

// Atividades vencidas que o aluno marcou como "não entregue"
// (specs/capabilities/student-course-overview.md). Mesmo padrão de
// studentGradePreferences.js: localStorage + write-through em ui_preferences.

export const MISSED_ASSIGNMENTS_KEY = 'vertice:missed-assignments';
const CHANGE_EVENT = 'vertice:missed-assignments-change';
const EMPTY = Object.freeze({});

let userChanged = false;
let syncTimer = null;
let cachedRaw;
let cachedMap = EMPTY;

export function hasUserChangedMissedAssignments() {
  return userChanged;
}

export function sanitizeMissedMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const clean = {};
  for (const [courseId, ids] of Object.entries(map)) {
    if (!Array.isArray(ids)) continue;
    const list = [...new Set(ids.map(String).filter(Boolean))];
    if (list.length) clean[String(courseId)] = list;
  }
  return clean;
}

export function getStoredMissedAssignments() {
  if (typeof window === 'undefined') return EMPTY;
  let raw = null;
  try {
    raw = window.localStorage.getItem(MISSED_ASSIGNMENTS_KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cachedRaw) return cachedMap;
  cachedRaw = raw;
  try {
    cachedMap = raw ? sanitizeMissedMap(JSON.parse(raw)) : EMPTY;
  } catch {
    cachedMap = EMPTY;
  }
  return cachedMap;
}

export function setStoredMissedAssignments(map, { syncRemote = false } = {}) {
  if (typeof window === 'undefined') return;
  const clean = sanitizeMissedMap(map);
  try {
    window.localStorage.setItem(MISSED_ASSIGNMENTS_KEY, JSON.stringify(clean));
  } catch {
    // best-effort
  }
  if (syncRemote) {
    userChanged = true;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      upsertUiPreferences({ missed_assignments: clean }).catch(() => {});
    }, 450);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function toggleMissedAssignment(courseId, assignmentId) {
  const current = getStoredMissedAssignments();
  const key = String(courseId);
  const id = String(assignmentId);
  const list = current[key] ?? [];
  const nextList = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  setStoredMissedAssignments({ ...current, [key]: nextList }, { syncRemote: true });
}

function subscribe(callback) {
  const onStorage = (e) => {
    if (e.key === null || e.key === MISSED_ASSIGNMENTS_KEY) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}

// Mapa inteiro { courseId: [assignmentId] }, reativo entre componentes e abas.
export function useMissedAssignments() {
  const map = useSyncExternalStore(subscribe, getStoredMissedAssignments, () => EMPTY);
  const toggle = useCallback((courseId, assignmentId) => toggleMissedAssignment(courseId, assignmentId), []);
  return { map, toggle };
}
