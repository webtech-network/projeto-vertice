import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { getCourse } from '@/lib/canvasClient';

// Nome e código de um curso, para CoursePageContent.jsx quando o curso não
// está na lista de cursos já em cache no cliente (ex.: link direto antes de
// abrir /courses). Só os campos que a página usa — ADR-0016.
export async function GET(request, { params }) {
  const { courseId } = await params;
  const { canvas, error } = await requireRole(request, { action: 'viewCourses', courseId });
  if (error) return error;

  try {
    const course = await getCourse(canvas.client, courseId);
    return NextResponse.json({ course: { id: course.id, name: course.name, course_code: course.course_code } });
  } catch {
    return NextResponse.json({ error: 'Falha ao carregar o curso.' }, { status: 502 });
  }
}
