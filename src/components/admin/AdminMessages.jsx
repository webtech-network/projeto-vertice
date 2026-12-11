'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminDialog from './AdminDialog';
import BroadcastEditor from './BroadcastEditor';
import { adminFetch } from './adminFetch';
import { LIMITS, validateContent } from '@/lib/admin/broadcast/sanitize';
import { renderEmail } from '@/lib/admin/broadcast/template';
import { formatDateTime } from '@/lib/admin/rules';

const URL = '/api/admin/messages';
const EMPTY = { subject: '', body: '', audience: 'all', userIds: [] };
const SITUATION_CLASS = {
  Enviado: 'admin-badge-ativo',
  'Com falhas': 'admin-badge-bloqueado',
  Interrompido: 'admin-badge-bloqueado',
};

function Preview({ subject, bodyHtml, bodyText, appUrl }) {
  const { html } = renderEmail({ subject, bodyHtml, bodyText, appUrl });
  return <iframe className="admin-preview" sandbox="" srcDoc={html} title="Prévia do e-mail" />;
}

export default function AdminMessages({ adminId, active }) {
  const draftKey = `vertice:admin-draft:${adminId}`;
  const [view, setView] = useState(null);
  const [draft, setDraft] = useState(null);
  // Remonta o editor quando o conteúdo é trocado por fora.
  const [editorVersion, setEditorVersion] = useState(0);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState(null);
  const [errors, setErrors] = useState({});
  const [review, setReview] = useState(null);
  const [retry, setRetry] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      adminFetch(URL)
        .then(setView)
        .catch((err) => setMessage({ type: 'error', text: err.message })),
    [],
  );

  useEffect(() => {
    if (active) load();
  }, [active, load]);

  useEffect(() => {
    let stored = null;
    try {
      stored = JSON.parse(window.localStorage.getItem(draftKey));
    } catch {
      // rascunho ilegível: começa vazio
    }
    setDraft({ ...EMPTY, ...stored });
  }, [draftKey]);

  useEffect(() => {
    if (draft) window.localStorage.setItem(draftKey, JSON.stringify(draft));
  }, [draft, draftKey]);

  const sending = view?.messages.some((m) => m.situation === 'Enviando');
  useEffect(() => {
    if (!sending) return undefined;
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [sending, load]);

  const selectable = useMemo(() => (view?.recipients ?? []).filter((r) => !r.disabledReason), [view]);

  if (!view || !draft) {
    return message ? (
      <p className="alert alert-error" role="alert">
        {message.text}
      </p>
    ) : (
      <p className="lede">Carregando…</p>
    );
  }

  const set = (patch) => {
    setErrors({});
    setDraft((prev) => ({ ...prev, ...patch }));
  };
  const targets =
    draft.audience === 'all'
      ? selectable.filter((r) => !r.self)
      : selectable.filter((r) => draft.userIds.includes(r.id));
  const term = search.trim().toLowerCase();
  const listed = view.recipients.filter((r) => !term || `${r.email} ${r.name ?? ''}`.toLowerCase().includes(term));

  /** Valida no navegador com a mesma regra do servidor. */
  function check() {
    const result = validateContent(draft);
    if (!result.ok) {
      setErrors({ [result.field]: result.error });
      setMessage({ type: 'error', text: result.error });
      return null;
    }
    setMessage(null);
    return result;
  }

  async function post(body, successText) {
    setBusy(true);
    setMessage(null);
    try {
      const data = await adminFetch(URL, { method: 'POST', body });
      if (data.messages) setView(data);
      setMessage({ type: 'success', text: successText(data) });
      return true;
    } catch (err) {
      if (err.field) setErrors({ [err.field]: err.message });
      setMessage({ type: 'error', text: err.message });
      load();
      return false;
    } finally {
      setBusy(false);
    }
  }

  const sendTest = () => {
    if (!check()) return;
    post({ action: 'test', subject: draft.subject, body: draft.body }, (d) => `Teste enviado para ${d.testSentTo}.`);
  };

  const openReview = () => {
    const result = check();
    if (!result) return;
    if (!targets.length) {
      setMessage({ type: 'error', text: 'Selecione ao menos uma conta apta a receber.' });
      return;
    }
    setReview(result);
  };

  async function send() {
    const ok = await post(
      {
        action: 'send',
        subject: draft.subject,
        body: draft.body,
        audience: draft.audience,
        userIds: draft.audience === 'selected' ? targets.map((r) => r.id) : undefined,
        confirmed: true,
      },
      () => 'Envio iniciado.',
    );
    setReview(null);
    if (ok) {
      setDraft(EMPTY);
      setEditorVersion((v) => v + 1);
    }
  }

  function reuse(item) {
    const empty = !draft.subject && !draft.body;
    if (!empty && !window.confirm('Substituir o rascunho atual por esta mensagem?')) return;
    set({ subject: item.subject, body: item.bodyHtml });
    setEditorVersion((v) => v + 1);
    document.getElementById('admin-new-message')?.scrollIntoView({ behavior: 'smooth' });
  }

  const disabled = busy || !view.smtpReady;

  return (
    <>
      {!view.smtpReady && (
        <p className="alert alert-warning">
          O e-mail ainda não foi configurado. <a href="#configuracoes">Abra a aba Configurações</a> para liberar os
          envios.
        </p>
      )}

      <section aria-labelledby="admin-new-message">
        <h2 id="admin-new-message">Nova mensagem</h2>
        <p className="tab-folder-description">
          Para comunicados do serviço (manutenção, mudanças, novidades), não para publicidade.
          {view.from && ` Remetente: ${view.from}.`}
        </p>

        <label className="admin-field">
          <span>Assunto</span>
          <input
            value={draft.subject}
            maxLength={LIMITS.subject}
            aria-invalid={Boolean(errors.subject)}
            onChange={(e) => set({ subject: e.target.value })}
          />
          {errors.subject && <span className="admin-field-error">{errors.subject}</span>}
        </label>

        <div className="admin-field">
          <span>Mensagem</span>
          <BroadcastEditor key={editorVersion} initialContent={draft.body} onChange={(body) => set({ body })} />
          {errors.body && <span className="admin-field-error">{errors.body}</span>}
        </div>

        <fieldset className="admin-fieldset">
          <legend>Destinatários</legend>
          <label>
            <input type="radio" checked={draft.audience === 'all'} onChange={() => set({ audience: 'all' })} />
            Todas as contas ativas, menos a minha ({selectable.filter((r) => !r.self).length})
          </label>
          <label>
            <input
              type="radio"
              checked={draft.audience === 'selected'}
              onChange={() => set({ audience: 'selected' })}
            />
            Contas selecionadas ({draft.audience === 'selected' ? targets.length : 0})
          </label>
          {draft.audience === 'selected' && (
            <>
              <input
                type="search"
                value={search}
                aria-label="Buscar destinatário"
                placeholder="Buscar por nome ou e-mail"
                onChange={(e) => setSearch(e.target.value)}
              />
              <ul className="admin-recipients">
                {listed.map((r) => (
                  <li key={r.id}>
                    <label>
                      <input
                        type="checkbox"
                        disabled={Boolean(r.disabledReason)}
                        checked={!r.disabledReason && draft.userIds.includes(r.id)}
                        onChange={(e) =>
                          set({
                            userIds: e.target.checked
                              ? [...draft.userIds, r.id]
                              : draft.userIds.filter((id) => id !== r.id),
                          })
                        }
                      />
                      {r.email ?? r.name}
                      {r.self && ' (você)'}
                      {r.disabledReason && <span className="card-meta">{r.disabledReason}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </fieldset>

        <div className="admin-form-actions">
          <button type="button" className="btn btn-secondary" disabled={disabled} onClick={sendTest}>
            Enviar teste para mim
          </button>
          <button type="button" className="btn btn-primary" disabled={disabled || sending} onClick={openReview}>
            Revisar e enviar
          </button>
        </div>
        {message && (
          <p className={`alert alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
      </section>

      <section aria-labelledby="admin-sent">
        <h2 id="admin-sent">Mensagens enviadas</h2>
        <p className="sr-only" role="status">
          {sending ? 'Envio em andamento.' : ''}
        </p>
        {view.messages.length === 0 && <p className="lede">Nenhuma mensagem enviada.</p>}
        {view.messages.map((item) => (
          <details key={item.id} className="admin-history">
            <summary>
              <strong>{item.subject}</strong>
              <span className="card-meta">
                {formatDateTime(item.createdAt)} · {item.audience === 'all' ? 'Todas as contas' : 'Selecionadas'} ·{' '}
                {item.sent} de {item.total} enviados · {item.failed} falha(s) · {item.pending} pendente(s)
              </span>
              <span className={`badge ${SITUATION_CLASS[item.situation] ?? ''}`}>{item.situation}</span>
            </summary>
            <div className="admin-form-actions">
              {(item.situation === 'Com falhas' || item.situation === 'Interrompido') && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={disabled || sending}
                  onClick={() => setRetry(item)}
                >
                  Reenviar a quem não recebeu
                </button>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => reuse(item)}>
                Usar como base
              </button>
            </div>
            <Preview subject={item.subject} bodyHtml={item.bodyHtml} bodyText={item.bodyText} appUrl={view.appUrl} />
            <ul className="admin-recipients">
              {item.recipients.map((r) => (
                <li key={r.userId}>
                  {r.email}: {r.status}
                  {r.sentAt && ` em ${formatDateTime(r.sentAt)}`}
                  {r.error && ` (${r.error})`}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>

      {review && (
        <AdminDialog
          title="Revisar e enviar"
          wide
          busy={busy}
          onClose={() => setReview(null)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setReview(null)}>
                Voltar
              </button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={send}>
                {busy ? 'Enviando…' : `Enviar para ${targets.length} ${targets.length === 1 ? 'conta' : 'contas'}`}
              </button>
            </>
          }
        >
          <p>
            <strong>Assunto:</strong> {review.subject}
          </p>
          <Preview subject={review.subject} bodyHtml={review.html} bodyText={review.text} appUrl={view.appUrl} />
          <h3>Destinatários</h3>
          <ul className="admin-recipients">
            {targets.map((r) => (
              <li key={r.id}>{r.email}</li>
            ))}
          </ul>
          {review.removedImages > 0 && (
            <p className="alert alert-warning">{review.removedImages} imagem(ns) removida(s): endereço inválido.</p>
          )}
          {review.invalidLinks > 0 && (
            <p className="alert alert-warning">{review.invalidLinks} link(s) inválido(s) removido(s).</p>
          )}
          <p className="alert alert-info">Depois de enviado, o e-mail não pode ser desfeito.</p>
        </AdminDialog>
      )}

      {retry && (
        <AdminDialog
          title="Reenviar a quem não recebeu"
          busy={busy}
          onClose={() => setRetry(null)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setRetry(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={async () => {
                  await post({ action: 'retry', id: retry.id, confirmed: true }, () => 'Reenvio iniciado.');
                  setRetry(null);
                }}
              >
                Reenviar a {retry.total - retry.sent} conta(s)
              </button>
            </>
          }
        >
          <p>
            “{retry.subject}” será enviada só a quem falhou ou ficou pendente. Quem já recebeu não recebe de novo.
          </p>
          {retry.situation === 'Interrompido' && (
            <p className="alert alert-warning">A mensagem que estava em trânsito na interrupção pode chegar duas vezes.</p>
          )}
        </AdminDialog>
      )}
    </>
  );
}
