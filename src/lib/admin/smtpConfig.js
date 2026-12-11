// Validação e estado da configuração SMTP (sem rede nem banco).
import { APP_NAME } from '../appName.js';

export const DEFAULT_PORTS = { starttls: 587, tls: 465 };

export const SMTP_DEFAULTS = {
  host: '',
  port: DEFAULT_PORTS.starttls,
  security: 'starttls',
  user: '',
  from_name: APP_NAME,
  from_email: '',
  reply_to: '',
};

// Mudar qualquer um destes invalida o último teste (a senha também).
const CONNECTION_FIELDS = ['host', 'port', 'security', 'user', 'from_email'];

const HOSTNAME = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const EMAIL = /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/;

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const fail = (field, error) => ({ ok: false, field, error });

/** @returns {{ok: true, value, password}|{ok: false, field, error}} */
export function validateSmtpInput(input = {}) {
  const value = {
    host: text(input.host),
    port: Number(input.port),
    security: input.security,
    user: text(input.user),
    from_name: text(input.from_name) || APP_NAME,
    from_email: text(input.from_email),
    reply_to: text(input.reply_to),
  };
  const password = typeof input.password === 'string' ? input.password : '';

  if (!HOSTNAME.test(value.host)) return fail('host', 'Informe um nome de servidor válido.');
  if (!Number.isInteger(value.port) || value.port < 1 || value.port > 65535) {
    return fail('port', 'A porta deve ser um número entre 1 e 65535.');
  }
  if (!(value.security in DEFAULT_PORTS)) return fail('security', 'Escolha o tipo de segurança.');
  if (value.user.length > 200) return fail('user', 'O usuário aceita até 200 caracteres.');
  if (password.length > 400) return fail('password', 'A senha aceita até 400 caracteres.');
  if (/[\r\n]/.test(value.from_name) || value.from_name.length > 100) {
    return fail('from_name', 'Nome do remetente inválido (uma linha, até 100 caracteres).');
  }
  if (value.from_email && !EMAIL.test(value.from_email)) return fail('from_email', 'E-mail do remetente inválido.');
  if (!value.from_email && !EMAIL.test(value.user)) {
    return fail('from_email', 'Informe o e-mail do remetente (o usuário não é um e-mail).');
  }
  if (value.reply_to && !EMAIL.test(value.reply_to)) return fail('reply_to', 'E-mail de resposta inválido.');

  return { ok: true, value, password };
}

/** Valor a gravar: mantém o último teste só se a conexão não mudou. */
export function mergeSmtpValue(previous, next, { passwordChanged = false } = {}) {
  const unchanged = previous && !passwordChanged && CONNECTION_FIELDS.every((f) => previous[f] === next[f]);
  if (!unchanged) return next;
  const { last_test_at, last_test_ok, last_test_error } = previous;
  return { ...next, ...(last_test_at ? { last_test_at, last_test_ok, last_test_error } : {}) };
}

export const senderEmail = (value) => value?.from_email || (EMAIL.test(value?.user ?? '') ? value.user : '');

export const isSmtpReady = (value) => Boolean(value?.host && senderEmail(value));

/** Resposta da API: nunca inclui a senha. */
export function toPublicSettings(value, hasPassword) {
  return { ...SMTP_DEFAULTS, ...(value ?? {}), hasPassword: Boolean(hasPassword), configured: isSmtpReady(value) };
}
