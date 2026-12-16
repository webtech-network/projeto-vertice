import { NextResponse } from 'next/server';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';
import { getAppBaseUrl } from '@/lib/appUrl';
import { APP_NAME } from '@/lib/appName';
import { createEmailToken } from '@/lib/account/emailToken';
import { getSmtp } from '@/lib/admin/settings';
import { isSmtpReady } from '@/lib/admin/smtpConfig';
import { createMailer, describeSmtpError } from '@/lib/admin/mailer';
import { takeRateLimit } from '@/lib/admin/rateLimit';
import { isDeliverableEmail } from '@/lib/admin/rules';
import { renderEmail } from '@/lib/admin/broadcast/template';

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request) {
  const { user } = await getSupabaseUser();
  if (!user) return fail('Sessão inválida. Faça login novamente.', 401);

  const body = await request.json().catch(() => ({}));
  const to = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (to.length > 254 || !isDeliverableEmail(to)) return fail('Informe um e-mail válido.');
  if (to === user.email) return fail('Esse já é o e-mail da sua conta.');

  const smtp = await getSmtp(createSupabaseAdminClient());
  if (!isSmtpReady(smtp.value)) return fail('O envio de e-mail ainda não está configurado. Avise o administrador.', 503);
  if (!takeRateLimit(`account-email:${user.id}`, { limit: 3 })) return fail('Muitos envios. Aguarde alguns minutos.', 429);

  const token = createEmailToken({ userId: user.id, from: user.email, to }, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const link = `${getAppBaseUrl()}/api/account/email/confirm?token=${token}`;
  const subject = `Confirme seu e-mail — ${APP_NAME}`;
  const text = `Para usar este e-mail na sua conta, abra o link abaixo em até 30 minutos, no navegador em que você está conectado:\n\n${link}\n\nSe você não pediu isto, ignore a mensagem.`;
  const content = renderEmail({
    subject,
    bodyHtml: `<p>Para usar este e-mail na sua conta, confirme em até 30 minutos, no navegador em que você está conectado.</p><p><a href="${link}">Confirmar meu e-mail</a></p><p>Se você não pediu isto, ignore a mensagem.</p>`,
    bodyText: text,
    appUrl: getAppBaseUrl(),
  });

  try {
    await createMailer(smtp.value, smtp.password)({ to, subject, ...content });
  } catch (error) {
    console.error('Falha ao enviar a confirmação de e-mail:', describeSmtpError(error));
    return fail('Não foi possível enviar o e-mail. Tente mais tarde.', 502);
  }
  return NextResponse.json({ sentTo: to });
}
