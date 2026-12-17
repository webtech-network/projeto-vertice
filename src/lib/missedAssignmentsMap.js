// Regras puras do mapa { courseId: assignmentId[] } de "não entregue"
// (sem localStorage nem Supabase, para poderem ser testadas em node).

export function sanitizeMissedMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const clean = {};
  for (const [courseId, ids] of Object.entries(map)) {
    if (!Array.isArray(ids)) continue;
    const list = [...new Set(ids.map(String).filter(Boolean))];
    if (list.length) clean[String(courseId)] = list;
  }
  return clean;
}

// Marca ou desmarca uma atividade; devolve um mapa novo já saneado.
export function toggleInMissedMap(map, courseId, assignmentId) {
  const current = sanitizeMissedMap(map);
  const key = String(courseId);
  const id = String(assignmentId);
  const list = current[key] ?? [];
  const nextList = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  return sanitizeMissedMap({ ...current, [key]: nextList });
}
