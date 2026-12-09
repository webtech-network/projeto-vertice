import test from 'node:test';
import assert from 'node:assert/strict';
import { can, canAny, ROLE_PERMISSIONS, ROLES } from '../src/lib/roles/permissions.js';
import { deriveGranularRolesFromEnrollments } from '../src/lib/roles/resolveRoles.js';
import { getActiveRole, getScopedRoles } from '../src/lib/roles/activeRole.js';
import {
  IMPROVE_SYSTEM_PROMPT,
  STUDENT_IMPROVE_SYSTEM_PROMPT,
  getImproveSystemPrompt,
} from '../src/lib/aiProviders/improvePrompt.js';

test('matriz de permissões cobre os 5 papéis com flags corretas', () => {
  assert.deepEqual(ROLES, ['teacher', 'ta', 'student', 'designer', 'observer']);

  // Professor e Tutor (placeholder = Professor) têm todas as ações liberadas
  for (const role of ['teacher', 'ta']) {
    for (const action of Object.keys(ROLE_PERMISSIONS.teacher)) {
      assert.equal(can(role, action, { enabled: true }), true, `${role} deve poder ${action}`);
    }
  }

  // Aluno: vê cursos, alunos (roster), notas, msgs, envia msgs e usa IA de mensagem; não vê analytics docente, quizzes, importação ou IA docente
  assert.equal(can('student', 'viewCourses', { enabled: true }), true);
  assert.equal(can('student', 'viewStudents', { enabled: true }), true);
  assert.equal(can('student', 'viewStudentAnalytics', { enabled: true }), false);
  assert.equal(can('student', 'viewGrades', { enabled: true }), true);
  assert.equal(can('student', 'viewMessages', { enabled: true }), true);
  assert.equal(can('student', 'sendMessages', { enabled: true }), true);
  assert.equal(can('student', 'useMessageAI', { enabled: true }), true);
  assert.equal(can('student', 'viewQuizzes', { enabled: true }), false);
  assert.equal(can('student', 'editQuizzes', { enabled: true }), false);
  assert.equal(can('student', 'importQuestions', { enabled: true }), false);
  assert.equal(can('student', 'useAI', { enabled: true }), false);

  // Designer e Observador: somente viewCourses e viewStudents
  for (const role of ['designer', 'observer']) {
    assert.equal(can(role, 'viewCourses', { enabled: true }), true);
    assert.equal(can(role, 'viewStudents', { enabled: true }), true);
    assert.equal(can(role, 'viewStudentAnalytics', { enabled: true }), false);
    assert.equal(can(role, 'viewGrades', { enabled: true }), false);
    assert.equal(can(role, 'viewMessages', { enabled: true }), false);
    assert.equal(can(role, 'viewQuizzes', { enabled: true }), false);
    assert.equal(can(role, 'editQuizzes', { enabled: true }), false);
    assert.equal(can(role, 'importQuestions', { enabled: true }), false);
    assert.equal(can(role, 'sendMessages', { enabled: true }), false);
    assert.equal(can(role, 'useMessageAI', { enabled: true }), false);
    assert.equal(can(role, 'useAI', { enabled: true }), false);
  }
});

test('getImproveSystemPrompt seleciona prompt específico para aluno vs docente', () => {
  assert.equal(getImproveSystemPrompt('student'), STUDENT_IMPROVE_SYSTEM_PROMPT);
  assert.equal(getImproveSystemPrompt('teacher'), IMPROVE_SYSTEM_PROMPT);
  assert.equal(getImproveSystemPrompt('ta'), IMPROVE_SYSTEM_PROMPT);
  assert.notEqual(STUDENT_IMPROVE_SYSTEM_PROMPT, IMPROVE_SYSTEM_PROMPT);
});

test('feature flag desabilitada libera todas as ações (fallback seguro)', () => {
  assert.equal(can('student', 'importQuestions', { enabled: false }), true);
  assert.equal(canAny(['observer'], 'editQuizzes', { enabled: false }), true);
  assert.deepEqual(getActiveRole({ granularRoles: ['student'], enabled: false }), {
    role: 'teacher',
    scopedRoles: ['teacher'],
    canSwitch: false,
  });
});

