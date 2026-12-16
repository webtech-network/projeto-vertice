import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { getProvider } from '@/lib/aiProviders';
import { getAiIntegration } from '@/lib/aiIntegrations';
import { REPLY_SYSTEM_PROMPT } from '@/lib/aiProviders/replyPrompt';
import { resolvePrompt } from '@/lib/promptResolution';

export async function POST(request, { params }) {
  const { user, error } = await requireRole(request, { action: 'useAI', requireCanvas: false });
  if (error) return error;

  const { id } = await params;
  const config = await getAiIntegration(user.id, id);
  if (!config) {
    return NextResponse.json({ error: 'Integração não encontrada ou sem chave de API configurada.' }, { status: 404 });
  }
  const provider = getProvider(config.provider);

  const body = await request.json().catch(() => null);
  const { subject, sender, message, guidance, customPromptText, customPromptMode } = body || {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    return NextResponse.json({ error: 'Mensagem original é obrigatória.' }, { status: 400 });
  }

  const capabilityPrompt = resolvePrompt(REPLY_SYSTEM_PROMPT, customPromptText, customPromptMode);
  const systemPrompt = resolvePrompt(capabilityPrompt, config.systemPrompt, config.systemPromptMode);

  try {
    const reply = await provider.suggestReply({
      apiKey: config.apiKey,
      baseUrl: config.baseUrl,
      model: config.model,
      temperature: config.temperature,
      maxTokens: config.maxTokens,
      presencePenalty: config.presencePenalty,
      frequencyPenalty: config.frequencyPenalty,
      context: { subject, sender, message, guidance },
      systemPrompt,
    });
    return NextResponse.json({ reply });
  } catch (err) {
    const errorMessage = err.response?.data?.error?.message || err.message || 'Falha ao gerar sugestão de resposta.';
    return NextResponse.json({ error: errorMessage }, { status: 502 });
  }
}
