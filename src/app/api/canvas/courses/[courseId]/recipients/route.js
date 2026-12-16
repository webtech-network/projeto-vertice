import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { listCourseRecipients } from '@/lib/canvasClient';

// Backs the student's "Nova mensagem" picker (ComposeMessage.jsx): teachers
// and classmates the Canvas lets the current user message in this course.
// Each list is best-effort — a failure in one still returns the other.
export async function GET(request, { params }) {
  const { courseId } = await params;
  const { canvas, error } = await requireRole(request, { action: 'sendMessages', courseId });
  if (error) return error;

  const [teachers, students] = await Promise.allSettled([
    listCourseRecipients(canvas.client, courseId, 'teachers'),
    listCourseRecipients(canvas.client, courseId, 'students'),
  ]);

  if (teachers.status === 'rejected' && students.status === 'rejected') {
    return NextResponse.json({ error: 'Falha ao carregar os destinatários do curso.' }, { status: 502 });
  }

  const self = canvas.providerUserId ? String(canvas.providerUserId) : null;
  return NextResponse.json({
    teachers: teachers.status === 'fulfilled' ? teachers.value.filter((u) => u.id !== self) : [],
    students: students.status === 'fulfilled' ? students.value.filter((u) => u.id !== self) : [],
  });
}
