import { useCallback, useSyncExternalStore } from 'react';
import { upsertUiPreferences } from '@/lib/uiPreferences';
import { sanitizeMissedMap, toggleInMissedMap } from './missedAssignmentsMap';

export { sanitizeMissedMap };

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
  const raw = JSON.stringify(clean);
  cachedRaw = raw;
  cachedMap = clean;
  try {
    window.localStorage.setItem(MISSED_ASSIGNMENTS_KEY, raw);
  } catch {
    // best-effort (mantém cachedMap atualizado em memória)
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
  setStoredMissedAssignments(toggleInMissedMap(getStoredMissedAssignments(), courseId, assignmentId), {
    syncRemote: true,
  });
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
