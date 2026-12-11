// Comunicados: leitura para a tela e disparo da fila (só servidor).
import { getAppBaseUrl } from '@/lib/appUrl';
import { listAccounts } from './accounts';
import { getSmtp } from './settings';
import { createMailer, describeSmtpError, isFatalSmtpError } from './mailer';
import { isSmtpReady, senderEmail } from './smtpConfig';
import { isDeliverableEmail, redactEmails } from './rules';
import { renderEmail } from './broadcast/template';
import { broadcastStatus, runBroadcast, sendingMessageId } from './broadcast/sender';

const HISTORY_LIMIT = 30;

export async function broadcastView(db, adminId) {
  const [accounts, smtp, messages] = await Promise.all([
    listAccounts(db),
    getSmtp(db),
    db.from('broadcast_messages').select('*').order('created_at', { ascending: false }).limit(HISTORY_LIMIT),
  ]);
  if (messages.error) throw messages.error;

  const ids = messages.data.map((m) => m.id);
  const rows = ids.length
    ? await db.from('broadcast_recipients').select('message_id, user_id, status, error, sent_at').in('message_id', ids)
    : { data: [] };
  if (rows.error) throw rows.error;

  const byId = new Map(accounts.map((a) => [a.id, a]));
  const active = sendingMessageId();

  return {
    smtpReady: isSmtpReady(smtp.value),
    from: isSmtpReady(smtp.value) ? `${smtp.value.from_name} <${senderEmail(smtp.value)}>` : null,
    appUrl: getAppBaseUrl(),
    recipients: accounts.map((a) => ({
      id: a.id,
      email: a.email,
      name: a.name,
      self: a.id === adminId,
      disabledReason:
        a.status === 'bloqueado' ? 'Conta bloqueada' : isDeliverableEmail(a.email) ? null : 'Sem e-mail válido',
    })),
    messages: messages.data.map((m) => {
      const recipients = rows.data
        .filter((r) => r.message_id === m.id)
        .map((r) => ({
          userId: r.user_id,
          email: byId.get(r.user_id)?.email ?? '(conta excluída)',
          status: r.status,
          error: r.error,
          sentAt: r.sent_at,
        }));
      const count = (status) => recipients.filter((r) => r.status === status).length;
      const counts = { total: recipients.length, sent: count('enviado'), failed: count('falhou'), pending: count('pendente') };
      return {
        id: m.id,
        createdAt: m.created_at,
        subject: m.subject,
        bodyHtml: m.body_html,
        bodyText: m.body_text,
        audience: m.audience,
        ...counts,
        situation: broadcastStatus({ sending: m.id === active, ...counts }),
        recipients,
      };
    }),
  };
}

/** Envia os pendentes de uma mensagem, em segundo plano, na reserva já obtida. */
export async function startBroadcast(db, slot, messageId, smtp) {
  const [message, pending] = await Promise.all([
    db.from('broadcast_messages').select('subject, body_html, body_text').eq('id', messageId).single(),
    db.from('broadcast_recipients').select('user_id').eq('message_id', messageId).eq('status', 'pendente'),
  ]);
  if (message.error) throw message.error;
  if (pending.error) throw pending.error;

  const { subject, body_html: bodyHtml, body_text: bodyText } = message.data;
  const content = renderEmail({ subject, bodyHtml, bodyText, appUrl: getAppBaseUrl() });
  const mail = createMailer(smtp.value, smtp.password);

  // Sem await: a requisição responde enquanto a fila anda.
  slot.start(messageId, () =>
    runBroadcast({
      userIds: pending.data.map((r) => r.user_id),
      async getRecipient(userId) {
        const [{ data: account, error }, auth] = await Promise.all([
          db.rpc('admin_get_account', { p_user_id: userId }).single(),
          db.auth.admin.getUserById(userId),
        ]);
        if (error) throw error;
        const email = auth.data?.user?.email;
        if (!auth.data?.user) return null;
        return { active: account.status === 'ativo', email: isDeliverableEmail(email) ? email : null };
      },
      send: (to) => mail({ to, subject, ...content }),
      async record(userIds, status, error) {
        const result = await db
          .from('broadcast_recipients')
          .update({
            status,
            error: error ? redactEmails(error) : null,
            sent_at: status === 'enviado' ? new Date().toISOString() : null,
          })
          .eq('message_id', messageId)
          .in('user_id', userIds);
        if (result.error) throw result.error;
      },
      isFatal: isFatalSmtpError,
      describeError: describeSmtpError,
    }),
  );
}
