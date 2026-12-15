// Cálculos da consolidação de notas (funções puras, usadas pela UI e pelo PDF).
// Regras: specs/capabilities/course-grades.md, ADR-0029 (modo `points`) e ADR-0032 (modo `canvas`:
// pesos de grupo e regras de descarte).
import { evaluateCourse } from './gradeRules.js';

export const APROV_PCT = 60;

export const SIT = {
  good: { cls: 'good', icon: '✓', label: 'Já atingiu 60 %' },
  warn: { cls: 'warn', icon: '!', label: 'Depende dos pendentes' },
  crit: { cls: 'crit', icon: '✕', label: 'Não alcança 60 %' },
};

export const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export function median(a) {
  if (!a.length) return null;
  const b = [...a].sort((x, y) => x - y);
  const m = b.length >> 1;
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
}

/** Deriva totais, situação e atividade do payload cru da rota. */
export function consolidate(data) {
  return data?.grading?.mode === 'canvas' ? consolidateCanvas(data) : consolidatePoints(data);
}

/**
 * Modo `canvas` (ADR-0032): nota na escala 0–100 do Canvas, com pesos de grupo, descarte por aluno e
 * dispensadas fora do grupo. `total` = nota final com pendentes em zero; `max` = pendentes valendo o
 * máximo; as contribuições por grupo são pontos dessa escala (= peso efetivo do grupo).
 */
function consolidateCanvas(data) {
  const { items, groups } = data;
  const weighted = Boolean(data.grading?.weighted);
  const ruleGroups = groups.map((g) => ({ id: g.id, weight: Number(g.weight) || 0, rules: g.rules || null }));
  const released = items.filter((i) => !i.pending);
  const evalWith = (entries) => evaluateCourse({ groups: ruleGroups, entries, weighted });
  const entry = (i, score) => ({ id: i.id, group: i.group, score, total: i.max });

  // Aluno perfeito: define o teto de cada grupo (tudo / só o já lançado).
  const perfectAll = evalWith(items.map((i) => entry(i, i.max)));
  const perfectReleased = evalWith(items.map((i) => entry(i, i.pending ? 0 : i.max)));
  const groupMax = perfectAll.byGroup;
  const releasedGroupMax = perfectReleased.byGroup;
  const totalMax = round2(perfectAll.total);
  const releasedMax = round2(perfectReleased.total);
  const pendingMax = Math.max(0, round2(totalMax - releasedMax));
  const pendingByGroup = Object.fromEntries(
    groups.map((g) => [g.id, Math.max(0, (groupMax[g.id] ?? 0) - (releasedGroupMax[g.id] ?? 0))]),
  );
  const aprov = APROV_PCT; // nota 0–100: corte de 60 pontos

  const students = data.students.map((s) => {
    const sc = (id) => s.scores[String(id)];
    const excused = new Set((s.excused || []).map(Number));
    const own = items.filter((i) => !excused.has(i.id));
    const atual = evalWith(own.map((i) => entry(i, i.pending ? 0 : (sc(i.id) ?? 0))));
    const awaiting = new Set((s.awaiting || []).map(Number));
    const melhor = evalWith(
      own.map((i) => entry(i, i.pending || (sc(i.id) == null && awaiting.has(i.id)) ? i.max : (sc(i.id) ?? 0))),
    );
    const missing = released.filter((i) => sc(i.id) == null && !excused.has(i.id)).map((i) => i.short);
    const entregues = released.filter((i) => (sc(i.id) ?? 0) > 0).length;
    const total = atual.total;
    const max = melhor.total;
    const sit = total >= aprov ? 'good' : max >= aprov ? 'warn' : 'crit';
    return {
      ...s,
      sc,
      total,
      byGroup: atual.byGroup,
      missing,
      max,
      sit,
      entregues,
      dropped: new Set([...atual.dropped].filter((id) => !items.find((i) => i.id === id)?.pending)),
      excusedIds: excused,
      active: s.state !== 'inactive' && entregues >= released.length / 2,
    };
  });

  return {
    ...data,
    released,
    pendingMax,
    releasedMax,
    totalMax,
    aprov,
    students,
    groupMax,
    releasedGroupMax,
    pendingByGroup,
  };
}

const round2 = (v) => Math.round(v * 100) / 100;

