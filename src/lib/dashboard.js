import { startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameDay } from 'date-fns';

// A 'completed' course was published before being concluded, so it belongs
// in the "published" bucket — only Canvas's own 'unpublished' state means
// the course was never published. Shared by CourseBrowser's status filter
// and the dashboard's "active disciplines" tile.
export function isPublished(course) {
  return course.workflow_state !== 'unpublished';
}

// The dashboard scopes every metric to favorited + published courses,
// mirroring the favorites-only-scoping convention already established in
// courses/page.jsx and mensagens/page.jsx (keeps Canvas call counts small
// and matches what the user actually cares about tracking).
export function filterActiveFavoriteCourses(courses) {
  return courses.filter((c) => c.is_favorite && isPublished(c));
}

export function sumTotalStudents(courses) {
  return courses.reduce((sum, c) => sum + (c.total_students ?? 0), 0);
}

export function deriveDashboardGrades(assignments, courses) {
  const names = new Map(courses.map((course) => [course.id, course.name]));
  const recent = assignments
    .flatMap((assignment) => {
      const submission = assignment.submission;
      const assessedAt = submission?.posted_at || submission?.graded_at;
      const timestamp = Date.parse(assessedAt);
      if (
        !submission ||
        !names.has(assignment.course_id) ||
        !Number.isFinite(timestamp) ||
        !Number.isFinite(submission.score) ||
        ('posted_at' in submission && !submission.posted_at) ||
        submission.excused ||
        !(assignment.points_possible > 0)
      ) {
        return [];
      }
      return [
        {
          id: assignment.id,
          courseId: assignment.course_id,
          courseName: names.get(assignment.course_id),
          name: assignment.name,
          score: (submission.score / assignment.points_possible) * 10,
          timestamp,
        },
      ];
    })
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 3);

  const averages = courses
    .flatMap((course) => {
      const enrollment = course.enrollments?.find(
        (enrollment) =>
          ['student', 'studentenrollment'].includes(
            String(enrollment.type || enrollment.role).toLowerCase(),
          ) &&
          (!enrollment.enrollment_state || enrollment.enrollment_state === 'active'),
      );
      const score = enrollment?.computed_current_score ?? enrollment?.grades?.current_score;
      return Number.isFinite(score)
        ? [{ id: course.id, name: course.name, score: score / 10 }]
        : [];
    })
    .slice(0, 4);

  return { recent, averages };
}

export function derivePendingGrading(assignments) {
  const withPending = assignments.filter((a) => (a.needs_grading_count ?? 0) > 0);
  return {
    pendingAssignmentsCount: withPending.length,
    pendingGradingSum: withPending.reduce((sum, a) => sum + (a.needs_grading_count ?? 0), 0),
  };
}

// The itemized "correções pendentes" list backing PendingGradingList.jsx on
// the dashboard — unlike deriveDueDateItems, an assignment with no due_at is
// still kept (an ungraded submission doesn't stop being pending just because
// the assignment has no deadline), and the list isn't time-windowed like
// deriveRecentWindow's "prazos recentes" — every currently-ungraded
// assignment shows, sorted so the ones with a due date (soonest first) lead,
// followed by the undated ones.
export function derivePendingGradingItems(assignments, courses) {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  return assignments
    .filter((a) => (a.needs_grading_count ?? 0) > 0)
    .map((a) => ({
      id: a.id,
      name: a.name,
      dueAt: a.due_at ? new Date(a.due_at) : null,
      courseId: a.course_id,
      courseName: courseById.get(a.course_id)?.name ?? '',
      htmlUrl: a.html_url,
      needsGradingCount: a.needs_grading_count,
    }))
    .sort((a, b) => {
      if (a.dueAt && b.dueAt) return a.dueAt - b.dueAt;
      if (a.dueAt) return -1;
      if (b.dueAt) return 1;
      return a.name.localeCompare(b.name);
    });
}

