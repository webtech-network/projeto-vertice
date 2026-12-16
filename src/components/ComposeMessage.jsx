'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useCourseRecipientsQuery } from '@/lib/query/canvasQueries';
import { getCustomPrompt } from '@/lib/customPrompts';
import { invalidateAfterMessaging } from '@/lib/query/invalidation';
import { useRole } from './ViewRoleProvider';

// Unlike MessageList's "Sugerir resposta com IA" (which opens a Modal with a
// brand-new piece of text for a different box), this improves the
// professor's own in-progress draft — so the AI result replaces the
// textarea content in place instead of surfacing in a separate dialog.
//
// Visão de aluno (`studentView`): em vez do envio em massa aos alunos, escolhe
// vários destinatários (professores e/ou colegas) que o Canvas permite a este
// usuário. `initialSubject`/`initialRecipients` pré-preenchem a partir da ação
// "Mensagem" das atividades — nada é enviado sem o clique em "Enviar".
export default function ComposeMessage({
  courseId,
  integrations = [],
  studentView = false,
  initialSubject = '',
  initialRecipients = [],
  initialOpen = false,
  embedded = false,
  onCancel,
}) {
  const { role, can, rolesFeatureEnabled } = useRole(courseId);
  const canUseMessageAI = !rolesFeatureEnabled || can('useMessageAI');
  const [open, setOpen] = useState(initialOpen);
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState('');
  const [selected, setSelected] = useState(() => initialRecipients.map(String));
  const [recipientSearch, setRecipientSearch] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false); // lista só aparece com o foco na busca
  const recipientsQuery = useCourseRecipientsQuery(courseId, { enabled: studentView && open });
  const people = useMemo(() => {
    const data = recipientsQuery.data;
    if (!data) return [];
    return [
      ...data.teachers.map((u) => ({ ...u, id: String(u.id), group: 'Professores' })),
      ...data.students.map((u) => ({ ...u, id: String(u.id), group: 'Colegas' })),
    ];
  }, [recipientsQuery.data]);
  const nameById = useMemo(() => new Map(people.map((u) => [u.id, u.name])), [people]);
  const searchTerm = recipientSearch.trim().toLowerCase();
  const available = people.filter((u) => !selected.includes(u.id) && (!searchTerm || u.name.toLowerCase().includes(searchTerm)));
  const [integrationId, setIntegrationId] = useState(
    integrations.find((i) => i.isDefault)?.id || integrations[0]?.id || '',
  );
  const [improving, setImproving] = useState(false);
  const [improveError, setImproveError] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [result, setResult] = useState(null); // { recipientCount, failedBatches } | null

  async function handleImprove() {
    if (!body.trim()) return;
    setImproving(true);
    setImproveError(null);
    try {
      const custom = await getCustomPrompt('improveMessage');
      const response = await fetch(`/api/ai/integrations/${integrationId}/improve-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: body,
          customPromptText: custom?.text,
          customPromptMode: custom?.mode,
          roleContext: role,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao melhorar a mensagem.');
      setBody(data.improved);
    } catch (err) {
      setImproveError(err.message);
    } finally {
      setImproving(false);
    }
  }

  async function handleSend() {
    if (!body.trim()) return;
    if (studentView && selected.length === 0) return;
    if (
      !studentView &&
      !window.confirm(
        'Enviar esta mensagem para todos os alunos ativos deste curso? Cada aluno recebe uma cópia individual e privada.',
      )
    ) {
      return;
    }

    setSending(true);
    setSendError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/canvas/courses/${courseId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(studentView ? { subject, body, recipients: selected } : { subject, body }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao enviar a mensagem.');
      setResult({ recipientCount: data.recipientCount, failedBatches: data.failedBatches });
      invalidateAfterMessaging(courseId);
      setSubject('');
      setBody('');
      setSelected([]);
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <div className="compose-message-toggle">
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          Nova mensagem
        </button>
      </div>
    );
  }

  const content = (
    <>
      {!embedded && (
        <div className="compose-message-header">
          <h2>Nova mensagem</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => (onCancel ? onCancel() : setOpen(false))}>
            Cancelar
          </button>
        </div>
      )}

      {studentView ? (
        <div
          className="compose-message-field"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setPickerOpen(false);
          }}
        >
          <span>Para</span>
          {selected.length > 0 && (
            <ul className="compose-recipient-chips">
              {selected.map((id) => (
                <li key={id} className="compose-recipient-chip">
                  {nameById.get(id) ?? `Usuário ${id}`}
                  <button
                    type="button"
                    aria-label={`Remover ${nameById.get(id) ?? id}`}
                    onClick={() => setSelected((prev) => prev.filter((x) => x !== id))}
                  >
                    <X size={12} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            type="search"
            role="combobox"
            aria-expanded={pickerOpen}
            aria-autocomplete="list"
            value={recipientSearch}
            onChange={(e) => setRecipientSearch(e.target.value)}
            onFocus={() => setPickerOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setPickerOpen(false);
                e.currentTarget.blur();
              } else if (e.key === 'Enter' && pickerOpen && available.length > 0) {
                e.preventDefault();
                setSelected((prev) => [...prev, available[0].id]);
                setRecipientSearch('');
              }
            }}
            placeholder="Buscar professor ou colega…"
            aria-label="Buscar destinatário"
          />
          {!pickerOpen ? null : recipientsQuery.isPending ? (
            <p className="lede">Carregando destinatários…</p>
          ) : recipientsQuery.error ? (
            <p className="alert alert-error" role="alert">
              {recipientsQuery.error.message}
            </p>
          ) : (
            <ul className="compose-recipient-list" role="listbox" aria-label="Destinatários disponíveis">
              {available.length === 0 && <li className="lede">Nenhum destinatário disponível.</li>}
              {available.map((u, i) => (
                <li key={u.id} role="option" aria-selected={false}>
                  {(i === 0 || available[i - 1].group !== u.group) && (
                    <span className="compose-recipient-group">{u.group}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelected((prev) => [...prev, u.id]);
                      setRecipientSearch('');
                    }}
                  >
                    {u.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="lede">Envia uma cópia individual e privada desta mensagem para cada aluno ativo do curso.</p>
      )}

      <label className="compose-message-field">
        <span>Assunto (opcional)</span>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Assunto da mensagem"
        />
      </label>

      <label className="compose-message-field">
        <span>Mensagem</span>
        <textarea
          rows={6}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={studentView ? 'Escreva a mensagem…' : 'Escreva a mensagem para os alunos…'}
        />
      </label>

      {!canUseMessageAI ? null : integrations.length === 0 ? (
        <p className="lede">
          Configure uma integração de IA em <Link href="/perfil">seu perfil</Link> para melhorar a mensagem com IA.
        </p>
      ) : (
        <div className="compose-message-actions">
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
            disabled={improving || !body.trim()}
            onClick={handleImprove}
          >
            {improving ? 'Melhorando…' : 'Melhorar com IA'}
          </button>
        </div>
      )}

      {improveError && (
        <p className="alert alert-error" role="alert">
          {improveError}
        </p>
      )}

      <div className="compose-message-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={sending || !body.trim() || (studentView && selected.length === 0)}
          onClick={handleSend}
        >
          {sending ? 'Enviando…' : studentView ? 'Enviar' : 'Enviar aos alunos'}
        </button>
      </div>

      {sendError && (
        <p className="alert alert-error" role="alert">
          {sendError}
        </p>
      )}

      {result && (
        <p className="alert alert-success" role="status">
          Mensagem enviada para {result.recipientCount} {studentView ? 'destinatário' : 'aluno'}
          {result.recipientCount === 1 ? '' : 's'}.
          {result.failedBatches > 0 && ' Alguns lotes falharam — tente reenviar se necessário.'}
        </p>
      )}
    </>
  );

  return embedded ? content : <div className="compose-message">{content}</div>;
}
