import { ENROLLMENT_TO_ROLE, ROLES } from './permissions.js';

/**
 * Deriva os 5 papéis granulares do Canvas a partir da lista de enrollments
 * retornada por GET /api/v1/users/self/enrollments?state[]=active.
 * Ignora cursos/matrículas arquivadas ou inativas (`enrollment_state !== 'active'`).
 * Função pura (sem I/O), testável isoladamente.
 */
export function deriveGranularRolesFromEnrollments(enrollments = []) {
  const globalSet = new Set();
  const byCourseMap = new Map();

  for (const enrollment of enrollments ?? []) {
    if (!enrollment || typeof enrollment !== 'object') continue;
    if (enrollment.enrollment_state && enrollment.enrollment_state !== 'active') continue;

    const role = ENROLLMENT_TO_ROLE[enrollment.type];
    if (!role) continue;

    globalSet.add(role);
    if (enrollment.course_id != null) {
      const courseId = String(enrollment.course_id);
      if (!byCourseMap.has(courseId)) byCourseMap.set(courseId, new Set());
      byCourseMap.get(courseId).add(role);
    }
  }

  const granularRoles = ROLES.filter((role) => globalSet.has(role));
  const rolesByCourse = {};
  for (const [courseId, roleSet] of byCourseMap.entries()) {
    rolesByCourse[courseId] = ROLES.filter((role) => roleSet.has(role));
  }

  // Retrocompatibilidade com ADR-0027 (visão binária teacher/student):
  // preserva o mapeamento original (teacher/ta/designer -> teacher; student/observer -> student).
  const legacyRoles = [];
  if (granularRoles.some((r) => r === 'teacher' || r === 'ta' || r === 'designer')) {
    legacyRoles.push('teacher');
  }
  if (granularRoles.some((r) => r === 'student' || r === 'observer')) {
    legacyRoles.push('student');
  }

  return {
    granularRoles,
    rolesByCourse,
    roles: legacyRoles,
    primaryRole: granularRoles[0] ?? null,
  };
}

/**
 * Consulta as matrículas ativas do usuário no Canvas via `listSelfEnrollments`
 * (sem modificar canvasClient.js) e devolve o mapa granular + legado.
 */
export async function resolveUserRoles(canvasClient) {
  const { listSelfEnrollments } = await import('../canvasClient.js');
  const enrollments = await listSelfEnrollments(canvasClient);
  return deriveGranularRolesFromEnrollments(enrollments);
}
