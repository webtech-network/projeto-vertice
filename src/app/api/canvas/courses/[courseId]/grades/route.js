import { NextResponse } from 'next/server';
import { requireCanvasIntegration } from '@/lib/canvasIntegration';
import {
  getMyCourseRole,
  getSelf,
  listAssignments,
  listAssignmentGroups,
  listCourseSubmissions,
  listCourseStudents,
} from '@/lib/canvasClient';
import { buildGradesPayload } from '@/lib/grades/payload';

// Backs CourseGrades.jsx (aba "Notas" do curso). O papel é decidido AQUI, a
// partir das matrículas do próprio usuário — o cliente não escolhe. O aluno só
// recebe as próprias notas (student_ids[]=self); a turma inteira só vai ao
// professor/tutor. Ver specs/capabilities/course-grades.md e ADR-0027.
export async function GET(request, { params }) {
  const { user, canvas } = await requireCanvasIntegration();
  if (!user) return NextResponse.json({ error: 'Sessão inválida. Faça login novamente.' }, { status: 401 });
  if (!canvas) {
    return NextResponse.json({ error: 'Canvas não conectado. Conecte sua conta em /perfil.' }, { status: 409 });
  }

  const { courseId } = await params;
  const client = canvas.client;

  try {
    const role = await getMyCourseRole(client, courseId);
    if (role === 'other') return NextResponse.json({ role: 'other' });

    const isTeacher = role === 'teacher';
    const [assignments, groups, submissions, students, self] = await Promise.all([
      listAssignments(client, courseId),
      listAssignmentGroups(client, courseId),
      listCourseSubmissions(client, courseId, { studentIds: [isTeacher ? 'all' : 'self'] }),
      isTeacher ? listCourseStudents(client, courseId, { include: ['enrollments'] }) : Promise.resolve([]),
      isTeacher ? Promise.resolve(null) : getSelf(client),
    ]);

    return NextResponse.json(
      buildGradesPayload({
        role,
        assignments,
        groups,
        submissions,
        students,
        self: self ? { id: self.id, name: self.name } : undefined,
      }),
    );
  } catch (error) {
    // Só o status — nunca o objeto de erro, que pode carregar cabeçalhos.
    console.error('[grades] falhou:', error?.response?.status ?? error?.code ?? 'sem status');
    return NextResponse.json({ error: 'Falha ao carregar as notas do curso.' }, { status: 502 });
  }
}
