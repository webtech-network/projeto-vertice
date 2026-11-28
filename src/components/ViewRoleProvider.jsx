'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useCanvasStatusQuery } from '@/lib/query/canvasQueries';
import { resolveViewRole } from '@/lib/courseRoles';
import { getStoredViewRole, setStoredViewRole } from '@/lib/viewRolePreference';
import { ensureUiPreferencesSynced } from './UiPreferencesSync';

const ViewRoleContext = createContext({
  viewRole: 'teacher',
  setViewRole: () => {},
  availableRoles: [],
  canSwitchRole: true,
  // Estado neutro até os papéis carregarem (rolesLoaded=false): nenhuma das
  // duas visões é afirmada, para não exibir UI de professor a um aluno.
  isTeacherView: false,
  isStudentView: false,
  rolesLoaded: false,
});

export function useViewRole() {
  return useContext(ViewRoleContext);
}

/**
 * Gerencia a visão ativa do usuário ('teacher' | 'student'), combinando:
 * 1. Os papéis detectados no Canvas (integrations.metadata.roles via /api/canvas/status)
 * 2. A preferência individual salva (localStorage + ui_preferences.active_view_mode)
 *
 * Regras (ADR-0027):
 * - Conta exclusivamente 'student' no Canvas: visão fixa em 'student'.
 * - Conta com 'teacher' (sozinho ou com 'student'): pode alternar livremente
 *   entre 'teacher' e 'student' (inclusive para pré-visualizar como aluno).
 * - Conta sem Canvas conectado ou sem roles gravados: usa preferência salva
 *   (default 'teacher' para compatibilidade) e permite alternar.
 */
export function ViewRoleProvider({ children }) {
  const statusQuery = useCanvasStatusQuery();
  const [storedRole, setStoredRole] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setStoredRole(getStoredViewRole());
    setHydrated(true);
    let cancelled = false;
    ensureUiPreferencesSynced()
      .then(() => {
        if (!cancelled) setStoredRole(getStoredViewRole());
      })
      .catch(() => {});

    const syncFromStorage = () => setStoredRole(getStoredViewRole());
    window.addEventListener('storage', syncFromStorage);
    window.addEventListener('vertice:view-role-change', syncFromStorage);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener('vertice:view-role-change', syncFromStorage);
    };
  }, []);

  const availableRoles = useMemo(() => {
    const roles = statusQuery.data?.roles;
    return Array.isArray(roles) ? roles : [];
  }, [statusQuery.data?.roles]);

  // Regras em resolveViewRole (courseRoles.js). Sem status (falha na consulta)
  // vale o menor privilégio: visão Aluno, sem alternância. Papéis valem mesmo
  // com token inválido (`connected: false`).
  const { viewRole, canSwitchRole, isStudentOnly } = useMemo(
    () => resolveViewRole({ status: statusQuery.data ?? null, storedRole }),
    [statusQuery.data, storedRole],
  );

  const setViewRole = useCallback(
    (nextRole) => {
      if (isStudentOnly && nextRole !== 'student') return;
      if (nextRole !== 'teacher' && nextRole !== 'student') return;
      setStoredRole(nextRole);
      setStoredViewRole(nextRole);
    },
    [isStudentOnly],
  );

  // Carregado = preferência local lida e status do Canvas resolvido (sucesso
  // ou erro). Não espera o sync remoto de ui_preferences, que pode demorar:
  // ele só refina a preferência depois. Antes disso a visão é neutra.
  const rolesLoaded = hydrated && !statusQuery.isLoading;

  const value = useMemo(
    () => ({
      viewRole,
      setViewRole,
      availableRoles,
      canSwitchRole,
      isTeacherView: rolesLoaded && viewRole === 'teacher',
      isStudentView: rolesLoaded && viewRole === 'student',
      rolesLoaded,
    }),
    [viewRole, setViewRole, availableRoles, canSwitchRole, rolesLoaded],
  );

  return <ViewRoleContext.Provider value={value}>{children}</ViewRoleContext.Provider>;
}
