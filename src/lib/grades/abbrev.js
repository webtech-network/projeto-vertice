// Abreviações de títulos (grupos e tarefas) para as tabelas da aba Notas. Puro e sem I/O.
// Ex.: "Lista de Exercícios 3" → "LE3"; "Provas" → "Prov."; "Atividade Prática 02" → "AP02".

const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'as', 'os', 'em', 'no', 'na', 'nos', 'nas', 'para', 'por', 'com', 'ao']);

/** Abreviação de um título (máx. `max` caracteres; sem título → ''). */
export function abbreviate(name, max = 6) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  const sig = words.filter((w, i) => i === 0 || !STOP.has(w.toLowerCase()));
  if (sig.length === 0) return '';
  if (sig.length === 1) {
    const w = sig[0];
    return w.length <= 5 ? w : `${w.slice(0, 4)}.`;
  }
  const out = sig
    .map((w) => (/\d/.test(w) ? w : (w.match(/\p{L}/u)?.[0] ?? '').toUpperCase()))
    .join('');
  return out.length > max ? out.slice(0, max) : out;
}

/** Abreviações de uma lista de títulos, sem repetição (colisões ganham sufixo -2, -3…). */
export function abbreviateAll(names, max = 6) {
  const seen = new Map();
  return names.map((n) => {
    const base = abbreviate(n, max);
    const k = (seen.get(base) ?? 0) + 1;
    seen.set(base, k);
    return k === 1 ? base : `${base}-${k}`;
  });
}
