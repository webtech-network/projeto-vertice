// Limite em memória (instância única — ADR-0030).
const hits = new Map();

export function takeRateLimit(key, { limit = 10, windowMs = 10 * 60_000, now = Date.now() } = {}) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const allowed = recent.length < limit;
  if (allowed) recent.push(now);
  hits.set(key, recent);
  return allowed;
}
