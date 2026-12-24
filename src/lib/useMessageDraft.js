import { useCallback, useEffect, useRef, useState } from 'react';
import { clearDraft, getDraft, saveDraft } from './messageLocalStores';

// Rascunho de mensagem salvo no navegador a cada digitação (specs/capabilities/
// messages-ai-assist.md). `key` identifica o contexto (curso, resposta a uma
// conversa, aluno); null desliga. Restaura uma vez, ao montar, se houver rascunho.
export function useMessageDraft(key, { initialSubject = '', initialBody = '' } = {}) {
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const [restored, setRestored] = useState(false);
  const keyRef = useRef(key);
  keyRef.current = key;
  const valuesRef = useRef({ subject, body });
  valuesRef.current = { subject, body };
  // Texto que estava na tela ao descartar/enviar: não volta a ser gravado.
  const discardedRef = useRef(null);

  useEffect(() => {
    discardedRef.current = null;
    const draft = getDraft(key);
    const usedSubject = Boolean(draft?.subject && !initialSubject);
    const usedBody = Boolean(draft?.body);
    setSubject(usedSubject ? draft.subject : initialSubject);
    setBody(usedBody ? draft.body : initialBody);
    setRestored(usedSubject || usedBody);
    // Só ao trocar de contexto: os iniciais vêm de quem abre o compose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback((next) => {
    if ('subject' in next) setSubject(next.subject);
    if ('body' in next) setBody(next.body);
  }, []);

  // Grava com um pequeno atraso para não escrever a cada tecla.
  useEffect(() => {
    if (!key) return undefined;
    const timer = setTimeout(() => {
      const discarded = discardedRef.current;
      if (discarded && discarded.subject === subject && discarded.body === body) return;
      discardedRef.current = null;
      saveDraft(key, { subject, body });
    }, 400);
    return () => {
      clearTimeout(timer);
    };
  }, [key, subject, body]);

  const discard = useCallback((nextValues) => {
    discardedRef.current = nextValues
      ? { subject: nextValues.subject ?? '', body: nextValues.body ?? '' }
      : valuesRef.current;
    clearDraft(keyRef.current);
    setRestored(false);
  }, []);

  return {
    subject,
    body,
    setSubject: (value) => update({ subject: value }),
    setBody: (value) => update({ body: value }),
    restored,
    discard,
  };
}
