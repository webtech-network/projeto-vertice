import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { createPeerReview, deletePeerReview } from '@/lib/canvasClient';

// One peer review per request — PeerReviewDistributor.jsx applies its plan
// item by item, sequentially (writes stay one-by-one — ADR-0016), so each
// failure is reported per pair and can be retried.
// Body: `{ submissionId, userId }` — the reviewed submission's id and the
// reviewer's user id (Canvas's peer-review paths take the submission id).
async function handle(request, params, action) {
  const { courseId, assignmentId } = await params;
  const { canvas, error } = await requireRole(request, { action: 'editQuizzes', courseId });
  if (error) return error;
  const body = await request.json().catch(() => null);
  if (!body?.submissionId || !body?.userId) {
    return NextResponse.json({ error: 'Informe submissionId e userId.' }, { status: 400 });
  }

  try {
    const peerReview = await action(canvas.client, courseId, assignmentId, body.submissionId, body.userId);
    return NextResponse.json({ peerReview });
  } catch (err) {
    const message = err.response?.data?.errors?.[0]?.message || err.message || 'Falha ao atualizar a avaliação por pares no Canvas.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function POST(request, { params }) {
  return handle(request, params, createPeerReview);
}

export async function DELETE(request, { params }) {
  return handle(request, params, deletePeerReview);
}
