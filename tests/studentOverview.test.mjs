import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toItem,
  toItems,
  situation,
  scoreboard,
  scoreSentence,
  summarySentence,
  timelineItems,
  nextDue,
  dayOffset,
  canMarkMissed,
  applyMissedMarks,
  gradeSelectionIds,
  courseModality,
  parseCourseMeta,
  getWeekDays,
  weekMapItems,
  headerStats,
  matchesQuickFilter,
  scoreboard as board,
} from '../src/lib/studentOverview.js';

const today = new Date(2026, 11, 16); // 16 dez 2026, 00:00 local
const at = (days, h = 23) => new Date(2026, 11, 16 + days, h, 59).toISOString();

test('dayOffset conta dias de calendário', () => {
  assert.equal(dayOffset(at(0), today), 0);
  assert.equal(dayOffset(at(-2, 8), today), -2);
  assert.equal(dayOffset(null, today), null);
});

test('toItem classifica corrigida, entregue, aberta e ignora o que não conta', () => {
  assert.equal(toItem({ id: 1, points_possible: 10, due_at: at(-1), submission: { workflow_state: 'graded', score: 8 } }, today).s, 'nota');
  assert.equal(toItem({ id: 2, points_possible: 10, due_at: at(2), submission: { workflow_state: 'submitted', submitted_at: at(0) } }, today).s, 'entregue');
  assert.equal(toItem({ id: 3, points_possible: 10, due_at: at(-3), submission: { workflow_state: 'unsubmitted' } }, today).s, 'aberta');
  assert.equal(toItem({ id: 4, points_possible: 10, due_at: at(-3), submission_types: ['on_paper'], submission: {} }, today).s, 'entregue');
  assert.equal(toItem({ id: 5, published: false, points_possible: 10, due_at: at(1) }, today), null);
  assert.equal(toItem({ id: 6, points_possible: 10, due_at: at(1), submission: { excused: true } }, today), null);
  assert.equal(toItem({ id: 7, points_possible: 0 }, today), null);
});

test('situation: atrasada, urgente (hoje/amanhã) e aberta', () => {
  assert.equal(situation({ s: 'aberta', d: -1 }), 'atrasada');
  assert.equal(situation({ s: 'aberta', d: 1 }), 'urgente');
  assert.equal(situation({ s: 'aberta', d: 5 }), 'aberta');
  assert.equal(situation({ s: 'nota', d: -5 }), 'nota');
});

test('scoreboard e scoreSentence seguem a marca de 60%', () => {
  const items = toItems(
    [
      { id: 1, points_possible: 30, due_at: at(-10), submission: { workflow_state: 'graded', score: 24 } },
      { id: 2, points_possible: 30, due_at: at(-5), submission: { workflow_state: 'graded', score: 15 } },
      { id: 3, points_possible: 40, due_at: at(5), submission: {} },
    ],
    today,
  );
  const p = scoreboard(items);
  assert.equal(p.gained, 39);
  assert.equal(p.worth, 60);
  assert.equal(p.lost, 21);
  assert.equal(p.inPlay, 40);
  assert.equal(p.cut, 60);
  assert.equal(p.missing, 21);
  assert.equal(scoreSentence(p), 'Precisa de 53% do resto');
  assert.equal(scoreSentence(scoreboard([])), 'Nenhuma nota ainda');
});

test('linha do tempo, próxima entrega e frase do topo', () => {
  const items = toItems(
    [
      { id: 1, points_possible: 10, due_at: at(-2), submission: {} },
      { id: 2, points_possible: 10, due_at: at(0), submission: {} },
      { id: 3, points_possible: 10, due_at: at(20), submission: {} },
      { id: 4, points_possible: 10, due_at: at(3), submission: { submitted_at: at(0) } },
    ],
    today,
  );
  assert.deepEqual(timelineItems(items).map((i) => i.id), ['1', '2', '4']);
  assert.equal(nextDue(items).id, '1');
  const urgent = items.filter((i) => i.s === 'aberta' && i.d < 14).map((item) => ({ item }));
  assert.equal(summarySentence(urgent), 'Você tem 1 entrega atrasada e 1 para hoje.');
  assert.equal(summarySentence([], ['Cálculo']), 'Nada para entregar nas próximas duas semanas. Faltam os prazos de Cálculo, que não carregaram.');
});

