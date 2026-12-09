import { ROLES, isRolesFeatureEnabled } from './permissions.js';

/**
 * Resolve os papéis válidos no escopo atual:
 * 1. Curso específico (`courseId`) → papéis daquele curso (fallback global apenas quando `allowGlobalFallback=true`)
 * 2. Workspace ativo (`workspaceCourseIds`) → união dos papéis dos cursos do workspace
 * 3. Workspace base (sem filtro) → união global (`granularRoles`)
 */
export function getScopedRoles({
  granularRoles = [],
  rolesByCourse = {},
  courseId = null,
  workspaceCourseIds = null,
  allowGlobalFallback = true,
} = {}) {
  const normalizedGlobal = Array.isArray(granularRoles)
    ? ROLES.filter((r) => granularRoles.includes(r))
    : [];

  if (courseId != null) {
    const cid = String(courseId);
    const courseRoles = rolesByCourse?.[cid];
    if (Array.isArray(courseRoles) && courseRoles.length > 0) {
      return ROLES.filter((r) => courseRoles.includes(r));
    }
    return allowGlobalFallback ? normalizedGlobal : [];
  }

  if (Array.isArray(workspaceCourseIds) && workspaceCourseIds.length > 0) {
    const union = new Set();
    for (const cid of workspaceCourseIds) {
      for (const role of rolesByCourse?.[String(cid)] ?? []) {
        union.add(role);
      }
    }
    if (union.size > 0) {
      return ROLES.filter((r) => union.has(r));
    }
  }

  return normalizedGlobal;
}

/**
 * Calcula o papel ativo e se o seletor (dropdown) deve ser exibido.
 * Precedência: activeRoleByCourse[courseId] > activeRole > primeiro papel disponível.
 */
export function getActiveRole({
  granularRoles = [],
  rolesByCourse = {},
  courseId = null,
  workspaceCourseIds = null,
  activeRole = null,
  activeRoleByCourse = {},
  enabled = isRolesFeatureEnabled(),
} = {}) {
  if (!enabled) {
    return { role: 'teacher', scopedRoles: ['teacher'], canSwitch: false };
  }

  const scopedRoles = getScopedRoles({
    granularRoles,
    rolesByCourse,
    courseId,
    workspaceCourseIds,
  });

  if (scopedRoles.length === 0) {
    // Menor privilégio quando não há matrículas conhecidas
    return { role: 'observer', scopedRoles: [], canSwitch: false };
  }

  if (scopedRoles.length === 1) {
    return { role: scopedRoles[0], scopedRoles, canSwitch: false };
  }

  const coursePref = courseId != null ? activeRoleByCourse?.[String(courseId)] : null;
  if (coursePref && scopedRoles.includes(coursePref)) {
    return { role: coursePref, scopedRoles, canSwitch: true };
  }

  if (activeRole && scopedRoles.includes(activeRole)) {
    return { role: activeRole, scopedRoles, canSwitch: true };
  }

  return { role: scopedRoles[0], scopedRoles, canSwitch: true };
}
