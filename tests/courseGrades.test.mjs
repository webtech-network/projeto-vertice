import test from 'node:test';
import assert from 'node:assert/strict';
import { isGradable, pickScope, buildGradesPayload } from '../src/lib/grades/payload.js';
import {
  consolidate,
  itemMeanPct,
  countBySituation,
  computeClassHighlights,
  studentRank,
  scopeToGroup,
  filterStudents,
  fmt,
  stdev,
  normalCurveData,
  pendingActivities,
  APROV_PCT,
} from '../src/lib/grades/consolidate.js';

test('isGradable filtra não publicadas, sem pontos e omitidas da nota final', () => {
  assert.equal(isGradable({ published: true, points_possible: 10, omit_from_final_grade: false }), true);
  assert.equal(isGradable({ published: false, points_possible: 10 }), false);
  assert.equal(isGradable({ published: true, points_possible: 0 }), false);
  assert.equal(isGradable({ published: true, points_possible: 10, omit_from_final_grade: true }), false);
});

test('pickScope prioriza post_to_sis quando há alguma marcada e faz fallback para todas', () => {
  const mixed = [
    { id: 1, published: true, points_possible: 30, post_to_sis: true },
    { id: 2, published: true, points_possible: 10, post_to_sis: false },
  ];
  const sisScope = pickScope(mixed);
  assert.equal(sisScope.scope, 'sis');
  assert.deepEqual(sisScope.list.map((a) => a.id), [1]);

  const noSis = [
    { id: 1, published: true, points_possible: 30, post_to_sis: false },
    { id: 2, published: true, points_possible: 70, post_to_sis: false },
  ];
  const allScope = pickScope(noSis);
  assert.equal(allScope.scope, 'all');
  assert.deepEqual(allScope.list.map((a) => a.id), [1, 2]);
});

test('buildGradesPayload isola aluno e calcula pendentes e excused corretamente', () => {
  const groups = [
    { id: 10, name: 'Provas', position: 1 },
    { id: 20, name: 'Trabalhos', position: 2 },
  ];
  const assignments = [
    { id: 1, name: 'P1', assignment_group_id: 10, points_possible: 50, published: true, position: 1, due_at: '2026-03-01T00:00:00Z' },
    { id: 2, name: 'T1', assignment_group_id: 20, points_possible: 50, published: true, position: 1, due_at: '2026-12-31T00:00:00Z' },
  ];
  const submissions = [
    { user_id: 101, assignment_id: 1, score: 40, excused: false },
    { user_id: 102, assignment_id: 1, score: 20, excused: true },
  ];
  const students = [
    { id: 101, name: 'Ana', enrollments: [{ enrollment_state: 'active' }] },
    { id: 102, name: 'Bruno', enrollments: [{ enrollment_state: 'inactive' }] },
  ];

  const teacherPayload = buildGradesPayload({
    role: 'teacher',
    assignments,
    groups,
    submissions,
    students,
    now: Date.parse('2026-06-01T00:00:00Z'),
  });
  assert.equal(teacherPayload.students.length, 2);
  assert.equal(teacherPayload.items[0].pending, false); // P1 tem nota lançada
  assert.equal(teacherPayload.items[1].pending, true); // T1 sem nota para ninguém
  // Excused conta como null
  const bruno = teacherPayload.students.find((s) => s.id === 102);
  assert.equal(bruno.scores['1'], null);
  assert.equal(bruno.state, 'inactive');

  const studentPayload = buildGradesPayload({
    role: 'student',
    assignments,
    groups,
    submissions: submissions.filter((s) => s.user_id === 101),
    self: { id: 101, name: 'Ana' },
    now: Date.parse('2026-06-01T00:00:00Z'),
  });
  assert.equal(studentPayload.students.length, 1);
  assert.equal(studentPayload.students[0].id, 101);
});

