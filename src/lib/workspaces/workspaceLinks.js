export const BASE_WORKSPACE_ID = 'base';

/**
 * Normaliza uma lista de IDs de destino para vínculos N:N de cursos/recursos,
 * removendo nulos, duplicados e o workspace sintético `base`.
 */
export function normalizeWorkspaceTargets(ids) {
  const seen = new Set();
  const out = [];
  for (const raw of ids ?? []) {
    if (raw == null || raw === '') continue;
    const id = String(raw);
    if (id === BASE_WORKSPACE_ID || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Calcula quais IDs devem ser desvinculados (`toDetach`) e vinculados (`toAttach`)
 * comparando o conjunto atual com os IDs de destino.
 */
export function diffWorkspaceTargets(currentIds, targetIds) {
  const current = new Set(normalizeWorkspaceTargets(currentIds));
  const targetList = normalizeWorkspaceTargets(targetIds);
  const target = new Set(targetList);

  const toDetach = [...current].filter((id) => !target.has(id));
  const toAttach = targetList.filter((id) => !current.has(id));

  return { target: targetList, toDetach, toAttach };
}

// Código do Postgres: não há chave única para o ON CONFLICT pedido.
const NO_MATCHING_UNIQUE_KEY = '42P10';

/**
 * Grava vínculos curso–workspace. Banco sem a migração 22 (um workspace por
 * curso): repete com a chave antiga, e o curso passa para o último workspace.
 */
export async function attachCourseLinks(supabase, rows) {
  const table = () => supabase.from('course_workspace_links');
  const { error } = await table().upsert(rows, {
    onConflict: 'user_id,course_id,workspace_id',
    ignoreDuplicates: true,
  });
  if (!error) return;
  if (error.code !== NO_MATCHING_UNIQUE_KEY) throw error;

  const lastByCourse = [...new Map(rows.map((row) => [row.course_id, row])).values()];
  const { error: legacyError } = await table().upsert(lastByCourse, { onConflict: 'user_id,course_id' });
  if (legacyError) throw legacyError;
}
