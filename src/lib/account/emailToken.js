// Token do link de confirmação de e-mail: assinado, sem estado no banco.
import { createHmac, timingSafeEqual } from 'node:crypto';

const TTL_MS = 30 * 60_000;
const sign = (payload, secret) => createHmac('sha256', secret).update(`account-email:${payload}`).digest('base64url');

export function createEmailToken({ userId, from, to }, secret, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ userId, from, to, exp: now + TTL_MS })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

/** @returns {{userId, from, to}|null} null se adulterado ou vencido. */
export function readEmailToken(token, secret, now = Date.now()) {
  const [payload, signature] = String(token ?? '').split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const { exp, ...data } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  return exp > now ? data : null;
}
