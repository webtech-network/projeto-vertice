// Regras puras da tela de cursos na visão do aluno
// (specs/capabilities/student-course-overview.md). Sem React nem fetch:
// recebem dados já carregados do Canvas e devolvem o que a tela mostra.

import { selectSmart100Points, splitCourseAssignments } from './studentGrades.js';

export const WINDOW_DAYS = 14; // dias visíveis na linha do tempo
export const PASS_RATIO = 0.6; // ADR-0029: aprovação = 60% dos pontos

const OFFLINE_SUBMISSION = new Set(['none', 'on_paper', 'not_graded']);

export function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

// Diferença em dias de calendário entre o prazo e hoje (negativo = passou).
export function dayOffset(dueAt, today = startOfDay()) {
  if (!dueAt) return null;
  const parsed = new Date(dueAt);
  if (Number.isNaN(parsed.getTime())) return null;
  const due = startOfDay(parsed);
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

/**
 * Atividade do Canvas (`include[]=submission`) → item da tela, ou null quando
 * não conta (não publicada, dispensada ou sem pontos e sem prazo).
 *  s: 'nota' (corrigida), 'entregue' (aguardando nota), 'aberta' ou
 *  'perdida' (vencida e marcada pelo aluno como não entregue; `missedIds`).
 */
export function toItem(assignment, today = startOfDay(), missedIds = null) {
  if (!assignment || assignment.published === false) return null;
  const sub = assignment.submission ?? {};
  if (sub.excused) return null;
  const pts = Number(assignment.points_possible) || 0;
  const d = dayOffset(assignment.due_at, today);
  if (!pts && d == null) return null;

  const hasNumericScore = sub.score != null && Number.isFinite(Number(sub.score));
  const graded = hasNumericScore && (sub.workflow_state === 'graded' || sub.workflow_state === 'submitted' || sub.workflow_state === 'pending_review');
  const submitted = Boolean(sub.submitted_at) || ['submitted', 'pending_review'].includes(sub.workflow_state);
  const types = assignment.submission_types ?? [];
  const offline = types.length > 0 && types.every((t) => OFFLINE_SUBMISSION.has(t));

  let s = 'aberta';
  if (graded) s = 'nota';
  else if (submitted) s = 'entregue';
  // Entrega fora do Canvas (em sala, papel): depois do prazo não é "atrasada",
  // só espera a nota.
  else if (offline && d != null && d < 0) s = 'entregue';
  // Marcada como não entregue: só vale enquanto o Canvas não registrar entrega
  // nem nota e o prazo já tiver passado.
  if (s === 'aberta' && d != null && d < 0 && missedIds?.has(String(assignment.id))) s = 'perdida';

  return {
    id: String(assignment.id),
    name: assignment.name ?? 'Atividade',
    pts,
    d,
    dueAt: assignment.due_at ?? null,
    s,
    n: graded ? Number(sub.score) : null,
    url: assignment.html_url ?? null,
    counts: assignment.omit_from_final_grade !== true && pts > 0,
  };
}

export function toItems(assignments = [], today = startOfDay(), missedIds = null) {
  return (assignments ?? []).map((a) => toItem(a, today, missedIds)).filter(Boolean);
}

// O botão "Marcar como não entregue" só aparece para o que iria para o topo
// como atrasada: publicada, vencida, sem entrega, sem nota e não dispensada.
// Uma já marcada continua elegível (o botão desfaz).
export function canMarkMissed(assignment, today = startOfDay()) {
  const item = toItem(assignment, today);
  return Boolean(item && item.s === 'aberta' && item.d != null && item.d < 0);
}

// Atividades marcadas como "não entregue" viram nota 0 para o resto do app
// (aba Notas), igual ao placar do mapa. Só vale enquanto o Canvas não tiver
// entrega nem nota (mesma regra do botão).
export function applyMissedMarks(assignments = [], missedIds = null, today = startOfDay()) {
  if (!missedIds?.size) return assignments;
  return assignments.map((a) =>
    missedIds.has(String(a.id)) && canMarkMissed(a, today)
      ? { ...a, submission: { ...(a.submission ?? {}), score: 0, missing: true, vertice_missed: true } }
      : a,
  );
}

// Atividades que entram na nota do curso — a mesma seleção da aba Notas: a
// escolha salva do aluno, se houver; senão a "Seleção inteligente (100 pts)".
// `assignments` já com applyMissedMarks, como na aba.
export function gradeSelectionIds(assignments = [], storedIds = null) {
  const { eligible } = splitCourseAssignments(assignments);
  const eligibleIds = new Set(eligible.map((a) => String(a.id)));
  if (Array.isArray(storedIds)) return new Set(storedIds.map(String).filter((id) => eligibleIds.has(id)));
  return new Set(selectSmart100Points(eligible, 100).selectedIds.map(String));
}

// Situação visual de um item na linha do tempo.
export function situation(item) {
  if (item.s !== 'aberta') return item.s;
  if (item.d == null) return 'aberta';
  if (item.d < 0) return 'atrasada';
  if (item.d <= 1) return 'urgente';
  return 'aberta';
}

export function openItems(items = []) {
  return items.filter((i) => i.s === 'aberta' && i.d != null).sort((a, b) => a.d - b.d);
}

export function nextDue(items = []) {
  return openItems(items)[0] ?? null;
}

// Itens que aparecem na linha do tempo: abertos (inclusive atrasados) e
// entregues dentro da janela.
export function timelineItems(items = [], windowDays = WINDOW_DAYS) {
  return items.filter(
    (i) => i.d != null && ((i.s === 'aberta' && i.d < windowDays) || (i.s === 'entregue' && i.d >= 0 && i.d < windowDays)),
  );
}

/**
 * Placar do curso: ganhos (corrigidos), em jogo (ainda sem nota), perdidos
 * (pontos corrigidos que não vieram) e a marca de 60% sobre a escala.
 */
export function scoreboard(items = [], selectedIds = null) {
  const counted = items.filter((i) => (selectedIds ? i.pts > 0 && selectedIds.has(i.id) : i.counts));
  // Não entregue conta como corrigida com zero.
  const graded = counted.filter((i) => i.s === 'nota' || i.s === 'perdida');
  const gained = graded.reduce((t, i) => t + (i.n ?? 0), 0);
  const worth = graded.reduce((t, i) => t + i.pts, 0);
  const inPlay = counted.filter((i) => i.s !== 'nota' && i.s !== 'perdida').reduce((t, i) => t + i.pts, 0);
  const scale = Math.max(100, worth + inPlay);
  const cut = scale * PASS_RATIO;
  return {
    gained,
    worth,
    lost: Math.max(0, worth - gained),
    inPlay,
    scale,
    cut,
    missing: Math.max(0, cut - gained),
    gradedCount: graded.length,
  };
}

export function formatNumber(n) {
  return (Math.round(n * 10) / 10).toLocaleString('pt-BR');
}

export function scoreSentence(p) {
  if (!p.gradedCount) return 'Nenhuma nota ainda';
  if (!p.missing) return `Já passou dos ${formatNumber(p.cut)}`;
  if (p.missing <= p.inPlay) return `Precisa de ${Math.ceil((p.missing / p.inPlay) * 100)}% do resto`;
  return `${formatNumber(p.cut)} fora do alcance`;
}

// Quanto do que falta já está em jogo (maior = mais difícil). Sem notas, -1.
export function difficulty(p) {
  if (!p.gradedCount) return -1;
  if (p.inPlay) return p.missing / p.inPlay;
  return p.missing ? 2 : 0;
}

export function atRisk(p) {
  return p.gradedCount > 0 && p.missing > p.inPlay * 0.7;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * Frase do topo: "Você tem 2 entregas atrasadas, 1 para hoje e 4 nas
 * próximas duas semanas." `urgent` = [{ item }] já filtrados na janela.
 */
export function summarySentence(urgent = [], failedCourseNames = []) {
  const late = urgent.filter((x) => x.item.d < 0).length;
  const today = urgent.filter((x) => x.item.d === 0).length;
  const rest = urgent.length - late - today;
  const parts = [];
  if (late) parts.push(plural(late, 'entrega atrasada', 'entregas atrasadas'));
  if (today) parts.push(late ? `${today} para hoje` : `${plural(today, 'entrega', 'entregas')} para hoje`);
  if (rest) {
    parts.push(parts.length ? `${rest} nas próximas duas semanas` : `${plural(rest, 'entrega', 'entregas')} nas próximas duas semanas`);
  }
  let text = parts.length
    ? `Você tem ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}` : parts[0]}.`
    : 'Nada para entregar nas próximas duas semanas.';
  if (failedCourseNames.length) text += ` Faltam os prazos de ${failedCourseNames.join(' e ')}, que não carregaram.`;
  return text;
}

// "hoje", "amanhã", "ontem", dia da semana (até 6 dias) ou "12 dez".
export function relativeDay(d, today = startOfDay()) {
  if (d === 0) return 'hoje';
  if (d === 1) return 'amanhã';
  if (d === -1) return 'ontem';
  const x = new Date(today);
  x.setDate(x.getDate() + d);
  if (d > 1 && d < 7) return x.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
  return x.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ');
}

export function dueSentence(item, today = startOfDay()) {
  if (item.s === 'entregue') return 'entregue, aguardando nota';
  if (item.d == null) return 'sem prazo';
  if (item.d < 0) return `atrasada há ${plural(-item.d, 'dia', 'dias')}`;
  const time = item.dueAt
    ? new Date(item.dueAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h').replace('h00', 'h')
    : '23h59';
  return `${relativeDay(item.d, today)}, às ${time}`;
}

export function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

// Diâmetro do círculo na linha do tempo: cresce com os pontos.
export function dotSize(pts) {
  return Math.round(11 + Math.min(pts, 40) * 0.55);
}

/**
 * Identifica se a turma é teórica ou laboratório pelo código numérico inicial
 * do `course_code` (ex.: `(4350100) ...` -> Teórico; `(4350101) ...` -> Lab).
 * Retorna `{ key: 'teorico' | 'lab', label: 'Teórico' | 'Lab' }` ou `null`.
 */
export function courseModality(course) {
  const code = String(course?.course_code ?? '').trim();
  const match = code.match(/^\(?(\d{4,})\)?(?=$|[^/\d])/);
  if (!match) return null;
  const num = match[1];
  return num.endsWith('00')
    ? { key: 'teorico', label: 'Teórico' }
    : { key: 'lab', label: 'Lab' };
}

/**
 * Extrai título limpo, local (campus), horário/turno e código numérico do curso
 * a partir de `course.name` e `course.course_code` para exibição enxuta nos cartões.
 */
export function parseCourseMeta(course) {
  const rawName = String(course?.name ?? '').trim();
  const parts = rawName.split(/\s+[–-]\s+/).map((p) => p.trim()).filter(Boolean);

  let location = null;
  let shift = null;
  let hasCanvasMeta = false;

  for (const part of parts.slice(1)) {
    const campusMatch = part.match(/^Campus\s+(.+)$/i);
    if (campusMatch) {
      location = campusMatch[1].trim();
      hasCanvasMeta = true;
      continue;
    }
    if (/^(Manhã|Tarde|Noite|Integral|Matutino|Vespertino|Noturno)$/i.test(part)) {
      shift = part[0].toUpperCase() + part.slice(1).toLowerCase();
      hasCanvasMeta = true;
      continue;
    }
    if (/^\d{4}\/\d$/.test(part) || /^[A-Z]{2,5}$/.test(part)) {
      hasCanvasMeta = true;
    }
  }

  const title = (hasCanvasMeta || parts.length >= 3) && parts[0] ? parts[0] : rawName;

  const rawCode = String(course?.course_code ?? '').trim();
  const numMatch = rawCode.match(/^\(?(\d{4,})\)?(?=$|[^/\d])/);
  const code = numMatch ? numMatch[1] : rawCode || null;

  return { title, location, shift, code };
}

/**
 * Ordena as seções (atalhos) na ordem das abas salva pelo aluno. Abas que não
 * são seções (ex.: de professor) são ignoradas; seções que faltam na ordem
 * salva (ordem antiga) vão para o fim, na ordem original, sem repetir.
 */
export function orderSectionsByTabs(sections, tabsOrder = []) {
  const byTab = new Map(sections.map((s) => [s.tab, s]));
  const seen = new Set();
  const ordered = [];
  for (const tab of tabsOrder) {
    const s = byTab.get(tab);
    if (s && !seen.has(s)) {
      seen.add(s);
      ordered.push(s);
    }
  }
  return [...ordered, ...sections.filter((s) => !seen.has(s))];
}

/**
 * Os 7 dias (segunda a domingo) da semana exibida no mapa, deslocada
 * `weekOffset` semanas a partir da semana de `today`. `d` é o deslocamento
 * em dias a partir de hoje.
 */
export function getWeekDays(today, weekOffset = 0) {
  const dow = (today.getDay() + 6) % 7;
  const startOffset = -dow + weekOffset * 7;
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = startOffset + i;
    const date = new Date(today);
    date.setDate(date.getDate() + d);
    out.push({ d, date, isToday: d === 0, weekend: [0, 6].includes(date.getDay()) });
  }
  return out;
}

/**
 * Distribui as entregas de um curso na semana exibida do mapa.
 * `before`: só as **atrasadas** (abertas com prazo antes de hoje) que ficam
 * antes do primeiro dia exibido — uma entrega no prazo nunca vai para "Antes".
 * `byCol`: coluna da grade (2 = primeiro dia) → entregas abertas/entregues do dia.
 */
export function weekMapItems(items, days) {
  const first = days[0]?.d ?? 0;
  const last = days[days.length - 1]?.d ?? 6;
  const before = items
    .filter((i) => i.s === 'aberta' && i.d != null && i.d < 0 && i.d < first)
    .sort((a, b) => a.d - b.d);
  const byCol = new Map();
  for (const item of items) {
    if (item.d == null || item.d < first || item.d > last) continue;
    if (item.s !== 'aberta' && item.s !== 'entregue') continue;
    const col = item.d - first + 2;
    byCol.set(col, [...(byCol.get(col) ?? []), item]);
  }
  return { before, byCol };
}

/**
 * Pílula do cabeçalho: atrasadas e cursos com 60+ dentre os avaliados.
 * Mesmo recorte do resumo: só os favoritos (ou todos, se não houver
 * favorito), e só os cursos cujas atividades já carregaram.
 */
export function headerStats(rows) {
  const fav = rows.filter((r) => r.course.is_favorite);
  const scope = (fav.length ? fav : rows).filter((r) => !r.loading.atividades && !r.failed.atividades);
  const lateCount = scope.reduce((sum, r) => sum + openItems(r.items).filter((i) => i.d < 0).length, 0);
  const graded = scope.filter((r) => r.board.gradedCount > 0);
  return {
    lateCount,
    approvedCount: graded.filter((r) => !r.board.missing).length,
    gradedCoursesCount: graded.length,
    hasStats: graded.length > 0 || lateCount > 0,
  };
}

/**
 * Aplica os filtros rápidos do cabeçalho do Painel de Cursos (`'late'` ou `'below60'`).
 * Cursos ainda carregando ou com falha nunca passam nos filtros ativos.
 */
export function matchesQuickFilter(row, quickFilter) {
  if (!quickFilter) return true;
  if (row?.loading?.atividades || row?.failed?.atividades) return false;
  if (quickFilter === 'late') {
    return openItems(row.items ?? []).some((i) => i.d < 0);
  }
  if (quickFilter === 'below60') {
    return (row.board?.gradedCount ?? 0) > 0 && (row.board?.missing ?? 0) > 0;
  }
  return true;
}
