import { upsertUiPreferences } from '@/lib/uiPreferences';
import { isValidRole } from '@/lib/roles/permissions';

export const VIEW_ROLE_KEY = 'vertice:active-view-role';
export const VIEW_ROLE_BY_COURSE_KEY = 'vertice:active-view-role-by-course';

// Marca que o usuário trocou a visão neste carregamento de página. A
// sincronização inicial de ui_preferences (assíncrona) não deve sobrescrever
// essa escolha mais recente com o valor antigo vindo do banco.
let userChangedViewRole = false;
let userChangedCourseRole = false;

export function hasUserChangedViewRole() {
  return userChangedViewRole;
}

export function hasUserChangedCourseRole() {
  return userChangedCourseRole;
}

export function getStoredViewRole() {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(VIEW_ROLE_KEY);
    return isValidRole(value) ? value : null;
  } catch {
    return null;
  }
}

export function setStoredViewRole(role, { syncRemote = true } = {}) {
  if (typeof window === 'undefined' || !isValidRole(role)) return;
  try {
    window.localStorage.setItem(VIEW_ROLE_KEY, role);
  } catch {
    // best-effort
  }
  if (syncRemote) {
    userChangedViewRole = true;
    upsertUiPreferences({ active_view_mode: role }).catch(() => {});
  }
  window.dispatchEvent(new Event('vertice:view-role-change'));
}

export function getStoredRoleByCourse() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(VIEW_ROLE_BY_COURSE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean = {};
    for (const [cid, role] of Object.entries(parsed)) {
      if (isValidRole(role)) clean[String(cid)] = role;
    }
    return clean;
  } catch {
    return {};
  }
}

export function setStoredRoleByCourse(map, { syncRemote = false } = {}) {
  if (typeof window === 'undefined' || !map || typeof map !== 'object') return;
  const clean = {};
  for (const [cid, role] of Object.entries(map)) {
    if (isValidRole(role)) clean[String(cid)] = role;
  }
  try {
    window.localStorage.setItem(VIEW_ROLE_BY_COURSE_KEY, JSON.stringify(clean));
  } catch {
    // best-effort
  }
  if (syncRemote) {
    userChangedCourseRole = true;
    upsertUiPreferences({ active_role_by_course: clean }).catch(() => {});
  }
  window.dispatchEvent(new Event('vertice:view-role-change'));
}

export function setStoredRoleForCourse(courseId, role, { syncRemote = true } = {}) {
  if (typeof window === 'undefined' || courseId == null || !isValidRole(role)) return;
  const current = getStoredRoleByCourse();
  const next = { ...current, [String(courseId)]: role };
  setStoredRoleByCourse(next, { syncRemote });
}
