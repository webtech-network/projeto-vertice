import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateTime,
  isAllowedOrigin,
  isDeliverableEmail,
  mapRpcError,
  redactEmails,
  toUserAction,
} from '../src/lib/admin/rules.js';
import { mergeSmtpValue, toPublicSettings, validateSmtpInput } from '../src/lib/admin/smtpConfig.js';
import { buildTransportOptions, createMailer, describeSmtpError, isFatalSmtpError } from '../src/lib/admin/mailer.js';
import { takeRateLimit } from '../src/lib/admin/rateLimit.js';
import { htmlToText, sanitizeBody, validateContent } from '../src/lib/admin/broadcast/sanitize.js';
import { renderEmail } from '../src/lib/admin/broadcast/template.js';
import { broadcastStatus, isSending, reserveSend, runBroadcast } from '../src/lib/admin/broadcast/sender.js';

const SMTP = { host: 'smtp.example.com', port: 587, security: 'starttls', user: 'a@example.com' };

test('ações de usuário e erros das RPCs', () => {
  assert.equal(toUserAction({ action: 'setStatus', status: 'bloqueado' }), 'block');
  assert.equal(toUserAction({ action: 'setRole', role: 'user' }), 'demote');
  assert.equal(toUserAction({ action: 'endSessions' }), 'end_sessions');
  assert.equal(toUserAction({ action: 'setRole', role: 'root' }), null);
  assert.equal(mapRpcError({ message: 'ADMIN:last_admin' }).status, 400);
  assert.equal(mapRpcError({ message: 'ADMIN:forbidden' }).status, 403);
  assert.equal(mapRpcError({ message: 'outro erro' }), null);
});

test('origem, e-mail entregável, redação e data', () => {
  assert.equal(isAllowedOrigin('http://localhost:3000', 'localhost:3000', 'http://x'), true);
  assert.equal(isAllowedOrigin('https://app.example.com', 'interno:3000', 'https://app.example.com'), true);
  assert.equal(isAllowedOrigin('https://mal.example', 'app.example.com', 'https://app.example.com'), false);
  assert.equal(isAllowedOrigin(null, 'app.example.com', 'https://app.example.com'), false);
  assert.equal(isDeliverableEmail('a@example.com'), true);
  assert.equal(isDeliverableEmail('canvas-1@escola.vertice.invalid'), false);
  assert.equal(redactEmails('550 <ana@example.com>: recusado'), '550 <[e-mail]>: recusado');
  assert.equal(formatDateTime('2026-12-09T15:30:00Z'), '09/12/2026 12:30');
});

test('configuração SMTP: validação, teste anterior e resposta sem senha', () => {
  assert.equal(validateSmtpInput(SMTP).ok, true);
  assert.equal(validateSmtpInput({ ...SMTP, port: 70000 }).field, 'port');
  assert.equal(validateSmtpInput({ ...SMTP, host: 'http://x' }).field, 'host');
  assert.equal(validateSmtpInput({ ...SMTP, user: 'sem-arroba' }).field, 'from_email');
  assert.equal(validateSmtpInput({ ...SMTP, from_name: 'a\r\nBcc: x' }).field, 'from_name');

  const { value } = validateSmtpInput(SMTP);
  const tested = { ...value, last_test_at: 't', last_test_ok: true };
  assert.equal(mergeSmtpValue(tested, { ...value, from_name: 'Outro' }).last_test_ok, true);
  assert.equal(mergeSmtpValue(tested, { ...value, port: 465 }).last_test_at, undefined);
  assert.equal(mergeSmtpValue(tested, value, { passwordChanged: true }).last_test_at, undefined);

  const view = toPublicSettings(value, true);
  assert.equal(view.hasPassword, true);
  assert.equal('password' in view, false);
});

test('transporte exige cifra e os erros não repetem credenciais', async () => {
  const options = buildTransportOptions(SMTP, 'segredo');
  assert.equal(options.requireTLS, true);
  assert.equal(options.secure, false);
  assert.equal(options.tls, undefined, 'não desativa a validação do certificado');
  assert.equal(buildTransportOptions({ ...SMTP, security: 'tls' }, 'x').secure, true);

  assert.match(describeSmtpError({ code: 'EAUTH' }), /senha de app/);
  assert.match(describeSmtpError({ code: 'ECONNECTION' }), /Não foi possível conectar/);
  assert.equal(describeSmtpError({ message: 'x'.repeat(500) }).length, 200);
  assert.equal(isFatalSmtpError({ code: 'EENVELOPE', responseCode: 550 }), false);

  const sent = [];
  const send = createMailer({ ...SMTP, from_name: 'Vértice' }, 'x', () => ({ sendMail: async (m) => sent.push(m) }));
  await send({ to: 'b@example.com', subject: 's', html: '<p>h</p>', text: 'h' });
  assert.equal(sent[0].to, 'b@example.com');
  assert.deepEqual(sent[0].from, { name: 'Vértice', address: 'a@example.com' });
});

test('limite de testes: 10 a cada 10 minutos', () => {
  for (let i = 0; i < 10; i += 1) assert.equal(takeRateLimit('k', { now: i }), true);
  assert.equal(takeRateLimit('k', { now: 11 }), false);
  assert.equal(takeRateLimit('k', { now: 11 * 60_000 }), true);
});

