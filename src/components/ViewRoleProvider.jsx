'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useCanvasStatusQuery } from '@/lib/query/canvasQueries';
import { resolveCourseView, resolveViewRole } from '@/lib/courseRoles';
import {
  getStoredRoleByCourse,
  getStoredViewRole,
  setStoredRoleForCourse,
  setStoredViewRole,
} from '@/lib/viewRolePreference';
import {
  can as canRole,
  isRolesFeatureEnabled,
  isValidRole,
  toLegacyViewRole,
} from '@/lib/roles/permissions';
import { getActiveRole } from '@/lib/roles/activeRole';
import { ensureUiPreferencesSynced } from './UiPreferencesSync';

const ViewRoleContext = createContext({
  viewRole: 'teacher',
  setViewRole: () => {},
  availableRoles: [],
  canSwitchRole: true,
  isStudentOnly: false,
  isTeacherView: false,
  isStudentView: false,
  rolesLoaded: false,
  // Campos granulares (ADR-0028)
  granularRoles: [],
  rolesByCourse: {},
  storedRole: null,
  storedRoleByCourse: {},
  setGranularRole: () => {},
  canvasConnected: false,
  statusError: false,
  refetchStatus: () => {},
  tokenInvalid: false,
  rolesStale: false,
  rolesFeatureEnabled: false,
});

export function useViewRole() {
  return useContext(ViewRoleContext);
}

/**
 * Hook granular de papel e permissões (ADR-0028).
 * Aceita `courseId` opcional para resolver o papel no escopo de um curso específico.
 */
export function useRole(courseId = null, workspaceCourseIds = null) {
  const ctx = useContext(ViewRoleContext);

  const resolved = useMemo(() => {
    if (!ctx.rolesFeatureEnabled) {
      // Modo padrão: uma visão do Canvas Tools para a conta (switch do Topbar).
      // Num curso em que a pessoa tem um papel só, vale o desse curso.
      const courseRoles = courseId != null ? ctx.rolesByCourse?.[String(courseId)] : null;
      if (courseId == null) {
        return {
          role: ctx.viewRole,
          scopedRoles: ctx.canSwitchRole ? ['teacher', 'student'] : [ctx.viewRole],
          canSwitch: ctx.canSwitchRole,
        };
      }
      const view = resolveCourseView({
        courseRoles,
        viewRole: ctx.viewRole,
        canSwitchRole: ctx.canSwitchRole,
      });
      return { role: view.role, scopedRoles: view.views, canSwitch: view.canSwitch };
    }
    return getActiveRole({
      granularRoles: ctx.granularRoles,
      rolesByCourse: ctx.rolesByCourse,
      courseId,
      workspaceCourseIds,
      activeRole: ctx.storedRole,
      activeRoleByCourse: ctx.storedRoleByCourse,
      enabled: true,
    });
  }, [ctx, courseId, workspaceCourseIds]);

  const setRole = useCallback(
    (nextRole) => {
      // Modo padrão: o switch é da conta (vale para todo o Canvas Tools).
      if (!ctx.rolesFeatureEnabled) ctx.setViewRole(nextRole);
      else ctx.setGranularRole(nextRole, courseId);
    },
    [ctx, courseId],
  );

  const can = useCallback(
    (action) => {
      if (!ctx.rolesFeatureEnabled) return true;
      if (!ctx.rolesLoaded) return false;
      return canRole(resolved.role, action, { enabled: true });
    },
    [ctx.rolesFeatureEnabled, ctx.rolesLoaded, resolved.role],
  );

  return {
    role: resolved.role,
    // Visão binária do papel NESTE curso (substitui o `isStudentView` global
    // dentro de telas de curso).
    isStudentView: ctx.rolesLoaded && toLegacyViewRole(resolved.role) === 'student',
    scopedRoles: resolved.scopedRoles,
    canSwitch: resolved.canSwitch,
    setRole,
    can,
    rolesLoaded: ctx.rolesLoaded,
    canvasConnected: ctx.canvasConnected,
    statusError: ctx.statusError,
    refetchStatus: ctx.refetchStatus,
    tokenInvalid: ctx.tokenInvalid,
    rolesStale: ctx.rolesStale,
    rolesFeatureEnabled: ctx.rolesFeatureEnabled,
  };
}

/**
 * Gerencia a visão ativa do usuário:
 * - Quando `NEXT_PUBLIC_ROLES_ENABLED !== 'true'`: preserva 100% o comportamento
 *   do ADR-0027 (`teacher` | `student`).
 * - Quando `NEXT_PUBLIC_ROLES_ENABLED === 'true'`: ativa os 5 papéis granulares
 *   do ADR-0028 com escopo global/curso e matriz `can(role, action)`.
 */
