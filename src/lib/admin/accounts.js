// Contas (só servidor): lê apenas dados de conta, nunca o conteúdo do usuário.

export async function listAccounts(db) {
  const { data, error } = await db.rpc('admin_list_accounts');
  if (error) throw error;
  const bootstrap = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return data.map((row) => ({
    id: row.user_id,
    email: row.email,
    name: row.name,
    role: row.app_role,
    status: row.status,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
    sessions: row.sessions,
    isBootstrap: Boolean(bootstrap) && row.email?.toLowerCase() === bootstrap,
  }));
}