test('sanitização remove o que é perigoso e mantém o permitido', () => {
  const dirty = [
    '<script>alert(1)</script>',
    '<img src="x" onerror="alert(1)">',
    '<img src="data:image/png;base64,AAAA">',
    '<img src="https://u:s@example.com/a.png">',
    '<a href="javascript:alert(1)" onclick="x()">a</a>',
    '<a href="/relativo">b</a>',
    '<iframe src="https://example.com">dentro</iframe>',
    '<p class="x" style="position:fixed;color:#ff0000;text-align:center">ok</p>',
    '<img src="https://example.com/a.png" alt="foto">',
    '<mark style="background-color: #fff3a3">marcado</mark>',
  ].join('');
  const { html, removedImages, invalidLinks } = sanitizeBody(dirty);

  assert.doesNotMatch(html, /script|onerror|onclick|javascript|data:|iframe|dentro|class=|position|relativo/i);
  assert.doesNotMatch(html, /<a[ >]/);
  assert.match(html, /style="color:#ff0000;text-align:center"/);
  assert.match(html, /<img alt="foto" src="https:\/\/example\.com\/a\.png" \/>/);
  assert.match(html, /<span style="background-color:#fff3a3">marcado<\/span>/);
  assert.equal(removedImages, 3);
  assert.equal(invalidLinks, 2);
});

test('texto simples e limites', () => {
  const text = htmlToText(
    '<h2>T</h2><p>Veja <a href="https://example.com">aqui</a> &amp; agora</p><ul><li><p>um</p></li></ul><ol><li>dois</li></ol><img src="https://example.com/a.png" alt="foto" />',
  );
  assert.match(text, /aqui \(https:\/\/example\.com\) & agora/);
  assert.match(text, /- um/);
  assert.match(text, /1\. dois/);
  assert.match(text, /\[Imagem: foto\]/);

  assert.equal(validateContent({ subject: '', body: '<p>a</p>' }).field, 'subject');
  assert.equal(validateContent({ subject: 'x'.repeat(151), body: '<p>a</p>' }).field, 'subject');
  assert.equal(validateContent({ subject: 'ok 🎉', body: '<p></p>' }).field, 'body');
  assert.equal(validateContent({ subject: 'ok', body: `<p>${'a'.repeat(10_001)}</p>` }).field, 'body');
  const images = '<img src="https://example.com/a.png">'.repeat(21);
  assert.equal(validateContent({ subject: 'ok', body: `<p>a</p>${images}` }).field, 'body');
});

test('modelo do e-mail: HTML em tabela, estilos inline e texto simples', () => {
  const { html, text } = renderEmail({
    subject: '<b>s</b>',
    bodyHtml: '<p style="text-align:center">oi</p><hr />',
    bodyText: 'oi',
    appUrl: 'https://app.example.com',
  });
  assert.match(html, /width="600"/);
  assert.match(html, /<p style="margin:0 0 14px 0;text-align:center">/);
  assert.match(html, /<hr style="[^"]+" \/>/);
  assert.match(html, /<title>&lt;b&gt;s&lt;\/b&gt;<\/title>/);
  assert.match(text, /porque tem uma conta[\s\S]*https:\/\/app\.example\.com/);
});

const queue = async (userIds, { send, accounts = {} }) => {
  const records = [];
  await runBroadcast({
    userIds,
    getRecipient: async (id) => (id in accounts ? accounts[id] : { active: true, email: `${id}@example.com` }),
    send,
    record: async (ids, status, error) => ids.forEach((id) => records.push([id, status, error])),
    isFatal: isFatalSmtpError,
    describeError: describeSmtpError,
    sleep: async () => {},
  });
  return records;
};

test('fila: uma por conta, falha isolada não interrompe e bloqueada não recebe', async () => {
  const sent = [];
  const records = await queue(['a', 'b', 'c', 'd'], {
    accounts: { c: { active: false, email: 'c@example.com' }, d: null },
    send: async (to) => {
      if (to === 'a@example.com') throw Object.assign(new Error('caixa cheia'), { code: 'EENVELOPE' });
      sent.push(to);
    },
  });
  assert.deepEqual(sent, ['b@example.com']);
  assert.deepEqual(records.map((r) => r.slice(0, 2)), [['a', 'falhou'], ['b', 'enviado'], ['c', 'falhou'], ['d', 'falhou']]);
});

test('fila: erro de autenticação falha as restantes e encerra', async () => {
  let attempts = 0;
  const records = await queue(['a', 'b', 'c'], {
    send: async () => {
      attempts += 1;
      throw Object.assign(new Error('535'), { code: 'EAUTH' });
    },
  });
  assert.equal(attempts, 1);
  assert.deepEqual(records.map((r) => r[1]), ['falhou', 'falhou', 'falhou']);
});

test('um envio por vez e situação do histórico', async () => {
  const slot = reserveSend();
  assert.equal(reserveSend(), null);
  await slot.start('m1', async () => {});
  assert.equal(isSending(), false);

  assert.equal(broadcastStatus({ sending: true, pending: 1, failed: 0 }), 'Enviando');
  assert.equal(broadcastStatus({ sending: false, pending: 1, failed: 0 }), 'Interrompido');
  assert.equal(broadcastStatus({ sending: false, pending: 0, failed: 1 }), 'Com falhas');
  assert.equal(broadcastStatus({ sending: false, pending: 0, failed: 0 }), 'Enviado');
});
