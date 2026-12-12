import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { isRolesFeatureEnabled } from '@/lib/roles/permissions';
import { cachedCanvasRead, invalidateUserCanvasCache } from '@/lib/canvasServerCache';
import {
  getCourse,
  getMyCourseRole,
  getSelf,
  listAssignments,
  listAssignmentGroups,
  listCourseSubmissions,
  listCourseStudents,
} from '@/lib/canvasClient';
import { buildGradesPayload } from '@/lib/grades/payload';

function resolveGradesRole(scopedRoles) {
  if (!Array.isArray(scopedRoles)) return 'other';
  if (scopedRoles.includes('teacher') || scopedRoles.includes('ta')) return 'teacher';
  if (scopedRoles.includes('student')) return 'student';
  return 'other';
}

// Backs CourseGrades.jsx (aba "Notas" do curso para docentes). O papel é
// validado AQUI via requireRole (apenas matrículas ativas, ADR-0028) — o
// cliente nunca escolhe. O aluno só recebe as próprias notas (student_ids[]=self);
// a turma inteira só vai ao professor/tutor. Ver specs/capabilities/course-grades.md
// e ADR-0029.
export async function GET(request, { params }) {
  const { courseId } = await params;
  if (!courseId || !/^\d+$/.test(String(courseId))) {
    return NextResponse.json({ error: 'Identificador de curso inválido.' }, { status: 400 });
  }

  const { user, canvas, roles, error } = await requireRole(request, { action: 'viewGrades', courseId });
  if (error) return error;

  const client = canvas.client;
  // "Atualizar dados" (?refresh=1): descarta o cache do servidor só desta leitura.
  if (new URL(request.url).searchParams.get('refresh') === '1') {
    invalidateUserCanvasCache(user.id, `courseGrades:${courseId}`);
  }

  try {
    const role = isRolesFeatureEnabled()
      ? resolveGradesRole(roles)
      : await cachedCanvasRead(user.id, `courseRole:${courseId}`, () => getMyCourseRole(client, courseId));

    if (role === 'other') return NextResponse.json({ role: 'other' });

    const payload = await cachedCanvasRead(user.id, `courseGrades:${courseId}:${role}`, async () => {
      const isTeacher = role === 'teacher';
      const [assignments, groups, submissions, students, self, course] = await Promise.all([
        listAssignments(client, courseId),
        listAssignmentGroups(client, courseId),
        listCourseSubmissions(client, courseId, { studentIds: [isTeacher ? 'all' : 'self'] }),
        isTeacher ? listCourseStudents(client, courseId, { include: ['enrollments'] }) : Promise.resolve([]),
        isTeacher ? Promise.resolve(null) : getSelf(client),
        getCourse(client, courseId).catch(() => null), // só p/ apply_assignment_group_weights
      ]);

      return buildGradesPayload({
        role,
        assignments,
        groups,
        submissions,
        students,
        self: self ? { id: self.id, name: self.name } : undefined,
        weightedCourse: Boolean(course?.apply_assignment_group_weights),
      });
    });

    return NextResponse.json(payload);
  } catch (err) {
    // Só o status — nunca o objeto de erro, que pode carregar cabeçalhos.
    const status = err?.response?.status;
    console.error('[grades] falhou:', status ?? err?.code ?? 'sem status');
    if (status === 403) {
      return NextResponse.json({ error: 'Sem permissão para acessar as notas deste curso no Canvas.' }, { status: 403 });
    }
    if (status === 404) {
      return NextResponse.json({ error: 'Curso não encontrado no Canvas.' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Falha ao carregar as notas do curso.' }, { status: 502 });
  }
}
