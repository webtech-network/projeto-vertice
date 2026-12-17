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
