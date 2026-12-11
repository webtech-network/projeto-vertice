/** Chamada às rotas de admin; lança Error com `field` quando a API informar. */
export async function adminFetch(url, { method = 'GET', body } = {}) {
  const response = await fetch(url, {
    method,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.error || 'Não foi possível concluir a operação.'), { field: data.field });
  }
  return data;
}
