import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { loadGroupsWithMembers } from '@/lib/peerReviewGroups';

// Groups (+ member ids) of one group set — called by PeerReviewDistributor.jsx
// when the professor switches the group set used as "same group".
export async function GET(request, { params }) {
  const { courseId, categoryId } = await params;
  const { canvas, error } = await requireRole(request, { action: 'viewStudentAnalytics', courseId });
  if (error) return error;

  try {
    const groups = await loadGroupsWithMembers(canvas.client, categoryId);
    return NextResponse.json({ groups });
  } catch (err) {
    const message = err.response?.data?.errors?.[0]?.message || err.message || 'Falha ao carregar os grupos do Canvas.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
