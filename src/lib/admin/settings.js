// Configuração SMTP no banco (só servidor). A senha vem do Vault e não sai daqui
// para o navegador.

export async function getSmtp(db) {
  const { data, error } = await db.rpc('admin_get_smtp').maybeSingle();
  if (error) throw error;
  return { value: data?.value ?? null, hasPassword: Boolean(data?.has_password), password: data?.password ?? '' };
}
