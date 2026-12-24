'use client';

import { useMemo, useState } from 'react';
import { Hourglass, Inbox, Mail, Search, Sparkles } from 'lucide-react';
import { filterConversations, TRIAGE_CATEGORIES, TRIAGE_LABELS } from '@/lib/messageInsights';
import { useMessagePreferences } from '@/lib/messagePreferences';
import { saveTriageResults, useTriageMap } from '@/lib/messageLocalStores';

export const EMPTY_MESSAGE_FILTERS = Object.freeze({ query: '', onlyUnread: false, onlyAwaiting: false, category: '' });
const TRIAGE_BATCH = 40;

// Todas | Não lidas | Aguardando resposta, no desenho de Mapa | Cartões. Não lidas e
// Aguardando resposta combinam entre si; Todas desmarca as duas.
const VIEW_OPTIONS = [
  { key: 'all', label: 'Todas', Icon: Inbox, title: 'Todas as mensagens' },
  { key: 'unread', label: 'Não lidas', Icon: Mail, title: 'Só as mensagens não lidas' },
  {
    key: 'awaiting',
    label: 'Aguardando resposta',
    Icon: Hourglass,
    title: 'Conversas pequenas em que a última mensagem não é sua e parece pedir resposta',
  },
];

function isViewActive(filters, key) {
  if (key === 'unread') return filters.onlyUnread;
  if (key === 'awaiting') return filters.onlyAwaiting;
  return !filters.onlyUnread && !filters.onlyAwaiting;
}

function toggleView(filters, key) {
  if (key === 'unread') return { onlyUnread: !filters.onlyUnread };
  if (key === 'awaiting') return { onlyAwaiting: !filters.onlyAwaiting };
  return { onlyUnread: false, onlyAwaiting: false };
}

// Conversas que passam nos filtros (specs/capabilities/messages-inbox-tools.md).
export function useFilteredConversations(conversations, filters, currentUserId) {
  const { dismissedAwaiting } = useMessagePreferences();
  const triage = useTriageMap();
  return useMemo(
    () => filterConversations(conversations, filters, { currentUserId, dismissed: dismissedAwaiting, triage }),
    [conversations, filters, currentUserId, dismissedAwaiting, triage],
  );
}

function hasActiveFilter(filters) {
  return Boolean(filters.query.trim() || filters.onlyUnread || filters.onlyAwaiting || filters.category);
}

// Busca, Todas | Não lidas | Aguardando resposta, Tipo e "Classificar com IA".
export default function MessageFilterBar({
  conversations,
  filters,
  onChange,
  integrations = [],
  canUseMessageAI = false,
  resultCount = null,
}) {
  const triage = useTriageMap();
  const defaultIntegrationId = integrations.find((i) => i.isDefault)?.id || integrations[0]?.id || '';
  const [integrationId, setIntegrationId] = useState(defaultIntegrationId);
  const activeIntegrationId = integrations.some((i) => i.id === integrationId) ? integrationId : defaultIntegrationId;
  const [classifying, setClassifying] = useState(false);
  const [triageError, setTriageError] = useState(null);
  const [triageInfo, setTriageInfo] = useState(null);
  const hasTriage = Object.keys(triage).length > 0;
  const canTriage = canUseMessageAI && integrations.length > 0;
  const set = (patch) => onChange({ ...filters, ...patch });

  // Classifica as conversas ainda sem triagem válida (mais recentes primeiro).
  async function classify() {
    const allPending = conversations.filter(
      (c) => triage[String(c.id)]?.at !== (c.last_message_at || c.start_at || ''),
    );
    const pending = allPending.slice(0, TRIAGE_BATCH);
    setTriageError(null);
    setTriageInfo(null);
    if (pending.length === 0) {
      setTriageInfo('Todas as conversas visíveis já estão classificadas.');
      return;
    }
    if (!activeIntegrationId) return;
    setClassifying(true);
    try {
      const response = await fetch(`/api/ai/integrations/${activeIntegrationId}/triage-messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversations: pending.map((c) => ({ id: c.id, subject: c.subject, message: c.last_message })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao classificar as mensagens.');
      const atById = Object.fromEntries(pending.map((c) => [String(c.id), c.last_message_at || c.start_at || '']));
      saveTriageResults(data.categories || {}, atById);
      const done = Object.keys(data.categories || {}).length;
      const rest = allPending.length - pending.length;
      setTriageInfo(
        `${done} de ${pending.length} conversa${pending.length === 1 ? '' : 's'} classificada${done === 1 ? '' : 's'}.` +
          (rest > 0 ? ' Clique de novo para continuar.' : ''),
      );
    } catch (err) {
      setTriageError(err.message);
    } finally {
      setClassifying(false);
    }
  }

  return (
    <div className="message-filter-bar">
      <div className="message-filter-row">
        <label className="message-filter-search">
          <Search size={15} strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => set({ query: e.target.value })}
            placeholder="Buscar por assunto, pessoa ou texto…"
            aria-label="Buscar mensagens"
          />
        </label>
        <div className="segmented message-view-switch" role="group" aria-label="Quais mensagens mostrar">
          {VIEW_OPTIONS.map(({ key, label, Icon, title }) => {
            const active = isViewActive(filters, key);
            return (
              <button
                key={key}
                type="button"
                className={`segmented-btn${active ? ' active' : ''}`}
                aria-pressed={active}
                title={title}
                onClick={() => set(toggleView(filters, key))}
              >
                <Icon size={14} strokeWidth={2} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
        {hasTriage && (
          <select aria-label="Tipo da mensagem" value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">Todos os tipos</option>
            {TRIAGE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {TRIAGE_LABELS[c]}
              </option>
            ))}
          </select>
        )}
        {canTriage && (
          <>
            {integrations.length > 1 && (
              <select aria-label="Integração de IA para classificar" value={integrationId} onChange={(e) => setIntegrationId(e.target.value)}>
                {integrations.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={classify}
              disabled={classifying || conversations.length === 0}
              title="Classifica as conversas visíveis em dúvida, pedido, problema, aviso ou outro"
            >
              <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
              {classifying ? 'Classificando…' : 'Classificar com IA'}
            </button>
          </>
        )}
        {hasActiveFilter(filters) && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange(EMPTY_MESSAGE_FILTERS)}>
            Limpar filtros
          </button>
        )}
      </div>
      {hasActiveFilter(filters) && resultCount != null && (
        <p className="message-filter-count" role="status">
          {resultCount} conversa{resultCount === 1 ? '' : 's'} encontrada{resultCount === 1 ? '' : 's'}.
        </p>
      )}
      {triageInfo && (
        <p className="message-filter-count" role="status">
          {triageInfo}
        </p>
      )}
      {triageError && (
        <p className="alert alert-error" role="alert">
          {triageError}
        </p>
      )}
    </div>
  );
}
