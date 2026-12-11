// Transporte SMTP (só servidor) e tradução de erros.
import nodemailer from 'nodemailer';
import { senderEmail } from './smtpConfig.js';
import { redactEmails } from './rules.js';

export function buildTransportOptions(value, password) {
  return {
    host: value.host,
    port: value.port,
    secure: value.security === 'tls',
    // Com STARTTLS a cifra é obrigatória: nunca autenticar em texto aberto.
    requireTLS: value.security === 'starttls',
    auth: value.user && password ? { user: value.user, pass: password } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

const AUTH_CODES = ['EAUTH', 'ENOAUTH'];
const CONNECTION_CODES = ['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS', 'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETLS'];

const isAuthError = (error) => AUTH_CODES.includes(error?.code) || [530, 534, 535].includes(error?.responseCode);
const isConnectionError = (error) => CONNECTION_CODES.includes(error?.code);

/** Erro que vale para todos os destinatários: encerra o envio. */
export const isFatalSmtpError = (error) => isAuthError(error) || isConnectionError(error);

export function describeSmtpError(error) {
  if (isAuthError(error)) {
    return 'O servidor recusou o usuário ou a senha. No Gmail e similares, use uma senha de app.';
  }
  if (isConnectionError(error)) return 'Não foi possível conectar. Confira servidor, porta e segurança.';
  return redactEmails(error?.response || error?.message || 'Falha ao enviar.').slice(0, 200);
}

/** Devolve `send({to, subject, html, text})` com o remetente configurado. */
export function createMailer(value, password, createTransport = nodemailer.createTransport) {
  const transport = createTransport(buildTransportOptions(value, password));
  return ({ to, subject, html, text }) =>
    transport.sendMail({
      from: { name: value.from_name, address: senderEmail(value) },
      replyTo: value.reply_to || undefined,
      to,
      subject,
      html,
      text,
    });
}
