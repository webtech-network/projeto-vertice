// Lógica pura e isomórfica para cálculo de notas do aluno por curso:
// - desconsidera quizzes (Classic Quizzes e New Quizzes/LTI);
// - seleciona automaticamente um subconjunto de atividades que soma 100 pontos;
// - calcula resumo em tempo real com suporte a edição manual e simulação.

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function toUnits(points) {
  const num = Number(points);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Identifica quizzes do Canvas (Classic Quiz e New Quizzes/LTI).
 * Mantém o invariante do projeto: `quiz_id` (Classic) !== `is_quiz_assignment` (New),
 * mas aqui ambos devem ser desconsiderados.
 */
export function isQuizAssignment(assignment) {
  if (!assignment || typeof assignment !== 'object') return false;
  if (assignment.quiz_id) return true;
  if (assignment.is_quiz_assignment) return true;
  if (Array.isArray(assignment.submission_types) && assignment.submission_types.includes('online_quiz')) {
    return true;
  }
  return false;
}

/**
 * Desconsidera quizzes apenas quando valem 100 ou mais pontos (ex.: quizzes
 * convertidos depois). Quizzes com pontuação < 100 contabilizam normalmente.
 */
export function isExcludedQuiz(assignment) {
  return isQuizAssignment(assignment) && Number(assignment?.points_possible) >= 100;
}

function compareByDueDate(a, b) {
  const da = a?.due_at ? Date.parse(a.due_at) : Number.POSITIVE_INFINITY;
  const db = b?.due_at ? Date.parse(b.due_at) : Number.POSITIVE_INFINITY;
  if (da !== db) return da - db;
  return Number(a?.id ?? 0) - Number(b?.id ?? 0);
}

/**
 * Separa as atividades de um curso em:
 * - `eligible`: não-quiz ou quiz < 100 pts, publicadas (ou sem flag), com `points_possible > 0`
 * - `quizzes`: quizzes com >= 100 pontos (desconsiderados do cálculo)
 * - `zeroPoint`: atividades com 0 pontos ou não publicadas
 */
export function splitCourseAssignments(assignments = []) {
  const eligible = [];
  const quizzes = [];
  const zeroPoint = [];

  for (const item of assignments) {
    if (!item) continue;
    if (isExcludedQuiz(item)) {
      quizzes.push(item);
      continue;
    }
    if (item.published === false || toUnits(item.points_possible) <= 0) {
      zeroPoint.push(item);
      continue;
    }
    eligible.push(item);
  }

  eligible.sort(compareByDueDate);
  quizzes.sort(compareByDueDate);
  zeroPoint.sort(compareByDueDate);

  return { eligible, quizzes, zeroPoint };
}

function itemPriorityWeight(assignment) {
  let weight = 1;
  if (!assignment.omit_from_final_grade) weight += 100_000;
  const sub = assignment.submission;
  if (sub && sub.score != null && Number.isFinite(Number(sub.score))) {
    weight += 1_000;
  } else if (sub && (sub.submitted_at || sub.workflow_state === 'submitted')) {
    weight += 100;
  }
  return weight;
}

/**
 * Seleciona de forma inteligente um subconjunto de atividades elegíveis cuja soma
 * de `points_possible` fecha `targetPoints` (padrão 100).
 *
 * - Se a soma total for <= targetPoints, seleciona todas.
 * - Se for > targetPoints, usa Programação Dinâmica (Subset Sum) em centésimos
 *   reduzidos por MDC para encontrar a combinação exata de 100 pontos (ou a maior
 *   soma <= 100 se nenhuma fechar exatamente), priorizando atividades não omitidas
 *   e já corrigidas/entregues.
 */
function runSubsetSelection(items, targetUnits) {
  const itemUnits = items.map((a) => toUnits(a.points_possible));
  const totalUnits = itemUnits.reduce((acc, u) => acc + u, 0);

  if (totalUnits <= targetUnits) {
    return {
      selectedIds: items.map((a) => Number(a.id)),
      totalPossible: round2(totalUnits / 100),
      exactMatch: totalUnits === targetUnits,
    };
  }

  // Reduz a escala pelo MDC para manter a DP enxuta e rápida
  let scale = targetUnits;
  for (const u of itemUnits) scale = gcd(scale, u);
  const T = Math.round(targetUnits / scale);
  const weights = itemUnits.map((u) => Math.round(u / scale));
  const priorities = items.map(itemPriorityWeight);

  // dp[s] = melhor prioridade acumulada para atingir exatamente a soma `s`, ou -1 se inalcançável
  const dp = new Array(T + 1).fill(-1);
  dp[0] = 0;

  // Matriz compacta de escolhas para reconstrução sem reutilizar itens (N <= 200 típico por curso).
  const keep = items.map(() => new Uint8Array(T + 1));

  for (let i = 0; i < items.length; i++) {
    const w = weights[i];
    if (w > T) continue;
    const p = priorities[i];
    for (let s = T; s >= w; s--) {
      if (dp[s - w] < 0) continue;
      const cand = dp[s - w] + p;
      if (cand > dp[s]) {
        dp[s] = cand;
        keep[i][s] = 1;
      }
    }
  }

  let bestSum = -1;
  if (dp[T] >= 0) {
    bestSum = T;
  } else {
    for (let s = T - 1; s >= 1; s--) {
      if (dp[s] >= 0) {
        bestSum = s;
        break;
      }
    }
  }

  // Caso extremo: todos os itens individuais valem mais que `targetPoints`
  if (bestSum <= 0) {
    let minIdx = 0;
    for (let i = 1; i < items.length; i++) {
      if (itemUnits[i] < itemUnits[minIdx]) minIdx = i;
    }
    return {
      selectedIds: [Number(items[minIdx].id)],
      totalPossible: round2(itemUnits[minIdx] / 100),
      exactMatch: false,
    };
  }

  const pickedIndices = [];
  let cur = bestSum;
  for (let i = items.length - 1; i >= 0 && cur > 0; i--) {
    if (keep[i][cur] === 1) {
      pickedIndices.push(i);
      cur -= weights[i];
    }
  }
  pickedIndices.reverse();

  const selectedIds = pickedIndices.map((idx) => Number(items[idx].id));
  const selectedUnits = pickedIndices.reduce((acc, idx) => acc + itemUnits[idx], 0);

  return {
    selectedIds,
    totalPossible: round2(selectedUnits / 100),
    exactMatch: selectedUnits === targetUnits,
  };
}

export function selectSmart100Points(eligibleAssignments = [], targetPoints = 100) {
  const items = eligibleAssignments.filter((a) => !isExcludedQuiz(a) && toUnits(a?.points_possible) > 0);
  if (items.length === 0) {
    return { selectedIds: [], totalPossible: 0, exactMatch: false };
  }

  const targetUnits = toUnits(targetPoints);
  const nonOmitted = items.filter((a) => !a.omit_from_final_grade);
  const pool = nonOmitted.length > 0 ? nonOmitted : items;
  return runSubsetSelection(pool, targetUnits);
}

export function getSubmissionStatus(assignment) {
  const sub = assignment?.submission;
  if (!sub) return { key: 'pending', label: 'Pendente' };
  if (sub.excused) return { key: 'excused', label: 'Dispensada' };
  if (sub.score != null && Number.isFinite(Number(sub.score))) {
    return { key: 'graded', label: 'Corrigida' };
  }
  if (sub.missing) return { key: 'missing', label: 'Faltando' };
  if (sub.late) return { key: 'late', label: 'Atrasada' };
  if (sub.submitted_at || sub.workflow_state === 'submitted' || sub.workflow_state === 'pending_review') {
    return { key: 'submitted', label: 'Aguardando nota' };
  }
  return { key: 'pending', label: 'Pendente' };
}

/**
 * Calcula os indicadores do curso para o conjunto de atividades selecionadas
 * e eventuais notas simuladas para atividades ainda não corrigidas.
 */
export function computeCourseGradeSummary(
  eligibleAssignments = [],
  selectedIds = [],
  simulatedScores = {},
  targetPoints = 100,
) {
  const selectedSet = new Set((selectedIds || []).map((id) => Number(id)));
  let selectedCount = 0;
  let excusedCount = 0;
  let selectedPossibleUnits = 0;
  let earnedUnits = 0;
  let gradedPossibleUnits = 0;
  let pendingPossibleUnits = 0;
  let simulatedUnits = 0;
  let simulatedGradedPossibleUnits = 0;
  let hasSimulation = false;

  for (const item of eligibleAssignments) {
    const id = Number(item.id);
    if (!selectedSet.has(id)) continue;

    const ptsUnits = toUnits(item.points_possible);
    if (ptsUnits <= 0) continue;

    const sub = item.submission;
    // Atividades dispensadas (excused) não contam na nota final nem nos pontos em aberto.
    if (sub?.excused) {
      excusedCount += 1;
      continue;
    }

    selectedCount += 1;
    selectedPossibleUnits += ptsUnits;

    const isGraded = Boolean(sub && sub.score != null && Number.isFinite(Number(sub.score)));
    const realScoreUnits = isGraded ? Math.round(Number(sub.score) * 100) : 0;

    if (isGraded) {
      earnedUnits += realScoreUnits;
      gradedPossibleUnits += ptsUnits;
    } else {
      pendingPossibleUnits += ptsUnits;
    }

    const simRaw = simulatedScores?.[id] ?? simulatedScores?.[String(id)];
    if (simRaw !== '' && simRaw != null && Number.isFinite(Number(simRaw))) {
      const maxAllowed = Math.max(Number(item.points_possible), isGraded ? Number(sub.score) : 0);
      const clamped = Math.max(0, Math.min(maxAllowed, Number(simRaw)));
      const clampedUnits = Math.round(clamped * 100);
      simulatedUnits += clampedUnits;
      simulatedGradedPossibleUnits += ptsUnits;
      if (!isGraded || clampedUnits !== realScoreUnits) {
        hasSimulation = true;
      }
    } else if (isGraded) {
      simulatedUnits += realScoreUnits;
      simulatedGradedPossibleUnits += ptsUnits;
    }
  }

  const selectedPossiblePoints = round2(selectedPossibleUnits / 100);
  const earnedPoints = round2(earnedUnits / 100);
  const gradedPossiblePoints = round2(gradedPossibleUnits / 100);
  const pendingPossiblePoints = round2(pendingPossibleUnits / 100);
  const simulatedEarnedPoints = round2(simulatedUnits / 100);
  const simulatedGradedPossiblePoints = round2(simulatedGradedPossibleUnits / 100);
  const maxPossiblePoints = round2((earnedUnits + pendingPossibleUnits) / 100);
  const percentageOnGraded =
    gradedPossibleUnits > 0 ? round2((earnedUnits / gradedPossibleUnits) * 100) : null;
  const simulatedPercentage =
    simulatedGradedPossibleUnits > 0 ? round2((simulatedUnits / simulatedGradedPossibleUnits) * 100) : null;

  const targetUnits = toUnits(targetPoints);
  const diffUnits = selectedPossibleUnits - targetUnits;
  let status = 'exact_100';
  if (diffUnits < 0) status = 'under_100';
  else if (diffUnits > 0) status = 'over_100';

  return {
    selectedCount,
    excusedCount,
    selectedPossiblePoints,
    earnedPoints,
    gradedPossiblePoints,
    pendingPossiblePoints,
    simulatedEarnedPoints,
    simulatedGradedPossiblePoints,
    hasSimulation,
    maxPossiblePoints,
    percentageOnGraded,
    simulatedPercentage,
    status,
    deltaToTarget: round2(diffUnits / 100),
  };
}
