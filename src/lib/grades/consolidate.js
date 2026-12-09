// Cálculos da consolidação de notas (funções puras, usadas pela UI e pelo PDF).
// Regras: specs/capabilities/course-grades.md e ADR-0027.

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
      byGroup[i.group] += v;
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

  return { ...data, released, pendingMax, releasedMax, totalMax, aprov, students, groupMax, releasedGroupMax };
}

/** Média da turma, em %, de uma atividade (sem nota = zero). */
export function itemMeanPct(item, pool) {
  return mean(pool.map((s) => ((s.sc(item.id) ?? 0) / item.max) * 100));
}

/** Contagem por situação. */
export function countBySituation(pool) {
  const c = { good: 0, warn: 0, crit: 0 };
  pool.forEach((s) => c[s.sit]++);
  return c;
}

// pt-BR, até 2 casas.
export const fmt = (v, d = 2) =>
  v == null ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
export const pct = (v) => (v == null ? '—' : `${Math.round(v)}%`);

// Degraus da rampa sequencial (8) para o mapa de calor.
export const heatStep = (p) => Math.max(0, Math.min(7, Math.floor(Math.min(p, 100) / 12.5)));