function consolidatePoints(data) {
  const { items, groups } = data;
  const released = items.filter((i) => !i.pending);
  const pendingMax = items.filter((i) => i.pending).reduce((a, i) => a + i.max, 0);
  const releasedMax = released.reduce((a, i) => a + i.max, 0);
  const totalMax = releasedMax + pendingMax;
  const aprov = (totalMax * APROV_PCT) / 100;

  const students = data.students.map((s) => {
    const sc = (id) => s.scores[String(id)];
    const byGroup = Object.fromEntries(groups.map((g) => [g.id, 0]));
    let total = 0;
    for (const i of released) {
      const v = sc(i.id) ?? 0;
      total += v;
      byGroup[i.group] = (byGroup[i.group] ?? 0) + v;
    }
    const missing = released.filter((i) => sc(i.id) == null).map((i) => i.short);
    const entregues = released.filter((i) => (sc(i.id) ?? 0) > 0).length;
    // Entregas aguardando correção ainda podem valer o máximo da tarefa.
    const awaiting = new Set((s.awaiting || []).map(Number));
    const awaitingMax = released.filter((i) => sc(i.id) == null && awaiting.has(i.id)).reduce((a, i) => a + i.max, 0);
    const max = total + pendingMax + awaitingMax;
    const sit = total >= aprov ? 'good' : max >= aprov ? 'warn' : 'crit';
    return {
      ...s,
      sc,
      total,
      byGroup,
      missing,
      max,
      sit,
      entregues,
      dropped: new Set(),
      active: s.state !== 'inactive' && entregues >= released.length / 2,
    };
  });

  const groupMax = Object.fromEntries(
    groups.map((g) => [g.id, items.filter((i) => i.group === g.id).reduce((a, i) => a + i.max, 0)]),
  );
  const releasedGroupMax = Object.fromEntries(
    groups.map((g) => [g.id, released.filter((i) => i.group === g.id).reduce((a, i) => a + i.max, 0)]),
  );
  const pendingByGroup = Object.fromEntries(
    groups.map((g) => [g.id, items.filter((i) => i.pending && i.group === g.id).reduce((a, i) => a + i.max, 0)]),
  );

  return {
    ...data,
    released,
    pendingMax,
    releasedMax,
    totalMax,
    aprov,
    students,
    groupMax,
    releasedGroupMax,
    pendingByGroup,
  };
}

/**
 * Recorta a consolidação a um grupo de atividades: totais, máximos, situação (60 % do
 * grupo) e médias passam a valer só para ele. "Ativo" continua sendo uma propriedade
 * do aluno no curso (não muda com o recorte). Sem grupo → devolve `c` como está.
 */
export function scopeToGroup(c, groupId) {
  if (groupId == null || groupId === '') return c;
  const gid = String(groupId);
  const groups = c.groups.filter((g) => String(g.id) === gid);
  if (groups.length === 0) return c;
  const items = c.items.filter((i) => String(i.group) === gid);
  const base = consolidate({ ...c, items, groups, students: c.students });
  const activeById = new Map(c.students.map((s) => [s.id, s.active]));
  return { ...base, students: base.students.map((s) => ({ ...s, active: activeById.get(s.id) ?? s.active })) };
}

/**
 * Filtros da lista de alunos (busca, situação, só com atividades sem nota). Com
 * `studentId`, vale só o aluno escolhido — os demais filtros ficam ocultos na UI.
 */
export function filterStudents(students, { search = '', sit = 'all', onlyMissing = false, studentId = '' } = {}) {
  if (studentId) return students.filter((s) => String(s.id) === String(studentId));
  const term = search.trim().toLowerCase();
  return students.filter((s) => {
    if (sit !== 'all' && s.sit !== sit) return false;
    if (onlyMissing && s.missing.length === 0) return false;
    if (term && !s.name.toLowerCase().includes(term)) return false;
    return true;
  });
}

/** Desvio-padrão populacional (null com menos de 2 valores). */
export function stdev(a) {
  if (!Array.isArray(a) || a.length < 2) return null;
  const m = mean(a);
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
}

/**
 * Histograma dos totais (0..max, `bins` faixas) + curva normal ajustada (média e desvio da
 * turma), na escala de contagem de alunos. `ok` é falso sem dispersão (menos de 2 alunos ou
 * todos com a mesma nota): nesse caso não há curva a desenhar.
 */
export function normalCurveData(totals, max, bins = 8) {
  const vals = (totals || []).filter((v) => Number.isFinite(v));
  const n = vals.length;
  const m = mean(vals);
  const sd = stdev(vals);
  const top = max > 0 ? max : Math.max(1, ...vals);
  const w = top / bins;
  const hist = Array.from({ length: bins }, (_, i) => ({ from: i * w, to: (i + 1) * w, count: 0 }));
  vals.forEach((v) => hist[Math.max(0, Math.min(bins - 1, Math.floor(v / w)))].count++);
  const ok = n >= 2 && sd != null && sd > 0;
  const curve = ok
    ? Array.from({ length: 41 }, (_, k) => {
        const x = (top * k) / 40;
        return { x, y: ((n * w) / (sd * Math.sqrt(2 * Math.PI))) * Math.exp(-((x - m) ** 2) / (2 * sd * sd)) };
      })
    : [];
  return { ok, n, mean: m, sd, max: top, bins: hist, curve };
}

