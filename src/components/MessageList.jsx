'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Paperclip,
  ExternalLink,
  Archive,
  Reply,
  Wand2,
  Send,
  Copy,
  Star,
  ArchiveRestore,
  Mail,
  MailOpen,
  ListPlus,
  Sparkles,
  BellOff,
  X,
} from 'lucide-react';
import SortIcon from './SortIcon';
import Modal from './Modal';
import { getCustomPrompt } from '@/lib/customPrompts';
import { courseMessagesUrl } from '@/lib/canvasLinks';
import { invalidateAfterMessaging, invalidateUnreadCount } from '@/lib/query/invalidation';
import { createTask } from '@/lib/tasks/tasksRepo';
import {
  conversationCourseId,
  currentTriage,
  firstName,
  isAwaitingReply,
  otherPeopleCount,
  threadToText,
  TRIAGE_LABELS,
} from '@/lib/messageInsights';
import { dismissAwaitingReply, useMessagePreferences } from '@/lib/messagePreferences';
import { clearDraft, getDraft, saveDraft, useTriageMap } from '@/lib/messageLocalStores';
import MessageAssignmentChips from './MessageAssignmentChips';
import MessageTemplatePicker from './MessageTemplatePicker';
import { getQueryClient } from '@/lib/query/queryClient';
import { forgetReadState, recallReadState, rememberReadState } from '@/lib/archivedReadState';
import {
  patchConversationInCaches,
  removeConversationFromActiveCaches,
  removeConversationFromArchivedCaches,
  removeConversationsFromActiveCaches,
  setReadStatesInCaches,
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
// Ações em lote: chamadas ao Canvas ao mesmo tempo.
// Curso conhecido pela lista (aba do curso ou grupo do curso) ou, sem ele, só
// quando a própria conversa diz qual é (ver messageInsights.conversationCourseId).
function rowCourseIdOf(conversation, fallback) {
  return fallback ?? conversationCourseId(conversation);
}

function lastMessageAt(conversation) {
  return conversation.last_message_at || conversation.start_at || '';
}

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
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkInfo, setBulkInfo] = useState(null);
  const [readBusyIds, setReadBusyIds] = useState(() => new Set());
  // conversation id -> { status: 'loading'|'done'|'error', text?, error? }
  const [summaries, setSummaries] = useState({});
  // conversation id -> { status: 'saving'|'done'|'error', error? }
  const [taskStates, setTaskStates] = useState({});
  const { dismissedAwaiting } = useMessagePreferences();
  const triageMap = useTriageMap();

  const visible = conversations;
  // Seleção só do que ainda está na lista (filtros e arquivamento tiram linhas).
  const selectedVisible = useMemo(() => visible.filter((c) => selectedIds.has(c.id)), [visible, selectedIds]);
  const selectedUnreadCount = selectedVisible.filter((c) => c.workflow_state === 'unread').length;
  const selectedReadCount = selectedVisible.length - selectedUnreadCount;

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
      // Abrir a conversa a marca como lida no Canvas: reflete já na lista e no contador.
      if (visible.find((c) => c.id === conversationId)?.workflow_state === 'unread') {
        patchConversationInCaches(conversationId, { workflow_state: 'read' });
        invalidateUnreadCount();
      }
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
      draftKey: `reply:${conversation.id}`,
      text: getDraft(`reply:${conversation.id}`)?.body ?? '',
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
      clearDraft(`reply:${conversation.id}`);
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

  // Rascunho da resposta: grava com atraso (não a cada tecla) e inclui o texto
  // vindo de "Melhorar com IA"; depois de enviada, não volta a gravar.
  const draftKey = assist?.draftKey ?? null;
  const draftText = assist?.text ?? '';
  const draftSent = Boolean(assist?.sent);
  // Ao fechar ou trocar de conversa antes dos 400 ms, a limpeza grava na hora
  // (exceto se a resposta acabou de ser enviada — `draftSentRef` evita regravar).
  const draftSentRef = useRef(false);
  draftSentRef.current = draftSent;
  useEffect(() => {
    if (!draftKey || draftSent) return undefined;
    let saved = false;
    const save = () => {
      if (saved || draftSentRef.current) return;
      saved = true;
      saveDraft(draftKey, { body: draftText });
    };
    const timer = setTimeout(save, 400);
    return () => {
      clearTimeout(timer);
      save();
    };
  }, [draftKey, draftText, draftSent]);

  // Lida/não lida pelo ponto da linha ou em lote; o cache muda já e volta se falhar.
  async function putReadState(conversation, state) {
    patchConversationInCaches(conversation.id, { workflow_state: state });
    const response = await fetch(`/api/canvas/conversations/${conversation.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workflowState: state }),
    });
    if (!response.ok) {
      patchConversationInCaches(conversation.id, { workflow_state: conversation.workflow_state });
      throw new Error('Falha ao marcar a mensagem.');
    }
  }

  async function handleToggleRead(conversation) {
    if (readBusyIds.has(conversation.id)) return;
    const next = conversation.workflow_state === 'unread' ? 'read' : 'unread';
    setReadBusyIds((prev) => new Set(prev).add(conversation.id));
    await getQueryClient().cancelQueries({ queryKey: ['canvas', 'messages'] }).catch(() => {});
    try {
      await putReadState(conversation, next);
    } catch (err) {
      setArchiveError(err.message);
    } finally {
      invalidateUnreadCount();
      setReadBusyIds((prev) => {
        const copy = new Set(prev);
        copy.delete(conversation.id);
        return copy;
      });
    }
  }

  // Ações em lote: uma só chamada (PUT /api/canvas/conversations → um job do
  // Canvas) em vez de uma por conversa. Lida/não lida muda a tela na hora e
  // desfaz se falhar; arquivar tira as conversas quando o Canvas confirma.
  async function handleBulk(action) {
    if (bulkBusy) return;
    const targets =
      action === 'archive' ? selectedVisible : selectedVisible.filter((c) => c.workflow_state !== action);
    if (targets.length === 0) return;
    if (action === 'archive' && !window.confirm(`Arquivar ${targets.length} conversa${targets.length === 1 ? '' : 's'}?`)) {
      return;
    }
    setBulkBusy(true);
    setBulkInfo(null);
    await getQueryClient().cancelQueries({ queryKey: ['canvas', 'messages'] }).catch(() => {});
    const ids = targets.map((c) => c.id);
    if (action !== 'archive') setReadStatesInCaches(new Map(ids.map((id) => [id, action])));
    let ok = false;
    let pending = false;
    try {
      const response = await fetch('/api/canvas/conversations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ids }),
      });
      ok = response.ok;
      if (ok) pending = (await response.json().catch(() => ({}))).done === false;
    } catch {
      ok = false;
    }
    if (!ok) {
      if (action !== 'archive') setReadStatesInCaches(new Map(targets.map((c) => [c.id, c.workflow_state])));
    } else if (action === 'archive') {
      for (const c of targets) rememberReadState(c.id, c.workflow_state, currentUserId);
      removeConversationsFromActiveCaches(ids);
    }
    const refresh = () => (action === 'archive' ? invalidateAfterMessaging(courseId) : invalidateUnreadCount());
    refresh();
    // Job do Canvas ainda rodando: busca de novo quando ele deve ter acabado.
    if (pending) setTimeout(refresh, 10000);
    setBulkBusy(false);
    const n = targets.length;
    const plural = n === 1 ? '' : 's';
    if (ok) {
      setSelectedIds(new Set());
      setBulkInfo(
        pending
          ? `O Canvas ainda está aplicando a ação em ${n} conversa${plural}; a contagem se atualiza em instantes.`
          : `${n} conversa${plural} atualizada${plural}.`,
      );
    } else {
      setBulkInfo(`Não foi possível atualizar ${n === 1 ? 'a conversa' : `as ${n} conversas`} no Canvas. Tente de novo.`);
    }
  }

  function toggleSelected(conversationId) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(conversationId)) next.delete(conversationId);
      else next.add(conversationId);
      return next;
    });
  }

  async function handleCreateTask(conversation) {
    setTaskStates((prev) => ({ ...prev, [conversation.id]: { status: 'saving' } }));
    try {
      const thread = threads[conversation.id];
      const latest = thread?.status === 'loaded' ? thread.messages[0]?.body : conversation.last_message;
      const cId = rowCourseIdOf(conversation, courseId);
      const description = [
        `Mensagem de ${senderName(conversation, currentUserId)} em ${formatDate(conversationDate(conversation))}.`,
        conversation.context_name ? `Curso: ${conversation.context_name}` : null,
        '',
        latest || '',
        '',
        `Abrir no Canvas: ${conversationUrl(baseUrl, conversation)}`,
      ]
        .filter((line) => line != null)
        .join('\n')
        .slice(0, 8000);
      await createTask({
        title: (conversation.subject?.trim() || 'Responder mensagem').slice(0, 200),
        description,
        canvasReferences: cId ? { courseId: String(cId), assignmentId: null, studentId: null } : undefined,
      });
      setTaskStates((prev) => ({ ...prev, [conversation.id]: { status: 'done' } }));
    } catch (err) {
      setTaskStates((prev) => ({
        ...prev,
        [conversation.id]: { status: 'error', error: err?.message || 'Falha ao criar a tarefa.' },
      }));
    }
  }

  async function handleSummarize(conversation) {
    const thread = threads[conversation.id];
    if (thread?.status !== 'loaded') return;
    setSummaries((prev) => ({ ...prev, [conversation.id]: { status: 'loading' } }));
    try {
      const response = await fetch(`/api/ai/integrations/${integrationId}/summarize-conversation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: conversation.subject,
          text: threadToText(thread.messages, thread.participants, currentUserId),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao resumir a conversa.');
      setSummaries((prev) => ({ ...prev, [conversation.id]: { status: 'done', text: data.summary } }));
    } catch (err) {
      setSummaries((prev) => ({ ...prev, [conversation.id]: { status: 'error', error: err.message } }));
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
      {!archived && selectedVisible.length > 0 && (
        <div className="message-bulk-bar" role="region" aria-label="Ações em lote">
          <span>
            {selectedVisible.length} selecionada{selectedVisible.length === 1 ? '' : 's'}
          </span>
          {/* Só a ação que muda algo: só não lidas → "lida"; só lidas → "não lida"; misturadas → as duas. */}
          {selectedUnreadCount > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={bulkBusy} onClick={() => handleBulk('read')}>
              <MailOpen size={14} strokeWidth={1.8} aria-hidden="true" />
              Marcar como lida{selectedUnreadCount === 1 ? '' : 's'}
            </button>
          )}
          {selectedReadCount > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={bulkBusy} onClick={() => handleBulk('unread')}>
              <Mail size={14} strokeWidth={1.8} aria-hidden="true" />
              Marcar como não lida{selectedReadCount === 1 ? '' : 's'}
            </button>
          )}
          {canSendMessages && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={bulkBusy} onClick={() => handleBulk('archive')}>
              <Archive size={14} strokeWidth={1.8} aria-hidden="true" />
              Arquivar
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" disabled={bulkBusy} onClick={() => setSelectedIds(new Set())}>
            Limpar seleção
          </button>
          {bulkBusy && <span className="lede">Atualizando…</span>}
        </div>
      )}
      {bulkInfo && (
        <p className="message-filter-count" role="status">
          {bulkInfo}
        </p>
      )}
      <div className="data-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {!archived && (
            <th className="select-cell">
              <input
                type="checkbox"
                className="select-box"
                aria-label="Selecionar todas as conversas visíveis"
                checked={selectedVisible.length > 0 && selectedVisible.length === sorted.slice(0, shown).length}
                ref={(el) => {
                  if (el) el.indeterminate = selectedVisible.length > 0 && selectedVisible.length < sorted.slice(0, shown).length;
                }}
                onChange={(e) =>
                  setSelectedIds(e.target.checked ? new Set(sorted.slice(0, shown).map((c) => c.id)) : new Set())
                }
              />
            </th>
            )}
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
            const triageCategory = currentTriage(conversation, triageMap);
            const awaiting =
              !archived &&
              isAwaitingReply(conversation, {
                currentUserId,
                dismissedAt: dismissedAwaiting[String(conversation.id)],
                triageCategory,
                threadMessages: thread?.status === 'loaded' ? thread.messages : null,
              });
            const unread = conversation.workflow_state === 'unread';
            const summary = summaries[conversation.id];
            const taskState = taskStates[conversation.id];
            const rowCourseId = rowCourseIdOf(conversation, courseId);
            return (
              <Fragment key={conversation.id}>
                <tr
                  data-conversation-row={conversation.id}
                  className={conversation.workflow_state === 'unread' ? 'is-unread' : undefined}
                >
                  {!archived && (
                    <td className="select-cell">
                      <input
                        type="checkbox"
                        className="select-box"
                        aria-label={`Selecionar ${conversation.subject || 'conversa sem assunto'}`}
                        checked={selectedIds.has(conversation.id)}
                        onChange={() => toggleSelected(conversation.id)}
                      />
                    </td>
                  )}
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
                    {archived ? null : (
                    <button
                      type="button"
                      className={`read-toggle-btn${unread ? ' is-unread' : ''}`}
                      disabled={readBusyIds.has(conversation.id)}
                      onClick={() => handleToggleRead(conversation)}
                      title={unread ? 'Não lida — marcar como lida' : 'Marcar como não lida'}
                      aria-label={unread ? 'Marcar como lida' : 'Marcar como não lida'}
                    >
                      {unread ? <span className="unread-dot" aria-hidden="true" /> : <span className="read-dot" aria-hidden="true" />}
                    </button>
                    )}
                  </td>
                  <td className="course-name-cell">
                    <button
                      type="button"
                      className="subject-toggle-btn"
                      onClick={() => toggleExpanded(conversation.id)}
                      aria-expanded={expanded}
                    >
                      {unread && <span className="sr-only">Não lida: </span>}
                      {conversation.subject || '(sem assunto)'}
                    </button>
                    {(awaiting || triageCategory) && (
                      <span className="message-row-chips">
                        {awaiting && (
                          <span className="msg-chip msg-chip-awaiting">
                            Aguardando resposta
                            <button
                              type="button"
                              className="msg-chip-dismiss"
                              title="Não precisa responder"
                              aria-label="Não precisa responder"
                              onClick={() => dismissAwaitingReply(conversation.id, lastMessageAt(conversation))}
                            >
                              <X size={11} strokeWidth={2.4} aria-hidden="true" />
                            </button>
                          </span>
                        )}
                        {triageCategory && (
                          <span className={`msg-chip msg-chip-${triageCategory}`} title="Classificação por IA">
                            {TRIAGE_LABELS[triageCategory]}
                          </span>
                        )}
                      </span>
                    )}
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
                    <td colSpan={7 + (canSendMessages ? 1 : 0) + (archived ? 0 : 1)}>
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

                          {canSendMessages && (
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => openAssist(conversation)}>
                              <Reply size={15} strokeWidth={1.8} />
                              Responder
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={taskState?.status === 'saving'}
                            onClick={() => handleCreateTask(conversation)}
                          >
                            <ListPlus size={15} strokeWidth={1.8} />
                            {taskState?.status === 'saving' ? 'Criando tarefa…' : 'Criar tarefa'}
                          </button>
                          {canUseMessageAI && integrations.length > 0 && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={thread?.status !== 'loaded' || summary?.status === 'loading'}
                              onClick={() => handleSummarize(conversation)}
                            >
                              <Sparkles size={15} strokeWidth={1.8} />
                              {summary?.status === 'loading' ? 'Resumindo…' : 'Resumir com IA'}
                            </button>
                          )}
                          {awaiting && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => dismissAwaitingReply(conversation.id, lastMessageAt(conversation))}
                            >
                              <BellOff size={15} strokeWidth={1.8} />
                              Não precisa responder
                            </button>
                          )}
                        </div>
                        {taskState?.status === 'done' && (
                          <p className="alert alert-success" role="status">
                            Tarefa criada no Backlog. <Link href="/tarefas">Abrir Tarefas</Link>
                          </p>
                        )}
                        {taskState?.status === 'error' && (
                          <p className="alert alert-error" role="alert">
                            {taskState.error}
                          </p>
                        )}
                        {summary?.status === 'done' && (
                          <div className="message-summary" role="status">
                            <strong>Resumo (IA)</strong>
                            <p>{summary.text}</p>
                          </div>
                        )}
                        {summary?.status === 'error' && (
                          <p className="alert alert-error" role="alert">
                            {summary.error}
                          </p>
                        )}
                        {thread?.status === 'loaded' && (
                          <MessageAssignmentChips
                            courseId={rowCourseId}
                            text={[conversation.subject, ...thread.messages.map((m) => m.body)].join('\n')}
                          />
                        )}
                        {integrations.length === 0 && canSendMessages && (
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
              onChange={(e) => {
                const value = e.target.value;
                setAssist((prev) => (prev ? { ...prev, text: value, sent: false } : prev));
              }}
              placeholder="Escreva a resposta (ou parte dela) aqui…"
            />
          </label>

          <MessageTemplatePicker
            text={assist.text}
            onChange={(value) => {
              setAssist((prev) => (prev ? { ...prev, text: value, sent: false } : prev));
            }}
            vars={{
              curso: assist.conversation.context_name,
              aluno:
                otherPeopleCount(assist.conversation, currentUserId) === 1
                  ? firstName(
                      (assist.conversation.participants || []).find((p) => String(p.id) !== String(currentUserId))?.name,
                    )
                  : undefined,
            }}
          />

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
