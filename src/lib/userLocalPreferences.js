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

export function clearUserScopedPreferences(storage = globalThis.window?.localStorage) {
  if (!storage) return;
  for (const key of USER_SCOPED_PREFERENCE_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      // best-effort: não pode impedir o logout
    }
  }
}
