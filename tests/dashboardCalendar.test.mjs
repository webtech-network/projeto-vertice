import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCanvasAssignmentLevel,
  classifyTaskLevel,
  isAssignmentSubmitted,
  deriveDueDateItems,
  buildCalendarMonth,
} from '../src/lib/dashboard.js';

test('classifyCanvasAssignmentLevel classifica pontos padrão (<=2 baixa, <8 média, >=8 alta) e distingue quizzes de 100 pts', () => {
  assert.equal(classifyCanvasAssignmentLevel({ points_possible: 1 }).level, 'low');
  assert.equal(classifyCanvasAssignmentLevel({ points_possible: 2 }).level, 'low');
  assert.equal(classifyCanvasAssignmentLevel({ points_possible: 5 }).level, 'medium');
  assert.equal(classifyCanvasAssignmentLevel({ points_possible: 8 }).level, 'high');
  assert.equal(classifyCanvasAssignmentLevel({ points_possible: 15 }).level, 'high');

  const quiz100 = classifyCanvasAssignmentLevel({ points_possible: 100, quiz_id: 42 });
  assert.equal(quiz100.level, 'medium');
  assert.equal(quiz100.isQuiz, true);
  assert.equal(quiz100.convertedQuiz, true);

  const newQuiz100 = classifyCanvasAssignmentLevel({ points_possible: 100, is_quiz_assignment: true });
  assert.equal(newQuiz100.level, 'medium');
  assert.equal(newQuiz100.convertedQuiz, true);

  // Limiares customizados pelo usuário (incluindo mediumMax)
  const custom = classifyCanvasAssignmentLevel({ points_possible: 4 }, { lowMax: 5, mediumMax: 10, highMin: 10 });
  assert.equal(custom.level, 'low');
  const customMed = classifyCanvasAssignmentLevel({ points_possible: 7 }, { lowMax: 5, mediumMax: 10, highMin: 10 });
  assert.equal(customMed.level, 'medium');
  const customHigh = classifyCanvasAssignmentLevel({ points_possible: 10 }, { lowMax: 5, mediumMax: 10, highMin: 10 });
  assert.equal(customHigh.level, 'high');
});

test('classifyTaskLevel mapeia prioridade Eisenhower para low/medium/high', () => {
  assert.equal(classifyTaskLevel({ priority: { urgent: true, important: true } }), 'high');
  assert.equal(classifyTaskLevel({ priority: { urgent: true, important: false } }), 'medium');
  assert.equal(classifyTaskLevel({ priority: { urgent: false, important: true } }), 'medium');
  assert.equal(classifyTaskLevel({ priority: { urgent: false, important: false } }), 'low');
});

test('deriveDueDateItems filtra não publicadas para teacher/student e ordena dia por prioridade', () => {
  const courses = [{ id: 10, name: 'Algoritmos' }];
  const assignments = [
    {
      id: 1,
      course_id: 10,
      name: 'Rascunho',
      due_at: '2026-11-28T12:00:00Z',
      published: false,
      points_possible: 10,
    },
    {
      id: 2,
      course_id: 10,
      name: 'Lista 1',
      due_at: '2026-11-28T11:00:00Z',
      published: true,
      points_possible: 2,
    },
    {
      id: 3,
      course_id: 10,
      name: 'Prova 1',
      due_at: '2026-11-28T12:00:00Z',
      published: true,
      points_possible: 10,
    },
  ];

  const items = deriveDueDateItems(assignments, courses, { role: 'teacher' });
  assert.equal(items.length, 2);
  // Papéis granulares (ta/observer/designer) também filtram não publicadas
  assert.equal(deriveDueDateItems(assignments, courses, { role: 'observer' }).length, 2);

  const month = buildCalendarMonth(items, { year: 2026, month: 10 });
  const day28 = month.weeks.flat().find((d) => d && d.date.getDate() === 28);
  assert.equal(day28.items[0].name, 'Prova 1');
  assert.equal(day28.items[1].name, 'Lista 1');
});

test('isAssignmentSubmitted identifica atividades entregues e ordena pendentes antes das entregues', () => {
  assert.equal(isAssignmentSubmitted({ submission: { workflow_state: 'submitted' } }), true);
  assert.equal(isAssignmentSubmitted({ submission: { workflow_state: 'graded' } }), true);
  assert.equal(isAssignmentSubmitted({ submission: { submitted_at: '2026-11-20T10:00:00Z' } }), true);
  assert.equal(isAssignmentSubmitted({ submission: { workflow_state: 'unsubmitted' } }), false);
  assert.equal(isAssignmentSubmitted({}), false);

  const courses = [{ id: 10, name: 'Algoritmos' }];
  const items = deriveDueDateItems(
    [
      {
        id: 1,
        course_id: 10,
        name: 'Prova Entregue',
        due_at: '2026-11-28T11:00:00Z',
        published: true,
        points_possible: 10,
        submission: { workflow_state: 'submitted', submitted_at: '2026-11-27T12:00:00Z' },
      },
      {
        id: 2,
        course_id: 10,
        name: 'Lista Pendente',
        due_at: '2026-11-28T12:00:00Z',
        published: true,
        points_possible: 2,
        submission: { workflow_state: 'unsubmitted' },
      },
    ],
    courses,
    { role: 'student' },
  );

  const month = buildCalendarMonth(items, { year: 2026, month: 10 });
  const day28 = month.weeks.flat().find((d) => d && d.date.getDate() === 28);
  assert.equal(day28.items[0].name, 'Lista Pendente');
  assert.equal(day28.items[0].submitted, false);
  assert.equal(day28.items[1].name, 'Prova Entregue');
  assert.equal(day28.items[1].submitted, true);
});
