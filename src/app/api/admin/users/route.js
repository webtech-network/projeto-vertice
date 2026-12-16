import { fromDbError, json, jsonError, readBody, requireAdmin } from '@/lib/admin/guard';
import { listAccounts } from '@/lib/admin/accounts';
import { isUuid, toUserAction } from '@/lib/admin/rules';

export async function GET(request) {
  const { response, db } = await requireAdmin(request);
  if (response) return response;
  try {
    return json({ users: await listAccounts(db) });
  } catch (error) {
    return fromDbError(error);
  }
}

export async function POST(request) {
  const { response, db, user } = await requireAdmin(request);
  if (response) return response;

  const body = await readBody(request);
  const action = toUserAction(body);
  if (!action || !isUuid(body.userId)) return jsonError('Ação inválida.');
  if (body.confirmed !== true) return jsonError('Confirme a alteração.', 400, 'confirmed');

  try {
    const { error } = await db.rpc('admin_apply_action', {
      p_actor: user.id,
      p_target: body.userId,
      p_action: action,
      p_admin_email: process.env.ADMIN_EMAIL?.trim() || null,
    });
    if (error) throw error;
    return json({ users: await listAccounts(db) });
  } catch (error) {
    return fromDbError(error);
  }
}
