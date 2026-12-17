'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Paperclip, ExternalLink, Archive, Reply, Wand2, Send, Copy, Star, ArchiveRestore } from 'lucide-react';
import SortIcon from './SortIcon';
import Modal from './Modal';
import { getCustomPrompt } from '@/lib/customPrompts';
import { courseMessagesUrl } from '@/lib/canvasLinks';
import { invalidateAfterMessaging } from '@/lib/query/invalidation';
import { getQueryClient } from '@/lib/query/queryClient';
import { forgetReadState, recallReadState, rememberReadState } from '@/lib/archivedReadState';
import {
  patchConversationInCaches,
  removeConversationFromActiveCaches,
  removeConversationFromArchivedCaches,
} from '@/lib/query/messageCache';
import { useRole } from './ViewRoleProvider';

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return '—';
  }
}

// The Conversation list endpoint doesn't reliably populate `start_at` in
// every Canvas instance — `last_message_at` (when the last message was
// actually sent) is the field that's consistently present, so it's tried
// first with `start_at` only as a fallback.
function conversationDate(conversation) {
  return conversation.last_message_at || conversation.start_at || null;
}

// The list endpoint doesn't give a clean "author of the last message" field
// for group threads — `properties` includes 'last_author' when the CURRENT
// user wrote it (so "Você"); otherwise we fall back to the other
// participant(s), which is exact for the common 1:1 case and an honest
// approximation ("Fulano +N") for group conversations, without needing an
// extra per-conversation API call just to read message authorship.
function senderName(conversation, currentUserId) {
  if (conversation.properties?.includes('last_author')) return 'Você';
  const participants = conversation.participants || [];
  const others = currentUserId ? participants.filter((p) => p.id !== currentUserId) : participants;
  const pool = others.length ? others : participants;
  if (pool.length === 0) return '—';
  if (pool.length === 1) return pool[0].name;
  return `${pool[0].name} +${pool.length - 1}`;
}

// Once the full thread is fetched, each individual message has a real
// author_id — no approximation needed like senderName() above.
function authorName(message, participants, currentUserId) {
  if (message.author_id === currentUserId) return 'Você';
  return participants?.find((p) => p.id === message.author_id)?.name || 'Desconhecido';
}

// Only flags that attachments exist (icon + count), per request — never
// lists filenames or offers a download, this app has no file-serving story
// for Canvas attachments.
function attachmentFlag(message) {
  const fileCount = message.attachments?.length || 0;
  const hasMedia = Boolean(message.media_comment);
  if (!fileCount && !hasMedia) return null;
  const parts = [];
  if (fileCount) parts.push(`${fileCount} anexo${fileCount > 1 ? 's' : ''}`);
  if (hasMedia) parts.push('mídia anexada');
  return parts.join(', ');
}

// Canvas's Inbox is a single-page app with no confirmed, documented way to
// deep-link to one specific conversation (unlike courses/quizzes, which have
// stable REST-backed URLs) — a `conversationId` hash param was tried and
// didn't work against a real Canvas instance. The next best, verifiable
// thing: land on the Inbox already filtered to the message's course.
// `&course=course_<id>` (not the comma-joined `,course_<id>` form) is what
// actually scopes the view by course on a real Canvas instance — same
// format as canvasLinks.js's courseMessagesUrl, verified against
// pucminas.instructure.com. `audience_contexts` is already on the
// conversation object (see src/lib/messageGrouping.js), so no extra
// prop/data is needed here.
function conversationUrl(baseUrl, conversation) {
  const courseId = Object.keys(conversation.audience_contexts?.courses || {})[0];
  if (courseId) return courseMessagesUrl(baseUrl, courseId);
  return `${baseUrl}/conversations#filter=type=inbox`;
}

// Linhas desenhadas por vez (e a cada "Mostrar mais").
const PAGE_SIZE = 30;

