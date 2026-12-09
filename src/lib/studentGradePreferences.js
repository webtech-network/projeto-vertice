import { upsertUiPreferences } from '@/lib/uiPreferences';

export const STUDENT_GRADE_SELECTIONS_KEY = 'vertice:student-grade-selections';

let userChangedSelections = false;
let syncTimer = null;

export function hasUserChangedStudentGradeSelections() {
  return userChangedSelections;
}

function sanitizeSelectionsMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const clean = {};
  for (const [courseId, entry] of Object.entries(map)) {
    const ids = Array.isArray(entry?.selectedIds)
      ? entry.selectedIds.map((id) => Number(id)).filter((id) => Number.isFinite(id))
      : Array.isArray(entry)
        ? entry.map((id) => Number(id)).filter((id) => Number.isFinite(id))
        : null;
    if (ids) {
      clean[String(courseId)] = { selectedIds: [...new Set(ids)] };
    }
  }
  return clean;
}

export function getStoredStudentGradeSelections() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STUDENT_GRADE_SELECTIONS_KEY);
    if (!raw) return {};
    return sanitizeSelectionsMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function getStoredCourseGradeSelection(courseId) {
  if (courseId == null) return null;
  const all = getStoredStudentGradeSelections();
  return all[String(courseId)]?.selectedIds ?? null;
}

export function setStoredStudentGradeSelections(map, { syncRemote = false } = {}) {
  if (typeof window === 'undefined') return;
  const clean = sanitizeSelectionsMap(map);
  try {
    window.localStorage.setItem(STUDENT_GRADE_SELECTIONS_KEY, JSON.stringify(clean));
  } catch {
    // best-effort
  }
  if (syncRemote) {
    userChangedSelections = true;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      upsertUiPreferences({ student_grade_selections: clean }).catch(() => {});
    }, 450);
  }
  window.dispatchEvent(new Event('vertice:student-grade-selections-change'));
}

export function setStoredCourseGradeSelection(courseId, selectedIds, { syncRemote = true } = {}) {
  if (typeof window === 'undefined' || courseId == null) return;
  const current = getStoredStudentGradeSelections();
  const next = {
    ...current,
    [String(courseId)]: {
      selectedIds: [...new Set((selectedIds || []).map((id) => Number(id)).filter((id) => Number.isFinite(id)))],
    },
  };
  setStoredStudentGradeSelections(next, { syncRemote });
}
