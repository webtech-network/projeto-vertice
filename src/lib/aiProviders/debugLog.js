// Loga o payload exato enviado a cada provedor de IA — visível via
// `docker compose logs -f app` (ou o terminal do `next dev`) quando
// `AI_DEBUG_LOG=true` — para depurar custo/latência sem expor mensagens
// privadas em logs de produção. Nunca loga a chave de API (vai no header).
export function logAiRequest(driverId, url, payload) {
  if (process.env.AI_DEBUG_LOG !== 'true') return;
  console.log(`[ai:${driverId}] POST ${url}`, JSON.stringify(payload));
}