const SORTERS = {
  unread: (c) => (c.workflow_state === 'unread' ? 0 : 1),
  subject: (c) => c.subject?.toLowerCase() ?? '',
  sender: (c, currentUserId) => senderName(c, currentUserId).toLowerCase(),
  date: (c) => {
    const iso = conversationDate(c);
    return iso ? new Date(iso).getTime() : 0;
  },
};

// Shared by the per-course messages screen (courses/[courseId]/mensagens,
// already scoped to one course) and each course group on the global one
// (/mensagens) — course context doesn't need its own column here since both
// callers already scope the list to a single course before rendering it.
// `integrations` (from src/lib/aiIntegrations, filtered to active ones with
// a key configured) powers the "Responder" popup's "Melhorar com IA" action on each expanded
// row.
export default function MessageList({
  conversations,
  currentUserId,
  baseUrl,
  integrations = [],
  courseId = null,
  archived = false, // lista de arquivadas: sem o botão Arquivar
  focusLatest = false,
  focusConversationId = null,
  canUseMessageAI: canUseMessageAIProp,
  canSuggestReply: canSuggestReplyProp,
}) {
  const { role, can, rolesFeatureEnabled } = useRole(courseId);
  const canUseMessageAI = canUseMessageAIProp ?? (rolesFeatureEnabled ? can('useMessageAI') : true);
  const canSuggestReply = canSuggestReplyProp ?? (rolesFeatureEnabled ? can('useAI') : true);
  const canSendMessages = rolesFeatureEnabled ? can('sendMessages') : true;
  const focusedRef = useRef(false);
  const [sort, setSort] = useState({ key: 'date', direction: 'desc' });
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  // conversation id -> { status: 'loading'|'loaded'|'error', messages, error }
  const [threads, setThreads] = useState({});
  const [integrationId, setIntegrationId] = useState(
    integrations.find((i) => i.isDefault)?.id || integrations[0]?.id || '',
  );
  // AI-assisted reply modal state, or null when closed. `status` walks
  // 'draft' (collecting the professor's prior info) -> 'generating' ->
  // 'ready' (editable suggestion, ready to send or regenerate).
  const [assist, setAssist] = useState(null);
  // Renderiza em lotes: centenas de linhas de uma vez (cada uma com botões e estado)
  // pesam no primeiro desenho; "Mostrar mais" revela o próximo lote.
  const [shown, setShown] = useState(PAGE_SIZE);
  const [archiving, setArchiving] = useState(null); // conversation id currently archiving, or null
  const [starringIds, setStarringIds] = useState(() => new Set());
  const [archiveError, setArchiveError] = useState(null);

  const visible = conversations;

  const sorted = useMemo(() => {
    const getValue = SORTERS[sort.key];
    const sign = sort.direction === 'asc' ? 1 : -1;
    return [...visible].sort((a, b) => {
      const va = getValue(a, currentUserId);
      const vb = getValue(b, currentUserId);
      if (va < vb) return -1 * sign;
      if (va > vb) return 1 * sign;
      return 0;
    });
  }, [visible, currentUserId, sort]);

  // Chegada pelo botão de mensagens do curso (focusLatest) ou por clique numa
  // mensagem específica do pop-up (focusConversationId): abre a conversa e rola até ela.
  useEffect(() => {
    if ((!focusLatest && !focusConversationId) || focusedRef.current || visible.length === 0) return;
    let target = null;
    if (focusConversationId != null) {
      target = visible.find((c) => String(c.id) === String(focusConversationId)) ?? null;
    } else if (focusLatest) {
      let latestTime = -Infinity;
      for (const c of visible) {
        const iso = conversationDate(c);
        const t = iso ? new Date(iso).getTime() : 0;
        if (t > latestTime) {
          latestTime = t;
          target = c;
        }
      }
    }
    if (!target) return;
    focusedRef.current = true;
    const targetIndex = sorted.findIndex((c) => c.id === target.id);
    if (targetIndex >= 0) setShown((n) => Math.max(n, targetIndex + 1));
    setExpandedIds((prev) => new Set(prev).add(target.id));
    loadThread(target.id);
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-conversation-row="${target.id}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusLatest, focusConversationId, visible]);

  function toggleSort(key) {
    setSort((prev) => {
      if (prev.key !== key) return { key, direction: 'asc' };
      return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
    });
  }

  function sortAria(key) {
    if (sort.key !== key) return 'none';
    return sort.direction === 'asc' ? 'ascending' : 'descending';
  }

  async function loadThread(conversationId) {
    setThreads((prev) => ({ ...prev, [conversationId]: { status: 'loading' } }));
    try {
      const response = await fetch(`/api/canvas/conversations/${conversationId}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao carregar a conversa completa.');
      const messages = [...(data.conversation.messages || [])].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      setThreads((prev) => ({
        ...prev,
        [conversationId]: { status: 'loaded', messages, participants: data.conversation.participants || [] },
      }));
    } catch (err) {
      setThreads((prev) => ({ ...prev, [conversationId]: { status: 'error', error: err.message } }));
    }
  }

  function toggleExpanded(conversationId) {
    const wasExpanded = expandedIds.has(conversationId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (wasExpanded) next.delete(conversationId);
      else next.add(conversationId);
      return next;
    });
    if (!wasExpanded && !threads[conversationId]) {
      loadThread(conversationId);
    }
  }

  function openAssist(conversation) {
    setAssist({
      conversation,
      text: '',
      generating: false,
      generateError: null,
      sending: false,
      sendError: null,
      sent: false,
    });
  }

  // A single box doubles as both the eventual reply AND the input to the AI:
  // whatever's typed here (nothing, a partial draft, or a full reply) is
  // sent to suggest-reply as `guidance` — the prompt already treats guidance
  // as material to incorporate directly (see replyPrompt.js), so an empty
  // box generates a fresh reply from the original message alone, while a
  // partial draft gets completed/polished around what's already there. The
  // result overwrites the box, still editable before sending.
  async function handleGenerateSuggestion() {
    const conversation = assist?.conversation;
    if (!conversation) return;
    const draft = assist.text;
    if (!canSuggestReply && !draft.trim()) return;
    setAssist((prev) => (prev ? { ...prev, generating: true, generateError: null } : prev));
    try {
      if (canSuggestReply) {
        const custom = await getCustomPrompt('suggestReply');
        const response = await fetch(`/api/ai/integrations/${integrationId}/suggest-reply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: conversation.subject,
            sender: senderName(conversation, currentUserId),
            message: conversation.last_message,
            guidance: draft,
            customPromptText: custom?.text,
            customPromptMode: custom?.mode,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          setAssist((prev) =>
            prev ? { ...prev, generating: false, generateError: data.error || 'Falha ao gerar sugestão de resposta.' } : prev,
          );
        } else {
          setAssist((prev) => (prev ? { ...prev, generating: false, text: data.reply, sent: false, sendError: null } : prev));
        }
      } else if (canUseMessageAI) {
        const custom = await getCustomPrompt('improveMessage');
        const response = await fetch(`/api/ai/integrations/${integrationId}/improve-message`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: draft,
            customPromptText: custom?.text,
            customPromptMode: custom?.mode,
            roleContext: role,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          setAssist((prev) =>
            prev ? { ...prev, generating: false, generateError: data.error || 'Falha ao melhorar a mensagem.' } : prev,
          );
        } else {
          setAssist((prev) => (prev ? { ...prev, generating: false, text: data.improved, sent: false, sendError: null } : prev));
        }
      }
    } catch (err) {
      setAssist((prev) => (prev ? { ...prev, generating: false, generateError: err.message } : prev));
    }
  }

  async function handleSendReply() {
    const conversation = assist?.conversation;
    if (!conversation || !assist.text.trim()) return;
    if (!window.confirm('Enviar esta resposta pelo Canvas para esta conversa?')) return;

    setAssist((prev) => (prev ? { ...prev, sending: true, sendError: null } : prev));
    try {
      const response = await fetch(`/api/canvas/conversations/${conversation.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: assist.text }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao enviar a resposta pelo Canvas.');
      setAssist((prev) => (prev ? { ...prev, sending: false, sent: true } : prev));
      invalidateAfterMessaging();
      loadThread(conversation.id);
    } catch (err) {
      setAssist((prev) => (prev ? { ...prev, sending: false, sendError: err.message } : prev));
    }
  }

  // Estrela: favorita no Canvas (`starred`) para qualquer papel. Atualiza o
  // cache já (a estrela e "Mensagens favoritadas" reagem na hora) e desfaz se falhar.
  async function handleToggleStar(conversation) {
    if (starringIds.has(conversation.id)) return;
    const next = !conversation.starred;
    setStarringIds((prev) => new Set(prev).add(conversation.id));
    await getQueryClient().cancelQueries({ queryKey: ['canvas', 'messages'] }).catch(() => {});
    patchConversationInCaches(conversation.id, { starred: next });
    try {
      const response = await fetch(`/api/canvas/conversations/${conversation.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ starred: next }),
      });
      if (!response.ok) throw new Error('Falha ao favoritar a mensagem.');
    } catch (err) {
      patchConversationInCaches(conversation.id, { starred: !next });
      setArchiveError(err.message);
    } finally {
      setStarringIds((prev) => {
        const copy = new Set(prev);
        copy.delete(conversation.id);
        return copy;
      });
    }
  }

  async function handleUnarchive(conversation) {
    setArchiving(conversation.id);
    setArchiveError(null);
    try {
      const response = await fetch(`/api/canvas/conversations/${conversation.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: false, workflowState: recallReadState(conversation.id, currentUserId) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao desarquivar a mensagem.');
      forgetReadState(conversation.id, currentUserId);
      removeConversationFromArchivedCaches(conversation.id);
      invalidateAfterMessaging(courseId);
    } catch (err) {
      setArchiveError(err.message);
    } finally {
      setArchiving(null);
    }
  }

  async function handleArchive(conversation) {
    setArchiving(conversation.id);
    setArchiveError(null);
    try {
      const response = await fetch(`/api/canvas/conversations/${conversation.id}`, { method: 'PUT' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao arquivar a mensagem.');
      rememberReadState(conversation.id, conversation.workflow_state, currentUserId);
      removeConversationFromActiveCaches(conversation.id);
      invalidateAfterMessaging(courseId);
    } catch (err) {
      setArchiveError(err.message);
    } finally {
      setArchiving(null);
    }
  }

  if (visible.length === 0) {
    return (
      <p className="message-empty-hint">{archived ? 'Nenhuma mensagem arquivada.' : 'Nenhuma mensagem encontrada.'}</p>
    );
  }

  return (
    <>
      <div className="data-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>
              <span className="sr-only">Expandir</span>
            </th>
            <th>
              <span className="sr-only">Favoritar</span>
            </th>
            <th aria-sort={sortAria('unread')}>
              <button type="button" className="th-sort-btn" onClick={() => toggleSort('unread')}>
                <span className="sr-only">Não lida</span>
                <SortIcon direction={sort.key === 'unread' ? sort.direction : null} />
              </button>
            </th>
            <th aria-sort={sortAria('subject')}>
              <button type="button" className="th-sort-btn" onClick={() => toggleSort('subject')}>
                Assunto
                <SortIcon direction={sort.key === 'subject' ? sort.direction : null} />
              </button>
            </th>
            <th aria-sort={sortAria('sender')}>
              <button type="button" className="th-sort-btn" onClick={() => toggleSort('sender')}>
                Remetente
                <SortIcon direction={sort.key === 'sender' ? sort.direction : null} />
              </button>
            </th>
            <th>Mensagem</th>
            <th aria-sort={sortAria('date')}>
              <button type="button" className="th-sort-btn" onClick={() => toggleSort('date')}>
                Data
                <SortIcon direction={sort.key === 'date' ? sort.direction : null} />
              </button>
            </th>
            {canSendMessages && <th className="th-actions is-centered">Ações</th>}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, shown).map((conversation) => {
            const expanded = expandedIds.has(conversation.id);
            const thread = threads[conversation.id];
            return (
              <Fragment key={conversation.id}>
                <tr
                  data-conversation-row={conversation.id}
                  className={conversation.workflow_state === 'unread' ? 'is-unread' : undefined}
                >
                  <td className="expand-cell">
                    <button
                      type="button"
                      className="row-expand-btn"
                      onClick={() => toggleExpanded(conversation.id)}
                      aria-expanded={expanded}
                      aria-label={expanded ? 'Recolher mensagem' : 'Expandir mensagem'}
                    >
                      <span className={`group-chevron${expanded ? ' expanded' : ''}`} aria-hidden="true">
                        <ChevronRight size={16} strokeWidth={2} />
                      </span>
                    </button>
                  </td>
                  <td className="status-cell">
                    <button
                      type="button"
                      className={`fav-toggle-btn${conversation.starred ? ' is-favorite' : ''}`}
                      disabled={starringIds.has(conversation.id)}
                      onClick={() => handleToggleStar(conversation)}
                      title={conversation.starred ? 'Remover dos favoritos' : 'Favoritar mensagem'}
                      aria-label={conversation.starred ? 'Remover dos favoritos' : 'Favoritar mensagem'}
                      aria-pressed={Boolean(conversation.starred)}
                    >
                      <Star size={16} strokeWidth={1.8} fill={conversation.starred ? 'currentColor' : 'none'} />
                    </button>
                  </td>
                  <td className="status-cell">
                    {conversation.workflow_state === 'unread' && (
                      <span className="unread-dot" title="Não lida" aria-label="Não lida" />
                    )}
                  </td>
                  <td className="course-name-cell">
                    <button
                      type="button"
                      className="subject-toggle-btn"
                      onClick={() => toggleExpanded(conversation.id)}
                      aria-expanded={expanded}
                    >
                      {conversation.workflow_state === 'unread' && <span className="sr-only">Não lida: </span>}
                      {conversation.subject || '(sem assunto)'}
                    </button>
                  </td>
                  <td>{senderName(conversation, currentUserId)}</td>
                  <td className="message-snippet">{conversation.last_message || '—'}</td>
                  <td className="pending-cell">{formatDate(conversationDate(conversation))}</td>
                  {canSendMessages && (
                    <td className="actions-cell is-centered">
                      <button
                        type="button"
                        className="btn btn-primary btn-icon"
                        title="Responder"
                        aria-label="Responder mensagem"
                        onClick={() => openAssist(conversation)}
                      >
                        <Reply size={16} strokeWidth={1.8} />
                      </button>
                      {archived ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-icon"
                          title="Desarquivar"
                          aria-label="Desarquivar mensagem"
                          disabled={archiving === conversation.id}
                          onClick={() => handleUnarchive(conversation)}
                        >
                          <ArchiveRestore size={16} strokeWidth={1.8} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-icon"
                          title="Arquivar"
                          aria-label="Arquivar mensagem"
                          disabled={archiving === conversation.id}
                          onClick={() => handleArchive(conversation)}
                        >
                          <Archive size={16} strokeWidth={1.8} />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
                {expanded && (
                  <tr className="message-detail-row">
                    <td colSpan={canSendMessages ? 8 : 7}>
                      <div className="message-detail">
                        <div className="message-detail-actions">
                          <Link
                            href={conversationUrl(baseUrl, conversation)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            <ExternalLink size={15} strokeWidth={1.8} />
                            Abrir no Canvas
                          </Link>

                          <button type="button" className="btn btn-primary btn-sm" onClick={() => openAssist(conversation)}>
                            <Reply size={15} strokeWidth={1.8} />
                            Responder
                          </button>
                        </div>
                        {integrations.length === 0 && (
                          <p className="lede">
                            Configure uma integração de IA em <Link href="/perfil">seu perfil</Link> para melhorar
                            respostas com IA.
                          </p>
                        )}

                        <div className="thread-panel">
                          {thread?.status === 'loading' && <p className="lede">Carregando conversa…</p>}
                          {thread?.status === 'error' && (
                            <p className="alert alert-error" role="alert">
                              {thread.error}
                            </p>
                          )}
                          {thread?.status === 'loaded' && (
                            <ul className="thread-list">
                              {thread.messages.map((message) => {
                                const attachments = attachmentFlag(message);
                                return (
                                  <li key={message.id} className="thread-message">
                                    <div className="thread-message-meta">
                                      <span className="thread-message-sender">
                                        {authorName(message, thread.participants, currentUserId)}
                                      </span>
                                      <span className="thread-message-date">{formatDate(message.created_at)}</span>
                                    </div>
                                    <p className="thread-message-text">{message.body}</p>
                                    {attachments && (
                                      <span className="thread-attachment-flag">
                                        <Paperclip size={12} strokeWidth={2} />
                                        {attachments}
                                      </span>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      </div>
      {sorted.length > shown && (
        <div className="load-more">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShown((n) => n + PAGE_SIZE)}>
            Mostrar mais ({sorted.length - shown} restantes)
          </button>
        </div>
      )}

      {archiveError && (
        <p className="alert alert-error" role="alert">
          {archiveError}
        </p>
      )}

      {assist && (
        <Modal
          title="Responder"
          onClose={() => setAssist(null)}
          preventBackdropClose={Boolean(assist.text.trim())}
        >
          <p className="lede">
            {canSuggestReply
              ? 'Escreva sua resposta e envie pelo Canvas. Se quiser, use "Melhorar com IA" para gerar uma resposta do zero a partir da mensagem recebida ou para aprimorar e continuar o que você já escreveu.'
              : canUseMessageAI
                ? 'Escreva sua resposta e envie pelo Canvas. Se quiser, use "Melhorar com IA" para corrigir e aprimorar o texto antes de enviar.'
                : 'Escreva sua resposta e envie pelo Canvas.'}
          </p>
          <label className="compose-message-field">
            <span>Sua resposta</span>
            <textarea
              rows={8}
              value={assist.text}
              onChange={(e) => setAssist((prev) => (prev ? { ...prev, text: e.target.value, sent: false } : prev))}
              placeholder="Escreva a resposta (ou parte dela) aqui…"
            />
          </label>

          {assist.generateError && (
            <p className="alert alert-error" role="alert">
              {assist.generateError}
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
              disabled={assist.generating || (!canSuggestReply && !assist.text.trim())}
              onClick={handleGenerateSuggestion}
            >
              <Wand2 size={15} strokeWidth={1.8} />
              {assist.generating ? 'Melhorando…' : 'Melhorar com IA'}
            </button>
              </>
            )}
            {assist.text.trim() && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigator.clipboard.writeText(assist.text)}
              >
                <Copy size={15} strokeWidth={1.8} />
                Copiar
              </button>
            )}
          </div>

          {assist.sendError && (
            <p className="alert alert-error" role="alert">
              {assist.sendError}
            </p>
          )}

          {assist.sent && (
            <p className="alert alert-success" role="status">
              Resposta enviada pelo Canvas.
            </p>
          )}

          <div className="compose-message-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={assist.sending || !assist.text.trim()}
              onClick={handleSendReply}
            >
              <Send size={16} strokeWidth={1.8} />
              {assist.sending ? 'Enviando…' : 'Enviar resposta pelo Canvas'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
