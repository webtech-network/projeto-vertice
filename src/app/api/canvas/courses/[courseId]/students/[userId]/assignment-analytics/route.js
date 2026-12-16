import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { getStudentAssignmentAnalytics } from '@/lib/canvasClient';

const UNAVAILABLE_ERROR =
  'Os dados da situação dos alunos não estão disponíveis para esta conta Canvas. Verifique se o recurso "Analytics" está habilitado para o curso/instituição.';

// Backs StudentEngagementDashboard.jsx's per-assignment list — fetched
// lazily, only for the one student whose dashboard row is expanded (unlike
// .../analytics/students, this isn't shared across students).
export async function GET(request, { params }) {
  const { courseId, userId } = await params;
  const { canvas, error } = await requireRole(request, { action: 'viewStudentAnalytics', courseId });
  if (error) return error;

  try {
    const assignments = await getStudentAssignmentAnalytics(canvas.client, courseId, userId);
    return NextResponse.json({ assignments });
  } catch {
    return NextResponse.json({ error: UNAVAILABLE_ERROR }, { status: 502 });
  }
}