test('consolidate calcula totais, situação (60%), ativos e médias', () => {
  const payload = {
    role: 'teacher',
    scope: 'all',
    groups: [
      { id: 10, name: 'Provas', colorIndex: 0 },
      { id: 20, name: 'Trabalhos', colorIndex: 1 },
    ],
    items: [
      { id: 1, name: 'P1', short: 'P1', group: 10, max: 60, due: null, pending: false },
      { id: 2, name: 'T1', short: 'T1', group: 20, max: 40, due: null, pending: true },
    ],
    students: [
      { id: 1, name: 'Aprovada', state: 'active', scores: { '1': 60, '2': null } },
      { id: 2, name: 'Depende', state: 'active', scores: { '1': 30, '2': null } },
      { id: 3, name: 'Critico', state: 'active', scores: { '1': 10, '2': null } },
      { id: 4, name: 'Inativo', state: 'inactive', scores: { '1': 0, '2': null } },
    ],
  };

  const c = consolidate(payload);
  assert.equal(c.totalMax, 100);
  assert.equal(c.releasedMax, 60);
  assert.equal(c.pendingMax, 40);
  assert.equal(c.aprov, APROV_PCT);

  const byId = Object.fromEntries(c.students.map((s) => [s.id, s]));
  assert.equal(byId[1].sit, 'good');
  assert.equal(byId[2].sit, 'warn');
  assert.equal(byId[2].max, 70);
  assert.equal(byId[3].sit, 'crit');
  assert.equal(byId[3].max, 50);
  assert.equal(byId[4].active, false);

  const activePool = c.students.filter((s) => s.active);
  assert.deepEqual(countBySituation(activePool), { good: 1, warn: 1, crit: 1 });
  assert.ok(Math.abs(itemMeanPct(c.items[0], activePool) - ((100 + 50 + (10 / 60) * 100) / 3)) < 0.001);

  const hl = computeClassHighlights(c, activePool, 2);
  assert.deepEqual(hl.topStudents.map((s) => s.name), ['Aprovada', 'Depende']);
  assert.deepEqual(hl.bottomStudents.map((s) => s.name), ['Critico', 'Depende']);
  assert.equal(hl.lowestActivity?.item.id, 1);
  assert.equal(hl.highestActivity?.item.id, 1);
});

test('consolidate trata grupo órfão sem NaN, expõe pendingByGroup e lida com pool vazio e todas pendentes', () => {
  const payload = {
    role: 'teacher',
    scope: 'all',
    groups: [{ id: 10, name: 'Provas', colorIndex: 0 }],
    items: [
      { id: 1, name: 'Órfã', short: 'Órfã', group: 999, max: 30, due: null, pending: false },
      { id: 2, name: 'Pendente', short: 'Pendente', group: 10, max: 70, due: null, pending: true },
    ],
    students: [{ id: 1, name: 'Aluno', state: 'active', scores: { '1': 20, '2': null } }],
  };

  const c = consolidate(payload);
  assert.equal(c.students[0].byGroup[999], 20);
  assert.equal(Number.isNaN(c.students[0].byGroup[999]), false);
  assert.equal(c.pendingByGroup[10], 70);
  assert.equal(itemMeanPct(c.items[0], []), null);

  const hlEmpty = computeClassHighlights(c, [], 3);
  assert.deepEqual(hlEmpty.topStudents, []);
  assert.equal(hlEmpty.lowestActivity, null);
  assert.equal(hlEmpty.highestActivity, null);
});

test('studentRank aplica empate padrão de competição', () => {
  const students = [
    { id: 1, name: 'Ana', total: 80 },
    { id: 2, name: 'Bruno', total: 80 },
    { id: 3, name: 'Carla', total: 60 },
  ];
  assert.equal(studentRank(students, students[0]), 1);
  assert.equal(studentRank(students, students[1]), 1);
  assert.equal(studentRank(students, students[2]), 3);
});

test('buildGradesPayload não quebra quando role=student sem self', () => {
  const res = buildGradesPayload({
    role: 'student',
    assignments: [{ id: 1, name: 'P1', assignment_group_id: 10, points_possible: 50, published: true }],
    groups: [{ id: 10, name: 'Provas', position: 1 }],
    submissions: [],
    self: undefined,
  });
  assert.deepEqual(res.students, []);
});


function sampleData() {
  const groups = [
    { id: 10, name: 'Provas', colorIndex: 0 },
    { id: 20, name: 'Trabalhos', colorIndex: 1 },
  ];
  const items = [
    { id: 1, name: 'Prova 1', short: 'P1', group: 10, max: 50, pending: false },
    { id: 2, name: 'Trabalho 1', short: 'T1', group: 20, max: 30, pending: false },
    { id: 3, name: 'Trabalho 2', short: 'T2', group: 20, max: 20, pending: true },
  ];
  const students = [
    { id: 1, name: 'Ana', state: 'active', scores: { 1: 45, 2: 10 } },
    { id: 2, name: 'Bruno', state: 'active', scores: { 1: 10, 2: 25 } },
    { id: 3, name: 'Caio', state: 'inactive', scores: {} },
  ];
  return { role: 'teacher', scope: 'all', groups, items, students, generated: '2026-12-09T00:00:00Z' };
}

