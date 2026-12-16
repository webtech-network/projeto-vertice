// Troca o e-mail da conta (só servidor). Quem chama já comprovou a posse.
import { listAccounts } from '../admin/accounts.js';
import { canvasLoginKey } from '../canvasAccountLink.js';

/** @returns {Promise<'ok'|'em_uso'|'erro'>} */
export async function changeAccountEmail(admin, user, email) {
  // Marca a conta para o login do Canvas continuar a encontrá-la (ADR-0031).
  const { data: canvas } = await admin
    .from('integrations')
    .select('provider_user_id, metadata')
    .eq('user_id', user.id)
    .eq('provider', 'canvas')
    .maybeSingle();
  const attributes = { email, email_confirm: true };
  const providers = user.app_metadata?.providers ?? [];
  if (canvas?.metadata?.base_url && !providers.some((p) => p === 'github')) {
    attributes.app_metadata = {
      canvas_login_key: canvasLoginKey(canvas.provider_user_id, canvas.metadata.base_url),
    };
  }

  const { error } = await admin.auth.admin.updateUserById(user.id, attributes);
  if (!error) return 'ok';
  // O GoTrue responde 500 genérico a e-mail repetido: conferir nas contas.
  if (error.code === 'email_exists' || (await emailTaken(admin, email))) return 'em_uso';
  console.error('Falha ao trocar o e-mail da conta:', error.code ?? error.status);
  return 'erro';
}

async function emailTaken(admin, email) {
  try {
    return (await listAccounts(admin)).some((account) => account.email?.toLowerCase() === email);
  } catch {
    return false;
  }
}
