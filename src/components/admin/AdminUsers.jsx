'use client';

import { useEffect, useMemo, useState } from 'react';
import AdminDialog from './AdminDialog';
import SortIcon from '../SortIcon';
import { adminFetch } from './adminFetch';
import { formatDateTime } from '@/lib/admin/rules';

const ROLE_LABEL = { admin: 'Administrador', user: 'Usuário' };
const STATUS_LABEL = { ativo: 'Ativo', bloqueado: 'Bloqueado' };

const COLUMNS = [
  { key: 'email', label: 'E-mail e nome', value: (u) => (u.email ?? '').toLowerCase() },
  { key: 'role', label: 'Perfil', value: (u) => ROLE_LABEL[u.role] },
  { key: 'status', label: 'Situação', value: (u) => STATUS_LABEL[u.status] },
  { key: 'createdAt', label: 'Criado em', value: (u) => u.createdAt ?? '' },
  { key: 'lastLoginAt', label: 'Último acesso', value: (u) => u.lastLoginAt ?? '' },
  { key: 'sessions', label: 'Sessões', value: (u) => u.sessions },
];

/** O que cada ação envia e o que a confirmação informa. */
function describeAction(kind, user) {
  const who = user.email ?? user.name ?? 'esta conta';
  switch (kind) {
    case 'block':
      return {
        title: 'Bloquear conta',
        text: `${who} sai do aplicativo na hora. Os dados são mantidos.`,
        before: 'Ativo',
        after: 'Bloqueado',
        body: { action: 'setStatus', status: 'bloqueado' },
      };
    case 'unblock':
      return {
        title: 'Desbloquear conta',
        text: `${who} poderá entrar novamente.`,
        before: 'Bloqueado',
        after: 'Ativo',
        body: { action: 'setStatus', status: 'ativo' },
      };
    case 'promote':
      return {
        title: 'Tornar administrador',
        text: `${who} passará a ver e gerenciar esta seção.`,
        before: 'Usuário',
        after: 'Administrador',
        body: { action: 'setRole', role: 'admin' },
      };
    case 'demote':
      return {
        title: 'Remover administrador',
        text: `${who} deixará de ver esta seção.`,
        before: 'Administrador',
        after: 'Usuário',
        body: { action: 'setRole', role: 'user' },
      };
    default:
      return {
        title: 'Encerrar sessões',
        text: `${who} precisará entrar de novo. A situação da conta não muda.`,
        before: `${user.sessions} sessão(ões) aberta(s)`,
        after: 'nenhuma sessão aberta',
        body: { action: 'endSessions' },
      };
  }
}

export default function AdminUsers({ adminId, active }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState({ key: 'email', direction: 1 });
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!active) return;
    adminFetch('/api/admin/users')
      .then((data) => {
        setUsers(data.users);
        setError(null);
      })
      .catch((err) => setError(err.message));
  }, [active]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    const { value } = COLUMNS.find((c) => c.key === sort.key);
    return (users ?? [])
      .filter((u) => status === 'all' || u.status === status)
      .filter((u) => !term || `${u.email ?? ''} ${u.name ?? ''}`.toLowerCase().includes(term))
      .sort((a, b) => {
        const x = value(a);
        const y = value(b);
        return (x > y ? 1 : x < y ? -1 : 0) * sort.direction;
      });
  }, [users, query, status, sort]);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const data = await adminFetch('/api/admin/users', {
        method: 'POST',
        body: { ...pending.body, userId: pending.userId, confirmed: true },
      });
      setUsers(data.users);
      setNotice(`${pending.title}: concluído.`);
    } catch (err) {
      // Encerrar as próprias sessões derruba também esta tela.
      if (pending.userId === adminId && pending.body.action === 'endSessions') window.location.assign('/login');
      setError(err.message);
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  const ask = (kind, user) => setPending({ ...describeAction(kind, user), userId: user.id });
  const blocked = (users ?? []).filter((u) => u.status === 'bloqueado').length;

  return (
    <>
      <div className="admin-toolbar">
        <label>
          Buscar
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome ou e-mail" />
        </label>
        <label>
          Situação
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Todas</option>
            <option value="ativo">Ativas</option>
            <option value="bloqueado">Bloqueadas</option>
          </select>
        </label>
        {users && (
          <p className="admin-total">
            {users.length} {users.length === 1 ? 'conta' : 'contas'}, {blocked}{' '}
            {blocked === 1 ? 'bloqueada' : 'bloqueadas'}
          </p>
        )}
      </div>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <p className="sr-only" role="status">
        {notice}
      </p>

      {!users ? (
        !error && <p className="lede">Carregando…</p>
      ) : (
        <div className="data-table-wrap" role="region" aria-label="Contas" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th
                    key={column.key}
                    aria-sort={
                      sort.key === column.key ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined
                    }
                  >
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() =>
                        setSort((prev) => ({
                          key: column.key,
                          direction: prev.key === column.key ? -prev.direction : 1,
                        }))
                      }
                    >
                      {column.label}
                      <SortIcon direction={sort.key === column.key ? (sort.direction === 1 ? 'asc' : 'desc') : null} />
                    </button>
                  </th>
                ))}
                <th className="admin-th">Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => {
                const self = user.id === adminId;
                return (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.email ?? '—'}</strong>
                      {self && ' (você)'}
                      <div className="card-meta">{user.name}</div>
                    </td>
                    <td>{ROLE_LABEL[user.role]}</td>
                    <td>
                      <span className={`badge admin-badge-${user.status}`}>{STATUS_LABEL[user.status]}</span>
                    </td>
                    <td>{formatDateTime(user.createdAt)}</td>
                    <td>{formatDateTime(user.lastLoginAt)}</td>
                    <td>{user.sessions}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={self}
                          title={self ? 'Você não pode bloquear a própria conta' : undefined}
                          onClick={() => ask(user.status === 'ativo' ? 'block' : 'unblock', user)}
                        >
                          {user.status === 'ativo' ? 'Bloquear' : 'Desbloquear'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={user.role === 'admin' && (self || user.isBootstrap)}
                          onClick={() => ask(user.role === 'admin' ? 'demote' : 'promote', user)}
                        >
                          {user.role === 'admin' ? 'Remover administrador' : 'Tornar administrador'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={user.sessions === 0}
                          onClick={() => ask('endSessions', user)}
                        >
                          Encerrar sessões
                        </button>
                      </div>
                      {user.isBootstrap && user.role === 'admin' && (
                        <div className="field-hint">
                          Conta de ADMIN_EMAIL: não pode ser rebaixada, pois seria promovida de novo no próximo acesso.
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1}>Nenhuma conta encontrada.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {pending && (
        <AdminDialog
          title={pending.title}
          busy={busy}
          onClose={() => setPending(null)}
          actions={
            <>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setPending(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={confirm}>
                {busy ? 'Aplicando…' : 'Confirmar'}
              </button>
            </>
          }
        >
          <p>{pending.text}</p>
          <dl className="admin-diff">
            <dt>Antes</dt>
            <dd>{pending.before}</dd>
            <dt>Depois</dt>
            <dd>{pending.after}</dd>
          </dl>
        </AdminDialog>
      )}
    </>
  );
}
