import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveAppRolesFromEnrollments } from '../src/lib/courseRoles.js';

test('lista vazia ou ausente não gera papéis', () => {
  assert.deepEqual(deriveAppRolesFromEnrollments([]), { roles: [], primaryRole: null });
  assert.deepEqual(deriveAppRolesFromEnrollments(), { roles: [], primaryRole: null });
});

test('só matrículas de aluno/observador => student', () => {
  const r = deriveAppRolesFromEnrollments([{ type: 'StudentEnrollment' }, { type: 'ObserverEnrollment' }]);
  assert.deepEqual(r, { roles: ['student'], primaryRole: 'student' });
});

test('teacher/ta/designer => teacher; híbrido tem teacher como principal', () => {
  assert.deepEqual(deriveAppRolesFromEnrollments([{ type: 'TaEnrollment' }]).roles, ['teacher']);
  const r = deriveAppRolesFromEnrollments([{ type: 'StudentEnrollment' }, { type: 'TeacherEnrollment' }]);
  assert.deepEqual(r, { roles: ['teacher', 'student'], primaryRole: 'teacher' });
});

test('tipos desconhecidos e itens inválidos são ignorados', () => {
  const r = deriveAppRolesFromEnrollments([{ type: 'Foo' }, null, {}]);
  assert.deepEqual(r, { roles: [], primaryRole: null });
});

import { mergeRolesMetadata, rolesAreStale, resolveViewRole, ROLES_MAX_AGE_MS } from '../src/lib/courseRoles.js';

test('mergeRolesMetadata: consulta falha preserva papéis existentes', () => {
  const existing = { base_url: 'x', roles: ['teacher'], primary_role: 'teacher', roles_checked_at: 'antigo' };
  assert.deepEqual(mergeRolesMetadata(existing, null), existing);
  assert.deepEqual(mergeRolesMetadata(null, null), {});
});

test('mergeRolesMetadata: consulta ok substitui papéis e carimba a data', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const r = mergeRolesMetadata({ base_url: 'x', roles: ['teacher'] }, { roles: ['student'], primaryRole: 'student' }, now);
  assert.deepEqual(r, { base_url: 'x', roles: ['student'], primary_role: 'student', roles_checked_at: now.toISOString() });
});

test('rolesAreStale: sem data ou acima de 24 h', () => {
  const now = Date.parse('2026-01-02T00:00:00Z');
  assert.equal(rolesAreStale({}, now), true);
  assert.equal(rolesAreStale({ roles_checked_at: 'lixo' }, now), true);
  assert.equal(rolesAreStale({ roles_checked_at: new Date(now - ROLES_MAX_AGE_MS - 1).toISOString() }, now), true);
  assert.equal(rolesAreStale({ roles_checked_at: new Date(now - 1000).toISOString() }, now), false);
});

test('resolveViewRole: sem status => menor privilégio (aluno, sem alternar)', () => {
  assert.deepEqual(resolveViewRole({ status: null, storedRole: 'teacher' }), {
    viewRole: 'student',
    canSwitchRole: false,
    isStudentOnly: false,
  });
});

test('resolveViewRole: só aluno é fixo; professor alterna e respeita preferência', () => {
  const studentOnly = resolveViewRole({ status: { roles: ['student'] }, storedRole: 'teacher' });
  assert.equal(studentOnly.viewRole, 'student');
  assert.equal(studentOnly.canSwitchRole, false);
  const hybrid = resolveViewRole({ status: { roles: ['teacher', 'student'], primaryRole: 'teacher' }, storedRole: 'student' });
  assert.equal(hybrid.viewRole, 'student');
  assert.equal(hybrid.canSwitchRole, true);
  assert.equal(resolveViewRole({ status: { roles: [], primaryRole: null }, storedRole: null }).viewRole, 'teacher');
  assert.equal(resolveViewRole({ status: { roles: ['teacher', 'student'], primaryRole: 'student' }, storedRole: null }).viewRole, 'student');
});

test('buildRolesPatch traz só as chaves de papéis e mergeRolesMetadata preserva o resto', async () => {
  const { buildRolesPatch, mergeRolesMetadata } = await import('../src/lib/courseRoles.js');
  const fresh = {
    roles: ['teacher'],
    primaryRole: 'teacher',
    granularRoles: ['teacher'],
    rolesByCourse: { 10: ['teacher'] },
  };
  const now = new Date('2026-12-08T10:00:00Z');
  const patch = buildRolesPatch(fresh, now);
  assert.deepEqual(Object.keys(patch).sort(), [
    'granular_roles',
    'primary_role',
    'roles',
    'roles_by_course',
    'roles_checked_at',
  ]);
  assert.equal(patch.roles_checked_at, now.toISOString());
  assert.deepEqual(buildRolesPatch(null), {});
  const merged = mergeRolesMetadata({ base_url: 'https://x', roles: ['student'] }, fresh, now);
  assert.equal(merged.base_url, 'https://x');
  assert.deepEqual(merged.roles, ['teacher']);
});
