import { cache } from 'react';
import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { createClient as createCanvasClient } from '@/lib/canvasClient';
import { refreshAccessToken } from '@/lib/canvasOAuth';

// Mesma margem de segurança que src/proxy.js usava pro token de sessão
// antes da Fase 1 — agora aplicada ao token de *integração* do Canvas, não
// mais à sessão do app (ver "Canvas como provedor de login" no plano:
// sessão de app e capacidade de API do Canvas são coisas desacopladas).
const REFRESH_SAFETY_MARGIN_MS = 5 * 60 * 1000;

/**
 * Lê a integração Canvas de um usuário (tokens já decifrados do Vault) via
 * a função SECURITY DEFINER — nunca lê `public.integrations` direto, essa
 * tabela não tem nenhuma policy de RLS pra authenticated de propósito (ver
 * supabase/volumes/db/init/05_rls.sql). `null` quando o usuário não tem
 * Canvas conectado — é o sinal que todo chamador usa pra decidir entre
 * "funcionalidade de curso habilitada" e "peça pra conectar o Canvas".
 */
export async function getCanvasIntegration(userId) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc('get_integration_tokens', { p_user_id: userId, p_provider: 'canvas' });
  if (error) throw error;
  const row = data?.[0];
  if (!row?.access_token || !row?.metadata?.base_url) return null;
  return {
    accessToken: row.access_token,
    refreshToken: row.refresh_token,
    expiresAt: row.access_token_expires_at ? new Date(row.access_token_expires_at).getTime() : null,
    baseUrl: row.metadata.base_url,
    metadata: row.metadata,
    providerUserId: row.provider_user_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
  };
}

/**
 * O substituto direto de canvasSession.js's antigo `buildClient(session)` —
 * mesma ideia (client Canvas + retry de 401 embutido), mas a partir da
 * integração gravada em Postgres em vez de um iron-session síncrono, e
 * assíncrono porque agora depende de uma consulta ao banco. Refresh
 * proativo (mesma margem de 5 min de antes) se o token já estiver perto de
 * expirar, persistindo o token renovado de volta na integração — assim o
 * próximo request nem precisa refrescar de novo.
 *
 * Retorna `null` quando o usuário não tem integração Canvas — todo call
 * site (rota de API ou Server Component) deve tratar isso como "funcionali-
 * dade de curso indisponível", nunca deixar propagar pra uma chamada real
 * à API do Canvas com `baseUrl`/`token` undefined.
 */
// Refresh single-flight por usuário (ADR-0016). Antes, 401s simultâneos
// (várias chamadas em paralelo com o token recém-vencido) disparavam uma
// renovação + upsert no Vault cada, e a corrida quebrava a página — por isso
// as specs proibiam Promise.all. Agora toda renovação de um usuário passa por
// aqui: quem chega com uma em voo espera a mesma promessa, e um token
// renovado há menos de RECENT_REFRESH_MS é reaproveitado (o 401 de uma
// chamada que saiu com o token antigo logo antes da renovação terminar).
// Estado por processo: com várias réplicas, cada uma deduplica a sua.
const RECENT_REFRESH_MS = 30 * 1000;
const refreshInFlight = new Map(); // userId -> Promise<string>
const recentRefresh = new Map(); // userId -> { token, at }

async function refreshAndPersist(userId, integration) {
  const refreshed = await refreshAccessToken(integration.refreshToken);
  const admin = createSupabaseAdminClient();
  // O `integration.metadata` foi lido no início da requisição; nesse intervalo o
  // guard pode ter gravado papéis novos. Relê o metadata atual logo antes de
  // gravar para o refresh não sobrescrever (e perder) a revalidação de papéis.
  let currentMetadata = integration.metadata ?? {};
  try {
    const { data: latest } = await admin.rpc('get_integration_tokens', {
      p_user_id: userId,
      p_provider: 'canvas',
    });
    if (latest?.[0]?.metadata && typeof latest[0].metadata === 'object') currentMetadata = latest[0].metadata;
  } catch {
    // mantém o metadata lido antes
  }
  const { error } = await admin.rpc('upsert_integration_tokens', {
    p_user_id: userId,
    p_provider: 'canvas',
    p_access_token: refreshed.access_token,
    p_refresh_token: integration.refreshToken, // Canvas nunca devolve um novo — reusa o mesmo
    p_provider_user_id: integration.providerUserId,
    p_display_name: integration.displayName,
    p_avatar_url: integration.avatarUrl,
    p_access_token_expires_at: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
    p_metadata: { ...currentMetadata, base_url: integration.baseUrl },
  });
  // Falha ao persistir não invalida o token novo — ele vale para esta
  // requisição; a próxima leitura do Vault só renovará de novo.
  if (error) console.error('Falha ao gravar o token renovado do Canvas:', error.message);
  return refreshed.access_token;
}

