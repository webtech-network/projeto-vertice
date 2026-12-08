// Matriz centralizada de permissões por papel do Canvas (ADR-0028).
// Módulo isomórfico (sem dependências de servidor): fonte única para UI e API.

export const ROLES = ['teacher', 'ta', 'student', 'designer', 'observer'];

export const ROLE_LABELS = {
  teacher: 'Professor',
  ta: 'Tutor',
  student: 'Aluno',
  designer: 'Designer',
  observer: 'Observador',
};

export const ENROLLMENT_TO_ROLE = {
  TeacherEnrollment: 'teacher',
  TaEnrollment: 'ta',
  StudentEnrollment: 'student',
  DesignerEnrollment: 'designer',
  ObserverEnrollment: 'observer',
};

// Flags explícitas por papel (sem herança implícita) — facilita customizar `ta`
// no futuro sem risco de afetar `teacher`.
export const ROLE_PERMISSIONS = {
  teacher: {
    viewCourses: true,
    viewStudents: true,
    viewStudentAnalytics: true,
    viewGrades: true,
    viewMessages: true,
    viewQuizzes: true,
    editQuizzes: true,
    importQuestions: true,
    sendMessages: true,
    useMessageAI: true,
    useAI: true,
  },
  ta: {
    // Placeholder atual = Professor (preparado para customização futura)
    viewCourses: true,
    viewStudents: true,
    viewStudentAnalytics: true,
    viewGrades: true,
    viewMessages: true,
    viewQuizzes: true,
    editQuizzes: true,
    importQuestions: true,
    sendMessages: true,
    useMessageAI: true,
    useAI: true,
  },
  student: {
    viewCourses: true,
    viewStudents: true,
    viewStudentAnalytics: false,
    viewGrades: true,
    viewMessages: true,
    viewQuizzes: false,
    editQuizzes: false,
    importQuestions: false,
    sendMessages: true,
    useMessageAI: true,
    useAI: false,
  },
  designer: {
    viewCourses: true,
    viewStudents: true,
    viewStudentAnalytics: false,
    viewGrades: false,
    viewMessages: false,
    viewQuizzes: false,
    editQuizzes: false,
    importQuestions: false,
    sendMessages: false,
    useMessageAI: false,
    useAI: false,
  },
  observer: {
    viewCourses: true,
    viewStudents: true,
    viewStudentAnalytics: false,
    viewGrades: false,
    viewMessages: false,
    viewQuizzes: false,
    editQuizzes: false,
    importQuestions: false,
    sendMessages: false,
    useMessageAI: false,
    useAI: false,
  },
};

export function isValidRole(role) {
  return typeof role === 'string' && Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role);
}

// Atenção: no servidor lê `ROLES_ENABLED` (runtime); no cliente só existe
// `NEXT_PUBLIC_ROLES_ENABLED`, fixada no build. Os dois podem divergir, por isso
// a flag só controla a UI/papéis granulares — o guard do servidor (`requireRole`)
// continua aplicando a matriz com o papel legado real quando ela está desligada,
// nunca concedendo `teacher` a quem não é docente. Mantenha as duas variáveis iguais.
export function isRolesFeatureEnabled() {
  const raw =
    typeof window === 'undefined'
      ? (process.env.ROLES_ENABLED ?? process.env.NEXT_PUBLIC_ROLES_ENABLED)
      : process.env.NEXT_PUBLIC_ROLES_ENABLED;
  return raw === 'true';
}

export function can(role, action, { enabled = isRolesFeatureEnabled() } = {}) {
  if (!enabled) return true;
  if (!role || !action) return false;
  return Boolean(ROLE_PERMISSIONS[role]?.[action]);
}

export function canAny(roles = [], action, { enabled = isRolesFeatureEnabled() } = {}) {
  if (!enabled) return true;
  if (!Array.isArray(roles) || roles.length === 0 || !action) return false;
  return roles.some((role) => Boolean(ROLE_PERMISSIONS[role]?.[action]));
}

// Mapeia papel granular para a visão binária legada ('teacher' | 'student')
// usada em endpoints como /api/dashboard/summary.
export function toLegacyViewRole(role) {
  return role === 'teacher' || role === 'ta' ? 'teacher' : 'student';
}
