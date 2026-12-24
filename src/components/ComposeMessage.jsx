'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useCourseAssignmentsQuery, useCourseQuery, useCourseRecipientsQuery } from '@/lib/query/canvasQueries';
import { applyTemplateVariables } from '@/lib/messageInsights';
import { useMessageDraft } from '@/lib/useMessageDraft';
import MessageTemplatePicker from './MessageTemplatePicker';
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
  // Rascunho por curso e visão; com assunto pré-preenchido (atalho "Mensagem"
  // de uma atividade) o assunto pedido vence o do rascunho.
  const draft = useMessageDraft(open ? `compose:${courseId}:${studentView ? 'student' : 'teacher'}` : null, {
    initialSubject,
  });
  const { subject, body, setSubject, setBody } = draft;
  // Envio do professor: todos os alunos, quem não entregou ou nota abaixo de um valor.
  const [audienceKind, setAudienceKind] = useState('all');
  const [audienceAssignmentId, setAudienceAssignmentId] = useState('');
  const [audienceMinScore, setAudienceMinScore] = useState('');
  const assignmentsQuery = useCourseAssignmentsQuery(courseId, { enabled: open && !studentView && audienceKind !== 'all' });
  const { course } = useCourseQuery(open ? courseId : null);
  const audienceAssignment = (assignmentsQuery.data ?? []).find((a) => String(a.id) === audienceAssignmentId) ?? null;
  const templateVars = {
    curso: course?.name,
    atividade: audienceAssignment?.name,
    prazo: audienceAssignment?.due_at
      ? new Date(audienceAssignment.due_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
      : undefined,
  };
  const audienceReady =
    studentView ||
    audienceKind === 'all' ||
    (audienceAssignmentId && (audienceKind === 'missing' || audienceMinScore.trim() !== ''));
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
  const defaultIntegrationId = integrations.find((i) => i.isDefault)?.id || integrations[0]?.id || '';
  const [integrationId, setIntegrationId] = useState(defaultIntegrationId);
  const activeIntegrationId = integrations.some((i) => i.id === integrationId) ? integrationId : defaultIntegrationId;
  const [improving, setImproving] = useState(false);
  const [improveError, setImproveError] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [result, setResult] = useState(null); // { recipientCount, failedBatches } | null

  async function handleImprove() {
    if (!body.trim() || !activeIntegrationId) return;
    setImproving(true);
    setImproveError(null);
    try {
      const custom = await getCustomPrompt('improveMessage');
      const response = await fetch(`/api/ai/integrations/${activeIntegrationId}/improve-message`, {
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
    if (!audienceReady) return;
    const audienceText =
      audienceKind === 'missing'
        ? `os alunos ativos que não entregaram "${audienceAssignment?.name ?? 'a atividade'}"`
        : audienceKind === 'below'
          ? `os alunos ativos com nota abaixo de ${audienceMinScore} em "${audienceAssignment?.name ?? 'a atividade'}"`
          : 'todos os alunos ativos deste curso';
    if (
      !studentView &&
      !window.confirm(`Enviar esta mensagem para ${audienceText}? Cada aluno recebe uma cópia individual e privada.`)
    ) {
      return;
    }
    // {curso}, {atividade} e {prazo} aqui; {aluno} o servidor troca por destinatário.
    const finalSubject = applyTemplateVariables(subject, templateVars);
    const finalBody = applyTemplateVariables(body, templateVars);
    const audience =
      studentView || audienceKind === 'all'
        ? undefined
        : {
            kind: audienceKind,
            assignmentId: audienceAssignmentId,
            ...(audienceKind === 'below' ? { minScore: Number(audienceMinScore.replace(',', '.')) } : {}),
          };

    setSending(true);
    setSendError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/canvas/courses/${courseId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          studentView
            ? { subject: finalSubject, body: finalBody, recipients: selected }
            : { subject: finalSubject, body: finalBody, audience },
        ),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Falha ao enviar a mensagem.');
      setResult({
        recipientCount: data.recipientCount,
        failedBatches: data.failedBatches ?? 0,
        failedRecipients: data.failedRecipients ?? 0,
      });
      invalidateAfterMessaging(courseId);
      setSubject('');
      setBody('');
      draft.discard();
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
        <>
          <label className="compose-message-field">
            <span>Para</span>
            <select value={audienceKind} onChange={(e) => setAudienceKind(e.target.value)} aria-label="Destinatários">
              <option value="all">Todos os alunos ativos</option>
              <option value="missing">Quem não entregou uma atividade</option>
              <option value="below">Nota abaixo de um valor numa atividade</option>
            </select>
          </label>
          {audienceKind !== 'all' && (
            <div className="compose-audience-row">
              <label className="compose-message-field">
                <span>Atividade</span>
                <select
                  value={audienceAssignmentId}
                  onChange={(e) => setAudienceAssignmentId(e.target.value)}
                  aria-label="Atividade do recorte"
                >
                  <option value="">{assignmentsQuery.isPending ? 'Carregando atividades…' : 'Escolha a atividade…'}</option>
                  {(assignmentsQuery.data ?? []).map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              {audienceKind === 'below' && (
                <label className="compose-message-field">
                  <span>Nota abaixo de</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={audienceMinScore}
                    onChange={(e) => setAudienceMinScore(e.target.value)}
                    placeholder={audienceAssignment?.points_possible ? `de ${audienceAssignment.points_possible}` : 'pontos'}
                  />
                </label>
              )}
            </div>
          )}
          {assignmentsQuery.error && (
            <p className="alert alert-error" role="alert">
              {assignmentsQuery.error.message}
            </p>
          )}
          <p className="lede">
            Cada aluno recebe uma cópia individual e privada.
            {audienceKind !== 'all' && ' A lista de quem recebe é montada no envio, pelas entregas no Canvas.'}
          </p>
        </>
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
      {draft.restored && (subject || body) && (
        <p className="compose-draft-note">
          Rascunho restaurado.{' '}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setSubject(initialSubject);
              setBody('');
              draft.discard({ subject: initialSubject, body: '' });
            }}
          >
            Descartar
          </button>
        </p>
      )}

      <MessageTemplatePicker text={body} onChange={setBody} vars={templateVars} />

      {!canUseMessageAI ? null : integrations.length === 0 ? (
        <p className="lede">
          Configure uma integração de IA em <Link href="/perfil">seu perfil</Link> para melhorar a mensagem com IA.
        </p>
      ) : (
        <div className="compose-message-actions">
          {integrations.length > 1 && (
            <select
              aria-label="Integração de IA"
              value={activeIntegrationId}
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
          disabled={sending || !body.trim() || (studentView && selected.length === 0) || !audienceReady}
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
          {result.failedRecipients > 0 &&
            (result.failedRecipients === 1
              ? ' 1 destinatário não recebeu — tente reenviar.'
              : ` ${result.failedRecipients} destinatários não receberam — tente reenviar.`)}
        </p>
      )}
    </>
  );

  return embedded ? content : <div className="compose-message">{content}</div>;
}
