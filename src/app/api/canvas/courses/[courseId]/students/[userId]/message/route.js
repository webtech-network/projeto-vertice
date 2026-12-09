import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { createConversation } from '@/lib/canvasClient';

// Backs StudentMessageModal.jsx's "Enviar mensagem" action on the Alunos
// screen — a single-recipient sibling of courses/[courseId]/messages
// (ComposeMessage.jsx's "send to every active student"), so no chunking is
// needed: `recipients` is always exactly one id.
export async function POST(request, { params }) {
  const { courseId, userId } = await params;
  const { canvas, error } = await requireRole(request, {
    action: 'sendMessages',
    // Mensagem individual a um aluno (userId vem do path) é ação docente, igual
    // ao envio em massa; aluno/designer/observador não usam esta rota.
    allow: ['teacher', 'ta'],
    courseId,
  });
  if (error) return error;
  const requestBody = await request.json().catch(() => null);
  const { subject, body } = requestBody || {};

  if (!body || typeof body !== 'string' || !body.trim()) {
    return NextResponse.json({ error: 'O corpo da mensagem é obrigatório.' }, { status: 400 });
  }

  try {
    const conversation = await createConversation(canvas.client, {
      recipients: [userId],
      subject: subject?.trim() || undefined,
      body: body.trim(),
      contextCode: `course_${courseId}`,
    });
    return NextResponse.json({ conversation });
  } catch {
    return NextResponse.json({ error: 'Falha ao enviar a mensagem ao aluno.' }, { status: 502 });
  }
}
