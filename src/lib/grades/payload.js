// Monta o payload da aba Notas a partir das respostas cruas do Canvas
// (specs/capabilities/course-grades.md, ADR-0029). Puro e sem I/O: a rota
// busca, esta função decide escopo, pendências e o que cada papel pode ver.
// Pesos e regras de descarte dos grupos: ADR-0032.
import { normalizeRules } from './gradeRules.js';

// Atividade que conta para a consolidação: publicada, com pontos, na nota final.
export function isGradable(a) {
  return a && a.published !== false && Number(a.points_possible) > 0 && !a.omit_from_final_grade;
}

// Se alguma estiver marcada para o SIS, só as marcadas; senão, todas.
export function pickScope(assignments) {
  const gradable = assignments.filter(isGradable);
  const sis = gradable.filter((a) => a.post_to_sis);
  return sis.length ? { scope: 'sis', list: sis } : { scope: 'all', list: gradable };
}

function shortName(name) {
  const n = String(name || '').trim();
  return n.length > 16 ? `${n.slice(0, 15).trimEnd()}…` : n;
}

// Nota final do Canvas (0–100) da matrícula de aluno, quando exposta.
function finalScoreOf(u) {
  const e = (u.enrollments || []).find((x) => x.grades && x.grades.final_score != null);
  return e ? Number(e.grades.final_score) : null;
}

const scoreOf = (sub) => (sub && !sub.excused && sub.score != null ? Number(sub.score) : null);

/**
 * @param {{role:'teacher'|'student', assignments:any[], groups:any[], submissions:any[],
 *   students?:any[], self?:{id:number,name:string}, now?:number}} input
 */
export function buildGradesPayload({
  role,
  assignments,
  groups,
  submissions,
  students = [],
  self,
  weightedCourse = false,
  now = Date.now(),
}) {
  const { scope, list } = pickScope(assignments);
  const bySub = new Map(); // `${user}:${assignment}` -> score
  const gradedAnywhere = new Set();
  const excusedBy = new Map(); // user -> Set(assignment)
  const awaitingBy = new Map(); // user -> Set(assignment): entregue e ainda sem correção
  for (const s of submissions) {
    if (!s.excused && s.score == null && (s.workflow_state === 'submitted' || s.workflow_state === 'pending_review')) {
      if (!awaitingBy.has(s.user_id)) awaitingBy.set(s.user_id, new Set());
      awaitingBy.get(s.user_id).add(s.assignment_id);
    }
    if (s.excused) {
      if (!excusedBy.has(s.user_id)) excusedBy.set(s.user_id, new Set());
      excusedBy.get(s.user_id).add(s.assignment_id);
    }
    const v = scoreOf(s);
    bySub.set(`${s.user_id}:${s.assignment_id}`, v);
    if (v != null) gradedAnywhere.add(s.assignment_id);
  }

  const usedGroupIds = new Set(list.map((a) => a.assignment_group_id));
  const outGroups = [...groups]
    .filter((g) => usedGroupIds.has(g.id))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((g, i) => ({
      id: g.id,
      name: g.name,
      colorIndex: i % 8,
      weight: Number(g.group_weight) || 0,
      rules: normalizeRules(g.rules),
    }));
  const weighted = Boolean(weightedCourse) && outGroups.reduce((a, g) => a + g.weight, 0) > 0;
  const hasRules = outGroups.some((g) => g.rules);
  const grading = { mode: weighted || hasRules ? 'canvas' : 'points', weighted, hasRules };

  const people =
    role === 'teacher'
      ? students.map((u) => ({
          id: u.id,
          name: u.name,
          state: u.enrollments?.[0]?.enrollment_state || 'active',
          canvasFinal: finalScoreOf(u),
        }))
      : self?.id != null
        ? [{ id: self.id, name: self.name || 'Aluno', state: 'active' }]
        : [];

  const items = list
    .map((a) => {
      const due = a.due_at ? Date.parse(a.due_at) : null;
      const pending =
        role === 'teacher'
          ? !gradedAnywhere.has(a.id)
          : !people.some((p) => bySub.get(`${p.id}:${a.id}`) != null) && !(due != null && due < now);
      return {
        id: a.id,
        name: a.name,
        short: shortName(a.name),
        group: a.assignment_group_id,
        max: Number(a.points_possible),
        due: a.due_at || null,
        pending,
        position: a.position ?? 0,
        _order: [a.assignment_group_id, a.position ?? 0],
      };
    })
    .sort((x, y) => {
      const gi = (id) => outGroups.findIndex((g) => g.id === id);
      return gi(x.group) - gi(y.group) || x.position - y.position;
    })
    .map(({ _order, position, ...rest }) => rest);

  const outStudents = people
    .map((p) => ({
      id: p.id,
      name: p.name,
      state: p.state,
      canvasFinal: p.canvasFinal ?? null,
      awaiting: items.filter((i) => awaitingBy.get(p.id)?.has(i.id)).map((i) => i.id),
      excused: items.filter((i) => excusedBy.get(p.id)?.has(i.id)).map((i) => i.id),
      scores: Object.fromEntries(items.map((i) => [String(i.id), bySub.get(`${p.id}:${i.id}`) ?? null])),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  return { role, scope, grading, groups: outGroups, items, students: outStudents, generated: new Date(now).toISOString() };
}
