import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { canAny } from '@/lib/roles/permissions';
import {
  listUserCoursesDetailed,
  listAssignments,
  listConversations,
  listStudentTodo,
  listMissingSubmissions,
  listCourseAnnouncements,
} from '@/lib/canvasClient';
import { htmlToText, sanitizeBody } from '@/lib/admin/broadcast/sanitize';
import { isRealGroupAssignment, correctedGroupNeedsGradingCount } from '@/lib/groupGrading';
import { mapWithConcurrency } from '@/lib/concurrency';
import { cachedCanvasRead } from '@/lib/canvasServerCache';
import {
  isPublished,
  filterActiveFavoriteCourses,
  sumTotalStudents,
  derivePendingGrading,
  derivePendingGradingItems,
  deriveDueDateItems,
  deriveRecentWindow,
  deriveStudentTodoItems,
  deriveDashboardGrades,
} from '@/lib/dashboard';

function serializeItem(item) {
  return { ...item, dueAt: item.dueAt.toISOString() };
}

// derivePendingGradingItems() keeps undated assignments (dueAt: null),
// unlike deriveDueDateItems' items — serializeItem() would crash calling
// .toISOString() on null, so this only touches the field when it's set.
function serializePendingGradingItem(item) {
  return { ...item, dueAt: item.dueAt ? item.dueAt.toISOString() : null };
}

