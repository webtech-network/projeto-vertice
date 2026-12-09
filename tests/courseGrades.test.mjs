import test from 'node:test';
import assert from 'node:assert/strict';
import { isGradable, pickScope, buildGradesPayload } from '../src/lib/grades/payload.js';
import { consolidate, itemMeanPct, countBySituation, computeClassHighlights, APROV_PCT } from '../src/lib/grades/consolidate.js';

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
