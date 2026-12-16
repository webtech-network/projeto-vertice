/**
 * Login pelo Canvas -> conta já vinculada (ADR-0026). Quem conectou o Canvas em
 * /perfil, logado com Google/GitHub, deixou em `integrations` o ID do Canvas
 * ligado à própria conta; o login pelo Canvas deve cair nela, mesmo que a API
 * do Canvas não exponha o mesmo e-mail.
 *
 * Server-only: recebe o client com service_role. Lê apenas colunas não
 * secretas — tokens continuam acessíveis só pelas RPCs do Vault.
 */

// Contas criadas pelo próprio bridge do Canvas só têm o provedor "email" e
// ficam de fora: são justamente as duplicadas que não devem vencer.
const PRIMARY_PROVIDERS = ['google', 'github'];

/**
 * @returns {Promise<{ id: string, email: string } | null>} a conta Google/GitHub
 * com a integração mais recente para este usuário do Canvas, ou `null`.
 */
export async function findLinkedAccount(admin, { canvasUserId, canvasBaseUrl }) {
  const { data: links, error } = await admin
    .from('integrations')
    .select('user_id')
    .eq('provider', 'canvas')
    .eq('provider_user_id', String(canvasUserId))
    .eq('metadata->>base_url', canvasBaseUrl)
    .order('created_at', { ascending: false });
  if (error) throw error;

  for (const { user_id: userId } of links) {
    const { data, error: userError } = await admin.auth.admin.getUserById(userId);
    if (userError) throw userError;
    const user = data?.user;
    const providers = user?.app_metadata?.providers ?? [];
    if (user?.email && providers.some((provider) => PRIMARY_PROVIDERS.includes(provider))) {
      return { id: user.id, email: user.email };
    }
  }
  return null;
}

export const canvasLoginKey = (canvasUserId, canvasBaseUrl) => `${canvasBaseUrl}|${canvasUserId}`;

export const syntheticEmail = (canvasUserId, canvasBaseUrl) =>
  `canvas-${canvasUserId}@${new URL(canvasBaseUrl).hostname}.vertice.invalid`;

/**
 * E-mail com que o login do Canvas deve entrar (ADR-0026 e ADR-0031).
 * @returns {Promise<{ email: string, linked: boolean }>}
 */
export async function resolveCanvasLogin(admin, { canvasUserId, canvasBaseUrl, canvasEmail }) {
  const linked = await findLinkedAccount(admin, { canvasUserId, canvasBaseUrl });
  if (linked) return { email: linked.email, linked: true };

  const synthetic = syntheticEmail(canvasUserId, canvasBaseUrl);
  const key = canvasLoginKey(canvasUserId, canvasBaseUrl);
  const { data: links, error } = await admin
    .from('integrations')
    .select('user_id')
    .eq('provider', 'canvas')
    .eq('provider_user_id', String(canvasUserId))
    .eq('metadata->>base_url', canvasBaseUrl)
    .order('created_at', { ascending: false });
  if (error) throw error;

  for (const { user_id: userId } of links) {
    const { data, error: userError } = await admin.auth.admin.getUserById(userId);
    if (userError) throw userError;
    const user = data?.user;
    if (!user?.email) continue;
    if (user.email !== synthetic && user.app_metadata?.canvas_login_key !== key) continue;
    if (user.email !== synthetic || !canvasEmail) return { email: user.email, linked: true };

    // Corrige o endereço sintético; se o e-mail já é de outra conta, mantém.
    const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
      email: canvasEmail,
      email_confirm: true,
      app_metadata: { canvas_login_key: key },
    });
    return { email: updateError ? synthetic : canvasEmail, linked: true };
  }
  return { email: canvasEmail || synthetic, linked: false };
}
