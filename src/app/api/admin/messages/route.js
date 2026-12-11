import { fromDbError, json, jsonError, readBody, requireAdmin } from '@/lib/admin/guard';
import { broadcastView, startBroadcast } from '@/lib/admin/broadcasts';
import { getSmtp } from '@/lib/admin/settings';
import { isSmtpReady } from '@/lib/admin/smtpConfig';
import { createMailer, describeSmtpError } from '@/lib/admin/mailer';
import { takeRateLimit } from '@/lib/admin/rateLimit';
import { isDeliverableEmail, isUuid } from '@/lib/admin/rules';
import { validateContent } from '@/lib/admin/broadcast/sanitize';
import { renderEmail } from '@/lib/admin/broadcast/template';
import { reserveSend } from '@/lib/admin/broadcast/sender';
import { getAppBaseUrl } from '@/lib/appUrl';

export async function GET(request) {
  const { response, db, user } = await requireAdmin(request);
  if (response) return response;
  try {
    return json(await broadcastView(db, user.id));
  } catch (error) {
    return fromDbError(error);
  }
}

export async function POST(request) {
  const { response, db, user } = await requireAdmin(request);
  if (response) return response;

  const body = await readBody(request);
  const { action } = body;
  if (!['send', 'retry', 'test'].includes(action)) return jsonError('Ação inválida.');
  if (action !== 'test' && body.confirmed !== true) return jsonError('Confirme o envio.', 400, 'confirmed');

  let content = null;
  if (action !== 'retry') {
    content = validateContent(body);
    if (!content.ok) return jsonError(content.error, 400, content.field);
  }

  let slot = null;
  try {
    const smtp = await getSmtp(db);
    if (!isSmtpReady(smtp.value)) return jsonError('Configure o e-mail antes de enviar.');

    if (action === 'test') return await sendTest(db, user, smtp, content);

    if (action === 'send') {
      if (!['all', 'selected'].includes(body.audience)) return jsonError('Escolha os destinatários.', 400, 'audience');
      const ids = body.audience === 'selected' ? body.userIds : null;
      if (ids !== null && !(Array.isArray(ids) && ids.length && ids.every(isUuid))) {
        return jsonError('Selecione ao menos uma conta.', 400, 'userIds');
      }
    } else if (!isUuid(body.id)) {
      return jsonError('Mensagem inválida.');
    }

    slot = reserveSend();
    if (!slot) return jsonError('Já há um envio em andamento.', 409);

    let messageId = body.id;
    if (action === 'send') {
      const created = await db.rpc('admin_create_broadcast', {
        p_actor: user.id,
        p_subject: content.subject,
        p_body_text: content.text,
        p_body_html: content.html,
        p_audience: body.audience,
        p_user_ids: body.audience === 'selected' ? body.userIds : null,
      });
      if (created.error) throw created.error;
      messageId = created.data;
    } else {
      const retried = await db.rpc('admin_retry_broadcast', { p_actor: user.id, p_message_id: messageId });
      if (retried.error) throw retried.error;
    }

    await startBroadcast(db, slot, messageId, smtp);
    slot = null; // a fila libera a reserva ao terminar
    return json(await broadcastView(db, user.id));
  } catch (error) {
    return fromDbError(error);
  } finally {
    slot?.release();
  }
}

async function sendTest(db, user, smtp, content) {
  if (!isDeliverableEmail(user.email)) return jsonError('Sua conta não tem um e-mail válido para receber o teste.');
  if (!takeRateLimit(`broadcast-test:${user.id}`)) return jsonError('Muitos testes. Aguarde alguns minutos.', 429);

  const subject = `[Teste] ${content.subject}`;
  const mail = renderEmail({ subject, bodyHtml: content.html, bodyText: content.text, appUrl: getAppBaseUrl() });
  try {
    await createMailer(smtp.value, smtp.password)({ to: user.email, subject, ...mail });
  } catch (error) {
    return jsonError(describeSmtpError(error), 502);
  }
  const { error } = await db
    .from('admin_log')
    .insert({ actor_id: user.id, entity: 'message', action: 'test', after: { subject } });
  if (error) throw error;
  return json({ testSentTo: user.email });
}
