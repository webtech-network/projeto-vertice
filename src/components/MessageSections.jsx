'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import MessageList from './MessageList';
import { useArchivedMessagesQuery } from '@/lib/query/canvasQueries';

// "Mensagens favoritadas" (acima da lista principal, fechada) e "Mensagens
// arquivadas" (abaixo), na tela Mensagens e na aba Mensagens do curso — iguais para todos os papéis
// (professor, aluno, tutor…). Favoritas = conversas com a estrela (`starred`
// do Canvas) dentre as já carregadas; arquivadas = `scope=archived` do Canvas,
// buscadas só quando a seção é aberta. `courseId` restringe as arquivadas ao curso.
function Section({ title, count, expanded, onToggle, children }) {
  return (
    <section className="message-group">
      <div className="message-group-header">
        <button type="button" className="message-group-toggle" onClick={onToggle} aria-expanded={expanded}>
          <span className={`group-chevron${expanded ? ' expanded' : ''}`} aria-hidden="true">
            <ChevronRight size={16} strokeWidth={2} />
          </span>
          <span className="group-title">{title}</span>
        </button>
        {count != null && (
          <span className={`pending-badge message-group-badge${count ? ' has-pending' : ''}`}>{count}</span>
        )}
      </div>
      {expanded && <div className="message-group-body">{children}</div>}
    </section>
  );
}

export function MessageFavorites({ conversations, listProps, focusConversationId = null }) {
  const favorites = useMemo(() => {
    const seen = new Set();
    return conversations.filter((c) => c.starred && !seen.has(c.id) && seen.add(c.id));
  }, [conversations]);

  const hasFocused = focusConversationId != null && favorites.some((c) => String(c.id) === String(focusConversationId));
  const [open, setOpen] = useState(hasFocused);
  // A conversa pedida pode chegar depois do 1º render (inbox ainda
  // carregando): abre a seção quando ela aparecer entre as favoritas.
  useEffect(() => {
    if (hasFocused) setOpen(true);
  }, [hasFocused]);

  return (
    <Section title="Mensagens favoritadas" count={favorites.length} expanded={open} onToggle={() => setOpen((v) => !v)}>
      {favorites.length === 0 ? (
        <p className="message-empty-hint">
          Nenhuma mensagem favoritada.
          <br />
          Use a estrela ao lado de uma mensagem para favoritá-la.
        </p>
      ) : (
        <MessageList {...listProps} conversations={favorites} focusConversationId={hasFocused ? focusConversationId : null} />
      )}
    </Section>
  );
}

export function MessageArchived({ courseId = null, listProps }) {
  const [archivedOpen, setArchivedOpen] = useState(false);
  const archivedQuery = useArchivedMessagesQuery(courseId, { enabled: archivedOpen });
  const archived = archivedQuery.data?.conversations ?? [];

  return (
      <Section
        title="Mensagens arquivadas"
        count={archivedOpen && archivedQuery.data ? archived.length : null}
        expanded={archivedOpen}
        onToggle={() => setArchivedOpen((v) => !v)}
      >
        {archivedQuery.isPending ? (
          <p className="message-empty-hint">Carregando mensagens arquivadas…</p>
        ) : archivedQuery.error ? (
          <p className="alert alert-error" role="alert">
            {archivedQuery.error.message}
          </p>
        ) : (
          <>
            {archivedQuery.data?.truncated && (
              <p className="alert alert-warning" role="status">
                Mostrando apenas as 300 arquivadas mais recentes; as mais antigas estão no Canvas.
              </p>
            )}
            <MessageList {...listProps} conversations={archived} archived focusLatest={false} />
          </>
        )}
      </Section>
  );
}