function refreshTokenOnce(userId, integration) {
  const recent = recentRefresh.get(userId);
  if (recent && Date.now() - recent.at < RECENT_REFRESH_MS) return Promise.resolve(recent.token);

  let pending = refreshInFlight.get(userId);
  if (!pending) {
    pending = refreshAndPersist(userId, integration)
      .then((token) => {
        recentRefresh.set(userId, { token, at: Date.now() });
        return token;
      })
      .finally(() => refreshInFlight.delete(userId));
    refreshInFlight.set(userId, pending);
  }
  return pending;
}

export async function getCanvasClientForUser(userId) {
  let integration = await getCanvasIntegration(userId);
  if (!integration) return null;

  const expiringSoon = !integration.expiresAt || integration.expiresAt - Date.now() < REFRESH_SAFETY_MARGIN_MS;
  if (expiringSoon && integration.refreshToken) {
    try {
      integration = { ...integration, accessToken: await refreshTokenOnce(userId, integration) };
    } catch (err) {
      console.error('Falha ao renovar o token do Canvas:', err.message);
      // Segue com o token antigo — se estiver mesmo vencido, a própria
      // chamada à API falha e o onUnauthorized abaixo tenta de novo.
    }
  }

  const client = createCanvasClient({
    baseUrl: integration.baseUrl,
    token: integration.accessToken,
    onUnauthorized: () => {
      if (!integration.refreshToken) return null;
      return refreshTokenOnce(userId, integration);
    },
  });

  return {
    client,
    baseUrl: integration.baseUrl,
    metadata: integration.metadata,
    providerUserId: integration.providerUserId,
    displayName: integration.displayName,
    avatarUrl: integration.avatarUrl,
  };
}

/**
 * O gate compartilhado que toda página/rota dependente do Canvas chama no
 * lugar do antigo `getSession()` + `isSessionValid()`. `user` é sempre
 * não-nulo aqui dentro (proxy.js já bloqueou requests sem sessão Supabase
 * antes de chegar neste código); `canvas` vem `null` quando o usuário está
 * legitimamente logado mas não tem uma integração Canvas ativa — cada
 * chamador decide como reagir (página: mensagem "conecte o Canvas"; rota de
 * API: 409), nunca deixar `canvas` nulo virar uma chamada de API quebrada.
 */
export async function requireCanvasIntegration() {
  const { user } = await getSupabaseUser();
  if (!user) return { user: null, canvas: null };
  const canvas = await getCanvasClientForUser(user.id);
  return { user, canvas };
}

/**
 * Leitura leve de metadados da integração Canvas (sem RPC do Vault nem
 * decriptação de token) para Server Components que só precisam saber se o
 * Canvas está conectado ou ler `baseUrl`/`providerUserId`/`metadata`.
 */
export async function getCanvasIntegrationMeta(userId) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('integrations')
    .select('provider_user_id, display_name, avatar_url, metadata')
    .eq('user_id', userId)
    .eq('provider', 'canvas')
    .maybeSingle();
  if (error) throw error;
  if (!data?.metadata?.base_url) return null;
  return {
    baseUrl: data.metadata.base_url,
    metadata: data.metadata,
    providerUserId: data.provider_user_id,
    displayName: data.display_name,
    avatarUrl: data.avatar_url,
  };
}

// Versão memoizada por requisição (React cache) para Server Components
// (layout + pages) não repetirem a mesma leitura leve ao Postgres no mesmo render.
export const getCanvasIntegrationMetaCached = cache(getCanvasIntegrationMeta);

export async function requireCanvasIntegrationMeta() {
  const { user } = await getSupabaseUser();
  if (!user) return { user: null, canvas: null };
  const canvas = await getCanvasIntegrationMeta(user.id);
  return { user, canvas };
}
