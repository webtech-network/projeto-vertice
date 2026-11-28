import { NextResponse } from 'next/server';
import { requireCanvasIntegrationMeta, getCanvasClientForUser } from '@/lib/canvasIntegration';
import { getSelf } from '@/lib/canvasClient';
import { mergeRolesMetadata, rolesAreStale } from '@/lib/courseRoles';
import { resolveUserRoles } from '@/lib/roles/resolveRoles';
import { cachedCanvasRead } from '@/lib/canvasServerCache';
import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';

// Usado por CanvasConnection.jsx (aba "Plataformas associadas" de /perfil) e
// por ViewRoleProvider pra saber se o Canvas está conectado e quais papéis o
// usuário possui.
//
// O caminho comum continua leve (só lê `integrations.metadata`, sem Vault).
// As duas checagens que falam com o Canvas rodam em cache curto no servidor:
//  - validade do token (`/users/self`): no máximo 1 vez a cada 5 min por usuário;
//  - reconsulta de matrículas, quando os papéis gravados passam de 24 h: no
//    máximo 1 tentativa por hora (sucesso ou falha), então um Canvas lento não
//    gera paginação de matrículas a cada carregamento de página.
const TOKEN_CHECK_TTL_MS = 5 * 60 * 1000;
const ROLES_RETRY_TTL_MS = 60 * 60 * 1000;

async function checkToken(userId) {
  const integration = await getCanvasClientForUser(userId);
  if (!integration) return { valid: false };
  try {
    await getSelf(integration.client);
    return { valid: true };
  } catch (err) {
    const status = err?.response?.status;
    if (status === 401 || status === 403) return { valid: false };
    throw err; // rede/5xx: não cacheia e não desconecta
  }
}

// Atualiza só as chaves de papéis, relendo o metadata logo antes de gravar
// para não sobrescrever campos gravados em paralelo (ex.: refresh de token).
async function refreshRoles(userId) {
  try {
    const integration = await getCanvasClientForUser(userId);
    if (!integration) return false;
    const fresh = await resolveUserRoles(integration.client);
    const admin = createSupabaseAdminClient();
    const { data, error: readError } = await admin
      .from('integrations')
      .select('metadata')
      .eq('user_id', userId)
      .eq('provider', 'canvas')
      .maybeSingle();
    if (readError || !data) return false;
    const { error } = await admin
      .from('integrations')
      .update({ metadata: mergeRolesMetadata(data.metadata, fresh) })
      .eq('user_id', userId)
      .eq('provider', 'canvas');
    if (error) console.error('Falha ao atualizar papéis do Canvas:', error.message);
    return !error;
  } catch (err) {
    console.error('Falha ao reconsultar matrículas do Canvas:', err.message);
    return false;
  }
}

export async function GET() {
  const { user, canvas } = await requireCanvasIntegrationMeta();
  if (!user) {
    return NextResponse.json({ error: 'Sessão inválida. Faça login novamente.' }, { status: 401 });
  }
  if (!canvas) {
    return NextResponse.json({ connected: false });
  }

  let tokenInvalid = false;
  try {
    const check = await cachedCanvasRead(user.id, 'tokenCheck', () => checkToken(user.id), {
      ttlMs: TOKEN_CHECK_TTL_MS,
    });
    tokenInvalid = !check.valid;
  } catch {
    tokenInvalid = false;
  }

  let metadata = canvas.metadata ?? {};
  let rolesStale = rolesAreStale(metadata);
  const needsRolesRefresh = !tokenInvalid && (rolesStale || !Array.isArray(metadata.granular_roles));

  if (needsRolesRefresh) {
    const refreshed = await cachedCanvasRead(user.id, 'rolesRefresh', () => refreshRoles(user.id), {
      ttlMs: ROLES_RETRY_TTL_MS,
    });
    if (refreshed) {
      try {
        const latest = await requireCanvasIntegrationMeta();
        metadata = latest.canvas?.metadata ?? metadata;
        rolesStale = rolesAreStale(metadata);
      } catch {
        // mantém o metadata lido antes
      }
    }
  }

  return NextResponse.json({
    connected: !tokenInvalid,
    tokenInvalid,
    baseUrl: canvas.baseUrl,
    displayName: canvas.displayName,
    avatarUrl: canvas.avatarUrl,
    providerUserId: canvas.providerUserId ?? null,
    roles: Array.isArray(metadata.roles) ? metadata.roles : [],
    primaryRole: metadata.primary_role ?? null,
    granularRoles: Array.isArray(metadata.granular_roles) ? metadata.granular_roles : [],
    rolesByCourse: metadata.roles_by_course && typeof metadata.roles_by_course === 'object' ? metadata.roles_by_course : {},
    rolesStale,
  });
}
