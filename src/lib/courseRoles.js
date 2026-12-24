// Papéis do usuário num curso do Canvas (`enrollment_type`), em ordem de
// precedência para o papel "principal" quando há mais de um no mesmo curso.
// Sem dependências de servidor: usado tanto por canvasClient quanto pela UI.
export const COURSE_ROLES = ['teacher', 'ta', 'designer', 'student', 'observer'];

export const COURSE_ROLE_LABELS = {
  teacher: 'Professor',
  ta: 'Tutor',
  designer: 'Designer',
  student: 'Aluno',
  observer: 'Observador',
};

// Papéis de visão do aplicativo (Professor vs. Aluno), derivados das
// matrículas do Canvas (/users/self/enrollments) no login OAuth (ADR-0027).
export const APP_VIEW_ROLES = ['teacher', 'student'];

export const APP_VIEW_ROLE_LABELS = {
  teacher: 'Professor',
  student: 'Aluno',
};

const TEACHER_ENROLLMENT_TYPES = new Set([
  'TeacherEnrollment',
  'TaEnrollment',
  'DesignerEnrollment',
]);

const STUDENT_ENROLLMENT_TYPES = new Set([
  'StudentEnrollment',
  'ObserverEnrollment',
]);

export function deriveAppRolesFromEnrollments(enrollments = []) {
  const roles = new Set();
  for (const enrollment of enrollments) {
    if (TEACHER_ENROLLMENT_TYPES.has(enrollment?.type)) {
      roles.add('teacher');
    } else if (STUDENT_ENROLLMENT_TYPES.has(enrollment?.type)) {
      roles.add('student');
    }
  }
  const ordered = APP_VIEW_ROLES.filter((role) => roles.has(role));
  return {
    roles: ordered,
    primaryRole: ordered[0] ?? null,
  };
}

// Papéis gravados em `integrations.metadata` expiram após este prazo; passado
// isso, /api/canvas/status reconsulta as matrículas no Canvas.
export const ROLES_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function rolesAreStale(metadata, now = Date.now()) {
  const checkedAt = metadata?.roles_checked_at ? Date.parse(metadata.roles_checked_at) : NaN;
  return !Number.isFinite(checkedAt) || now - checkedAt > ROLES_MAX_AGE_MS;
}

// Combina os papéis recém-consultados (`fresh`, ou null se a consulta falhou)
// com o metadata já gravado. Consulta falha nunca apaga papéis existentes.
// Só as chaves de papéis (sem base_url etc.): é o que se envia ao banco via
// `merge_integration_metadata`, que mescla de forma atômica.
export function buildRolesPatch(fresh, now = new Date()) {
  if (!fresh) return {};
  const patch = {
    roles: fresh.roles,
    primary_role: fresh.primaryRole,
    roles_checked_at: now.toISOString(),
  };
  if (Array.isArray(fresh.granularRoles)) {
    patch.granular_roles = fresh.granularRoles;
  }
  if (fresh.rolesByCourse && typeof fresh.rolesByCourse === 'object') {
    patch.roles_by_course = fresh.rolesByCourse;
  }
  return patch;
}

// Combina os papéis recém-consultados (`fresh`, ou null se a consulta falhou)
// com o metadata já gravado. Consulta falha nunca apaga papéis existentes.
export function mergeRolesMetadata(existing, fresh, now = new Date()) {
  return { ...(existing ?? {}), ...buildRolesPatch(fresh, now) };
}

// Visões do Canvas Tools (teacher | student) que um conjunto de papéis do
// Canvas permite: teacher/ta/designer → 'teacher'; student/observer → 'student'.
// Aceita tanto os papéis granulares ('ta', 'observer'…) quanto os legados.
const TEACHER_COURSE_ROLES = new Set(['teacher', 'ta', 'designer']);
const STUDENT_COURSE_ROLES = new Set(['student', 'observer']);

export function viewsForRoles(roles = []) {
  const list = Array.isArray(roles) ? roles : [];
  return APP_VIEW_ROLES.filter((view) =>
    list.some((r) => (view === 'teacher' ? TEACHER_COURSE_ROLES : STUDENT_COURSE_ROLES).has(r)),
  );
}

// Decide a visão ativa do Canvas Tools a partir dos dados disponíveis (função
// pura, testável). Uma visão para a conta inteira, trocada no Topbar:
//  - `status`: payload de /api/canvas/status (ou null se falhou/ainda não veio).
//  - `storedRole`: preferência salva do usuário.
// Só alterna quem tem os dois papéis; com um papel só, a visão fica cravada nele.
// Sem status (falha), vale o menor privilégio: 'student' e sem alternância.
export function resolveViewRole({ status, storedRole }) {
  if (!status || status.connected === false) {
    return { viewRole: 'student', canSwitchRole: false, isStudentOnly: false };
  }
  const roles = Array.isArray(status.roles) ? status.roles : [];
  const isStudentOnly = roles.length > 0 && !roles.includes('teacher') && roles.includes('student');
  if (isStudentOnly) return { viewRole: 'student', canSwitchRole: false, isStudentOnly };
  // Só professor (ou papéis ainda desconhecidos): visão de professor, sem switch.
  if (!roles.includes('student')) return { viewRole: 'teacher', canSwitchRole: false, isStudentOnly };
  let viewRole = 'teacher';
  if (storedRole === 'teacher' || storedRole === 'student') viewRole = storedRole;
  else if (status.primaryRole === 'student' || status.primaryRole === 'teacher') viewRole = status.primaryRole;
  return { viewRole, canSwitchRole: true, isStudentOnly };
}

// Visão dentro de UM curso: com um papel só nele, a visão é a desse papel
// (mesmo que o switch global aponte para a outra); com os dois, segue o switch.
// `courseRoles` vazio/desconhecido → segue a visão global.
export function resolveCourseView({ courseRoles, viewRole, canSwitchRole }) {
  const views = viewsForRoles(courseRoles);
  if (views.length === 1) return { role: views[0], canSwitch: false, views };
  if (views.length === 2) return { role: viewRole, canSwitch: true, views };
  return { role: viewRole, canSwitch: canSwitchRole, views: canSwitchRole ? [...APP_VIEW_ROLES] : [viewRole] };
}