// Backs the dashboard's stale-while-revalidate panel (see DashboardPanel.jsx)
// — everything here is scoped to favorited + published courses, following
// the same call-minimization convention as courses/page.jsx and
// mensagens/page.jsx. Each Canvas sub-fetch is independently allowed to
// fail (Promise.allSettled) so one flaky call doesn't blank the whole panel.
export async function GET(request) {
  const { user, canvas, roles, error } = await requireRole(request, { action: 'viewCourses' });
  if (error) return error;

  const canViewMessages = canAny(roles, 'viewMessages', { enabled: true });
  const roleParam = new URL(request.url).searchParams.get('role');
  // `?role=` é só uma preferência de visão vinda do cliente: `teacher` só vale
  // para quem tem papel docente validado no servidor; senão cai para `student`
  // (que só restringe, nunca amplia, o que a pessoa já enxerga).
  const hasTeacherRole = roles.some((r) => r === 'teacher' || r === 'ta');
  const viewRole =
    roleParam === 'student'
      ? 'student'
      : roleParam === 'teacher'
        ? hasTeacherRole
          ? 'teacher'
          : 'student'
        : hasTeacherRole
          ? 'teacher'
          : 'student';
  const isStudentMode = viewRole === 'student';
  const isTeacherMode = viewRole === 'teacher';

  const client = canvas.client;

  // No modo aluno (ou híbrido), todo/missing não dependem da lista de cursos
  // e já começam em paralelo com `userCourses` (que agora compartilha o cache
  // curto no servidor com /api/canvas/courses e /api/canvas/messages).
  // Promises criadas antes de qualquer `await` e já com handler anexado
  // (.then(ok, err)): se rejeitarem enquanto `userCourses` ainda carrega (ou
  // se a rota devolver 502 antes do allSettled), não viram unhandled rejection.
  const settled = (promise) =>
    promise.then(
      (value) => ({ status: 'fulfilled', value }),
      (reason) => ({ status: 'rejected', reason }),
    );
  const todoPromise = isTeacherMode ? Promise.resolve({ status: 'fulfilled', value: [] }) : settled(listStudentTodo(client));
  const missingPromise = isTeacherMode
    ? Promise.resolve({ status: 'fulfilled', value: [] })
    : settled(listMissingSubmissions(client));

  let rawCourses;
  try {
    const { courses: allCourses } = await cachedCanvasRead(user.id, 'userCourses', () =>
      listUserCoursesDetailed(client),
    );
    if (isStudentMode) {
      rawCourses = allCourses.filter((c) =>
        (c.user_roles ?? [c.user_role]).some((r) => r === 'student' || r === 'observer' || r === 'designer'),
      );
    } else {
      rawCourses = allCourses.filter((c) =>
        (c.user_roles ?? [c.user_role]).some((r) => r === 'teacher' || r === 'ta'),
      );
    }
  } catch {
    return NextResponse.json({ error: 'Falha ao carregar cursos do Canvas.' }, { status: 502 });
  }

  const courses = filterActiveFavoriteCourses(rawCourses);
  const availableCourses = rawCourses.filter((c) => c.workflow_state === 'available');
  const publishedCourses = rawCourses.filter(isPublished);
  // União deduplicada de cursos favoritados (preserva Pendências a corrigir mesmo
  // em cursos `completed` favoritados) + cursos `available` em andamento para o
  // calendário, evitando buscar dezenas de cursos concluídos não favoritados.
  const calendarCourseMap = new Map();
  for (const c of courses) calendarCourseMap.set(c.id, c);
  for (const c of availableCourses) calendarCourseMap.set(c.id, c);
  const calendarCourses =
    calendarCourseMap.size > 0 ? [...calendarCourseMap.values()] : publishedCourses;
  const favoriteCourseIds = new Set(courses.map((c) => c.id));
  const errors = [];

  const noticeCourses = calendarCourses.slice(0, 40);
  const [messagesResult, assignmentsResult, todoResult, missingResult, noticesResult] =
    await Promise.all([
      settled(
        canViewMessages && courses.length
          ? listConversations(client, {
              filter: courses.map((c) => `course_${c.id}`),
              scope: 'unread',
            })
          : Promise.resolve([]),
      ),
      settled(
        calendarCourses.length
          ? mapWithConcurrency(calendarCourses, 8, (c) =>
              isStudentMode
                ? cachedCanvasRead(user.id, `assignments:student:${c.id}`, () =>
                    listAssignments(client, c.id, { include: ['submission'] }),
                  )
                : cachedCanvasRead(user.id, `assignments:${c.id}`, () =>
                    listAssignments(client, c.id),
                  ),
            ).then((lists) => lists.flat())
          : Promise.resolve([]),
      ),
      todoPromise,
      missingPromise,
      settled(
        cachedCanvasRead(
          user.id,
          `dashboard-announcements:${noticeCourses.map((course) => course.id).join(',')}`,
          () =>
            listCourseAnnouncements(
              client,
              noticeCourses.map((course) => course.id),
            ),
        ),
      ),
    ]);

  const pendingCount = messagesResult.status === 'fulfilled' ? messagesResult.value.length : null;
  if (messagesResult.status === 'rejected') errors.push('messages');

  // Best-effort: sem to-do (ex.: conta só de professor sem permissão) o painel segue.
  const todoFailed = !isTeacherMode && todoResult.status === 'rejected' && missingResult.status === 'rejected';
  if (todoFailed) errors.push('todo');
  const todoItems = isTeacherMode
    ? []
    : deriveStudentTodoItems(
        todoResult.status === 'fulfilled' ? todoResult.value : [],
        missingResult.status === 'fulfilled' ? missingResult.value : [],
        calendarCourses,
      );

  const allRawAssignments = assignmentsResult.status === 'fulfilled' ? assignmentsResult.value : [];
  if (assignmentsResult.status === 'rejected') errors.push('assignments');

  // Pendências de correção continuam escopadas aos cursos favoritados (quando existirem).
  const favoriteAssignments =
    favoriteCourseIds.size > 0
      ? allRawAssignments.filter((a) => favoriteCourseIds.has(a.course_id))
      : allRawAssignments;

  // Canvas's own needs_grading_count over-counts real group assignments (one
  // per student instead of one per group — see groupGrading.js). Só necessário
  // na visão professor (ou modo legado sem ?role=), com concorrência limitada.
  const gradedAssignments = isStudentMode
    ? favoriteAssignments
    : await mapWithConcurrency(favoriteAssignments, 6, async (assignment) => {
        if (!isRealGroupAssignment(assignment) || !assignment.needs_grading_count) return assignment;
        try {
          const needs_grading_count = await correctedGroupNeedsGradingCount(client, assignment.course_id, assignment);
          return { ...assignment, needs_grading_count };
        } catch {
          return assignment;
        }
      });

  const { pendingAssignmentsCount, pendingGradingSum } = derivePendingGrading(gradedAssignments);
  const pendingGradingItems = derivePendingGradingItems(gradedAssignments, courses);
  const rawDueDateItems = deriveDueDateItems(allRawAssignments, calendarCourses, { role: viewRole });
  const todoIdSet = new Set(todoItems.map((i) => i.id));
  const overdueIdSet = new Set(todoItems.filter((i) => i.overdue).map((i) => i.id));

  let dueDateItems;
  if (isStudentMode) {
    const byId = new Map();
    for (const item of rawDueDateItems) {
      const submitted = Boolean(item.submitted);
      byId.set(item.id, {
        ...item,
        submitted,
        pending: !submitted && todoIdSet.has(item.id),
        overdue: !submitted && (overdueIdSet.has(item.id) || item.dueAt < new Date()),
      });
    }
    // Mescla entregas de /users/self/todo e missing_submissions que eventualmente
    // pertençam a cursos fora de calendarCourses.
    for (const todo of todoItems) {
      if (!byId.has(todo.id)) {
        byId.set(todo.id, todo);
      }
    }
    dueDateItems = [...byId.values()];
  } else {
    dueDateItems = rawDueDateItems;
  }
  const recentItems = deriveRecentWindow(dueDateItems);
  const coursesByContext = new Map(noticeCourses.map((course) => [`course_${course.id}`, course]));
  const notices =
    noticesResult.status === 'fulfilled'
      ? noticesResult.value
          .filter((notice) => coursesByContext.has(notice.context_code))
          .sort((a, b) => (Date.parse(b.posted_at) || 0) - (Date.parse(a.posted_at) || 0))
          .slice(0, 12)
          .map((notice) => ({
            id: notice.id,
            title: notice.title,
            postedAt: notice.posted_at,
            courseName: coursesByContext.get(notice.context_code).name,
            courseId: coursesByContext.get(notice.context_code).id,
            htmlUrl: notice.html_url,
            excerpt: htmlToText(sanitizeBody(notice.message).html)
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 150),
          }))
      : [];
  const dashboardCourses = courses.length ? courses : calendarCourses;

  return NextResponse.json({
    courses: {
      total: courses.length,
      items: courses.map((c) => ({ id: c.id, name: c.name })),
      classes: dashboardCourses
        .slice(0, 4)
        .map((c) => ({ id: c.id, name: c.name, students: c.total_students })),
    },
    students: { total: sumTotalStudents(courses) },
    messages: { pendingCount },
    grading:
      assignmentsResult.status === 'fulfilled'
        ? { pendingAssignmentsCount, pendingGradingSum, items: pendingGradingItems.map(serializePendingGradingItem) }
        : { pendingAssignmentsCount: null, pendingGradingSum: null, items: [] },
    todo: todoFailed
      ? { total: null, items: [] }
      : { total: todoItems.length, items: todoItems.map(serializeItem) },
    calendar: { items: dueDateItems.map(serializeItem) },
    recent: { items: recentItems.map(serializeItem) },
    notices: { items: notices, unavailable: noticesResult.status === 'rejected' },
    grades: isStudentMode ? deriveDashboardGrades(allRawAssignments, calendarCourses) : null,
    generatedAt: new Date().toISOString(),
    errors,
  });
}
