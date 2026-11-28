'use client';

import { useRole } from './ViewRoleProvider';

/**
 * Guarda declarativo de UI baseado na matriz centralizada `can(role, action)` (ADR-0028).
 * - Estado neutro enquanto `rolesLoaded=false` (não monta conteúdo restrito).
 * - Aceita `action` (ex.: 'importQuestions', 'useAI') e/ou `allow` (ex.: ['teacher', 'ta']).
 * - Quando `NEXT_PUBLIC_ROLES_ENABLED !== 'true'`, libera o conteúdo sem alterar o fluxo atual.
 */
export default function RoleGuard({
  action = null,
  allow = null,
  courseId = null,
  fallback = null,
  loadingFallback = null,
  children,
}) {
  const { role, rolesLoaded, can, rolesFeatureEnabled } = useRole(courseId);

  if (!rolesFeatureEnabled) {
    return children;
  }

  if (!rolesLoaded) {
    return loadingFallback;
  }

  const okAction = action ? can(action) : true;
  const okAllow = Array.isArray(allow) ? allow.includes(role) : true;

  if (!okAction || !okAllow) {
    return fallback;
  }

  return children;
}
