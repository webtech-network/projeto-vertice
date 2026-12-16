// Regras puras da Administração, usadas no servidor e na tela. As garantias de
// verdade estão nas RPCs de 19_administration.sql.

export const BLOCKED_MESSAGE = 'Este acesso está bloqueado. Fale com o administrador.';

const RPC_ERRORS = {
  forbidden: [403, 'Apenas administradores podem fazer isso.'],
  not_found: [400, 'Conta não encontrada.'],
  self: [400, 'Você não pode bloquear nem rebaixar a própria conta.'],
  last_admin: [400, 'É preciso restar ao menos um administrador ativo.'],
  bootstrap: [400, 'Esta é a conta de ADMIN_EMAIL: ela voltaria a ser administradora no próximo acesso.'],
  invalid_action: [400, 'Ação inválida.'],
  no_recipients: [400, 'Nenhuma conta apta a receber esta mensagem.'],
};

/** Traduz um erro 'ADMIN:<código>' das RPCs em { status, message }, ou null. */
export function mapRpcError(error) {
  const code = /ADMIN:(\w+)/.exec(error?.message ?? '')?.[1];
  const entry = code && RPC_ERRORS[code];
  return entry ? { status: entry[0], message: entry[1] } : null;
}

/** `Origin` igual ao host da requisição ou à origem pública do app (anti-CSRF). */
export function isAllowedOrigin(origin, host, appUrl) {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    if (host && url.host === host) return true;
    return Boolean(appUrl) && url.origin === new URL(appUrl).origin;
  } catch {
    return false;
  }
}

/** Traduz o corpo de POST /api/admin/users na ação da RPC, ou null. */
export function toUserAction({ action, status, role } = {}) {
  if (action === 'endSessions') return 'end_sessions';
  if (action === 'setStatus') return { bloqueado: 'block', ativo: 'unblock' }[status] ?? null;
  if (action === 'setRole') return { admin: 'promote', user: 'demote' }[role] ?? null;
  return null;
}

export const isUuid = (value) =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** E-mail que dá para enviar: formato válido e fora do domínio reservado `.invalid`. */
export function isDeliverableEmail(email) {
  return typeof email === 'string' && /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/.test(email) && !/\.invalid$/i.test(email);
}

export const redactEmails = (text) => String(text ?? '').replace(/[^\s<>()"':;,]+@[^\s<>()"':;,]+/g, '[e-mail]');

const DATE_TIME = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

/** dd/mm/aaaa hh:mm no fuso de São Paulo, ou "—". */
export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : DATE_TIME.format(date).replace(',', '');
}
