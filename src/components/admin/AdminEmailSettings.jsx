'use client';

import { useEffect, useState } from 'react';
import AdminDialog from './AdminDialog';
import { adminFetch } from './adminFetch';
import { DEFAULT_PORTS, SMTP_DEFAULTS } from '@/lib/admin/smtpConfig';
import { formatDateTime } from '@/lib/admin/rules';
import { useUnsavedChangesGuard } from '@/lib/useUnsavedChangesGuard';

const URL = '/api/admin/settings/email';

const LABELS = {
  host: 'Servidor',
  port: 'Porta',
  security: 'Segurança',
  user: 'Usuário',
  from_name: 'Nome do remetente',
  from_email: 'E-mail do remetente',
  reply_to: 'Responder para',
};
const SECURITY_LABEL = { starttls: 'STARTTLS', tls: 'SSL/TLS direto' };

const toForm = (saved) => ({
  ...Object.fromEntries(Object.keys(LABELS).map((k) => [k, saved[k] ?? SMTP_DEFAULTS[k]])),
  password: '',
});
const show = (key, value) => (key === 'security' ? SECURITY_LABEL[value] : String(value || '—'));

function statusBadge(saved) {
  if (!saved.configured) return ['Não configurado', ''];
  if (!saved.last_test_at) return ['Configurado, não testado', ''];
  return saved.last_test_ok
    ? [`Teste concluído em ${formatDateTime(saved.last_test_at)}`, 'admin-badge-ativo']
    : ['Falha no último teste', 'admin-badge-bloqueado'];
}

export default function AdminEmailSettings() {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null); // { type, text }
  const [dialog, setDialog] = useState(null); // 'save' | 'removePassword'
  const [busy, setBusy] = useState(false);

  function load() {
    return adminFetch(URL).then((data) => {
      setSaved(data);
      setForm(toForm(data));
    });
  }

  useEffect(() => {
    load().catch((err) => setMessage({ type: 'error', text: err.message }));
  }, []);

  const changes =
    saved && form ? Object.keys(LABELS).filter((k) => String(form[k]) !== String(toForm(saved)[k])) : [];
  // Sem configuração salva, os padrões já contam como algo a salvar.
  const dirty = Boolean(form) && (changes.length > 0 || form.password !== '');
  useUnsavedChangesGuard(dirty);

  function update(key, value) {
    setErrors({});
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      // Trocar a segurança ajusta a porta, se ela era a padrão.
      if (key === 'security' && Object.values(DEFAULT_PORTS).includes(Number(prev.port))) {
        next.port = DEFAULT_PORTS[value];
      }
      return next;
    });
  }

  async function run(request, successText) {
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const data = await request();
      setMessage({ type: 'success', text: successText(data) });
      return true;
    } catch (err) {
      if (err.field) setErrors({ [err.field]: err.message });
      setMessage({ type: 'error', text: err.message });
      return false;
    } finally {
      setBusy(false);
      setDialog(null);
    }
  }

  const save = () =>
    run(
      async () => {
        const data = await adminFetch(URL, { method: 'PUT', body: { ...form, confirmed: true } });
        setSaved(data);
        setForm(toForm(data));
      },
      () => 'Configuração salva.',
    );

  const removePassword = () =>
    run(
      async () => {
        const data = await adminFetch(URL, { method: 'PUT', body: { clearPassword: true, confirmed: true } });
        setSaved(data);
        setForm(toForm(data));
      },
      () => 'Senha removida.',
    );

  async function test() {
    await run(
      () => adminFetch(`${URL}/test`, { method: 'POST' }),
      (data) => `E-mail de teste enviado para ${data.sentTo}.`,
    );
    load().catch(() => {});
  }

  if (!form) {
    return message ? (
      <p className="alert alert-error" role="alert">
        {message.text}
      </p>
    ) : (
      <p className="lede">Carregando…</p>
    );
  }

  const [badge, badgeClass] = statusBadge(saved);
  const field = (key, props) => (
    <label className="admin-field">
      <span>{LABELS[key]}</span>
      <input
        value={form[key]}
        onChange={(e) => update(key, e.target.value)}
        aria-invalid={Boolean(errors[key])}
        {...props}
      />
      {errors[key] && <span className="admin-field-error">{errors[key]}</span>}
    </label>
  );

  return (
    <section aria-labelledby="admin-smtp-title">
      <div className="admin-section-header">
        <h2 id="admin-smtp-title">E-mail (SMTP)</h2>
        <span className={`badge ${badgeClass}`}>{badge}</span>
      </div>
      <p className="tab-folder-description">Configuração única, usada por todas as mensagens do sistema.</p>

      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (dirty) setDialog('save');
        }}
        noValidate
      >
        {field('host', { placeholder: 'smtp.gmail.com' })}
        {field('port', { type: 'number', min: 1, max: 65535 })}
        <label className="admin-field">
          <span>{LABELS.security}</span>
          <select value={form.security} onChange={(e) => update('security', e.target.value)}>
            <option value="starttls">STARTTLS (587)</option>
            <option value="tls">SSL/TLS direto (465)</option>
          </select>
        </label>
        {field('user', { maxLength: 200, autoComplete: 'off' })}
        <label className="admin-field">
          <span>Senha</span>
          <input
            type="password"
            value={form.password}
            maxLength={400}
            autoComplete="new-password"
            placeholder={saved.hasPassword ? 'Salva: digite para substituir' : ''}
            onChange={(e) => update('password', e.target.value)}
          />
          {errors.password && <span className="admin-field-error">{errors.password}</span>}
        </label>
        {field('from_name', { maxLength: 100 })}
        {field('from_email', { type: 'email', placeholder: 'Se vazio, usa o usuário' })}
        {field('reply_to', { type: 'email', placeholder: 'Opcional' })}

        <div className="admin-form-actions">
          <button type="submit" className="btn btn-primary" disabled={!dirty || busy}>
            Salvar
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={dirty || busy || !saved.configured}
            onClick={test}
          >
            {busy ? 'Aguarde…' : 'Enviar e-mail de teste'}
          </button>
          {saved.hasPassword && (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setDialog('removePassword')}>
              Remover senha
            </button>
          )}
        </div>
      </form>

      {message && (
        <p className={`alert alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}

      {dialog && (
        <AdminDialog
          title={dialog === 'save' ? 'Salvar configuração' : 'Remover senha'}
          busy={busy}
          onClose={() => setDialog(null)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setDialog(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={dialog === 'save' ? save : removePassword}
              >
                {busy ? 'Aplicando…' : 'Confirmar'}
              </button>
            </>
          }
        >
          {dialog === 'save' ? (
            <dl className="admin-diff">
              {changes.map((key) => (
                <div key={key}>
                  <dt>{LABELS[key]}</dt>
                  <dd>
                    {show(key, toForm(saved)[key])} → {show(key, form[key])}
                  </dd>
                </div>
              ))}
              {form.password && (
                <div>
                  <dt>Senha</dt>
                  <dd>alterada</dd>
                </div>
              )}
            </dl>
          ) : (
            <p>A senha salva será apagada. Os demais campos são mantidos.</p>
          )}
        </AdminDialog>
      )}
    </section>
  );
}
