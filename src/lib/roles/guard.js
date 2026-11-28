import { NextResponse } from 'next/server';
import { requireCanvasIntegration } from '@/lib/canvasIntegration';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';
import { cachedCanvasRead } from '@/lib/canvasServerCache';
import { mergeRolesMetadata, rolesAreStale } from '@/lib/courseRoles';
import { canAny, isRolesFeatureEnabled } from './permissions.js';
import { resolveUserRoles } from './resolveRoles.js';
import { getScopedRoles } from './activeRole.js';

const ROLES_GUARD_RETRY_TTL_MS = 60 * 60 * 1000;

async function persistFreshRolesBestEffort(userId, fresh) {
  try {
    const admin = createSupabaseAdminClient();
    const { data, error: readError } = await admin
      .from('integrations')
      .select('metadata')
      .eq('user_id', userId)
      .eq('provider', 'canvas')
      .maybeSingle();
    if (readError || !data) return;
    await admin
      .from('integrations')
      .update({ metadata: mergeRolesMetadata(data.metadata, fresh) })
      .eq('user_id', userId)
      .eq('provider', 'canvas');
  } catch (err) {
    console.error('Falha ao persistir papéis revalidados no guard:', err?.message);
  }
}

/**
 * Guarda de autorização server-side para Route Handlers (src/app/api/**).
 *
 * - Sempre exige sessão Supabase válida (401).
 * - Quando `ROLES_ENABLED=false`: mantém fluxo atual intacto (só exige Canvas
 *   se `requireCanvas=true`, retornando `roles: ['teacher']`).
 * - Quando `ROLES_ENABLED=true`: exige Canvas conectado (409 CANVAS_NOT_CONNECTED)
 *   e valida os papéis reais do usuário no servidor (nunca confia no cliente),
 *   retornando 403 FORBIDDEN_ROLE quando a ação não é permitida.
 */
export async function requireRole(
  _request,
  { action = null, allow = null, courseId = null, requireCanvas = true } = {},
) {
  const rolesEnabled = isRolesFeatureEnabled();

  if (!rolesEnabled && !requireCanvas) {
    const { user } = await getSupabaseUser();
    if (!user) {
      return {
        user: null,
        canvas: null,
        roles: [],
        error: NextResponse.json({ error: 'Sessão inválida. Faça login novamente.' }, { status: 401 }),
      };
    }
    return { user, canvas: null, roles: ['teacher'], error: null };
  }

  const { user, canvas } = await requireCanvasIntegration();
  if (!user) {
    return {
      user: null,
      canvas: null,
      roles: [],
      error: NextResponse.json({ error: 'Sessão inválida. Faça login novamente.' }, { status: 401 }),
    };
  }

  if (!canvas) {
    return {
      user,
      canvas: null,
      roles: [],
      error: NextResponse.json(
        { error: 'Canvas não conectado. Conecte sua conta em /perfil.', code: 'CANVAS_NOT_CONNECTED' },
        { status: 409 },
      ),
    };
  }

  if (!rolesEnabled) {
    return { user, canvas, roles: ['teacher'], error: null };
  }

  let metadata = canvas.metadata ?? {};
  const needsRefresh = !Array.isArray(metadata.granular_roles) || rolesAreStale(metadata);

  if (needsRefresh) {
    try {
      const fresh = await cachedCanvasRead(
        user.id,
        'rolesRefreshGuard',
        () => resolveUserRoles(canvas.client),
        { ttlMs: ROLES_GUARD_RETRY_TTL_MS },
      );
      if (fresh) {
        metadata = mergeRolesMetadata(metadata, fresh);
        persistFreshRolesBestEffort(user.id, fresh).catch(() => {});
      }
    } catch {
      // Canvas offline: mantém último cache salvo em integrations.metadata
    }
  }

  const hasResolvedCourseMap =
    Array.isArray(metadata.granular_roles) &&
    metadata.roles_by_course != null &&
    typeof metadata.roles_by_course === 'object';

  const scopedRoles = getScopedRoles({
    granularRoles: Array.isArray(metadata.granular_roles) ? metadata.granular_roles : [],
    rolesByCourse: metadata.roles_by_course ?? {},
    courseId,
    // No servidor, nunca herda papel global de outro curso quando o mapa por
    // curso já foi resolvido (evita fail-open entre cursos distintos).
    allowGlobalFallback: !hasResolvedCourseMap,
  });

  const allowedByAction = action ? canAny(scopedRoles, action, { enabled: true }) : true;
  const allowedByList = Array.isArray(allow) ? scopedRoles.some((r) => allow.includes(r)) : true;

  if (!allowedByAction || !allowedByList) {
    console.warn(
      '[roles:audit] 403 FORBIDDEN_ROLE',
      JSON.stringify({
        userId: user.id,
        action,
        allow,
        courseId: courseId != null ? String(courseId) : null,
        scopedRoles,
      }),
    );
    return {
      user,
      canvas,
      roles: scopedRoles,
      error: NextResponse.json(
        {
          error: 'Permissão insuficiente para executar esta ação.',
          code: 'FORBIDDEN_ROLE',
          action,
        },
        { status: 403 },
      ),
    };
  }

  return { user, canvas, roles: scopedRoles, error: null };
}
