import { fromDbError, json, jsonError, readBody, requireAdmin } from '@/lib/admin/guard';
import { getSmtp } from '@/lib/admin/settings';
import { mergeSmtpValue, toPublicSettings, validateSmtpInput } from '@/lib/admin/smtpConfig';

const view = ({ value, hasPassword }) => json(toPublicSettings(value, hasPassword));

export async function GET(request) {
  const { response, db } = await requireAdmin(request);
  if (response) return response;
  try {
    return view(await getSmtp(db));
  } catch (error) {
    return fromDbError(error);
  }
}

export async function PUT(request) {
  const { response, db, user } = await requireAdmin(request);
  if (response) return response;

  const body = await readBody(request);
  if (body.confirmed !== true) return jsonError('Confirme a alteração.', 400, 'confirmed');
  const clearPassword = body.clearPassword === true;

  try {
    const current = await getSmtp(db);
    let value;
    let password = '';
    if (clearPassword) {
      // Remover a senha não altera os demais campos.
      if (!current.value) return jsonError('Não há senha salva.');
      value = mergeSmtpValue(current.value, current.value, { passwordChanged: true });
      const { last_test_at, last_test_ok, last_test_error, ...untested } = value;
      value = untested;
    } else {
      const result = validateSmtpInput(body);
      if (!result.ok) return jsonError(result.error, 400, result.field);
      password = result.password;
      value = mergeSmtpValue(current.value, result.value, { passwordChanged: Boolean(password) });
    }

    const { error } = await db.rpc('admin_save_smtp', {
      p_actor: user.id,
      p_value: value,
      p_password: password || null,
      p_clear_password: clearPassword,
    });
    if (error) throw error;
    return view(await getSmtp(db));
  } catch (error) {
    return fromDbError(error);
  }
}
