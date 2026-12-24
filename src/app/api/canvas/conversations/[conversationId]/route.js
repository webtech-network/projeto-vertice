import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { conversationUpdatePlan } from '@/lib/messagesRules';
import {
  getConversation,
  archiveConversation,
  unarchiveConversation,
  setConversationStarred,
  setConversationReadState,
  replyToConversation,
} from '@/lib/canvasClient';

// Backs the "expand row" thread view on the messages screens — fetched only
// when a row is actually expanded, not eagerly for every conversation.
function isNumericId(value) {
  return /^\d+$/.test(String(value ?? ''));
}

export async function GET(request, { params }) {
  const { conversationId } = await params;
  if (!isNumericId(conversationId)) {
    return NextResponse.json({ error: 'Conversa inválida.' }, { status: 400 });
  }
  const { canvas, error } = await requireRole(request, { action: 'viewMessages' });
  if (error) return error;

  try {
    const conversation = await getConversation(canvas.client, conversationId);
    return NextResponse.json({ conversation });
  } catch {
    return NextResponse.json({ error: 'Falha ao carregar a conversa completa.' }, { status: 502 });
  }
}

// Backs the "Arquivar" button and the star ("Favoritar") on each message row.
// Body `{ starred: boolean }` favorita/desfavorita (qualquer papel que vê
// mensagens); `{ archived: false }` desarquiva; sem corpo, arquiva (os dois
// exigem poder enviar mensagens).
export async function PUT(request, { params }) {
  const { conversationId } = await params;
  if (!isNumericId(conversationId)) {
    return NextResponse.json({ error: 'Conversa inválida.' }, { status: 400 });
  }
  const requestBody = await request.json().catch(() => null);
  const plan = conversationUpdatePlan(requestBody);
  const { canvas, error } = await requireRole(request, { action: plan.permission });
  if (error) return error;

  if (plan.kind === 'unarchive') {
    try {
      const conversation = await unarchiveConversation(canvas.client, conversationId, plan.workflowState);
      return NextResponse.json({ conversation });
    } catch {
      return NextResponse.json({ error: 'Falha ao desarquivar a mensagem.' }, { status: 502 });
    }
  }

  if (plan.kind === 'star') {
    try {
      const conversation = await setConversationStarred(canvas.client, conversationId, plan.starred);
      return NextResponse.json({ conversation });
    } catch {
      return NextResponse.json({ error: 'Falha ao favoritar a mensagem.' }, { status: 502 });
    }
  }

  if (plan.kind === 'mark') {
    try {
      const conversation = await setConversationReadState(canvas.client, conversationId, plan.workflowState);
      return NextResponse.json({ conversation });
    } catch {
      return NextResponse.json({ error: 'Falha ao marcar a mensagem.' }, { status: 502 });
    }
  }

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
  const { conversationId } = await params;
  if (!isNumericId(conversationId)) {
    return NextResponse.json({ error: 'Conversa inválida.' }, { status: 400 });
  }
  const { canvas, error } = await requireRole(request, { action: 'sendMessages' });
  if (error) return error;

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
