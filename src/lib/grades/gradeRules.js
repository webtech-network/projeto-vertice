// Pesos de grupo e regras de descarte do Canvas (ADR-0032). Funções puras e sem I/O.
// Porte de `lib/grade_calculator.rb` (instructure/canvas-lms): descarte por grupo e nota final
// ponderada ou por pontos. Onde o Canvas resolve o descarte por bisecção numérica, aqui se usa o
// ótimo exato (Dinkelbach); empates são resolvidos pelo id da tarefa, como no Canvas.

const EPS = 1e-12;

const toInt = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * Normaliza `rules` de um assignment group do Canvas. Ausente, vazio ou sem efeito → null.
 * @returns {{dropLowest:number, dropHighest:number, neverDrop:number[]}|null}
 */
export function normalizeRules(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const dropLowest = toInt(raw.drop_lowest ?? raw.dropLowest);
  const dropHighest = toInt(raw.drop_highest ?? raw.dropHighest);
  const never = raw.never_drop ?? raw.neverDrop;
  const neverDrop = Array.isArray(never) ? never.map(Number).filter(Number.isFinite) : [];
  if (!dropLowest && !dropHighest) return null;
  return { dropLowest, dropHighest, neverDrop };
}

/** Texto curto da regra de descarte de um grupo (null sem regra). */
export function ruleLabel(rules) {
  if (!rules) return null;
  const parts = [];
  const one = (n, sing, plur) => (n === 1 ? `a ${sing}` : `as ${n} ${plur}`);
  if (rules.dropLowest) parts.push(one(rules.dropLowest, 'menor nota', 'menores notas'));
  if (rules.dropHighest) parts.push(one(rules.dropHighest, 'maior nota', 'maiores notas'));
  let text = `descarta ${parts.join(' e ')}`;
  if (rules.neverDrop?.length) {
    text += ` (${rules.neverDrop.length} ${rules.neverDrop.length === 1 ? 'tarefa protegida' : 'tarefas protegidas'})`;
  }
  return text;
}

const sum = (list, key) => list.reduce((a, e) => a + e[key], 0);

function ratio(chosen, cant) {
  const t = sum(chosen, 'total') + sum(cant, 'total');
  return t > 0 ? (sum(chosen, 'score') + sum(cant, 'score')) / t : 0;
}

// Mantém `keep` itens: os de melhor ('best') ou pior ('worst') aproveitamento ponderado, de modo a
// maximizar (best) ou minimizar (worst) a razão nota/possível do grupo (incluindo as protegidas).
function keepHelper(items, keep, cant, mode) {
  if (items.length <= keep) return items;
  const byId = (a, b) => a.id - b.id;
  const pointed = [...items, ...cant].some((e) => e.total > 0);
  if (!pointed) {
    const sorted = [...items].sort((a, b) => a.score - b.score || byId(a, b));
    return mode === 'best' ? sorted.slice(sorted.length - keep) : sorted.slice(0, keep);
  }
  const sign = mode === 'best' ? -1 : 1;
  const pick = (q) =>
    [...items]
      .map((e) => ({ e, r: e.total > 0 ? e.score - q * e.total : e.score }))
      .sort((a, b) => sign * (a.r - b.r) || byId(a.e, b.e))
      .slice(0, keep)
      .map((x) => x.e);
  let chosen = [...items].sort(byId).slice(0, keep);
  let q = ratio(chosen, cant);
  for (let i = 0; i < 64; i++) {
    chosen = pick(q);
    const q2 = ratio(chosen, cant);
    if (Math.abs(q2 - q) < EPS) break;
    q = q2;
  }
  return chosen;
}

/**
 * Aplica as regras de descarte de um grupo.
 * @param {{id:number, score:number, total:number}[]} entries tarefas do grupo (já sem dispensadas)
 * @returns {{kept:object[], dropped:object[]}}
 */
export function dropAssignments(entries, rules) {
  const list = Array.isArray(entries) ? entries : [];
  if (!rules || (!rules.dropLowest && !rules.dropHighest)) return { kept: list, dropped: [] };

  const never = new Set((rules.neverDrop || []).map(Number));
  const cant = list.filter((e) => never.has(e.id));
  const droppable = list.filter((e) => !never.has(e.id)).sort((a, b) => a.id - b.id);
  if (droppable.length === 0) return { kept: cant, dropped: [] };

  let dl = rules.dropLowest || 0;
  let dh = rules.dropHighest || 0;
  if (dl >= droppable.length) dl = droppable.length - 1;
  if (dl + dh >= droppable.length) dh = 0;
  const keepHighest = droppable.length - dl;
  const keepLowest = keepHighest - dh;

  let kept = keepHelper(droppable, keepHighest, cant, 'best');
  kept = keepHelper(kept, keepLowest, cant, 'worst');
  const keptSet = new Set(kept.map((e) => e.id));
  return {
    kept: [...cant, ...kept],
    dropped: droppable.filter((e) => !keptSet.has(e.id)),
  };
}

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Nota do curso na escala do Canvas (0–100; mais de 100 só com pesos somando acima de 100).
 * @param {{
 *   groups: {id:number, weight?:number, rules?:object|null}[],
 *   entries: {id:number, group:number, score:number, total:number}[],
 *   weighted: boolean,
 * }} input `entries` já sem dispensadas; sem nota = score 0.
 * @returns {{total:number, byGroup:Record<string, number>, dropped:Set<number>, fullWeight:number}}
 */
export function evaluateCourse({ groups, entries, weighted }) {
  const per = groups.map((g) => {
    const mine = entries.filter((e) => e.group === g.id);
    const { kept, dropped } = dropAssignments(mine, g.rules || null);
    return { g, score: sum(kept, 'score'), possible: sum(kept, 'total'), dropped };
  });
  const relevant = per.filter((x) => x.possible > 0);
  const byGroup = Object.fromEntries(groups.map((g) => [g.id, 0]));
  const dropped = new Set(per.flatMap((x) => x.dropped.map((e) => e.id)));

  let total = 0;
  let fullWeight = 0;
  if (weighted) {
    fullWeight = relevant.reduce((a, x) => a + (Number(x.g.weight) || 0), 0);
    if (fullWeight > 0) {
      const scale = fullWeight < 100 ? 100 / fullWeight : 1;
      for (const x of relevant) {
        const v = (x.score / x.possible) * (Number(x.g.weight) || 0) * scale;
        byGroup[x.g.id] = v;
        total += v;
      }
    }
  } else {
    const possible = relevant.reduce((a, x) => a + x.possible, 0);
    if (possible > 0) {
      for (const x of relevant) {
        const v = (x.score / possible) * 100;
        byGroup[x.g.id] = v;
        total += v;
      }
    }
  }
  return { total: round2(total), byGroup, dropped, fullWeight };
}
