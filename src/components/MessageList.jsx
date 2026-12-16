'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, ExternalLink, Archive, Reply, Star, ArchiveRestore, AppWindow } from 'lucide-react';
import SortIcon from './SortIcon';
import Modal from './Modal';
import ReplyComposer from './ReplyComposer';
import ThreadList from './ThreadList';
import { conversationDate, conversationUrl, formatDate, senderName, sortThread } from '@/lib/messageThread';
import { openMessageWindow, subscribeMessaging } from '@/lib/messageWindow';
import { invalidateAfterMessaging } from '@/lib/query/invalidation';
import { getQueryClient } from '@/lib/query/queryClient';
import { forgetReadState, recallReadState, rememberReadState } from '@/lib/archivedReadState';
import {
  patchConversationInCaches,
  removeConversationFromActiveCaches,
  removeConversationFromArchivedCaches,
} from '@/lib/query/messageCache';
import { useRole } from './ViewRoleProvider';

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
  canUseMessageAI: canUseMessageAIProp,
  canSuggestReply: canSuggestReplyProp,
}) {
  const { role, can, rolesFeatureEnabled } = useRole(courseId);
  const canUseMessageAI = canUseMessageAIProp ?? (rolesFeatureEnabled ? can('useMessageAI') : true);
  const canSuggestReply = canSuggestReplyProp ?? (rolesFeatureEnabled ? can('useAI') : true);
  const canSendMessages = rolesFeatureEnabled ? can('sendMessages') : true;
  const focusedRef = useRef(false);
  const expandedRef = useRef(new Set());
  const [sort, setSort] = useState({ key: 'date', direction: 'desc' });
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  // conversation id -> { status: 'loading'|'loaded'|'error', messages, error }
  const [threads, setThreads] = useState({});
  // Popup "Responder": { conversation, text, notice } ou null quando fechado.
  const [assist, setAssist] = useState(null);
  // Renderiza em lotes: centenas de linhas de uma vez (cada uma com botões e estado)
  // pesam no primeiro desenho; "Mostrar mais" revela o próximo lote.
  const [shown, setShown] = useState(PAGE_SIZE);
  const [archiving, setArchiving] = useState(null); // conversation id currently archiving, or null
  const [starringIds, setStarringIds] = useState(() => new Set());
  const [archiveError, setArchiveError] = useState(null);
  const [windowError, setWindowError] = useState(null);

  const visible = conversations;
  expandedRef.current = expandedIds;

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

  // Chegada pelo botão de mensagens do curso (focusLatest): abre a conversa com
  // a mensagem mais recente (last_message_at) e rola até ela.
  useEffect(() => {
    if (!focusLatest || focusedRef.current || visible.length === 0) return;
    let latest = null;
    let latestTime = -Infinity;
    for (const c of visible) {
      const iso = conversationDate(c);
      const t = iso ? new Date(iso).getTime() : 0;
      if (t > latestTime) {
        latestTime = t;
        latest = c;
      }
    }
    if (!latest) return;
    focusedRef.current = true;
    const latestIndex = sorted.findIndex((c) => c.id === latest.id);
    if (latestIndex >= 0) setShown((n) => Math.max(n, latestIndex + 1));
    setExpandedIds((prev) => new Set(prev).add(latest.id));
    loadThread(latest.id);
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-conversation-row="${latest.id}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusLatest, visible]);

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
      const messages = sortThread(data.conversation.messages);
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
    setAssist({ conversation, text: '', notice: null });
  }

  function handleSent(conversation) {
    invalidateAfterMessaging();
    loadThread(conversation.id);
  }

  // Esquece a thread carregada e recolhe a linha: a conversa passa a viver na
  // outra janela, e reabrir aqui busca de novo.
  function releaseThread(conversationId) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.delete(conversationId);
      return next;
    });
    setThreads((prev) => {
      const copy = { ...prev };
      delete copy[conversationId];
      return copy;
    });
  }

  function handleOpenWindow(conversation, draft = '') {
    setWindowError(null);
    const result = openMessageWindow(conversation.id, { courseId, draft });
    if (result === 'blocked') {
      const message = 'O navegador bloqueou a nova janela. Libere os pop-ups do Vértice e tente de novo.';
      if (assist) setAssist((prev) => (prev ? { ...prev, notice: message } : prev));
      else setWindowError(message);
      return;
    }
    releaseThread(conversation.id);
    // Com rascunho, o popup só fecha quando a nova janela confirma o recebimento.
    if (!draft.trim()) setAssist(null);
    else if (result === 'focused') {
      setAssist((prev) =>
        prev ? { ...prev, notice: 'Esta conversa já estava aberta em outra janela. Seu rascunho continua aqui.' } : prev,
      );
    }
  }

  useEffect(
    () =>
      subscribeMessaging(({ type, conversationId }) => {
        if (type === 'draft-taken') {
          setAssist((prev) => (prev?.conversation.id === conversationId ? null : prev));
        }
        if (type !== 'replied') return;
        // Resposta enviada na outra janela: a thread daqui ficou velha.
        if (expandedRef.current.has(conversationId)) loadThread(conversationId);
        else releaseThread(conversationId);
      }),
    [],
  );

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
                <tr data-conversation-row={conversation.id}>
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
                        className="btn btn-secondary btn-icon"
                        title="Abrir em nova janela"
                        aria-label="Abrir mensagem em nova janela"
                        onClick={() => handleOpenWindow(conversation)}
                      >
                        <AppWindow size={16} strokeWidth={1.8} />
                      </button>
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
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleOpenWindow(conversation)}
                          >
                            <AppWindow size={15} strokeWidth={1.8} />
                            Abrir em nova janela
                          </button>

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
                            <ThreadList
                              messages={thread.messages}
                              participants={thread.participants}
                              currentUserId={currentUserId}
                            />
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

      {windowError && (
        <p className="alert alert-error" role="alert">
          {windowError}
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
          <ReplyComposer
            key={assist.conversation.id}
            conversation={assist.conversation}
            currentUserId={currentUserId}
            text={assist.text}
            onTextChange={(text) => setAssist((prev) => (prev ? { ...prev, text } : prev))}
            onSent={handleSent}
            integrations={integrations}
            role={role}
            canSuggestReply={canSuggestReply}
            canUseMessageAI={canUseMessageAI}
          />

          <div className="compose-message-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleOpenWindow(assist.conversation, assist.text)}
            >
              <AppWindow size={15} strokeWidth={1.8} />
              Abrir em nova janela
            </button>
          </div>

          {assist.notice && (
            <p className="alert alert-warning" role="status">
              {assist.notice}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