test('deriveGranularRolesFromEnrollments mapeia 5 tipos e ignora matrículas inativas', () => {
  const result = deriveGranularRolesFromEnrollments([
    { type: 'TeacherEnrollment', course_id: 101, enrollment_state: 'active' },
    { type: 'StudentEnrollment', course_id: 202, enrollment_state: 'active' },
    { type: 'DesignerEnrollment', course_id: 101, enrollment_state: 'active' },
    { type: 'TaEnrollment', course_id: 303, enrollment_state: 'completed' },
    { type: 'ObserverEnrollment', course_id: 404, enrollment_state: 'inactive' },
  ]);

  assert.deepEqual(result.granularRoles, ['teacher', 'student', 'designer']);
  assert.deepEqual(result.rolesByCourse, {
    101: ['teacher', 'designer'],
    202: ['student'],
  });
  assert.deepEqual(result.roles, ['teacher', 'student']);
  assert.equal(result.primaryRole, 'teacher');
});

test('getActiveRole: 1 papel não exibe dropdown; >1 exibe e respeita precedência por curso', () => {
  const single = getActiveRole({ granularRoles: ['student'], enabled: true });
  assert.deepEqual(single, { role: 'student', scopedRoles: ['student'], canSwitch: false });

  const multiGlobal = getActiveRole({
    granularRoles: ['teacher', 'student'],
    activeRole: 'student',
    enabled: true,
  });
  assert.deepEqual(multiGlobal, { role: 'student', scopedRoles: ['teacher', 'student'], canSwitch: true });

  // Precedência: activeRoleByCourse > activeRole > primeiro disponível
  const perCourse = getActiveRole({
    granularRoles: ['teacher', 'student', 'designer'],
    rolesByCourse: { 101: ['teacher', 'designer'], 202: ['student'] },
    courseId: '101',
    activeRole: 'student',
    activeRoleByCourse: { 101: 'designer' },
    enabled: true,
  });
  assert.deepEqual(perCourse, { role: 'designer', scopedRoles: ['teacher', 'designer'], canSwitch: true });

  // Curso com apenas 1 papel não exibe dropdown
  const singleCourse = getActiveRole({
    granularRoles: ['teacher', 'student'],
    rolesByCourse: { 202: ['student'] },
    courseId: '202',
    activeRole: 'teacher',
    enabled: true,
  });
  assert.deepEqual(singleCourse, { role: 'student', scopedRoles: ['student'], canSwitch: false });

  // activeRole removido cai para o primeiro disponível
  const fallback = getActiveRole({
    granularRoles: ['student', 'observer'],
    activeRole: 'teacher',
    enabled: true,
  });
  assert.deepEqual(fallback, { role: 'student', scopedRoles: ['student', 'observer'], canSwitch: true });
});

test('getScopedRoles agrega papéis de cursos de um workspace', () => {
  const scoped = getScopedRoles({
    granularRoles: ['teacher', 'student', 'observer'],
    rolesByCourse: { 1: ['teacher'], 2: ['observer'], 3: ['student'] },
    workspaceCourseIds: ['1', '2'],
  });
  assert.deepEqual(scoped, ['teacher', 'observer']);
});

test('getScopedRoles em modo estrito (allowGlobalFallback=false) não herda papel global em curso sem matrícula', () => {
  const scopedStrict = getScopedRoles({
    granularRoles: ['teacher'],
    rolesByCourse: { 101: ['teacher'] },
    courseId: '999',
    allowGlobalFallback: false,
  });
  assert.deepEqual(scopedStrict, []);

  const scopedEnrolled = getScopedRoles({
    granularRoles: ['teacher', 'student'],
    rolesByCourse: { 101: ['teacher'], 202: ['student'] },
    courseId: '202',
    allowGlobalFallback: false,
  });
  assert.deepEqual(scopedEnrolled, ['student']);
});

test('deriveGranularRolesFromEnrollments preserva retrocompatibilidade ADR-0027 para Observer e Designer', () => {
  const observerOnly = deriveGranularRolesFromEnrollments([
    { type: 'ObserverEnrollment', course_id: 500, enrollment_state: 'active' },
  ]);
  assert.deepEqual(observerOnly.granularRoles, ['observer']);
  assert.deepEqual(observerOnly.roles, ['student']);

  const designerOnly = deriveGranularRolesFromEnrollments([
    { type: 'DesignerEnrollment', course_id: 600, enrollment_state: 'active' },
  ]);
  assert.deepEqual(designerOnly.granularRoles, ['designer']);
  assert.deepEqual(designerOnly.roles, ['teacher']);
});
