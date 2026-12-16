import { fromDbError, json, jsonError, requireAdmin } from '@/lib/admin/guard';
import { getSmtp } from '@/lib/admin/settings';
import { isSmtpReady } from '@/lib/admin/smtpConfig';
import { createMailer, describeSmtpError } from '@/lib/admin/mailer';
import { takeRateLimit } from '@/lib/admin/rateLimit';
import { renderEmail } from '@/lib/admin/broadcast/template';
import { isDeliverableEmail } from '@/lib/admin/rules';
import { getAppBaseUrl } from '@/lib/appUrl';
import { APP_NAME } from '@/lib/appName';

export async function POST(request) {
  const { response, db, user } = await requireAdmin(request);
  if (response) return response;
  if (!isDeliverableEmail(user.email)) return jsonError('Sua conta não tem um e-mail válido para receber o teste.');

  try {
    const smtp = await getSmtp(db);
    if (!isSmtpReady(smtp.value)) return jsonError('Salve a configuração antes de testar.');
    if (!takeRateLimit(`smtp-test:${user.id}`)) return jsonError('Muitos testes. Aguarde alguns minutos.', 429);

    const text = `Este é um teste da configuração de e-mail do ${APP_NAME}.`;
    const content = renderEmail({
      subject: `Teste de e-mail — ${APP_NAME}`,
      bodyHtml: `<p>${text}</p>`,
      bodyText: text,
      appUrl: getAppBaseUrl(),
    });

    let failure = null;
    try {
      await createMailer(smtp.value, smtp.password)({ to: user.email, subject: `Teste de e-mail — ${APP_NAME}`, ...content });
    } catch (error) {
      failure = describeSmtpError(error);
    }

    const { error } = await db.rpc('admin_set_smtp_test', { p_actor: user.id, p_ok: !failure, p_error: failure });
    if (error) throw error;
    return failure ? jsonError(failure, 502) : json({ sentTo: user.email });
  } catch (error) {
    return fromDbError(error);
  }
}
