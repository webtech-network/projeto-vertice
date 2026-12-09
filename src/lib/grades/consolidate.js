// Cálculos da consolidação de notas (funções puras, usadas pela UI e pelo PDF).
// Regras: specs/capabilities/course-grades.md e ADR-0029.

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
    const max = total + pendingMax;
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

/** Média da turma, em %, de uma atividade (sem nota = zero). */
export function itemMeanPct(item, pool) {
  if (!item || !item.max || item.max <= 0 || !Array.isArray(pool) || pool.length === 0) return null;
  return mean(pool.map((s) => ((s.sc(item.id) ?? 0) / item.max) * 100));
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

// pt-BR, até 2 casas.
export const fmt = (v, d = 2) =>
  v == null ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
export const pct = (v) => (v == null ? '—' : `${Math.round(v)}%`);

// Degraus da rampa sequencial (8) para o mapa de calor.
export const heatStep = (p) => Math.max(0, Math.min(7, Math.floor(Math.min(p, 100) / 12.5)));
