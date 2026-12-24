// Cache curto em memória no servidor (por usuário, single-flight, TTL padrão 30 s)
// para evitar chamadas redundantes ao Canvas quando o usuário navega rapidamente
// entre Dashboard, Cursos e Mensagens ou quando duas rotas pedem os mesmos dados
// em paralelo. Nunca compartilha dados entre usuários (chave sempre prefixada por userId).

const DEFAULT_TTL_MS = 30 * 1000;
const MAX_ENTRIES = 500;
// Limite de memória (em caracteres do JSON, ~bytes): listas grandes de um curso
// com milhares de alunos/submissões não podem ocupar o processo sem teto.
const MAX_TOTAL_CHARS = 64 * 1024 * 1024;
// Uma única resposta maior que isso nem entra no cache (só single-flight).
const MAX_ENTRY_CHARS = 8 * 1024 * 1024;

// fullKey -> { json, error, size, expiresAt }. O valor fica serializado: o custo
// de cópia por leitura é um JSON.parse (mais barato que structuredClone) e o
// tamanho é conhecido sem custo extra.
const cacheStore = new Map();
const inFlightStore = new Map(); // fullKey -> Promise
let totalChars = 0;

function makeKey(userId, key) {
  return `${userId}:${key}`;
}

function dropEntry(k) {
  const entry = cacheStore.get(k);
  if (!entry) return;
  totalChars -= entry.size;
  cacheStore.delete(k);
}

function evictIfNeeded() {
  if (cacheStore.size <= MAX_ENTRIES && totalChars <= MAX_TOTAL_CHARS) return;
  const now = Date.now();
  for (const [k, entry] of cacheStore) {
    if (entry.expiresAt <= now) dropEntry(k);
  }
  while (cacheStore.size > MAX_ENTRIES || totalChars > MAX_TOTAL_CHARS) {
    const oldestKey = cacheStore.keys().next().value;
    if (oldestKey === undefined) break;
    dropEntry(oldestKey);
  }
}

// Cada chamador recebe sua própria cópia: um consumidor que muta o resultado
// (sort, push...) não corrompe o cache nem os demais chamadores. Os valores
// são JSON da API do Canvas, então o round-trip JSON é seguro.
function toJson(value) {
  return value === undefined ? undefined : JSON.stringify(value);
}
function fromJson(json) {
  return json === undefined ? undefined : JSON.parse(json);
}

/**
 * Opções:
 * - `ttlMs`: validade do valor em cache (padrão 30 s).
 * - `errorTtlMs`: se > 0, a *falha* do fetcher também é cacheada por esse tempo
 *   (cache negativo): chamadas seguintes relançam o mesmo erro sem repetir a
 *   consulta ao Canvas. Padrão 0 (falhas não são cacheadas).
 */
export async function cachedCanvasRead(userId, key, fetcher, options) {
  if (!userId) return fetcher();
  return fromJson(await readShared(userId, key, fetcher, options));
}

async function readShared(userId, key, fetcher, { ttlMs = DEFAULT_TTL_MS, errorTtlMs = 0 } = {}) {
  const fullKey = makeKey(userId, key);
  const now = Date.now();

  const hit = cacheStore.get(fullKey);
  if (hit && hit.expiresAt > now) {
    if (hit.error) throw hit.error;
    return hit.json;
  }
  if (hit) dropEntry(fullKey);

  const existingPromise = inFlightStore.get(fullKey);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = Promise.resolve()
    .then(fetcher)
    .then(
      (value) => {
        const json = toJson(value);
        // Invalidado enquanto estava em voo (novo login, desconexão): o valor é do
        // token antigo; entrega a quem esperava, mas não cacheia.
        if (inFlightStore.get(fullKey) === promise) {
          const size = json?.length ?? 0;
          if (size <= MAX_ENTRY_CHARS) {
            dropEntry(fullKey);
            cacheStore.set(fullKey, { json, error: null, size, expiresAt: Date.now() + ttlMs });
            totalChars += size;
            evictIfNeeded();
          }
        }
        return json;
      },
      (error) => {
        if (errorTtlMs > 0 && inFlightStore.get(fullKey) === promise) {
          dropEntry(fullKey);
          cacheStore.set(fullKey, { json: undefined, error, size: 0, expiresAt: Date.now() + errorTtlMs });
          evictIfNeeded();
        }
        throw error;
      },
    )
    .finally(() => {
      if (inFlightStore.get(fullKey) === promise) inFlightStore.delete(fullKey);
    });

  inFlightStore.set(fullKey, promise);
  return promise;
}

export function invalidateUserCanvasCache(userId, keyPrefix = '') {
  if (!userId) return;
  const prefix = `${userId}:${keyPrefix}`;
  for (const k of [...cacheStore.keys()]) {
    if (k.startsWith(prefix)) dropEntry(k);
  }
  for (const k of inFlightStore.keys()) {
    if (k.startsWith(prefix)) inFlightStore.delete(k);
  }
}

// Corrige um valor já em cache sem buscar de novo no Canvas (ex.: favoritar um
// curso só muda `is_favorite` de um item da lista). Devolve false quando não há
// valor válido em cache ou ainda há uma busca em voo (o chamador invalida).
export function updateUserCanvasCache(userId, key, updater) {
  if (!userId) return false;
  const fullKey = makeKey(userId, key);
  const entry = cacheStore.get(fullKey);
  if (!entry || entry.error || entry.expiresAt <= Date.now() || inFlightStore.has(fullKey)) return false;
  try {
    const json = toJson(updater(fromJson(entry.json)));
    if (json === undefined || json.length > MAX_ENTRY_CHARS) return false;
    totalChars += json.length - entry.size;
    cacheStore.set(fullKey, { ...entry, json, size: json.length });
    return true;
  } catch {
    return false;
  }
}