export function ViewRoleProvider({ children, initialStatus = null }) {
  const rolesFeatureEnabled = isRolesFeatureEnabled();
  const statusQuery = useCanvasStatusQuery();
  const statusData = statusQuery.data ?? initialStatus;
  const [storedRole, setStoredRole] = useState(null);
  const [storedRoleByCourse, setStoredRoleByCourse] = useState({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setStoredRole(getStoredViewRole());
    setStoredRoleByCourse(getStoredRoleByCourse());
    setHydrated(true);
    let cancelled = false;
    ensureUiPreferencesSynced()
      .then(() => {
        if (!cancelled) {
          setStoredRole(getStoredViewRole());
          setStoredRoleByCourse(getStoredRoleByCourse());
        }
      })
      .catch(() => {});

    const syncFromStorage = () => {
      setStoredRole(getStoredViewRole());
      const nextByCourse = getStoredRoleByCourse();
      setStoredRoleByCourse((prev) =>
        JSON.stringify(prev) === JSON.stringify(nextByCourse) ? prev : nextByCourse,
      );
    };
    window.addEventListener('storage', syncFromStorage);
    window.addEventListener('vertice:view-role-change', syncFromStorage);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener('vertice:view-role-change', syncFromStorage);
    };
  }, []);

  const availableRoles = useMemo(() => {
    const roles = statusData?.roles;
    return Array.isArray(roles) ? roles : [];
  }, [statusData?.roles]);

  const granularRoles = useMemo(() => {
    const roles = statusData?.granularRoles;
    if (Array.isArray(roles) && roles.length > 0) return roles;
    return availableRoles;
  }, [statusData?.granularRoles, availableRoles]);

  const rolesByCourse = useMemo(() => {
    const map = statusData?.rolesByCourse;
    return map && typeof map === 'object' ? map : {};
  }, [statusData?.rolesByCourse]);

  const canvasConnected = Boolean(statusData?.connected);
  const statusError = Boolean(statusQuery.isError && statusData == null);
  const refetchStatus = statusQuery.refetch;
  const tokenInvalid = Boolean(statusData?.tokenInvalid);
  const rolesStale = Boolean(statusData?.rolesStale);

  const legacyResolved = useMemo(
    () => resolveViewRole({ status: statusData ?? null, storedRole }),
    [statusData, storedRole],
  );

  const granularResolved = useMemo(
    () =>
      getActiveRole({
        granularRoles,
        rolesByCourse,
        activeRole: storedRole,
        activeRoleByCourse: storedRoleByCourse,
        enabled: rolesFeatureEnabled,
      }),
    [granularRoles, rolesByCourse, storedRole, storedRoleByCourse, rolesFeatureEnabled],
  );

  const viewRole = rolesFeatureEnabled ? toLegacyViewRole(granularResolved.role) : legacyResolved.viewRole;
  const canSwitchRole = rolesFeatureEnabled ? granularResolved.canSwitch : legacyResolved.canSwitchRole;

  const setViewRole = useCallback(
    (nextRole) => {
      if (!rolesFeatureEnabled) {
        if (legacyResolved.isStudentOnly && nextRole !== 'student') return;
        if (nextRole !== 'teacher' && nextRole !== 'student') return;
      } else if (!isValidRole(nextRole)) {
        return;
      }
      setStoredRole(nextRole);
      setStoredViewRole(nextRole);
    },
    [rolesFeatureEnabled, legacyResolved.isStudentOnly],
  );

  const setGranularRole = useCallback(
    (nextRole, courseId = null) => {
      if (!isValidRole(nextRole)) return;
      if (!rolesFeatureEnabled) {
        // Modo legado só conhece teacher | student, e conta só de aluno não vira docente.
        if (nextRole !== 'teacher' && nextRole !== 'student') return;
        if (legacyResolved.isStudentOnly && nextRole !== 'student') return;
      }
      if (courseId != null) {
        setStoredRoleByCourse((prev) => ({ ...prev, [String(courseId)]: nextRole }));
        setStoredRoleForCourse(courseId, nextRole);
        return;
      }
      setStoredRole(nextRole);
      setStoredViewRole(nextRole);
    },
    [rolesFeatureEnabled, legacyResolved.isStudentOnly],
  );

  // Com `initialStatus` vindo do SSR já temos os papéis na primeira pintura;
  // sem ele, aguarda o statusQuery resolver (não usa `!isLoading` porque o
  // PersistQueryClientProvider pausa a query durante a leitura do IndexedDB).
  const rolesLoaded = hydrated && (statusData != null || statusQuery.isError);

  const value = useMemo(
    () => ({
      viewRole,
      setViewRole,
      availableRoles,
      canSwitchRole,
      isStudentOnly: legacyResolved.isStudentOnly,
      isTeacherView: rolesLoaded && viewRole === 'teacher',
      isStudentView: rolesLoaded && viewRole === 'student',
      rolesLoaded,
      granularRoles,
      rolesByCourse,
      storedRole,
      storedRoleByCourse,
      setGranularRole,
      canvasConnected,
      statusError,
      refetchStatus,
      tokenInvalid,
      rolesStale,
      rolesFeatureEnabled,
    }),
    [
      viewRole,
      setViewRole,
      availableRoles,
      canSwitchRole,
      legacyResolved.isStudentOnly,
      rolesLoaded,
      granularRoles,
      rolesByCourse,
      storedRole,
      storedRoleByCourse,
      setGranularRole,
      canvasConnected,
      statusError,
      refetchStatus,
      tokenInvalid,
      rolesStale,
      rolesFeatureEnabled,
    ],
  );

  return <ViewRoleContext.Provider value={value}>{children}</ViewRoleContext.Provider>;
}