// "A fazer" do aluno (ADR-0022): junta o to-do do Canvas (próximas entregas)
// com as entregas faltantes (vencidas), deduplicando por id de atividade.
// Só atividades com prazo entram. Vencidas primeiro (mais antiga antes), depois
// as futuras (mais próxima antes). `todoItems` vêm de /users/self/todo
// (`{ assignment, course_id }`); `missing` de /users/self/missing_submissions
// (Assignment direto, com `course` quando pedido via include[]).
export function deriveStudentTodoItems(todoItems, missing, courses = [], now = new Date()) {
  const courseNameById = new Map(courses.map((c) => [c.id, c.name]));
  const byId = new Map();
  const add = (a, courseId, courseName) => {
    if (!a?.due_at || byId.has(a.id)) return;
    const dueAt = new Date(a.due_at);
    const classification = classifyCanvasAssignmentLevel(a);
    byId.set(a.id, {
      id: a.id,
      name: a.name,
      dueAt,
      overdue: dueAt < now,
      pending: true,
      submitted: false,
      courseId,
      courseName: courseName ?? courseNameById.get(courseId) ?? '',
      htmlUrl: a.html_url,
      pointsPossible: classification.pointsPossible,
      isQuiz: classification.isQuiz,
      convertedQuiz: classification.convertedQuiz,
      priorityLevel: classification.level,
      source: 'canvas',
    });
  };
  for (const m of missing ?? []) add(m, m.course_id, m.course?.name);
  for (const t of todoItems ?? []) add(t.assignment, t.course_id ?? t.assignment?.course_id, t.context_name);
  return [...byId.values()].sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return a.dueAt - b.dueAt;
  });
}

// Contagem de "a fazer" por curso (para a coluna Pendências em /courses).
export function countTodoByCourse(items) {
  const counts = new Map();
  for (const i of items) counts.set(i.courseId, (counts.get(i.courseId) ?? 0) + 1);
  return counts;
}

export const DEFAULT_POINT_THRESHOLDS = {
  lowMax: 2,
  mediumMax: 8,
  highMin: 8,
};

export function normalizePointThresholds(thresholds = {}) {
  const rawLow = Number(thresholds?.lowMax);
  const rawMedium = Number(thresholds?.mediumMax);
  const rawHigh = Number(thresholds?.highMin);
  const lowMax = Number.isFinite(rawLow) && rawLow >= 0 ? rawLow : DEFAULT_POINT_THRESHOLDS.lowMax;
  const highMin =
    Number.isFinite(rawHigh) && rawHigh > lowMax
      ? rawHigh
      : Number.isFinite(rawMedium) && rawMedium > lowMax
        ? rawMedium
        : Math.max(lowMax + 1, DEFAULT_POINT_THRESHOLDS.highMin);
  const mediumMax =
    Number.isFinite(rawMedium) && rawMedium > lowMax && rawMedium <= highMin ? rawMedium : highMin;
  return { lowMax, mediumMax, highMin };
}

export function isCanvasQuizAssignment(assignment) {
  return Boolean(
    assignment?.isQuiz ||
      assignment?.quiz_id != null ||
      assignment?.is_quiz_assignment === true ||
      (Array.isArray(assignment?.submission_types) && assignment.submission_types.includes('online_quiz')),
  );
}

/**
 * Classifica o nível de prioridade/peso de uma atividade do Canvas:
 * - Quizzes de 100 pontos (convertidos posteriormente) ficam em `medium` com `convertedQuiz: true`.
 * - Demais atividades seguem os limiares configuráveis (`<= lowMax` → `low`, `< highMin` → `medium`, `>= highMin` → `high`).
 */
export function classifyCanvasAssignmentLevel(assignment, thresholds = DEFAULT_POINT_THRESHOLDS) {
  const { lowMax, highMin } = normalizePointThresholds(thresholds);
  const isQuiz = isCanvasQuizAssignment(assignment);
  const rawPoints = assignment?.pointsPossible ?? assignment?.points_possible;
  const pointsPossible = rawPoints == null || rawPoints === '' ? null : Number(rawPoints);
  const hasNumericPoints = Number.isFinite(pointsPossible);
  const convertedQuiz = isQuiz && (!hasNumericPoints || pointsPossible === 100);

  if (convertedQuiz) {
    return { level: 'medium', isQuiz: true, convertedQuiz: true, pointsPossible: hasNumericPoints ? pointsPossible : null };
  }
  if (!hasNumericPoints || pointsPossible <= lowMax) {
    return { level: 'low', isQuiz, convertedQuiz: false, pointsPossible: hasNumericPoints ? pointsPossible : null };
  }
  if (pointsPossible < highMin) {
    return { level: 'medium', isQuiz, convertedQuiz: false, pointsPossible };
  }
  return { level: 'high', isQuiz, convertedQuiz: false, pointsPossible };
}

/**
 * Classifica a prioridade de uma tarefa do Kanban (Eisenhower):
 * - `urgent && important` → `'high'`
 * - `urgent || important` → `'medium'`
 * - nenhum dos dois → `'low'`
 */
export function classifyTaskLevel(task) {
  const urgent = Boolean(task?.priority?.urgent);
  const important = Boolean(task?.priority?.important);
  if (urgent && important) return 'high';
  if (urgent || important) return 'medium';
  return 'low';
}

