'use client';

import { useCallback, useEffect, useState } from 'react';
import { Archive, ArchiveRestore, ExternalLink, RefreshCw, Star, X } from 'lucide-react';
import ReplyComposer from './ReplyComposer';
import ThreadList from './ThreadList';
import ColorModeSelector from './ColorModeSelector';
import { useRole } from './ViewRoleProvider';
import { forgetReadState, recallReadState, rememberReadState } from '@/lib/archivedReadState';
import { conversationUrl, sortThread } from '@/lib/messageThread';
import { notifyMessaging, subscribeMessaging, takeMessageDraft } from '@/lib/messageWindow';
import { useUnsavedChangesGuard } from '@/lib/useUnsavedChangesGuard';

// Uma conversa sozinha numa janela do navegador (ADR-0037).
export default function MessageWindow({ conversationId, courseId = null, currentUserId, baseUrl, integrations }) {
  const { role, can, rolesLoaded, rolesFeatureEnabled } = useRole(courseId);
  const canView = rolesFeatureEnabled ? can('viewMessages') : true;
  const canSend = rolesFeatureEnabled ? can('sendMessages') : true;
  const canUseMessageAI = rolesFeatureEnabled ? can('useMessageAI') : true;
  const canSuggestReply = rolesFeatureEnabled ? can('useAI') : true;

  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [opener, setOpener] = useState(false);

  useUnsavedChangesGuard(Boolean(text.trim()));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/canvas/conversations/${conversationId}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao carregar a conversa completa.');
      const messages = sortThread(data.conversation.messages);
      setConversation({
        ...data.conversation,
        messages,
        last_message: data.conversation.last_message || messages[0]?.body,
      });
      // Abrir marca como lida no Canvas.
      if (data.conversation.workflow_state === 'read') notifyMessaging({ type: 'read', conversationId: data.conversation.id });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    setOpener(Boolean(window.opener));
    load();
  }, [load]);

  useEffect(() => {
    const draft = takeMessageDraft(conversationId);
    if (draft === null) return;
    setText(draft);
    notifyMessaging({ type: 'draft-taken', conversationId: Number(conversationId) });
  }, [conversationId]);

  // Ação em lote na janela principal que inclui esta conversa.
  useEffect(
    () =>
      subscribeMessaging(({ type, action, ids }) => {
        if (type !== 'bulk' || !ids?.some((id) => String(id) === String(conversationId))) return;
        const workflowState = action === 'archive' ? 'archived' : action;
        setConversation((prev) => (prev ? { ...prev, workflow_state: workflowState } : prev));
      }),
    [conversationId],
  );

  useEffect(() => {
    if (conversation) document.title = `${conversation.subject || '(sem assunto)'} — Vértice`;
  }, [conversation]);

  async function update(body, fallbackMessage) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/canvas/conversations/${conversationId}`, {
        method: 'PUT',
        ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      });
      if (!response.ok) throw new Error(fallbackMessage);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStar() {
    const starred = !conversation.starred;
    if (!(await update({ starred }, 'Falha ao favoritar a mensagem.'))) return;
    setConversation((prev) => ({ ...prev, starred }));
    notifyMessaging({ type: 'starred', conversationId: conversation.id, starred });
  }

  async function handleArchive() {
    const previous = conversation.workflow_state;
    if (!(await update(null, 'Falha ao arquivar a mensagem.'))) return;
    rememberReadState(conversation.id, previous, currentUserId);
    setConversation((prev) => ({ ...prev, workflow_state: 'archived' }));
    notifyMessaging({ type: 'archived', conversationId: conversation.id, courseId });
  }

  async function handleUnarchive() {
    const workflowState = recallReadState(conversation.id, currentUserId);
    if (!(await update({ archived: false, workflowState }, 'Falha ao desarquivar a mensagem.'))) return;
    forgetReadState(conversation.id, currentUserId);
    setConversation((prev) => ({ ...prev, workflow_state: workflowState }));
    notifyMessaging({ type: 'unarchived', conversationId: conversation.id, courseId });
  }

  function handleSent() {
    setText('');
    notifyMessaging({ type: 'replied', conversationId: conversation.id, courseId });
    load();
  }

  if (rolesLoaded && !canView) {
    return (
      <main className="message-window">
        <p className="lede">Seu papel atual no Canvas não possui acesso às Mensagens.</p>
      </main>
    );
  }

  const archived = conversation?.workflow_state === 'archived';
  const participants = conversation?.participants || [];

  return (
    <main className="message-window">
      <header className="message-window-header">
        <div className="message-window-title-row">
          <h1>{conversation ? conversation.subject || '(sem assunto)' : 'Mensagem'}</h1>
          <ColorModeSelector compact />
        </div>
        {participants.length > 0 && (
          <p className="message-window-participants">{participants.map((p) => p.name).join(', ')}</p>
        )}
        <div className="message-window-actions">
          {conversation && (
            <>
              <button
                type="button"
                className={`fav-toggle-btn${conversation.starred ? ' is-favorite' : ''}`}
                disabled={busy}
                onClick={handleToggleStar}
                title={conversation.starred ? 'Remover dos favoritos' : 'Favoritar mensagem'}
                aria-label={conversation.starred ? 'Remover dos favoritos' : 'Favoritar mensagem'}
                aria-pressed={Boolean(conversation.starred)}
              >
                <Star size={16} strokeWidth={1.8} fill={conversation.starred ? 'currentColor' : 'none'} />
              </button>
              {canSend && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={archived ? handleUnarchive : handleArchive}
                >
                  {archived ? <ArchiveRestore size={15} strokeWidth={1.8} /> : <Archive size={15} strokeWidth={1.8} />}
                  {archived ? 'Desarquivar' : 'Arquivar'}
                </button>
              )}
              <a
                href={conversationUrl(baseUrl, conversation)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={15} strokeWidth={1.8} />
                Abrir no Canvas
              </a>
            </>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={15} strokeWidth={1.8} />
            {loading ? 'Atualizando…' : 'Recarregar'}
          </button>
          {opener && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.close()}>
              <X size={15} strokeWidth={1.8} />
              Fechar
            </button>
          )}
        </div>
      </header>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      <div className="thread-panel message-window-thread">
        {conversation ? (
          <ThreadList messages={conversation.messages} participants={participants} currentUserId={currentUserId} />
        ) : (
          loading && <p className="lede">Carregando conversa…</p>
        )}
      </div>

      {conversation && canSend && (
        <div className="message-window-reply">
          <ReplyComposer
            conversation={conversation}
            currentUserId={currentUserId}
            text={text}
            onTextChange={setText}
            onSent={handleSent}
            integrations={integrations}
            role={role}
            canSuggestReply={canSuggestReply}
            canUseMessageAI={canUseMessageAI}
            rows={5}
          />
        </div>
      )}
    </main>
  );
}
