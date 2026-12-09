import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { listConversations } from '@/lib/canvasClient';

// Backs a seção "Mensagens arquivadas" (MessageSections.jsx): as conversas que
// o usuário arquivou — no Canvas, `scope=archived`. `?course=<id>` restringe ao
// curso (aba Mensagens do curso). Para qualquer papel que veja mensagens.
const ARCHIVED_MAX_PAGES = 3;

export async function GET(request) {
  const courseParam = new URL(request.url).searchParams.get('course');
  const courseId = courseParam && /^\d+$/.test(courseParam) ? courseParam : null;
  const { canvas, error } = await requireRole(request, { action: 'viewMessages', courseId });
  if (error) return error;

  const meta = {};
  try {
    const conversations = await listConversations(canvas.client, {
      scope: 'archived',
      ...(courseId ? { filter: [`course_${courseId}`] } : {}),
      maxPages: ARCHIVED_MAX_PAGES,
      meta,
    });
    return NextResponse.json({ conversations, truncated: meta.hasMore === true });
  } catch {
    return NextResponse.json({ error: 'Não foi possível carregar as mensagens arquivadas.' }, { status: 502 });
  }
}
