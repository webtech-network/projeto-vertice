import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { canAny } from '@/lib/roles/permissions';
import { listAssignments } from '@/lib/canvasClient';
import { isRealGroupAssignment, correctedGroupNeedsGradingCount } from '@/lib/groupGrading';
import { mapWithConcurrency } from '@/lib/concurrency';

// Backs TaskDetailModal.jsx's assignment picker (tasks feature) and, since
// the "Atividades" tab of CourseWorkspaceTabs.jsx moved here too, the same
// per-assignment needs_grading_count correction the old atividades/page.jsx
// Server Component used to do inline — best-effort, falls back to Canvas's
// own (possibly overcounted) number if a particular assignment's submissions
// can't be fetched.
export async function GET(request, { params }) {
  const { courseId } = await params;
  const { canvas, roles, error } = await requireRole(request, { action: 'viewCourses', courseId });
  if (error) return error;

  const client = canvas.client;

  try {
    // Visão de aluno pede a própria entrega (nota) de cada atividade.
    // Só libera `include=submission` para papéis com `viewGrades` no curso.
    const wantsSubmission = new URL(request.url).searchParams.get('include') === 'submission';
    const withSubmission = wantsSubmission && canAny(roles, 'viewGrades', { enabled: true });
    const rawAssignments = await listAssignments(client, courseId, {
      include: withSubmission ? ['submission'] : [],
    });

    // Bounded concurrency, not one-by-one (ADR-0016).
    const assignments = await mapWithConcurrency(rawAssignments, 4, async (assignment) => {
      if (!isRealGroupAssignment(assignment) || !assignment.needs_grading_count) return assignment;
      try {
        const needs_grading_count = await correctedGroupNeedsGradingCount(client, courseId, assignment);
        return { ...assignment, needs_grading_count };
      } catch {
        return assignment;
      }
    });

    return NextResponse.json({ assignments });
  } catch {
    return NextResponse.json({ error: 'Falha ao carregar as atividades do curso.' }, { status: 502 });
  }
}