/**
 * Atividades com lançamento de notas pendente: `none` = nenhuma nota lançada para a turma;
 * `partial` = há notas, mas alguns alunos (do `pool`) ainda estão sem nota.
 */
export function pendingActivities(c, pool) {
  const base = Array.isArray(pool) ? pool : [];
  const out = [];
  for (const item of c.items) {
    if (item.pending) {
      out.push({ item, kind: 'none', missing: base.length, total: base.length });
      continue;
    }
    const missing = base.filter((s) => s.sc(item.id) == null).length;
    if (missing > 0) out.push({ item, kind: 'partial', missing, total: base.length });
  }
  return out.sort((a, b) => (a.kind === b.kind ? b.missing - a.missing : a.kind === 'none' ? -1 : 1));
}

/**
 * Conferência com a nota final do Canvas (`canvasFinal`, 0–100). Só faz sentido com `scope = all`
 * (o escopo SIS é uma regra do Vértice). Diferenças podem vir de notas não postadas, dispensas ou
 * tarefas invisíveis ao aluno. Devolve null quando não há o que conferir.
 */
export function reconcileWithCanvas(c, tolerance = 0.5) {
  if (!c || c.scope !== 'all') return null;
  const rows = c.students.filter((s) => s.canvasFinal != null && Number.isFinite(Number(s.canvasFinal)));
  if (rows.length === 0) return null;
  const k = c.grading?.mode === 'canvas' ? 1 : 100 / (c.totalMax || 1);
  const diffs = rows.map((s) => {
    const ours = s.total * k;
    const canvas = Number(s.canvasFinal);
    return { id: s.id, name: s.name, ours, canvas, diff: ours - canvas };
  });
  return { checked: rows.length, mismatches: diffs.filter((d) => Math.abs(d.diff) > tolerance) };
}

/** Média da turma, em %, de uma atividade (sem nota = zero). */
export function itemMeanPct(item, pool) {
  if (!item || !item.max || item.max <= 0 || !Array.isArray(pool) || pool.length === 0) return null;
  return mean(pool.map((s) => ((s.sc(item.id) ?? 0) / item.max) * 100));
}

/** Percentil `p` (0–1) por interpolação linear (método do Excel/NumPy). Vazio → null. */
export function percentile(values, p) {
  if (!values.length) return null;
  const b = [...values].sort((x, y) => x - y);
  const idx = (b.length - 1) * Math.min(1, Math.max(0, p));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return b[lo] + (b[hi] - b[lo]) * (idx - lo);
}

/**
 * Estatísticas de uma atividade sobre `pool` (sem nota conta zero, como `itemMeanPct`), em pontos:
 * média, mediana, desvio-padrão populacional, mínimo, máximo, quartis, % de alunos com ≥ 60 % do
 * valor e nº de alunos sem nota. Sem alunos → null.
 */
export function itemStats(item, pool) {
  if (!item || !(item.max > 0) || !Array.isArray(pool) || pool.length === 0) return null;
  const vals = pool.map((s) => s.sc(item.id) ?? 0);
  const m = mean(vals);
  return {
    n: vals.length,
    semNota: pool.filter((s) => s.sc(item.id) == null).length,
    mean: m,
    meanPct: (m / item.max) * 100,
    median: median(vals),
    sd: stdev(vals),
    min: Math.min(...vals),
    max: Math.max(...vals),
    q1: percentile(vals, 0.25),
    q3: percentile(vals, 0.75),
    aprovPct: (vals.filter((v) => (v / item.max) * 100 >= APROV_PCT).length / vals.length) * 100,
    // dispersão relativa ao valor da tarefa (comparável entre tarefas de pesos diferentes)
    sdPct: ((stdev(vals) ?? 0) / item.max) * 100,
    // alunos por faixa de aproveitamento: <20, 20–40, 40–60, 60–80, ≥80 %
    bands: vals.reduce(
      (acc, v) => {
        const k = Math.min(4, Math.max(0, Math.floor(((v / item.max) * 100) / 20)));
        acc[k] += 1;
        return acc;
      },
      [0, 0, 0, 0, 0],
    ),
  };
}

