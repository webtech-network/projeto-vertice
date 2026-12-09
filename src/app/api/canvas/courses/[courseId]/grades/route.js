import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { cachedCanvasRead } from '@/lib/canvasServerCache';
import {
  getMyCourseRole,
  getSelf,
  listAssignments,
  listAssignmentGroups,
  listCourseSubmissions,
  listCourseStudents,
} from '@/lib/canvasClient';
import { buildGradesPayload } from '@/lib/grades/payload';

// Backs CourseGrades.jsx (aba "Notas" do curso para docentes). O papel é
// validado AQUI via requireRole + matrículas do próprio usuário no curso — o
// cliente nunca escolhe. O aluno só recebe as próprias notas (student_ids[]=self);
// a turma inteira só vai ao professor/tutor. Ver specs/capabilities/course-grades.md
// e ADR-0029.
export async function GET(request, { params }) {
  const { courseId } = await params;
  const { user, canvas, error } = await requireRole(request, { action: 'viewGrades', courseId });
  if (error) return error;

  const client = canvas.client;

  try {
    const role = await cachedCanvasRead(user.id, `courseRole:${courseId}`, () =>
      getMyCourseRole(client, courseId),
    );
    if (role === 'other') return NextResponse.json({ role: 'other' });

    const payload = await cachedCanvasRead(user.id, `courseGrades:${courseId}:${role}`, async () => {
      const isTeacher = role === 'teacher';
      const [assignments, groups, submissions, students, self] = await Promise.all([
        listAssignments(client, courseId),
        listAssignmentGroups(client, courseId),
        listCourseSubmissions(client, courseId, { studentIds: [isTeacher ? 'all' : 'self'] }),
        isTeacher ? listCourseStudents(client, courseId, { include: ['enrollments'] }) : Promise.resolve([]),
        isTeacher ? Promise.resolve(null) : getSelf(client),
      ]);

      return buildGradesPayload({
        role,
        assignments,
        groups,
        submissions,
        students,
        self: self ? { id: self.id, name: self.name } : undefined,
      });
    });

    return NextResponse.json(payload);
  } catch (err) {
    // Só o status — nunca o objeto de erro, que pode carregar cabeçalhos.
    console.error('[grades] falhou:', err?.response?.status ?? err?.code ?? 'sem status');
    return NextResponse.json({ error: 'Falha ao carregar as notas do curso.' }, { status: 502 });
  }
}
