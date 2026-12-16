import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRules, ruleLabel, dropAssignments, evaluateCourse } from '../src/lib/grades/gradeRules.js';
import { buildGradesPayload } from '../src/lib/grades/payload.js';
import { consolidate, reconcileWithCanvas } from '../src/lib/grades/consolidate.js';

const e = (id, group, score, total) => ({ id, group, score, total });

test('normalizeRules: ausente/vazio vira null; normaliza ids', () => {
  assert.equal(normalizeRules(undefined), null);
  assert.equal(normalizeRules({}), null);
  assert.equal(normalizeRules({ never_drop: [1] }), null);
  assert.deepEqual(normalizeRules({ drop_lowest: 1, never_drop: ['5', 6] }), {
    dropLowest: 1,
    dropHighest: 0,
    neverDrop: [5, 6],
  });
  assert.match(ruleLabel({ dropLowest: 1, dropHighest: 0, neverDrop: [] }), /menor/);
});

test('drop_lowest descarta a pior nota (pontos iguais)', () => {
  const r = dropAssignments([e(1, 1, 10, 10), e(2, 1, 4, 10), e(3, 1, 8, 10)], { dropLowest: 1, dropHighest: 0, neverDrop: [] });
  assert.deepEqual(r.dropped.map((x) => x.id), [2]);
  assert.equal(r.kept.length, 2);
});

test('drop_highest descarta a melhor nota', () => {
  const r = dropAssignments([e(1, 1, 10, 10), e(2, 1, 4, 10), e(3, 1, 8, 10)], { dropLowest: 0, dropHighest: 1, neverDrop: [] });
  assert.deepEqual(r.dropped.map((x) => x.id), [1]);
});

test('never_drop protege a tarefa', () => {
  const r = dropAssignments([e(1, 1, 0, 10), e(2, 1, 4, 10), e(3, 1, 8, 10)], { dropLowest: 1, dropHighest: 0, neverDrop: [1] });
  assert.deepEqual(r.dropped.map((x) => x.id), [2]);
});

test('limites: nunca descarta todas; highest zera se lowest+highest >= n', () => {
  const two = [e(1, 1, 1, 10), e(2, 1, 9, 10)];
  assert.equal(dropAssignments(two, { dropLowest: 5, dropHighest: 0, neverDrop: [] }).kept.length, 1);
  assert.equal(dropAssignments(two, { dropLowest: 1, dropHighest: 1, neverDrop: [] }).dropped.length, 1);
});

test('pontos diferentes: descarta pelo aproveitamento, não pelo valor absoluto', () => {
  // 5/50 (10%) é pior que 8/10 (80%) mesmo valendo mais pontos
  const r = dropAssignments([e(1, 1, 5, 50), e(2, 1, 8, 10), e(3, 1, 3, 10)], { dropLowest: 1, dropHighest: 0, neverDrop: [] });
  assert.deepEqual(r.dropped.map((x) => x.id), [1]);
});

test('sem pesos: soma de pontos mantidos ÷ possível × 100, com descarte', () => {
  const groups = [{ id: 1, weight: 0, rules: { dropLowest: 1, dropHighest: 0, neverDrop: [] } }];
  const r = evaluateCourse({ groups, entries: [e(1, 1, 10, 10), e(2, 1, 0, 10), e(3, 1, 5, 10)], weighted: false });
  assert.equal(r.total, 75);
  assert.ok(r.dropped.has(2));
});

test('com pesos: média ponderada dos grupos', () => {
  const groups = [{ id: 1, weight: 40 }, { id: 2, weight: 60 }];
  const r = evaluateCourse({ groups, entries: [e(1, 1, 5, 10), e(2, 2, 10, 10)], weighted: true });
  assert.equal(r.total, 80); // 0,5×40 + 1×60
  assert.equal(r.byGroup[1], 20);
});

test('pesos somando menos de 100 são reescalados; grupo sem pontos sai da conta', () => {
  const groups = [{ id: 1, weight: 30 }, { id: 2, weight: 20 }, { id: 3, weight: 50 }];
  const r = evaluateCourse({ groups, entries: [e(1, 1, 10, 10), e(2, 2, 0, 10)], weighted: true });
  assert.equal(r.total, 60); // (30)/(30+20) × 100
});

