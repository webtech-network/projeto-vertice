import { NextResponse } from 'next/server';
import { requireCanvasIntegration } from '@/lib/canvasIntegration';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';
import { cachedCanvasRead } from '@/lib/canvasServerCache';
import { mergeRolesMetadata, rolesAreStale } from '@/lib/courseRoles';
import { canAny, isRolesFeatureEnabled } from './permissions.js';
import { resolveUserRoles } from './resolveRoles.js';
import { getScopedRoles } from './activeRole.js';

// Cache (positivo e negativo) da revalidação de papéis. A falha também é
// cacheada: com o Canvas fora do ar não repaginamos as matrículas a cada request.
const ROLES_GUARD_RETRY_TTL_MS = 5 * 60 * 1000;
// Curso fora do mapa (matrícula recente): revalida com no máximo 1 consulta/min.
const ROLES_MISSING_COURSE_TTL_MS = 60 * 1000;

async function refreshRolesCached(userId, canvas, key, ttlMs) {
  try {
    return await cachedCanvasRead(userId, key, () => resolveUserRoles(canvas.client), {
      ttlMs,
      errorTtlMs: ttlMs,
    });
  } catch {
    // Canvas offline: mantém último cache salvo em integrations.metadata
    return null;
  }
}

function hasCourseRolesMap(metadata) {
  return (
    Array.isArray(metadata.granular_roles) &&
    metadata.roles_by_course != null &&
    typeof metadata.roles_by_course === 'object'
  );
}

function courseHasRoles(metadata, courseId) {
  const roles = metadata.roles_by_course?.[String(courseId)];
  return Array.isArray(roles) && roles.length > 0;
}

// Papel efetivo com a flag desligada (modo legado, ADR-0027): nunca concede
// `teacher` a quem não é docente — só quem o Canvas reconhece como tal.
function legacyRole(metadata) {
  return Array.isArray(metadata.roles) && metadata.roles.includes('teacher') ? 'teacher' : 'student';
}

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
 * - Quando `ROLES_ENABLED=false`: sem papéis granulares (modo legado). Rotas sem
 *   Canvas (`requireCanvas=false`) seguem liberadas; rotas com Canvas usam o papel
 *   legado real (`teacher` só para docentes, `student` para o resto) e a mesma
 *   matriz de permissões — nunca concede `teacher` a quem não é docente.
 * - Quando `ROLES_ENABLED=true`: exige Canvas conectado (409 CANVAS_NOT_CONNECTED)
 *   e valida os papéis reais do usuário no servidor (nunca confia no cliente),
 *   retornando 403 FORBIDDEN_ROLE quando a ação não é permitida. Curso fora do
 *   mapa em cache dispara uma revalidação (limitada a 1/min) antes do 403; falhas
 *   de revalidação são cacheadas (cache negativo) para não repaginar matrículas.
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

  let metadata = canvas.metadata ?? {};
  const rolesKnown = rolesEnabled
    ? Array.isArray(metadata.granular_roles)
    : Array.isArray(metadata.roles);
  const needsRefresh = !rolesKnown || rolesAreStale(metadata);

  const applyFresh = (fresh) => {
    if (!fresh) return;
    metadata = mergeRolesMetadata(metadata, fresh);
    persistFreshRolesBestEffort(user.id, fresh).catch(() => {});
  };

  if (needsRefresh) {
    applyFresh(await refreshRolesCached(user.id, canvas, 'rolesRefreshGuard', ROLES_GUARD_RETRY_TTL_MS));
  }

  if (!rolesEnabled) {
    // Flag desligada (ou divergente entre build e runtime): sem papéis granulares,
    // mas o servidor continua aplicando a matriz com o papel legado real.
    const role = legacyRole(metadata);
    return finalizeRoleCheck({ user, canvas, scopedRoles: [role], action, allow, courseId });
  }

  // Curso ausente do mapa (matrícula nova/recente): revalida uma vez antes de negar.
  if (courseId != null && hasCourseRolesMap(metadata) && !courseHasRoles(metadata, courseId)) {
    const checkedAt = metadata.roles_checked_at ? Date.parse(metadata.roles_checked_at) : NaN;
    const justChecked = Number.isFinite(checkedAt) && Date.now() - checkedAt < ROLES_MISSING_COURSE_TTL_MS;
    if (!justChecked) {
      applyFresh(
        await refreshRolesCached(user.id, canvas, 'rolesRefreshMissingCourse', ROLES_MISSING_COURSE_TTL_MS),
      );
    }
  }

  const hasResolvedCourseMap = hasCourseRolesMap(metadata);

  const scopedRoles = getScopedRoles({
    granularRoles: Array.isArray(metadata.granular_roles) ? metadata.granular_roles : [],
    rolesByCourse: metadata.roles_by_course ?? {},
    courseId,
    // No servidor, nunca herda papel global de outro curso quando o mapa por
    // curso já foi resolvido (evita fail-open entre cursos distintos).
    allowGlobalFallback: !hasResolvedCourseMap,
  });

  return finalizeRoleCheck({ user, canvas, scopedRoles, action, allow, courseId });
}

function finalizeRoleCheck({ user, canvas, scopedRoles, action, allow, courseId }) {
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
