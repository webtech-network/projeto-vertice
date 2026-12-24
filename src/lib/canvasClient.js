import axios from 'axios';
import { COURSE_ROLES } from './courseRoles';

function parseLinkHeader(linkHeader) {
  if (!linkHeader) return {};
  const links = {};
  linkHeader.split(',').forEach((part) => {
    const match = part.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (match) {
      links[match[2]] = match[1];
    }
  });
  return links;
}

// Accepts either a bare domain (https://school.instructure.com, used by the
// web app's CANVAS_DOMAIN) or a domain already carrying /api/v1 (the CLI's
// long-standing CANVAS_API_URL convention) and normalizes to the bare domain.
function normalizeBaseUrl(baseUrl) {
  return baseUrl.replace(/\/$/, '').replace(/\/api\/v1$/, '');
}

// An unhandled axios error carries the raw Bearer token twice: in
// `error.config.headers.Authorization`, and — via the Node http adapter —
// in `error.request._header`, the literal raw HTTP request line/headers as
// text. Both end up verbatim in Next.js's dev error overlay/console (and
// would in any other unredacted logger) if a Canvas call throws uncaught.
// Every rejection from this client goes through here first so a real access
// token never has a path to a log file.
function sanitizeAxiosError(error) {
  if (error?.config?.headers?.Authorization) {
    error.config.headers.Authorization = '[redacted]';
  }
  delete error?.request; // carries the raw request line/headers as text — not worth trying to scrub in place
  return error;
}

/**
 * Creates an axios instance for the Canvas API. Deliberately agnostic to how
 * the token was obtained (personal access token for the CLI, OAuth access
 * token for the web app): callers that hold an OAuth refresh token can pass
 * `onUnauthorized`, an async function returning a fresh access token, which
 * is invoked once on a 401 to self-heal a single request. It is not this
 * module's job to persist a refreshed token anywhere (e.g. a session cookie)
 * — that's the caller's concern.
 */