export function isAssignmentSubmitted(assignment) {
  const sub = assignment?.submission;
  if (!sub || typeof sub !== 'object') return false;
  return Boolean(
    sub.submitted_at ||
      sub.workflow_state === 'submitted' ||
      sub.workflow_state === 'graded' ||
      sub.workflow_state === 'pending_review',
  );
}

// Normalizes a flat assignments array (e.g. from
// Promise.all(courses.map(c => listAssignments(client, c.id))).flat() — each
// Assignment object already carries its own course_id) into a
// calendar/list-ready shape. Assignments with no due_at are dropped — they
// can't appear on a due-date calendar or a "recent deadlines" list.
export function deriveDueDateItems(assignments, courses, { role = null, thresholds = DEFAULT_POINT_THRESHOLDS } = {}) {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const nowMs = Date.now();
  return assignments
    .filter((a) => {
      if (!a?.due_at) return false;
      // Para qualquer papel informado, apenas atividades publicadas são entregas reais.
      if (role && a.published === false) return false;
      return true;
    })
    .map((a) => {
      const classification = classifyCanvasAssignmentLevel(a, thresholds);
      const dueAt = new Date(a.due_at);
      const submitted = isAssignmentSubmitted(a);
      return {
        id: a.id,
        name: a.name,
        dueAt,
        courseId: a.course_id,
        courseName: courseById.get(a.course_id)?.name ?? '',
        htmlUrl: a.html_url,
        needsGrading: (a.needs_grading_count ?? 0) > 0,
        needsGradingCount: a.needs_grading_count ?? 0,
        submitted,
        overdue: !submitted && dueAt.getTime() < nowMs,
        pointsPossible: classification.pointsPossible,
        isQuiz: classification.isQuiz,
        convertedQuiz: classification.convertedQuiz,
        priorityLevel: classification.level,
        source: 'canvas',
      };
    });
}

/**
 * The "recentes" list: up to `maxTotal` items within a ±windowDays window.
 * Up to `maxPast` of the most-recent PAST items (closest to now), with the
 * remaining slots going to the nearest FUTURE items — if there are fewer
 * than `maxPast` past items, the freed slots roll over to future items (e.g.
 * zero past items → maxTotal future items). Returned in chronological order.
 *
 * A PAST item only counts if it still has ungraded submissions
 * (`needsGrading`) — once every submission's corrected, there's nothing left
 * to act on, so it's dropped instead of lingering here as a done deal (it
 * still shows on DueDateCalendar, which has no such notion of "handled").
 * FUTURE items are never filtered this way — a deadline that hasn't arrived
 * yet has no submissions to grade regardless.
 */
export function deriveRecentWindow(dueDateItems, { now = new Date(), windowDays = 7, maxTotal = 5, maxPast = 2 } = {}) {
  const windowStart = new Date(now.getTime() - windowDays * 86400000);
  const windowEnd = new Date(now.getTime() + windowDays * 86400000);
  const inWindow = dueDateItems.filter((i) => i.dueAt >= windowStart && i.dueAt <= windowEnd);

  const past = inWindow
    .filter((i) => i.dueAt <= now && i.needsGrading)
    .sort((a, b) => b.dueAt - a.dueAt); // closest-to-now first
  const future = inWindow.filter((i) => i.dueAt > now).sort((a, b) => a.dueAt - b.dueAt); // soonest first

  const pastSlots = Math.min(maxPast, past.length);
  const futureSlots = maxTotal - pastSlots;

  return [...past.slice(0, pastSlots).reverse(), ...future.slice(0, futureSlots)];
}

/**
 * Week-grid structure for a single month, each day annotated with the
 * due-date items that fall on it. Weeks start on Sunday (getDay()'s own
 * convention), padded with leading/trailing nulls so every week has 7 slots.
 */
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

export function buildCalendarMonth(dueDateItems, { year, month }) {
  const monthStart = startOfMonth(new Date(year, month, 1));
  const monthEnd = endOfMonth(monthStart);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd }).map((date) => ({
    date,
    items: dueDateItems
      .filter((i) => isSameDay(i.dueAt, date))
      .sort((a, b) => {
        const sa = a.submitted ? 1 : 0;
        const sb = b.submitted ? 1 : 0;
        if (sa !== sb) return sa - sb;
        const pa = PRIORITY_ORDER[a.priorityLevel] ?? 2;
        const pb = PRIORITY_ORDER[b.priorityLevel] ?? 2;
        if (pa !== pb) return pa - pb;
        return a.dueAt - b.dueAt;
      }),
  }));

  const leadingBlanks = getDay(monthStart);
  const cells = [...Array(leadingBlanks).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return { monthStart, weeks };
}
