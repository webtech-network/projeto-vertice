import { createSupabaseAdminClient } from '@/lib/supabaseAdminClient';
import { buildRolesPatch } from '@/lib/courseRoles';

/**
 * Grava só as chaves de papéis em `integrations.metadata` com um único UPDATE
 * atômico no banco (`merge_integration_metadata`): não relê nem reescreve o
 * metadata inteiro, então não apaga o que outra requisição gravou em paralelo
 * (ex.: refresh de token). Devolve true se gravou.
 */
export async function persistRolesMetadata(userId, fresh) {
  if (!fresh) return false;
  const admin = createSupabaseAdminClient();
  const { error } = await admin.rpc('merge_integration_metadata', {
    p_user_id: userId,
    p_provider: 'canvas',
    p_patch: buildRolesPatch(fresh),
  });
  if (error) {
    console.error('Falha ao gravar papéis do Canvas:', error.message);
    return false;
  }
  return true;
}
