import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { completeText, getProvider } from '@/lib/aiProviders';
import { getAiIntegration } from '@/lib/aiIntegrations';
import { SUMMARY_SYSTEM_PROMPT } from '@/lib/aiProviders/messageAssistPrompts';
import { resolvePrompt } from '@/lib/promptResolution';

const MAX_TEXT = 60000;

// "Resumir conversa" (specs/capabilities/messages-ai-assist.md): o cliente
// manda o texto da thread já aberta (threadToText), nada é buscado aqui.
export async function POST(request, { params }) {
  const { user, error } = await requireRole(request, { action: 'useMessageAI', requireCanvas: false });
  if (error) return error;

  const { id } = await params;
  const config = await getAiIntegration(user.id, id);
  if (!config) {
    return NextResponse.json({ error: 'Integração não encontrada ou sem chave de API configurada.' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return NextResponse.json({ error: 'A conversa está vazia.' }, { status: 400 });

  const subject = typeof body?.subject === 'string' && body.subject.trim() ? body.subject.trim() : '(sem assunto)';
  // O prompt da integração só é acrescentado (nunca substitui): o formato da
  // resposta precisa continuar o desta capability.
  const systemPrompt = resolvePrompt(SUMMARY_SYSTEM_PROMPT, config.systemPrompt, 'append');
  try {
    const summary = await completeText(getProvider(config.provider), config, {
      text: `Assunto: ${subject.slice(0, 300)}\n\n${text.slice(0, MAX_TEXT)}`,
      systemPrompt,
    });
    return NextResponse.json({ summary: String(summary).trim() });
  } catch (err) {
    const errorMessage = err.response?.data?.error?.message || err.message || 'Falha ao resumir a conversa.';
    return NextResponse.json({ error: errorMessage }, { status: 502 });
  }
}
