import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { canAny } from '@/lib/roles/permissions';
import { listCourseStudents } from '@/lib/canvasClient';

// Não-docentes veem a lista da turma (decisão de produto, ADR-0028), mas só com o
// mínimo para identificar colegas: sem e-mail, notas, ids de matrícula nem papéis
// customizados. Só entram matrículas de aluno.
function sanitizeStudentForNonTeacher(student) {
  const enrollments = Array.isArray(student.enrollments)
    ? student.enrollments.map((enr) => ({
        type: enr.type,
        enrollment_state: enr.enrollment_state,
      }))
    : [];
  return {
    id: student.id,
    name: student.name,
    sortable_name: student.sortable_name,
    short_name: student.short_name,
    avatar_url: student.avatar_url,
    enrollments,
  };
}

// Backs TaskDetailModal.jsx's student picker and CourseWorkspaceTabs.jsx's
// "Alunos" tab (acessível a todos os papéis — ADR-0028). Para não-docentes,
// faz fallback caso o Canvas recuse `include[]=enrollments,email` (403) e
// omite notas/métricas docentes da resposta.
export async function GET(request, { params }) {
  const { courseId } = await params;
  const { canvas, roles, error } = await requireRole(request, { action: 'viewStudents', courseId });
  if (error) return error;

  const canSeeTeacherData = canAny(roles, 'viewStudentAnalytics', { enabled: true });

  try {
    let students;
    try {
      students = await listCourseStudents(canvas.client, courseId, { include: ['enrollments', 'email'] });
    } catch (err) {
      const status = err?.response?.status;
      if (!canSeeTeacherData && (status === 401 || status === 403)) {
        students = await listCourseStudents(canvas.client, courseId, { include: [] });
      } else {
        throw err;
      }
    }

    const payload = canSeeTeacherData
      ? students
      : students
          .filter((s) => !Array.isArray(s.enrollments) || s.enrollments.length === 0 || s.enrollments.some((e) => e.type === 'StudentEnrollment'))
          .map(sanitizeStudentForNonTeacher);
    return NextResponse.json({ students: payload });
  } catch {
    return NextResponse.json({ error: 'Falha ao carregar os alunos do curso.' }, { status: 502 });
  }
}