/**
 * Sinalizações entre as tarefas (`rows` = [{item, st}]): maiores/menores médias, maior dispersão,
 * mais alunos abaixo de 60 % e mais sem nota. Marca `k` tarefas por critério (k = 1 até 5 tarefas,
 * 2 até 8, senão 3); com menos de 2 tarefas não há o que comparar. Empates entram juntos.
 */
export function itemInsights(rows) {
  const list = (rows || []).filter((r) => r.st);
  const flags = new Map(); // item.id -> [{ key, label, tone }]
  const add = (id, f) => flags.set(id, [...(flags.get(id) || []), f]);
  const none = { flags, best: null, worst: null, spread: null, below: null, missing: null };
  if (list.length < 2) return none;
  const k = list.length <= 5 ? 1 : list.length <= 8 ? 2 : 3;
  const pick = (by, dir, minValue = -Infinity) => {
    const sorted = [...list].sort((x, y) => dir * (by(y) - by(x)) || x.item.id - y.item.id);
    const edge = by(sorted[Math.min(k, sorted.length) - 1]);
    return sorted.filter((r) => dir * (by(r) - edge) >= 0 && by(r) > minValue);
  };
  const mp = (r) => r.st.meanPct;
  for (const r of pick(mp, 1)) add(r.item.id, { key: 'best', label: '▲ Maior média', tone: 'good' });
  for (const r of pick(mp, -1)) add(r.item.id, { key: 'worst', label: '▼ Menor média', tone: 'crit' });
  for (const r of pick((r) => r.st.sdPct, 1, 0)) add(r.item.id, { key: 'spread', label: '≈ Maior dispersão', tone: 'warn' });
  for (const r of pick((r) => r.st.semNota, 1, 0)) add(r.item.id, { key: 'missing', label: '○ Mais sem nota', tone: 'muted' });
  const top = (by, dir = 1) => [...list].sort((x, y) => dir * (by(y) - by(x)) || x.item.id - y.item.id)[0];
  return {
    flags,
    best: top(mp),
    worst: top(mp, -1),
    spread: top((r) => r.st.sdPct),
    below: top((r) => 100 - r.st.aprovPct),
    missing: top((r) => r.st.semNota),
  };
}

/** Posição no ranking da turma (empates recebem a mesma posição). */
export function studentRank(students, student) {
  if (!Array.isArray(students) || !student) return 0;
  return 1 + students.filter((x) => x.total > student.total).length;
}

/** Contagem por situação. */
export function countBySituation(pool) {
  const c = { good: 0, warn: 0, crit: 0 };
  pool.forEach((s) => c[s.sit]++);
  return c;
}

/**
 * Destaques da turma para a visão geral (quando nenhum aluno específico está filtrado):
 * maiores notas, menores notas, alunos com mais atividades sem nota e atividades
 * com menor e maior média da turma.
 */
export function computeClassHighlights(c, pool, limit = 3) {
  const safePool = Array.isArray(pool) ? pool : [];
  const byDesc = [...safePool].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));
  const byAsc = [...safePool].sort((a, b) => a.total - b.total || a.name.localeCompare(b.name, 'pt-BR'));

  const topStudents = byDesc.slice(0, limit);
  const bottomStudents = byAsc.slice(0, limit);
  const mostMissing = [...safePool]
    .filter((s) => s.missing.length > 0)
    .sort((a, b) => b.missing.length - a.missing.length || a.total - b.total)
    .slice(0, limit);

  const released = Array.isArray(c?.released) ? c.released : [];
  const activityMeans = safePool.length
    ? released
        .map((item) => {
          const meanPct = itemMeanPct(item, safePool);
          const meanPts = meanPct == null ? null : (meanPct * item.max) / 100;
          return { item, meanPct, meanPts };
        })
        .filter((x) => x.meanPct != null)
        .sort((a, b) => a.meanPct - b.meanPct)
    : [];

  return {
    topStudents,
    bottomStudents,
    mostMissing,
    lowestActivity: activityMeans[0] ?? null,
    highestActivity: activityMeans.length > 0 ? activityMeans[activityMeans.length - 1] : null,
  };
}

// pt-BR. Notas e pontos: no máximo UMA casa decimal, sempre exibida (45,0 · 7,5), para
// que colunas numéricas alinhadas à direita fiquem uniformes.
export const fmt = (v, d = 1) =>
  v == null || !Number.isFinite(Number(v))
    ? '—'
    : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (v) => (v == null ? '—' : `${Math.round(v)}%`);

// Degraus da rampa sequencial (8) para o mapa de calor.
export const heatStep = (p) => Math.max(0, Math.min(7, Math.floor(Math.min(p, 100) / 12.5)));
