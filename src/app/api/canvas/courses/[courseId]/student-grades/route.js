import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { listAssignments } from '@/lib/canvasClient';
import { cachedCanvasRead } from '@/lib/canvasServerCache';

function normalizeSubmission(sub) {
  if (!sub || typeof sub !== 'object') return null;
  return {
    id: sub.id ?? null,
    score: sub.score ?? null,
    grade: sub.grade ?? null,
    entered_score: sub.entered_score ?? null,
    entered_grade: sub.entered_grade ?? null,
    workflow_state: sub.workflow_state ?? null,
    submitted_at: sub.submitted_at ?? null,
    graded_at: sub.graded_at ?? null,
    late: Boolean(sub.late),
    missing: Boolean(sub.missing),
    excused: Boolean(sub.excused),
  };
}

function normalizeAssignmentForStudentGrades(assignment) {
  return {
    id: assignment.id,
    name: assignment.name,
    points_possible: assignment.points_possible ?? 0,
    due_at: assignment.due_at ?? null,
    published: assignment.published ?? true,
    quiz_id: assignment.quiz_id ?? null,
    is_quiz_assignment: Boolean(assignment.is_quiz_assignment),
    submission_types: Array.isArray(assignment.submission_types) ? assignment.submission_types : [],
    omit_from_final_grade: Boolean(assignment.omit_from_final_grade),
    html_url: assignment.html_url ?? null,
    submission: normalizeSubmission(assignment.submission),
  };
}

export async function GET(request, { params }) {
  const { courseId } = await params;
  const { user, canvas, error } = await requireRole(request, { action: 'viewGrades', courseId });
  if (error) return error;

  try {
    const rawAssignments = await cachedCanvasRead(user.id, `studentGrades:${courseId}`, () =>
      listAssignments(canvas.client, courseId, { include: ['submission'] }),
    );
    const assignments = (rawAssignments || []).map(normalizeAssignmentForStudentGrades);
    return NextResponse.json({ assignments });
  } catch {
    return NextResponse.json({ error: 'Falha ao carregar as notas das atividades do curso.' }, { status: 502 });
  }
}