test('pesos acima de 100 não reescalam', () => {
  const groups = [{ id: 1, weight: 60 }, { id: 2, weight: 60 }];
  const r = evaluateCourse({ groups, entries: [e(1, 1, 10, 10), e(2, 2, 10, 10)], weighted: true });
  assert.equal(r.total, 120);
});

// ---------- integração payload + consolidate ----------
const asg = (id, group, pts, extra = {}) => ({
  id, name: `T${id}`, assignment_group_id: group, points_possible: pts, published: true, position: id, ...extra,
});

function build(extra = {}) {
  return buildGradesPayload({
    role: 'teacher',
    assignments: [asg(1, 10, 10), asg(2, 10, 10), asg(3, 20, 10)],
    groups: [
      { id: 10, name: 'Provas', position: 1, group_weight: 70, rules: { drop_lowest: 1 } },
      { id: 20, name: 'Listas', position: 2, group_weight: 30 },
    ],
    submissions: [
      { user_id: 1, assignment_id: 1, score: 10 },
      { user_id: 1, assignment_id: 2, score: 2 },
      { user_id: 1, assignment_id: 3, score: 6 },
      { user_id: 2, assignment_id: 1, score: 5 },
      { user_id: 2, assignment_id: 2, excused: true, score: null },
      { user_id: 2, assignment_id: 3, score: 10 },
    ],
    students: [
      { id: 1, name: 'Ana', enrollments: [{ enrollment_state: 'active', grades: { final_score: 88 } }] },
      { id: 2, name: 'Bia', enrollments: [{ enrollment_state: 'active', grades: { final_score: 65 } }] },
    ],
    ...extra,
  });
}

test('payload: sem pesos nem regras mantém o modo points', () => {
  const p = buildGradesPayload({
    role: 'teacher',
    assignments: [asg(1, 10, 10)],
    groups: [{ id: 10, name: 'G', group_weight: 50 }],
    submissions: [],
    students: [],
    weightedCourse: false,
  });
  assert.equal(p.grading.mode, 'points');
});

test('payload: pesos só valem com o curso ponderado', () => {
  assert.equal(build({ weightedCourse: false }).grading.weighted, false);
  const p = build({ weightedCourse: true });
  assert.equal(p.grading.mode, 'canvas');
  assert.equal(p.grading.weighted, true);
  assert.deepEqual(p.groups[0].rules, { dropLowest: 1, dropHighest: 0, neverDrop: [] });
  assert.deepEqual(p.students.find((s) => s.name === 'Bia').excused, [2]);
  assert.equal(p.students.find((s) => s.name === 'Ana').canvasFinal, 88);
});

test('consolidate canvas: pesos, descarte e dispensa por aluno', () => {
  const c = consolidate(build({ weightedCourse: true }));
  const ana = c.students.find((s) => s.name === 'Ana');
  const bia = c.students.find((s) => s.name === 'Bia');
  assert.equal(ana.total, 88); // provas 10/10 (descarta 2) ×70 + listas 6/10 ×30
  assert.ok(ana.dropped.has(2));
  assert.equal(bia.total, 65); // provas: só T1 (5/10) ×70 = 35 + listas 10/10 ×30 = 30
  assert.equal(c.totalMax, 100);
  assert.equal(c.aprov, 60);
});

test('reconcileWithCanvas: confere e acusa divergências', () => {
  const ok = reconcileWithCanvas(consolidate(build({ weightedCourse: true })));
  assert.equal(ok.checked, 2);
  assert.equal(ok.mismatches.length, 0);
  const bad = build({ weightedCourse: true });
  bad.students[0].canvasFinal = 50;
  assert.equal(reconcileWithCanvas(consolidate(bad)).mismatches.length, 1);
});

// ---------- máximo possível com entregas aguardando correção ----------
import { abbreviate, abbreviateAll } from '../src/lib/grades/abbrev.js';