test('não entregue: só vencida sem entrega; marcada sai do topo e vira perdida no placar', () => {
  const late = { id: 9, points_possible: 10, due_at: at(-3), submission: { workflow_state: 'unsubmitted' } };
  assert.equal(canMarkMissed(late, today), true);
  assert.equal(canMarkMissed({ ...late, due_at: at(2) }, today), false);
  assert.equal(canMarkMissed({ ...late, submission: { submitted_at: at(-4) } }, today), false);
  assert.equal(canMarkMissed({ ...late, submission: { workflow_state: 'graded', score: 0 } }, today), false);

  const items = toItems([late], today, new Set(['9']));
  assert.equal(items[0].s, 'perdida');
  assert.equal(nextDue(items), null);
  assert.deepEqual(timelineItems(items), []);
  const p = scoreboard(items);
  assert.equal(p.lost, 10);
  assert.equal(p.inPlay, 0);
  // Se o Canvas registrar a entrega depois, vale o Canvas.
  assert.equal(toItem({ ...late, submission: { submitted_at: at(-1) } }, today, new Set(['9'])).s, 'entregue');
});

test('applyMissedMarks: marcada vira nota 0; entregue ou fora da lista não muda', () => {
  const late = { id: 9, points_possible: 10, due_at: at(-3), submission: { workflow_state: 'unsubmitted' } };
  const sent = { id: 8, points_possible: 10, due_at: at(-3), submission: { submitted_at: at(-4) } };
  const [a, b] = applyMissedMarks([late, sent], new Set(['9', '8']), today);
  assert.equal(a.submission.score, 0);
  assert.equal(b.submission.score, undefined);
  assert.equal(applyMissedMarks([late], new Set(), today)[0], late);
});

test('placar usa a seleção inteligente de 100 pts (ou a salva pelo aluno)', () => {
  const raw = [
    { id: 1, points_possible: 60, due_at: at(-10), submission: { workflow_state: 'graded', score: 50 } },
    { id: 2, points_possible: 40, due_at: at(-5), submission: { workflow_state: 'graded', score: 30 } },
    { id: 3, points_possible: 40, due_at: at(5), submission: {} },
  ];
  const smart = gradeSelectionIds(raw);
  assert.deepEqual([...smart].sort(), ['1', '2']);
  const p = scoreboard(toItems(raw, today), smart);
  assert.equal(p.worth, 100);
  assert.equal(p.inPlay, 0);
  assert.equal(p.gained, 80);
  // Seleção salva na aba Notas vale no lugar da inteligente.
  assert.deepEqual([...gradeSelectionIds(raw, [1, 3, 99])].sort(), ['1', '3']);
});

test('parseCourseMeta extrai título limpo, local, horário e código numérico', () => {
  assert.deepEqual(
    parseCourseMeta({
      name: 'Algoritmos e Estruturas de Dados II - Ciência da Computação - Campus Lourdes - PLU - Manhã - 2026/2',
      course_code: '(4350100) Algoritmos e Estruturas de Dados II',
    }),
    {
      title: 'Algoritmos e Estruturas de Dados II',
      location: 'Lourdes',
      shift: 'Manhã',
      code: '4350100',
    },
  );
  assert.deepEqual(
    parseCourseMeta({
      name: 'Extensão Universitária',
      course_code: 'EXT-2026',
    }),
    {
      title: 'Extensão Universitária',
      location: null,
      shift: null,
      code: 'EXT-2026',
    },
  );
});

test('courseModality identifica Teórico (final 00) e Lab (demais finais) pelo course_code', () => {
  assert.deepEqual(courseModality({ course_code: '(4350100) Algoritmos e Estruturas de Dados II' }), {
    key: 'teorico',
    label: 'Teórico',
  });
  assert.deepEqual(courseModality({ course_code: '(4350101) Algoritmos e Estruturas de Dados II' }), {
    key: 'lab',
    label: 'Lab',
  });
  assert.deepEqual(courseModality({ course_code: '4350202' }), { key: 'lab', label: 'Lab' });
  assert.equal(courseModality({ course_code: 'EXT-2026/2' }), null);
  assert.equal(courseModality({ course_code: '' }), null);
  // Ano/semestre não é código de turma.
  assert.equal(courseModality({ course_code: '2026/2 - Extensão' }), null);
  assert.equal(courseModality({ course_code: '(2026/1) Cálculo' }), null);
});

