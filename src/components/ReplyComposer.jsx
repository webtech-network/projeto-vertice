'use client';

import { useState } from 'react';
import { Wand2, Send, Copy } from 'lucide-react';
import { getCustomPrompt } from '@/lib/customPrompts';
import { senderName } from '@/lib/messageThread';
import { applyTemplateVariables, replyTemplateVars } from '@/lib/messageInsights';

// Caixa de resposta a uma conversa, usada no popup "Responder" da lista e na
// janela da conversa. O texto é controlado por quem usa (para proteger o
// rascunho ao fechar); gerar com IA e enviar ficam aqui.
export default function ReplyComposer({
  conversation,
  currentUserId,
  text,
  onTextChange,
  onSent,
  integrations = [],
  role,
  canSuggestReply,
  canUseMessageAI,
  rows = 8,
}) {
  const defaultIntegrationId = integrations.find((i) => i.isDefault)?.id || integrations[0]?.id || '';
  const [integrationId, setIntegrationId] = useState(defaultIntegrationId);
  const activeIntegrationId = integrations.some((i) => i.id === integrationId) ? integrationId : defaultIntegrationId;
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [sent, setSent] = useState(false);

  // A single box doubles as both the eventual reply AND the input to the AI:
  // whatever's typed here (nothing, a partial draft, or a full reply) is
  // sent to suggest-reply as `guidance` — the prompt already treats guidance
  // as material to incorporate directly (see replyPrompt.js), so an empty
  // box generates a fresh reply from the original message alone, while a
  // partial draft gets completed/polished around what's already there. The
  // result overwrites the box, still editable before sending.
  async function handleGenerateSuggestion() {
    const draft = text;
    if (!activeIntegrationId) return;
    if (!canSuggestReply && !(canUseMessageAI && draft.trim())) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const custom = await getCustomPrompt(canSuggestReply ? 'suggestReply' : 'improveMessage');
      const action = canSuggestReply ? 'suggest-reply' : 'improve-message';
      const input = canSuggestReply
        ? {
            subject: conversation.subject,
            sender: senderName(conversation, currentUserId),
            message: conversation.last_message,
            guidance: draft,
          }
        : { text: draft, roleContext: role };
      const response = await fetch(`/api/ai/integrations/${activeIntegrationId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...input, customPromptText: custom?.text, customPromptMode: custom?.mode }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.error || (canSuggestReply ? 'Falha ao gerar sugestão de resposta.' : 'Falha ao melhorar a mensagem.'),
        );
      }
      onTextChange(canSuggestReply ? data.reply : data.improved);
      setSent(false);
      setSendError(null);
    } catch (err) {
      setGenerateError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleSendReply() {
    if (!text.trim()) return;
    if (!window.confirm('Enviar esta resposta pelo Canvas para esta conversa?')) return;

    setSending(true);
    setSendError(null);
    try {
      const response = await fetch(`/api/canvas/conversations/${conversation.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: applyTemplateVariables(text, replyTemplateVars(conversation, currentUserId)),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao enviar a resposta pelo Canvas.');
      setSent(true);
      onSent?.(conversation);
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <label className="compose-message-field">
        <span>Sua resposta</span>
        <textarea
          rows={rows}
          value={text}
          onChange={(e) => {
            onTextChange(e.target.value);
            setSent(false);
          }}
          placeholder="Escreva a resposta (ou parte dela) aqui…"
        />
      </label>

      {generateError && (
        <p className="alert alert-error" role="alert">
          {generateError}
        </p>
      )}

      <div className="compose-message-actions">
        {integrations.length > 0 && (canSuggestReply || canUseMessageAI) && (
          <>
            {integrations.length > 1 && (
              <select
                aria-label="Integração de IA"
                value={integrationId}
                onChange={(e) => setIntegrationId(e.target.value)}
              >
                {integrations.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} — {i.providerLabel} ({i.model})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={generating || (!canSuggestReply && !text.trim())}
              onClick={handleGenerateSuggestion}
            >
              <Wand2 size={15} strokeWidth={1.8} />
              {generating ? 'Melhorando…' : 'Melhorar com IA'}
            </button>
          </>
        )}
        {text.trim() && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigator.clipboard.writeText(text)}>
            <Copy size={15} strokeWidth={1.8} />
            Copiar
          </button>
        )}
      </div>

      {sendError && (
        <p className="alert alert-error" role="alert">
          {sendError}
        </p>
      )}

      {sent && (
        <p className="alert alert-success" role="status">
          Resposta enviada pelo Canvas.
        </p>
      )}

      <div className="compose-message-actions">
        <button type="button" className="btn btn-primary" disabled={sending || !text.trim()} onClick={handleSendReply}>
          <Send size={16} strokeWidth={1.8} />
          {sending ? 'Enviando…' : 'Enviar resposta pelo Canvas'}
        </button>
      </div>
    </>
  );
}
