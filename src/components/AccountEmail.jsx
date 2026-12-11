'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabaseBrowserClient';

const RESULTS = {
  ok: ['alert-success', 'E-mail atualizado.'],
  em_uso: [
    'alert-warning',
    'Esse e-mail ou conta Google já pertence a outra conta do Vértice. Entre nela e conecte o Canvas em Plataformas associadas: o login pelo Canvas passará a abrir essa conta.',
  ],
  invalido: ['alert-warning', 'Link inválido ou vencido. Peça um novo.'],
  erro: ['alert-warning', 'Não foi possível atualizar o e-mail.'],
};

export default function AccountEmail({ email }) {
  const result = RESULTS[useSearchParams().get('email')];
  const [value, setValue] = useState('');
  const [message, setMessage] = useState(null);
  const [sending, setSending] = useState(false);

  async function send(event) {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      const response = await fetch('/api/account/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value }),
      });
      const data = await response.json();
      setMessage(
        response.ok
          ? ['alert-success', `Enviamos um link de confirmação para ${data.sentTo}.`]
          : ['alert-warning', data.error],
      );
    } catch {
      setMessage(['alert-warning', 'Não foi possível enviar. Tente novamente.']);
    } finally {
      setSending(false);
    }
  }

  async function useGoogle() {
    setMessage(null);
    const { error } = await createSupabaseBrowserClient().auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?link=google`,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) setMessage(['alert-warning', 'Não foi possível abrir o Google. Informe o e-mail manualmente.']);
  }

  const [kind, text] = message ?? result ?? [];

  return (
    <div className="preferences-section">
      <h3>E-mail</h3>
      <p className="tab-folder-description">
        {email ? <>E-mail atual: <strong>{email}</strong></> : 'Sua conta ainda não tem um e-mail válido.'}
      </p>
      {text && <p className={`alert ${kind}`} role="status">{text}</p>}
      <form onSubmit={send}>
        <input
          type="email"
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="novo@email.com"
          aria-label="Novo e-mail"
        />{' '}
        <button type="submit" className="btn btn-secondary" disabled={sending}>
          {sending ? 'Enviando…' : 'Enviar confirmação'}
        </button>{' '}
        <button type="button" className="btn btn-secondary" onClick={useGoogle}>
          Usar e-mail do Google
        </button>
      </form>
    </div>
  );
}
