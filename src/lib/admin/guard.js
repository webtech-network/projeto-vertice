import { cache } from 'react';
import { NextResponse } from 'next/server';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';
import { getAppBaseUrl } from '@/lib/appUrl';
import { isAllowedOrigin, mapRpcError } from './rules';

/**
 * Papel e situação lidos do banco a cada requisição (memoizado só dentro dela).
 * Promove o ADMIN_EMAIL no primeiro acesso. Qualquer falha => não é admin.
 */
export const getAdminContext = cache(async () => {
  const { user } = await getSupabaseUser();
  if (!user) return { user: null, isAdmin: false };

  try {
    const db = createSupabaseAdminClient();
    const { data, error } = await db.rpc('admin_get_account', { p_user_id: user.id }).single();
    if (error) throw error;
    if (data.status !== 'ativo') return { user, isAdmin: false };
    if (data.app_role === 'admin') return { user, isAdmin: true };

    const adminEmail = process.env.ADMIN_EMAIL?.trim();
    if (!adminEmail) return { user, isAdmin: false };
    const promoted = await db.rpc('admin_promote_bootstrap', { p_user_id: user.id, p_admin_email: adminEmail });
    if (promoted.error) throw promoted.error;
    return { user, isAdmin: promoted.data === true };
  } catch (error) {
    console.error('[admin] falha ao ler a conta:', error.message);
    return { user, isAdmin: false };
  }
});

/** Resposta JSON das rotas de admin, sempre sem cache. */
export function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export const jsonError = (error, status = 400, field) => json(field ? { error, field } : { error }, status);

/** Erro inesperado ou de regra vindo do banco, sem vazar detalhes. */
export function fromDbError(error) {
  const known = mapRpcError(error);
  if (known) return jsonError(known.message, known.status);
  console.error('[admin] erro no banco:', error?.message);
  return jsonError('Não foi possível concluir a operação.', 500);
}

/**
 * Porta única das rotas `/api/admin/*`: 401 sem sessão, 403 sem papel; escritas
 * conferem também a origem. @returns {Promise<{user, db}|{response}>}
 */
export async function requireAdmin(request) {
  const { user, isAdmin } = await getAdminContext();
  if (!user) return { response: jsonError('Sessão inválida. Faça login novamente.', 401) };
  if (!isAdmin) return { response: jsonError('Apenas administradores.', 403) };

  if (request.method !== 'GET') {
    const allowed = isAllowedOrigin(request.headers.get('origin'), request.headers.get('host'), getAppBaseUrl());
    if (!allowed) return { response: jsonError('Origem não permitida.', 403) };
  }
  return { user, db: createSupabaseAdminClient() };
}

export async function readBody(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : {};
  } catch {
    return {};
  }
}
