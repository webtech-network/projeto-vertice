// Preferências que são dados de UMA conta (ids de cursos/atividades dela),
// não do dispositivo: num navegador compartilhado não podem passar para a
// próxima conta que entrar. Tema, sidebar, ordem das abas etc. continuam,
// porque são do dispositivo.
// Mesmas chaves de missedAssignments.js, studentGradePreferences.js,
// viewRolePreference.js, messagePreferences.js e messageLocalStores.js (repetidas aqui para este módulo não depender do
// cliente Supabase e poder ser testado em node).
export const USER_SCOPED_PREFERENCE_KEYS = [
  'vertice:missed-assignments',
  'vertice:student-grade-selections',
  'vertice:active-view-role-by-course',
  'vertice:message-preferences',
  'vertice:message-triage',
  'vertice:message-drafts',
];

const WINDOW_DRAFT_PREFIX = 'vertice:message-window-draft:';

export function clearUserScopedPreferences(storage = globalThis.window?.localStorage) {
  if (!storage) return;
  for (const key of USER_SCOPED_PREFERENCE_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      // best-effort: não pode impedir o logout
    }
  }
  try {
    const dynamicKeys = [];
    for (let i = 0; i < (storage.length ?? 0); i += 1) {
      const k = storage.key?.(i);
      if (typeof k === 'string' && k.startsWith(WINDOW_DRAFT_PREFIX)) dynamicKeys.push(k);
    }
    for (const key of dynamicKeys) storage.removeItem(key);
  } catch {
    // best-effort
  }
}
