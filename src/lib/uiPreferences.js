import { createSupabaseBrowserClient } from '@/lib/supabaseBrowserClient';

// Mapeamento de campo camelCase (app) <-> snake_case (Postgres) — mesmo
// padrão de tasksRepo.js/workspacesRepo.js.
export function toApp(row) {
  if (!row) return null;
  return {
    cardDensity: row.card_density,
    tasksView: row.tasks_view,
    groupByProject: row.group_by_project,
    collapsedColumns: row.collapsed_columns || [],
    activeWorkspaceId: row.active_workspace_id,
    activeWorkspaceIds: row.active_workspace_ids ?? null,
    theme: row.theme,
    themePalette: row.theme_palette ?? null,
    sidebarCollapsed: row.sidebar_collapsed,
    activeViewMode: row.active_view_mode ?? null,
    activeRoleByCourse: row.active_role_by_course && typeof row.active_role_by_course === 'object' ? row.active_role_by_course : {},
    studentGradeSelections:
      row.student_grade_selections && typeof row.student_grade_selections === 'object'
        ? row.student_grade_selections
        : {},
    // null = coluna ausente (migração 20 não aplicada): não sobrescreve o
    // que está salvo no navegador. Coluna presente e vazia = {} (limpa o
    // navegador, para não herdar marcações de outra conta).
    missedAssignments: !('missed_assignments' in row)
      ? null
      : row.missed_assignments && typeof row.missed_assignments === 'object'
        ? row.missed_assignments
        : {},
    // null = coluna ausente (migração 21 não aplicada), mesmo critério acima.
    messagePreferences: !('message_preferences' in row)
      ? null
      : row.message_preferences && typeof row.message_preferences === 'object'
        ? row.message_preferences
        : {},
    courseTabsOrder: Array.isArray(row.course_tabs_order) ? row.course_tabs_order : [],
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

// null quando o usuário ainda não tem linha (primeiro acesso depois do
// deploy) — UiPreferencesSync.jsx trata isso como "semeia do localStorage
// atual" em vez de "aplica os valores".
export async function getUiPreferences() {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.from('ui_preferences').select('*').maybeSingle();
  if (error) throw error;
  return toApp(data);
}

// Upsert parcial — só os campos presentes em `patch` (já em snake_case,
// nome de coluna) são tocados; o resto da linha mantém o valor atual (ou o
// default da coluna, na primeira escrita). user_id nunca precisa ser
// passado — a coluna tem `default auth.uid()`, mesmo padrão de
// shortcuts.js/courseNotesRepo.js.
export async function upsertUiPreferences(patch) {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from('ui_preferences').upsert(patch, { onConflict: 'user_id' });
  if (error) throw error;
}
