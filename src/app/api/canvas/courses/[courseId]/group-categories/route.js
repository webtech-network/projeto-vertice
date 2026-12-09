import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { listGroupCategories } from '@/lib/canvasClient';

// Group sets of a course (`[{ id, name }]`) — called by StudentReport.jsx to
// fill the "Agrupar por" picker above the students table.
export async function GET(request, { params }) {
  const { courseId } = await params;
  const { canvas, error } = await requireRole(request, { action: 'viewStudentAnalytics', courseId });
  if (error) return error;

  try {
    const categories = await listGroupCategories(canvas.client, courseId);
    return NextResponse.json({ categories: categories.map((c) => ({ id: c.id, name: c.name })) });
  } catch (err) {
    const message = err.response?.data?.errors?.[0]?.message || err.message || 'Falha ao carregar os conjuntos de grupos do Canvas.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
