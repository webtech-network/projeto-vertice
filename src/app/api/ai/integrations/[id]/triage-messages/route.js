import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { completeText, getProvider } from '@/lib/aiProviders';
import { getAiIntegration } from '@/lib/aiIntegrations';
import { buildTriageUserMessage, TRIAGE_SYSTEM_PROMPT } from '@/lib/aiProviders/messageAssistPrompts';
import { parseTriageResponse } from '@/lib/messageInsights';
import { resolvePrompt } from '@/lib/promptResolution';

const MAX_CONVERSATIONS = 40;
const MAX_MESSAGE = 600;

// "Classificar com IA" (specs/capabilities/messages-ai-assist.md): até 40
// conversas visíveis → { categories: { id: categoria } }.
export async function POST(request, { params }) {
  const { user, error } = await requireRole(request, { action: 'useMessageAI', requireCanvas: false });
  if (error) return error;

  const { id } = await params;
  const config = await getAiIntegration(user.id, id);
  if (!config) {
    return NextResponse.json({ error: 'Integração não encontrada ou sem chave de API configurada.' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const seenIds = new Set();
  const conversations = (Array.isArray(body?.conversations) ? body.conversations : [])
    .filter((c) => {
      if (!c) return false;
      const cid = String(c.id);
      if (!/^\d+$/.test(cid) || seenIds.has(cid)) return false;
      seenIds.add(cid);
      return true;
    })
    .slice(0, MAX_CONVERSATIONS)
    .map((c) => ({
      id: String(c.id),
      subject: typeof c.subject === 'string' ? c.subject.slice(0, 200) : '',
      message: typeof c.message === 'string' ? c.message.slice(0, MAX_MESSAGE) : '',
    }));
  if (conversations.length === 0) {
    return NextResponse.json({ error: 'Nenhuma conversa para classificar.' }, { status: 400 });
  }

  // O prompt da integração só é acrescentado (nunca substitui): o formato da
  // resposta precisa continuar o desta capability.
  const systemPrompt = resolvePrompt(TRIAGE_SYSTEM_PROMPT, config.systemPrompt, 'append');
  try {
    const raw = await completeText(getProvider(config.provider), config, {
      text: buildTriageUserMessage(conversations),
      systemPrompt,
    });
    const categories = parseTriageResponse(raw, conversations.map((c) => c.id));
    return NextResponse.json({ categories });
  } catch (err) {
    const errorMessage = err.response?.data?.error?.message || err.message || 'Falha ao classificar as mensagens.';
    return NextResponse.json({ error: errorMessage }, { status: 502 });
  }
}
