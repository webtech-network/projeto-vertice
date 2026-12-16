import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/roles/guard';
import { getProvider } from '@/lib/aiProviders';
import { getAiIntegration } from '@/lib/aiIntegrations';
import { getImproveSystemPrompt } from '@/lib/aiProviders/improvePrompt';
import { resolvePrompt } from '@/lib/promptResolution';

export async function POST(request, { params }) {
  const { user, roles, error } = await requireRole(request, { action: 'useMessageAI', requireCanvas: false });
  if (error) return error;

  const { id } = await params;
  const config = await getAiIntegration(user.id, id);
  if (!config) {
    return NextResponse.json({ error: 'Integração não encontrada ou sem chave de API configurada.' }, { status: 404 });
  }
  const provider = getProvider(config.provider);

  const body = await request.json().catch(() => null);
  const { text, customPromptText, customPromptMode, roleContext } = body || {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    return NextResponse.json({ error: 'Texto da mensagem é obrigatório.' }, { status: 400 });
  }

  const hasTeacherRole = roles.includes('teacher') || roles.includes('ta');
  const effectiveRoleContext = !hasTeacherRole || roleContext === 'student' ? 'student' : 'teacher';
  const defaultPrompt = getImproveSystemPrompt(effectiveRoleContext);

  const capabilityPrompt = resolvePrompt(defaultPrompt, customPromptText, customPromptMode);
  const systemPrompt = resolvePrompt(capabilityPrompt, config.systemPrompt, config.systemPromptMode);

  try {
    const improved = await provider.improveMessage({
      apiKey: config.apiKey,
      baseUrl: config.baseUrl,
      model: config.model,
      temperature: config.temperature,
      maxTokens: config.maxTokens,
      presencePenalty: config.presencePenalty,
      frequencyPenalty: config.frequencyPenalty,
      text,
      systemPrompt,
    });
    return NextResponse.json({ improved });
  } catch (err) {
    const errorMessage = err.response?.data?.error?.message || err.message || 'Falha ao melhorar a mensagem.';
    return NextResponse.json({ error: errorMessage }, { status: 502 });
  }
}