export function createClient({ baseUrl, token, onUnauthorized }) {
  let currentToken = token;

  const instance = axios.create({
    baseURL: `${normalizeBaseUrl(baseUrl)}/api/v1`,
  });

  instance.interceptors.request.use((config) => {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${currentToken}`;
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config;
      if (error.response?.status === 401 && onUnauthorized && !original._retried) {
        original._retried = true;
        try {
          const newToken = await onUnauthorized();
          if (!newToken) throw error;
          currentToken = newToken;
          return instance(original);
        } catch {
          return Promise.reject(sanitizeAxiosError(error));
        }
      }
      return Promise.reject(sanitizeAxiosError(error));
    },
  );

  return instance;
}

// `meta` (opcional) recebe `hasMore: true` se parou em `maxPages` com mais páginas disponíveis.
async function fetchAllPages(client, url, params, { maxPages = Infinity, meta } = {}) {
  let results = [];
  let nextUrl = url;
  let nextParams = params;
  let pages = 0;

  while (nextUrl && pages < maxPages) {
    const response = await client.get(nextUrl, nextParams ? { params: nextParams } : undefined);
    results = results.concat(response.data);
    pages += 1;
    nextParams = undefined; // subsequent Link-header URLs already encode the original query params
    nextUrl = parseLinkHeader(response.headers.link).next || null;
  }

  if (meta) meta.hasMore = Boolean(nextUrl);
  return results;
}

export async function getSelf(client) {
  const response = await client.get('/users/self');
  return response.data;
}

/** Perfil próprio: diferente de `/users/self`, traz `primary_email`. */
export async function getSelfProfile(client) {
  const response = await client.get('/users/self/profile');
  return response.data;
}

export async function listSelfEnrollments(client) {
  return fetchAllPages(client, '/users/self/enrollments', {
    per_page: 100,
    'state[]': ['active'],
  });
}

export async function getCourse(client, courseId) {
  const response = await client.get(`/courses/${courseId}`);
  return response.data;
}

/**
 * Lists the instructor's courses. Defaults to active courses where the user
 * is enrolled as teacher, since this is an instructor-facing import tool;
 * pass enrollmentType: null to list every enrollment type instead (useful
 * for a TA-only account). Always requests include[]=favorites (for the
 * "is_favorite" filter in the UI), include[]=needs_grading_count (Canvas's
 * own server-computed pending-grading total per course, shown in the courses
 * table), and include[]=total_students (Canvas's own server-computed
 * enrollment count, used by the dashboard's student-count tile) — all valid
 * on this general /courses endpoint, not just the favorites-only one.
 */
export async function listCourses(client, { enrollmentType = 'teacher', enrollmentState = 'active' } = {}) {
  return fetchAllPages(client, '/courses', {
    per_page: 100,
    'include[]': ['favorites', 'needs_grading_count', 'total_students', 'total_scores'],
    ...(enrollmentState ? { enrollment_state: enrollmentState } : {}),
    ...(enrollmentType ? { enrollment_type: enrollmentType } : {}),
  });
}

const ENROLLMENT_TYPE_TO_ROLE = {
  teacher: 'teacher',
  teacherenrollment: 'teacher',
  ta: 'ta',
  taenrollment: 'ta',
  designer: 'designer',
  designerenrollment: 'designer',
  student: 'student',
  studentenrollment: 'student',
  observer: 'observer',
  observerenrollment: 'observer',
};

function extractCourseRoles(enrollments) {
  if (!Array.isArray(enrollments) || enrollments.length === 0) return [];
  const found = new Set();
  for (const enrollment of enrollments) {
    if (enrollment?.enrollment_state && enrollment.enrollment_state !== 'active') continue;
    const raw = String(enrollment?.type || enrollment?.role || '').toLowerCase();
    const mapped = ENROLLMENT_TYPE_TO_ROLE[raw];
    if (mapped) found.add(mapped);
  }
  return COURSE_ROLES.filter((role) => found.has(role));
}

/**
 * Lists the user's active courses under every Canvas role (teacher, ta,
 * designer, student, observer). Uses a single `/courses` call (without
 * `enrollment_type`) and derives `user_roles`/`user_role` from each course's
 * `enrollments` array (ordered by COURSE_ROLES precedence), avoiding 5x
 * redundant paginated Canvas requests. Falls back to per-role fetches only if
 * Canvas omits `enrollments` on the returned courses.
 */
export async function listUserCoursesDetailed(client) {
  const allCourses = await listCourses(client, { enrollmentType: null, enrollmentState: 'active' });

  // Cada curso precisa ter ao menos um papel reconhecido a partir de `enrollments`;
  // curso sem `enrollments` ou só com tipos não mapeados cairia sem papel e sumiria
  // dos filtros, então qualquer um assim aciona o fallback por papel abaixo.
  const withRoles = allCourses.map((c) => {
    const user_roles = extractCourseRoles(c.enrollments);
    return { ...c, user_roles, user_role: user_roles[0] ?? null };
  });
  if (withRoles.every((c) => c.user_roles.length > 0)) {
    // `roleErrors` fica vazio de propósito: é uma única chamada, e se ela falhar
    // o erro propaga para o chamador (não há falha parcial por papel).
    return { courses: withRoles, roleErrors: [] };
  }

  // Fallback defensivo caso alguma instância/escopo do Canvas omita `enrollments`.
  const roleErrors = [];
  const lists = await Promise.all(
    COURSE_ROLES.map((role) =>
      role === 'teacher'
        ? listCourses(client)
        : listCourses(client, { enrollmentType: role }).catch(() => {
            roleErrors.push(role);
            return [];
          }),
    ),
  );
  const byId = new Map();
  lists.forEach((courses, i) => {
    const role = COURSE_ROLES[i];
    for (const c of courses) {
      const existing = byId.get(c.id);
      if (existing) existing.user_roles.push(role);
      else byId.set(c.id, { ...c, user_roles: [role] });
    }
  });
  const courses = [...byId.values()].map((c) => ({ ...c, user_role: c.user_roles[0] }));
  return { courses, roleErrors };
}

export async function listUserCourses(client) {
  return (await listUserCoursesDetailed(client)).courses;
}

/**
 * Student "a fazer" sources (ADR-0022): the cross-course to-do list (upcoming
 * assignments still to submit) and the missing (overdue, unsubmitted)
 * submissions. Two calls regardless of how many courses the user has.
 */
export async function listStudentTodo(client) {
  const items = await fetchAllPages(client, '/users/self/todo', { per_page: 100 });
  return items.filter((i) => i.type === 'submitting' && i.assignment);
}

export async function listMissingSubmissions(client) {
  return fetchAllPages(client, '/users/self/missing_submissions', { per_page: 100, 'include[]': ['course'] });
}

export async function listCourseAnnouncements(client, courseIds) {
  if (!courseIds.length) return [];
  return fetchAllPages(
    client,
    '/announcements',
    {
      'context_codes[]': courseIds.map((id) => `course_${id}`),
      active_only: true,
      per_page: 20,
    },
    { maxPages: 1 },
  );
}

/**
 * Lists a course's assignments (Canvas's Assignment object includes
 * needs_grading_count, published, and quiz_id by default — no extra
 * include[] needed). `quiz_id` is only present for classic-quiz assignments
 * (submission_types: ['online_quiz']) — that's the field our question-import
 * flow needs. Don't confuse it with `is_quiz_assignment`, which flags New
 * Quizzes (LTI) assignments that this app's import endpoint cannot target.
 */
export async function listAssignments(client, courseId, { include } = {}) {
  const params = { per_page: 100 };
  if (Array.isArray(include) && include.length > 0) {
    params['include[]'] = include;
  }
  return fetchAllPages(client, `/courses/${courseId}/assignments`, params);
}

/**
 * Destinatários que o Canvas permite ao usuário atual numa conversa do curso
 * (`/search/recipients`): `role` 'teachers' (professores e tutores) ou
 * 'students' (colegas). Já vem filtrado pelas permissões do usuário.
 */
export async function listCourseRecipients(client, courseId, role, { maxPages = 10 } = {}) {
  const users = await fetchAllPages(
    client,
    '/search/recipients',
    {
      per_page: 100,
      type: 'user',
      context: `course_${courseId}_${role}`,
    },
    { maxPages },
  );
  return users.map((u) => ({ id: String(u.id), name: u.full_name || u.name }));
}

/**
 * Papel do usuário logado num curso, para a aba Notas: 'teacher' (Teacher/Ta —
 * precedência), 'student' ou 'other' (observer/designer/sem matrícula). Decidido
 * aqui, no servidor, a partir das matrículas do próprio usuário.
 */
export async function getMyCourseRole(client, courseId) {
  const enrollments = await fetchAllPages(client, `/courses/${courseId}/enrollments`, {
    per_page: 100,
    user_id: 'self',
    'state[]': ['active'],
  });
  const types = new Set(enrollments.map((e) => e.type));
  if (types.has('TeacherEnrollment') || types.has('TaEnrollment')) return 'teacher';
  if (types.has('StudentEnrollment')) return 'student';
  return 'other';
}

export async function listAssignmentGroups(client, courseId) {
  return fetchAllPages(client, `/courses/${courseId}/assignment_groups`, { per_page: 100 });
}

/**
 * Submissões do curso em lista plana (`score`, `excused`, `workflow_state`).
 * `studentIds`: ['all'] (professor) ou ['self'] (aluno).
 */
export async function listCourseSubmissions(client, courseId, { studentIds = ['self'] } = {}) {
  return fetchAllPages(client, `/courses/${courseId}/students/submissions`, {
    per_page: 100,
    'student_ids[]': studentIds,
  });
}

/**
 * Lists the files in a course's Files area. Canvas's own Files screen has no
 * "ordem de envio" view (reclamação recorrente), so we ask for them by upload
 * time (`created_at`, newest first) and the UI lets the user flip it.
 */
export async function listCourseFiles(client, courseId) {
  return fetchAllPages(client, `/courses/${courseId}/files`, { per_page: 100, sort: 'created_at', order: 'desc' });
}

/**
 * Fetches one assignment's full detail. Used by the rubric-grading page
 * instead of trusting whatever `listAssignments` already returned — Canvas's
 * docs confirm `rubric` (a flat array of criteria) is included on the
 * Assignment object whenever a rubric is associated, but that's only
 * documented for this single-assignment show action, not the list one, so
 * we fetch fresh here rather than assume the list response carries it too.
 */
export async function getAssignment(client, courseId, assignmentId) {
  const response = await client.get(`/courses/${courseId}/assignments/${assignmentId}`);
  return response.data;
}

/**
 * Lists an assignment's submissions — one per enrolled student, including
 * those who haven't submitted anything yet (Canvas creates a placeholder
 * "unsubmitted" record per student). Group assignments aren't specially
 * handled here (out of scope for the rubric-grading feature this backs —
 * see RubricGrader.jsx). `include[]=user` brings each submission's student
 * name; `include[]=rubric_assessment` brings any prior grading, keyed by
 * criterion id, so a grading screen can pre-fill already-graded rows.
 */
export async function listSubmissions(client, courseId, assignmentId, { include = [] } = {}) {
  return fetchAllPages(client, `/courses/${courseId}/assignments/${assignmentId}/submissions`, {
    per_page: 100,
    ...(include.length ? { 'include[]': include } : {}),
  });
}

/**
 * Grades one student's submission. `payload` is expected to already be in
 * Canvas's nested shape — `{ rubric_assessment: { [criterionId]: { points,
 * rating_id, comments } }, submission: { posted_grade }, comment:
 * { text_comment } }` (see src/lib/rubricGrading.js's buildGradePayload) —
 * sent as a plain JSON body; Canvas parses nested JSON the same way it
 * parses the bracket-notation form params its own docs show. `posted_grade`
 * is sent explicitly (the summed rubric points) rather than relying on
 * Canvas auto-computing it from the rubric, so behavior doesn't depend on
 * the assignment's own "use rubric for grading" setting.
 */
export async function gradeSubmissionWithRubric(client, courseId, assignmentId, userId, payload) {
  const response = await client.put(`/courses/${courseId}/assignments/${assignmentId}/submissions/${userId}`, payload);
  return response.data;
}

/**
 * Lists a course's group sets ("group categories" in the API). Backs the
 * peer-review distribution page's group-set picker — a course can have
 * several (e.g. one per project), and the assignment itself usually isn't a
 * group assignment, so the professor picks which set defines "same group".
 */
export async function listGroupCategories(client, courseId) {
  return fetchAllPages(client, `/courses/${courseId}/group_categories`, { per_page: 100 });
}

/**
 * Lists the groups of one group set. Group endpoints default to 10 per page,
 * so always paginate — the old distribuir.php script didn't and silently
 * truncated larger groups.
 */
export async function listGroupCategoryGroups(client, categoryId) {
  return fetchAllPages(client, `/group_categories/${categoryId}/groups`, { per_page: 100 });
}

export async function listGroupUsers(client, groupId) {
  return fetchAllPages(client, `/groups/${groupId}/users`, { per_page: 100 });
}

/**
 * Lists an assignment's existing peer reviews. Each item's `assessor_id` is
 * the reviewer, `user_id` the owner of the reviewed submission (`asset_id`),
 * and `workflow_state` is 'assigned' or 'completed'.
 */
export async function listPeerReviews(client, courseId, assignmentId) {
  return fetchAllPages(client, `/courses/${courseId}/assignments/${assignmentId}/peer_reviews`, { per_page: 100 });
}

// Peer-review paths take the *submission* id, not the student's; `user_id`
// is the reviewer being assigned/unassigned.
export async function createPeerReview(client, courseId, assignmentId, submissionId, userId) {
  const response = await client.post(
    `/courses/${courseId}/assignments/${assignmentId}/submissions/${submissionId}/peer_reviews`,
    { user_id: userId }
  );
  return response.data;
}

export async function deletePeerReview(client, courseId, assignmentId, submissionId, userId) {
  const response = await client.delete(
    `/courses/${courseId}/assignments/${assignmentId}/submissions/${submissionId}/peer_reviews`,
    { params: { user_id: userId } }
  );
  return response.data;
}

/**
 * Fetches one rubric. With `include: ['peer_assessments']` the response
 * carries `assessments[]` (assessor_id, artifact_id = submission id, score,
 * data[].comments) — for EVERY assignment that uses this rubric, so callers
 * must filter by their own assignment's submission ids. The rubric id comes
 * from `assignment.rubric_settings.id`.
 */
export async function getRubric(client, courseId, rubricId, { include = [] } = {}) {
  const response = await client.get(`/courses/${courseId}/rubrics/${rubricId}`, {
    params: { style: 'full', ...(include.length ? { 'include[]': include } : {}) },
  });
  return response.data;
}

export async function getQuiz(client, courseId, quizId) {
  const response = await client.get(`/courses/${courseId}/quizzes/${quizId}`);
  return response.data;
}

export async function createQuestion(client, courseId, quizId, payload) {
  const response = await client.post(`/courses/${courseId}/quizzes/${quizId}/questions`, payload);
  return response.data;
}

/**
 * Lists the current user's Inbox conversations (Canvas's messaging system),
 * optionally scoped with the same course-context filter Canvas's own Inbox
 * UI uses (`filter: ['course_123']`) — this doesn't mean a conversation
 * "belongs" to that course permanently, it means the conversation shares
 * that context with the current user, which is Canvas's own notion of
 * "messages for this course". Excludes archived conversations by default,
 * same as the default (no `scope`) Inbox view in Canvas's own UI.
 */
export async function listConversations(client, { filter, scope, maxPages, meta } = {}) {
  return fetchAllPages(
    client,
    '/conversations',
    {
      per_page: 100,
      ...(scope ? { scope } : {}),
      ...(filter && filter.length ? { 'filter[]': filter } : {}),
    },
    { maxPages, meta },
  );
}

/**
 * Fetches one conversation's full thread — unlike the list endpoint (whose
 * `last_message` is just a one-line synthesis), this returns a `messages`
 * array with every individual message's author, timestamp, full body, and
 * attachments. Fetched on demand (only when a row is expanded in the UI),
 * not eagerly for every conversation in a list.
 */
function assertNumericId(value, label = 'id') {
  const s = String(value ?? '');
  if (!/^\d+$/.test(s)) throw new Error(`Identificador numérico inválido (${label}).`);
  return s;
}

export async function getConversation(client, conversationId) {
  const id = assertNumericId(conversationId, 'conversationId');
  const response = await client.get(`/conversations/${id}`);
  return response.data;
}

export async function archiveConversation(client, conversationId) {
  const id = assertNumericId(conversationId, 'conversationId');
  const response = await client.put(`/conversations/${id}`, {
    conversation: { workflow_state: 'archived' },
  });
  return response.data;
}

/**
 * Replies to an existing conversation by adding a new message to its thread.
 * `recipients` is deliberately omitted — Canvas defaults it to every current
 * participant of the conversation, which is exactly "reply to this thread".
 */
export async function replyToConversation(client, conversationId, body) {
  const id = assertNumericId(conversationId, 'conversationId');
  const response = await client.post(`/conversations/${id}/add_message`, { body });
  return response.data;
}

/**
 * Lists the course's active students (Canvas's short enrollment_type form —
 * 'student', not 'StudentEnrollment'). Used both to build an explicit
 * recipient list for sending a message to "the students" of a course
 * (Canvas's own `recipients[]` shorthand only understands `course_<id>`
 * (everyone in the course: teachers/TAs included) or `group_<id>`, there is
 * no `course_<id>_students` shorthand) and to power the student report.
 *
 * `include` lets a caller opt into extra per-user detail beyond the bare
 * id/name/login_id: 'enrollments' brings enrollment_state, section
 * (course_section_id), last_activity_at, total_activity_time and — account
 * permissions allowing — grades. Canvas's own docs for this endpoint do
 * **not** list 'email' as a valid include[] value (only 'enrollments',
 * 'locked', 'avatar_url', 'test_student', 'bio', 'custom_links',
 * 'current_grading_period_scores', 'uuid') — it's requested anyway since an
 * unrecognized include[] value is silently ignored rather than erroring, and
 * some Canvas instances do return it; callers should still fall back to the
 * always-present `login_id` when `email` doesn't come back.
 *
 * `enrollment_state[]` is deliberately requested as this broader set —
 * active/invited/inactive/completed — rather than just 'active'. Canvas's
 * own filtering for this parameter on this endpoint isn't reliable enough
 * to trust blindly (observed live: students the professor had deactivated
 * in Canvas still came back labeled 'active' when only 'active' was
 * requested here). Fetching the wider set and filtering/labeling client-side
 * from each enrollment's own `enrollment_state` (see studentReport.js and
 * StudentReport.jsx's "Ocultar alunos inativos" toggle) is the only way to
 * guarantee the status shown actually matches Canvas's real data. 'rejected'
 * and 'deleted' are left out on purpose — those aren't students a professor
 * would ever expect to see in a roster.
 */
export async function listCourseStudents(client, courseId, { include = [], states = ['active', 'invited', 'inactive', 'completed'] } = {}) {
  return fetchAllPages(client, `/courses/${courseId}/users`, {
    per_page: 100,
    'enrollment_type[]': 'student',
    'enrollment_state[]': states,
    ...(include.length ? { 'include[]': include } : {}),
  });
}

/**
 * Creates a Canvas conversation. `group_conversation` is always false —
 * this app only ever sends individual, private copies to each recipient
 * (never a shared thread where recipients see each other) — Canvas requires
 * `group_conversation: true` once `recipients` exceeds 100, so callers
 * sending to a large course must chunk the recipient list themselves.
 */
export async function createConversation(client, { recipients, subject, body, contextCode }) {
  const response = await client.post('/conversations', {
    recipients,
    subject,
    body,
    context_code: contextCode,
    group_conversation: false,
  });
  return response.data;
}

export async function addCourseFavorite(client, courseId) {
  const id = assertNumericId(courseId, 'courseId');
  const response = await client.post(`/users/self/favorites/courses/${id}`);
  return response.data;
}

export async function removeCourseFavorite(client, courseId) {
  const id = assertNumericId(courseId, 'courseId');
  const response = await client.delete(`/users/self/favorites/courses/${id}`);
  return response.data;
}

/**
 * Canvas's (classic) per-course Analytics API — one summary row per student:
 * page_views/participations counts (+ Canvas's own bucketed "level" 0-3, not
 * used here) and a tardiness_breakdown ({missing, late, on_time, floating}
 * submission counts). Backs StudentEngagementDashboard.jsx's donut chart and
 * class-average comparison bars — fetched once for the whole course (not
 * once per student row) since the response already covers every student and
 * building "vs. class average" needs the full set anyway. Some Canvas
 * accounts don't have the Analytics feature enabled at all, in which case
 * this 404s/403s — callers must treat that as "unavailable", not a crash
 * (see the /analytics/students API route).
 */
export async function getStudentSummaries(client, courseId) {
  return fetchAllPages(client, `/courses/${courseId}/analytics/student_summaries`, { per_page: 100 });
}

/**
 * Same Analytics API, per-assignment breakdown for a single student: status
 * ('on_time'/'late'/'missing'/'floating'), their own submission score, and
 * the assignment's min/max/median score across the whole course — enough to
 * plot each assignment's delivery status and this student's score against
 * the class distribution without a second round-trip per assignment. Fetched
 * lazily, only for a student whose dashboard row is actually expanded.
 */
export async function getStudentAssignmentAnalytics(client, courseId, studentId) {
  const response = await client.get(`/courses/${courseId}/analytics/users/${studentId}/assignments`);
  return response.data;
}

// Favorita/desfavorita (`starred` do Canvas) — vale para qualquer papel; o
// estado fica no próprio Canvas, então aparece igual na Caixa de Entrada de lá.
export async function setConversationStarred(client, conversationId, starred) {
  const id = assertNumericId(conversationId, 'conversationId');
  const response = await client.put(`/conversations/${id}`, {
    conversation: { starred: Boolean(starred) },
  });
  return response.data;
}

// Marca como lida ou não lida (não mexe em arquivada/estrela).
export async function setConversationReadState(client, conversationId, workflowState) {
  const id = assertNumericId(conversationId, 'conversationId');
  const response = await client.put(`/conversations/${id}`, {
    conversation: { workflow_state: workflowState === 'unread' ? 'unread' : 'read' },
  });
  return response.data;
}

// Lote: uma chamada `PUT /conversations` com até 500 ids e o `event`
// (mark_as_read, mark_as_unread, archive…). O Canvas aplica num job e devolve
// um Progress; esperamos o job terminar (até `waitMs`) para o erro aparecer.
// `done: false` = ainda rodando quando o tempo acabou (o job segue no Canvas).
export async function batchUpdateConversations(client, ids, event, { waitMs = 8000, intervalMs = 300 } = {}) {
  const response = await client.put('/conversations', { conversation_ids: ids, event });
  const progress = response.data;
  if (!progress?.id || progress.workflow_state === 'completed') return { done: true };
  if (progress.workflow_state === 'failed') throw new Error('Canvas não aplicou a ação em lote.');
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    const { data } = await client.get(`/progress/${progress.id}`);
    if (data?.workflow_state === 'completed') return { done: true };
    if (data?.workflow_state === 'failed') throw new Error('Canvas não aplicou a ação em lote.');
  }
  return { done: false };
}

// Total de conversas não lidas do usuário (Canvas devolve `unread_count` como string).
export async function getUnreadConversationCount(client) {
  const response = await client.get('/conversations/unread_count');
  return Number(response.data?.unread_count) || 0;
}

// Desarquiva: volta a conversa para a Caixa de Entrada como 'unread' ou 'read'
// (o Canvas perde o estado original ao arquivar; quem chama informa).
export async function unarchiveConversation(client, conversationId, workflowState = 'unread') {
  const id = assertNumericId(conversationId, 'conversationId');
  const response = await client.put(`/conversations/${id}`, {
    conversation: { workflow_state: workflowState === 'read' ? 'read' : 'unread' },
  });
  return response.data;
}
