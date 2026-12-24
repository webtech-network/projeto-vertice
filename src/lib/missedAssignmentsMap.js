// Regras puras do mapa { courseId: assignmentId[] } de "não entregue"
// (sem localStorage nem Supabase, para poderem ser testadas em node).

const NUMERIC_ID = /^\d+$/;
const MAX_COURSES = 200;
const MAX_PER_COURSE = 500;

export function sanitizeMissedMap(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const clean = {};
  let courseCount = 0;
  for (const [courseId, ids] of Object.entries(map)) {
    if (!NUMERIC_ID.test(courseId) || !Array.isArray(ids)) continue;
    const list = [...new Set(ids.map((v) => String(v ?? '')).filter((id) => NUMERIC_ID.test(id)))].slice(
      0,
      MAX_PER_COURSE,
    );
    if (list.length) {
      clean[courseId] = list;
      courseCount += 1;
      if (courseCount >= MAX_COURSES) break;
    }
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