test('getWeekDays monta seg..dom da semana exibida, inclusive na virada do mês', () => {
  const wed = new Date(2026, 11, 16); // quarta
  const cur = getWeekDays(wed, 0);
  assert.deepEqual(cur.map((x) => x.d), [-2, -1, 0, 1, 2, 3, 4]);
  assert.equal(cur[0].date.getDay(), 1);
  assert.deepEqual(cur.filter((x) => x.weekend).map((x) => x.date.getDate()), [19, 20]);
  assert.equal(cur.find((x) => x.isToday).date.getDate(), 16);
  const next = getWeekDays(wed, 2);
  assert.deepEqual([next[0].date.getMonth(), next[0].date.getDate()], [11, 28]);
  assert.deepEqual([next[6].date.getFullYear(), next[6].date.getMonth(), next[6].date.getDate()], [2027, 0, 3]);
  // Domingo ainda pertence à semana que começou na segunda anterior.
  assert.equal(getWeekDays(new Date(2026, 11, 20), 0)[0].d, -6);
});

test('weekMapItems: "Antes" só tem atrasadas; entregas no prazo nunca viram atrasadas', () => {
  const wed = new Date(2026, 11, 16);
  const items = [
    { id: 1, s: 'aberta', d: -9 }, // atrasada de semana anterior
    { id: 2, s: 'aberta', d: -1 }, // atrasada desta semana
    { id: 3, s: 'aberta', d: 2 }, // sexta, no prazo
    { id: 4, s: 'entregue', d: 0 },
    { id: 5, s: 'nota', d: 1 },
  ];
  const cur = weekMapItems(items, getWeekDays(wed, 0));
  assert.deepEqual(cur.before.map((i) => i.id), [1]);
  assert.deepEqual([...cur.byCol.entries()].map(([c, l]) => [c, l.map((i) => i.id)]), [[3, [2]], [6, [3]], [4, [4]]]);
  // Semana seguinte: a de sexta (no prazo) não entra em "Antes"; as atrasadas sim.
  const fut = weekMapItems(items, getWeekDays(wed, 1));
  assert.deepEqual(fut.before.map((i) => i.id), [1, 2]);
  assert.equal(fut.byCol.size, 0);
});

test('headerStats conta só os favoritos carregados (ou todos, sem favoritos)', () => {
  const late = { id: 1, s: 'aberta', d: -3, pts: 10, counts: true };
  const row = (fav, items, extra = {}) => ({
    course: { is_favorite: fav },
    items,
    board: board(items),
    loading: { atividades: false },
    failed: { atividades: false },
    ...extra,
  });
  const rows = [row(true, []), row(false, [late]), row(true, [late], { loading: { atividades: true } })];
  assert.equal(headerStats(rows).lateCount, 0);
  assert.equal(headerStats([row(false, [late]), row(false, [late])]).lateCount, 2);
});

test('matchesQuickFilter filtra pendências atrasadas, abaixo de 60 e exclui loading/failed', () => {
  const rowLate = {
    loading: { atividades: false },
    failed: { atividades: false },
    items: [{ id: '1', s: 'aberta', d: -2, pts: 10 }],
    board: { gradedCount: 1, missing: 0 },
  };
  const rowBelow60 = {
    loading: { atividades: false },
    failed: { atividades: false },
    items: [{ id: '2', s: 'aberta', d: 4, pts: 10 }],
    board: { gradedCount: 2, missing: 15 },
  };
  const rowLoading = {
    loading: { atividades: true },
    failed: { atividades: false },
    items: [{ id: '3', s: 'aberta', d: -1, pts: 10 }],
    board: { gradedCount: 1, missing: 20 },
  };
  const rowFailed = {
    loading: { atividades: false },
    failed: { atividades: true },
    items: [{ id: '4', s: 'aberta', d: -1, pts: 10 }],
    board: { gradedCount: 1, missing: 20 },
  };

  assert.equal(matchesQuickFilter(rowLate, null), true);
  assert.equal(matchesQuickFilter(rowLate, 'late'), true);
  assert.equal(matchesQuickFilter(rowLate, 'below60'), false);
  assert.equal(matchesQuickFilter(rowBelow60, 'late'), false);
  assert.equal(matchesQuickFilter(rowBelow60, 'below60'), true);
  assert.equal(matchesQuickFilter(rowLoading, 'late'), false);
  assert.equal(matchesQuickFilter(rowLoading, 'below60'), false);
  assert.equal(matchesQuickFilter(rowFailed, 'late'), false);
});

test('dayOffset retorna null para data inválida e scoreboard respeita seleção manual com omitidas', () => {
  assert.equal(dayOffset('data-invalida'), null);
  const items = [
    { id: '1', pts: 20, s: 'nota', n: 15, counts: true },
    { id: '2', pts: 10, s: 'nota', n: 8, counts: false },
  ];
  const board = scoreboard(items, new Set(['1', '2']));
  assert.equal(board.gained, 23);
  assert.equal(board.worth, 30);
});
