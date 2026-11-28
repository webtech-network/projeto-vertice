import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { getConversation, archiveConversation, replyToConversation } from '@/lib/canvasClient';

// Backs the "expand row" thread view on the messages screens — fetched only
// when a row is actually expanded, not eagerly for every conversation.
export async function GET(request, { params }) {
  const { canvas, error } = await requireRole(request, { action: 'viewMessages' });
  if (error) return error;

  const { conversationId } = await params;

  try {
    const conversation = await getConversation(canvas.client, conversationId);
    return NextResponse.json({ conversation });
  } catch {
    return NextResponse.json({ error: 'Falha ao carregar a conversa completa.' }, { status: 502 });
  }
}

// Backs the "Arquivar" button on the expanded-row action bar.
export async function PUT(request, { params }) {
  const { canvas, error } = await requireRole(request, { action: 'sendMessages' });
  if (error) return error;

  const { conversationId } = await params;

  try {
    const conversation = await archiveConversation(canvas.client, conversationId);
    return NextResponse.json({ conversation });
  } catch {
    return NextResponse.json({ error: 'Falha ao arquivar a mensagem.' }, { status: 502 });
  }
}

// Backs the "Enviar resposta pelo Canvas" action in the AI-assisted reply
// modal — sends the edited reply as a real message on the existing thread.
export async function POST(request, { params }) {
  const { canvas, error } = await requireRole(request, { action: 'sendMessages' });
  if (error) return error;

  const { conversationId } = await params;
  const requestBody = await request.json().catch(() => null);
  const body = requestBody?.body;
  if (!body || typeof body !== 'string' || !body.trim()) {
    return NextResponse.json({ error: 'A resposta não pode ficar vazia.' }, { status: 400 });
  }

  try {
    const conversation = await replyToConversation(canvas.client, conversationId, body);
    return NextResponse.json({ conversation });
  } catch {
    return NextResponse.json({ error: 'Falha ao enviar a resposta pelo Canvas.' }, { status: 502 });
  }
}
