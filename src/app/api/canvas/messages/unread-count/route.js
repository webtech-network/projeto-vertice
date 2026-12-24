import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { getUnreadConversationCount } from '@/lib/canvasClient';

// Selo de não lidas da Sidebar (specs/capabilities/messages-inbox-tools.md):
// uma chamada leve ao Canvas, sem carregar a caixa de entrada.
export async function GET(request) {
  const { canvas, error } = await requireRole(request, { action: 'viewMessages' });
  if (error) return error;
  try {
    const unreadCount = await getUnreadConversationCount(canvas.client);
    return NextResponse.json({ unreadCount });
  } catch {
    return NextResponse.json({ error: 'Falha ao contar as mensagens não lidas.' }, { status: 502 });
  }
}
