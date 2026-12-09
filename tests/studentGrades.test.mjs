import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isQuizAssignment,
  isExcludedQuiz,
  splitCourseAssignments,
  selectSmart100Points,
  computeCourseGradeSummary,
} from '../src/lib/studentGrades.js';

test('isQuizAssignment detects classic and new quizzes, and isExcludedQuiz only excludes >= 100 pts', () => {
  assert.equal(isQuizAssignment({ id: 1, quiz_id: 99, points_possible: 10 }), true);
  assert.equal(isExcludedQuiz({ id: 1, quiz_id: 99, points_possible: 10 }), false);
  assert.equal(isExcludedQuiz({ id: 1, quiz_id: 99, points_possible: 100 }), true);
  assert.equal(isExcludedQuiz({ id: 2, is_quiz_assignment: true, points_possible: 100 }), true);
  assert.equal(isExcludedQuiz({ id: 3, submission_types: ['online_quiz'], points_possible: 20 }), false);
  assert.equal(isQuizAssignment({ id: 4, submission_types: ['online_upload'] }), false);
});

test('splitCourseAssignments keeps quizzes < 100 pts in eligible and excludes >= 100 pts', () => {
  const { eligible, quizzes, zeroPoint } = splitCourseAssignments([
    { id: 1, name: 'Quiz 10 pts', quiz_id: 10, points_possible: 10, published: true },
    { id: 2, name: 'Quiz 100 pts', is_quiz_assignment: true, points_possible: 100, published: true },
    { id: 3, name: 'Sem nota', points_possible: 0, published: true },
    { id: 4, name: 'Rascunho', points_possible: 10, published: false },
    { id: 5, name: 'Prova 1', points_possible: 30, published: true, due_at: '2026-10-10T00:00:00Z' },
  ]);

  assert.deepEqual(quizzes.map((q) => q.id), [2]);
  assert.deepEqual(zeroPoint.map((z) => z.id), [3, 4]);
  assert.deepEqual(eligible.map((e) => e.id), [5, 1]);
});

test('selectSmart100Points picks all when total <= 100', () => {
  const items = [
    { id: 1, points_possible: 30 },
    { id: 2, points_possible: 45 },
  ];
  const result = selectSmart100Points(items, 100);
  assert.deepEqual(result.selectedIds, [1, 2]);
  assert.equal(result.totalPossible, 75);
  assert.equal(result.exactMatch, false);
});

test('selectSmart100Points finds exact 100-point subset with decimals and prioritizes graded/non-omitted', () => {
  const items = [
    { id: 1, points_possible: 25, omit_from_final_grade: true, submission: { score: 20 } },
    { id: 2, points_possible: 25, omit_from_final_grade: false, submission: { score: 22 } },
    { id: 3, points_possible: 37.5, omit_from_final_grade: false, submission: { score: 35 } },
    { id: 4, points_possible: 37.5, omit_from_final_grade: false, submission: null },
    { id: 5, points_possible: 20, omit_from_final_grade: false, submission: null },
  ];
  // Combinação exata sem o item omitido: 25 (id 2) + 37.5 (id 3) + 37.5 (id 4) = 100
  const result = selectSmart100Points(items, 100);
  assert.equal(result.totalPossible, 100);
  assert.equal(result.exactMatch, true);
  assert.deepEqual(result.selectedIds, [2, 3, 4]);
});

test('computeCourseGradeSummary supports simulating both pending and already-graded items', () => {
  const items = [
    { id: 1, points_possible: 40, submission: { score: 32 } },
    { id: 2, points_possible: 60, submission: null },
    { id: 3, points_possible: 20, submission: { score: 20 } },
  ];

  const summary = computeCourseGradeSummary(items, [1, 2], { 1: 36, 2: 45 }, 100);
  assert.equal(summary.selectedCount, 2);
  assert.equal(summary.selectedPossiblePoints, 100);
  assert.equal(summary.earnedPoints, 32);
  assert.equal(summary.gradedPossiblePoints, 40);
  assert.equal(summary.pendingPossiblePoints, 60);
  assert.equal(summary.simulatedEarnedPoints, 81);
  assert.equal(summary.simulatedGradedPossiblePoints, 100);
  assert.equal(summary.simulatedPercentage, 81);
  assert.equal(summary.hasSimulation, true);
  assert.equal(summary.maxPossiblePoints, 92);
  assert.equal(summary.percentageOnGraded, 80);
  assert.equal(summary.status, 'exact_100');
});

test('selectSmart100Points never lets omit_from_final_grade beat valid assignments', () => {
  const items = [
    { id: 1, points_possible: 50, omit_from_final_grade: false },
    { id: 2, points_possible: 50, omit_from_final_grade: true },
    { id: 3, points_possible: 100, omit_from_final_grade: false },
  ];
  const res = selectSmart100Points(items, 100);
  assert.deepEqual(res.selectedIds, [3]);
  assert.equal(res.exactMatch, true);

  // Mesmo quando total <= 100, exclui omit_from_final_grade se houver itens válidos
  const under = selectSmart100Points(
    [
      { id: 10, points_possible: 40, omit_from_final_grade: false },
      { id: 11, points_possible: 20, omit_from_final_grade: true },
    ],
    100,
  );
  assert.deepEqual(under.selectedIds, [10]);
  assert.equal(under.totalPossible, 40);
});

test('computeCourseGradeSummary ignores excused assignments and avoids false hasSimulation on unchanged graded score', () => {
  const items = [
    { id: 1, points_possible: 50, submission: { score: 40 } },
    { id: 2, points_possible: 50, submission: { excused: true, score: 10 } },
  ];
  const summary = computeCourseGradeSummary(items, [1, 2], { 1: 40, 2: 50 }, 100);
  assert.equal(summary.selectedCount, 1);
  assert.equal(summary.excusedCount, 1);
  assert.equal(summary.selectedPossiblePoints, 50);
  assert.equal(summary.earnedPoints, 40);
  assert.equal(summary.pendingPossiblePoints, 0);
  assert.equal(summary.hasSimulation, false);
  assert.equal(summary.maxPossiblePoints, 40);
});

test('computeCourseGradeSummary preserves bonus score > points_possible and handles empty selection safely', () => {
  const items = [{ id: 1, points_possible: 10, submission: { score: 12 } }];
  const withBonus = computeCourseGradeSummary(items, [1], { 1: 12 }, 100);
  assert.equal(withBonus.earnedPoints, 12);
  assert.equal(withBonus.simulatedEarnedPoints, 12);
  assert.equal(withBonus.hasSimulation, false);

  const empty = computeCourseGradeSummary(items, [], {}, 100);
  assert.equal(empty.selectedCount, 0);
  assert.equal(empty.percentageOnGraded, null);
  assert.equal(empty.simulatedPercentage, null);
});