test('scopeToGroup recorta totais, máximos e situação ao grupo e preserva "ativo" do curso', () => {
  const c = consolidate(sampleData());
  assert.equal(scopeToGroup(c, ''), c);

  const v = scopeToGroup(c, '20');
  assert.deepEqual(v.groups.map((g) => g.id), [20]);
  assert.equal(v.totalMax, 50);
  assert.equal(v.releasedMax, 30);
  assert.equal(v.pendingMax, 20);
  assert.equal(v.aprov, 30);
  const ana = v.students.find((s) => s.id === 1);
  const bruno = v.students.find((s) => s.id === 2);
  assert.equal(ana.total, 10);
  assert.equal(bruno.total, 25);
  assert.equal(ana.sit, 'warn'); // 10 + 20 pendentes = 30 >= 30
  // inatividade vem do curso, não do grupo
  assert.equal(v.students.find((s) => s.id === 3).active, c.students.find((s) => s.id === 3).active);
  // o original não é alterado
  assert.equal(c.students.find((s) => s.id === 1).total, 55);
  // grupo inexistente → consolidação inteira
  assert.equal(scopeToGroup(c, '999'), c);
});

test('filterStudents aplica busca, situação e "sem nota"; aluno específico ignora os demais', () => {
  const c = consolidate(sampleData());
  const all = c.students;
  assert.equal(filterStudents(all, {}).length, 3);
  assert.deepEqual(filterStudents(all, { search: '  an ' }).map((s) => s.name), ['Ana']);
  assert.ok(filterStudents(all, { onlyMissing: true }).every((s) => s.missing.length > 0));
  const crit = filterStudents(all, { sit: 'crit' });
  assert.ok(crit.every((s) => s.sit === 'crit'));
  assert.deepEqual(filterStudents(all, { studentId: '2', search: 'zzz', sit: 'crit' }).map((s) => s.id), [2]);
});


test('fmt usa sempre uma casa decimal (vírgula pt-BR) e traço para vazio', () => {
  assert.equal(fmt(45), '45,0');
  assert.equal(fmt(7.5), '7,5');
  assert.equal(fmt(7.46), '7,5');
  assert.equal(fmt(0), '0,0');
  assert.equal(fmt(null), '—');
  assert.equal(fmt(undefined), '—');
  assert.equal(fmt(Number.NaN), '—');
});

test('normalCurveData: histograma, curva normal e casos sem dispersão', () => {
  const d = normalCurveData([20, 40, 50, 60, 80], 100, 5);
  assert.equal(d.ok, true);
  assert.equal(d.n, 5);
  assert.equal(d.mean, 50);
  assert.equal(d.bins.length, 5);
  assert.equal(d.bins.reduce((a, b) => a + b.count, 0), 5);
  assert.equal(d.curve.length, 41);
  assert.ok(Math.abs(stdev([20, 40, 50, 60, 80]) - 20) < 1e-9);
  // pico da curva na média
  const peak = d.curve.reduce((a, p) => (p.y > a.y ? p : a));
  assert.ok(Math.abs(peak.x - 50) <= 2.5);

  assert.equal(normalCurveData([50, 50, 50], 100).ok, false);
  assert.equal(normalCurveData([50], 100).ok, false);
  assert.equal(normalCurveData([], 100).ok, false);
  // nota no limite superior cai na última faixa
  assert.equal(normalCurveData([0, 100], 100, 4).bins[3].count, 1);
});

test('pendingActivities separa "nenhuma nota" de "parcial" e ordena pendências primeiro', () => {
  const c = consolidate(sampleData());
  const list = pendingActivities(c, c.students);
  assert.equal(list[0].item.id, 3);
  assert.equal(list[0].kind, 'none');
  const partial = list.filter((x) => x.kind === 'partial');
  assert.ok(partial.every((x) => x.missing > 0 && x.missing <= x.total));
  // pool vazio não quebra
  assert.deepEqual(pendingActivities(c, []).map((x) => x.kind), ['none']);
});
