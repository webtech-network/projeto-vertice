import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { conversationBatchPlan } from '@/lib/messagesRules';
import { batchUpdateConversations } from '@/lib/canvasClient';

// Ações em lote da lista de mensagens (marcar como lidas/não lidas, arquivar):
// uma chamada ao Canvas para todas as conversas escolhidas.
// Corpo: `{ action: 'read' | 'unread' | 'archive', ids: [conversationId] }`.
export async function PUT(request) {
  const plan = conversationBatchPlan(await request.json().catch(() => null));
  // A guarda vem antes do 400: sem permissão, 401/403 mesmo com corpo inválido.
  const { canvas, error } = await requireRole(request, { action: plan.permission ?? 'viewMessages' });
  if (error) return error;
  if (!plan.ok) return NextResponse.json({ error: plan.error }, { status: 400 });

  try {
    const { done } = await batchUpdateConversations(canvas.client, plan.ids, plan.event);
    return NextResponse.json({ count: plan.ids.length, done });
  } catch {
    return NextResponse.json({ error: 'Falha ao atualizar as conversas no Canvas.' }, { status: 502 });
  }
}