test('máximo possível: entrega aguardando correção conta pelo valor da tarefa', () => {
  const mk = (weightedCourse) =>
    buildGradesPayload({
      role: 'teacher',
      weightedCourse,
      assignments: [asg(1, 10, 10), asg(2, 10, 10)],
      groups: [{ id: 10, name: 'G', position: 1, group_weight: 100 }],
      submissions: [
        { user_id: 1, assignment_id: 1, score: 5, workflow_state: 'graded' },
        { user_id: 1, assignment_id: 2, score: null, workflow_state: 'submitted' },
        { user_id: 2, assignment_id: 1, score: 5, workflow_state: 'graded' },
        { user_id: 2, assignment_id: 2, score: 8, workflow_state: 'graded' },
        { user_id: 3, assignment_id: 1, score: 5, workflow_state: 'graded' },
        { user_id: 3, assignment_id: 2, score: null, workflow_state: 'unsubmitted' },
      ],
      students: [1, 2, 3].map((id) => ({ id, name: `A${id}`, enrollments: [{ enrollment_state: 'active' }] })),
    });
  for (const mode of [false, true]) {
    const c = consolidate(mk(mode));
    const by = Object.fromEntries(c.students.map((s) => [s.id, s]));
    // pontos: 5 + 10 = 15; modo canvas (um grupo, peso 100): 15/20 × 100 = 75
    assert.equal(by[1].max, mode ? 75 : 15, `aguardando correção (canvas=${mode})`);
    assert.equal(by[2].max, by[2].total);
    assert.equal(by[3].max, by[3].total); // não entregou: não conta como possível
  }
});

test('abbreviate: iniciais, números inteiros, palavra única e unicidade', () => {
  assert.equal(abbreviate('Lista de Exercícios 3'), 'LE3');
  assert.equal(abbreviate('Atividade Prática 02'), 'AP02');
  assert.equal(abbreviate('Provas'), 'Prov.');
  assert.equal(abbreviate('Quiz'), 'Quiz');
  assert.equal(abbreviate(''), '');
  assert.deepEqual(abbreviateAll(['Prova Final', 'Projeto Final', 'Prova Fixa']), ['PF', 'PF-2', 'PF-3']);
});

import { itemStats, percentile } from '../src/lib/grades/consolidate.js';

test('percentile e itemStats: quartis, desvio e % ≥ 60', () => {
  assert.equal(percentile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(percentile([1, 2, 3, 4], 0.25), 1.75);
  assert.equal(percentile([], 0.5), null);
  const mk = (v) => ({ sc: () => v });
  const pool = [mk(10), mk(6), mk(null), mk(2)];
  const st = itemStats({ id: 1, max: 10 }, pool);
  assert.equal(st.mean, 4.5);
  assert.equal(st.min, 0);
  assert.equal(st.max, 10);
  assert.equal(st.semNota, 1);
  assert.equal(st.aprovPct, 50);
  assert.equal(itemStats({ id: 1, max: 10 }, []), null);
});

import { itemInsights } from '../src/lib/grades/consolidate.js';

test('itemInsights: sinaliza maior/menor média e maior dispersão', () => {
  const mk = (id, vals) => {
    const pool = vals.map((v) => ({ sc: () => v }));
    const item = { id, max: 10, short: `T${id}` };
    return { item, st: itemStats(item, pool) };
  };
  const rows = [mk(1, [10, 10, 10]), mk(2, [0, 0, 0]), mk(3, [0, 10, 5]), mk(4, [5, 5, 5])];
  const ins = itemInsights(rows);
  assert.equal(ins.best.item.id, 1);
  assert.equal(ins.worst.item.id, 2);
  assert.equal(ins.spread.item.id, 3);
  const keys = (id) => (ins.flags.get(id) || []).map((f) => f.key);
  assert.ok(keys(1).includes('best'));
  assert.ok(keys(2).includes('worst'));
  assert.ok(keys(3).includes('spread'));
  assert.deepEqual(itemInsights([rows[0]]).best, null);
  assert.deepEqual(itemStats(rows[2].item, [{ sc: () => 0 }, { sc: () => 10 }]).bands, [1, 0, 0, 0, 1]);
});
