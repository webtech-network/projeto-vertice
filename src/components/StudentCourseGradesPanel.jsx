'use client';

import { useEffect, useMemo, useState } from 'react';
import { useIsRestoring } from '@tanstack/react-query';
import {
  Sparkles,
  CheckSquare,
  Square,
  RotateCw,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Info,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCourseStudentGradesQuery } from '@/lib/query/canvasQueries';
import { useMissedAssignments } from '@/lib/missedAssignments';
import { applyMissedMarks } from '@/lib/studentOverview';
import {
  isQuizAssignment,
  splitCourseAssignments,
  selectSmart100Points,
  computeCourseGradeSummary,
  getSubmissionStatus,
} from '@/lib/studentGrades';
import {
  getStoredCourseGradeSelection,
  setStoredCourseGradeSelection,
} from '@/lib/studentGradePreferences';
import { ensureUiPreferencesSynced } from './UiPreferencesSync';
import StudentGradesConsolidation from './StudentGradesConsolidation';

function formatPoints(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

function formatDueDate(iso) {
  if (!iso) return 'Sem prazo';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Sem prazo';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export default function StudentCourseGradesPanel({
  courseId,
  courseName = '',
  courseCode = '',
  courseHtmlUrl = '',
}) {
  const isRestoring = useIsRestoring();
  // 'simulacao' = meta de 100 pontos e simulação; 'consolidacao' = situação (60 %) e PDF.
  const [view, setView] = useState('simulacao');
  const gradesQuery = useCourseStudentGradesQuery(courseId, {
    enabled: Boolean(courseId) && !isRestoring,
  });

  // "Não entregue" (aba Atividades) conta como nota 0, como no mapa de cursos.
  const { map: missedMap } = useMissedAssignments();
  const missedForCourse = missedMap[String(courseId)];
  const { eligible, quizzes, zeroPoint } = useMemo(
    () => splitCourseAssignments(applyMissedMarks(gradesQuery.data || [], new Set(missedForCourse ?? []))),
    [gradesQuery.data, missedForCourse],
  );

  const smartResult = useMemo(() => selectSmart100Points(eligible, 100), [eligible]);
  const courseKey = courseId != null ? String(courseId) : null;

  const [activitySearch, setActivitySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | graded | pending
  const [showQuizzes, setShowQuizzes] = useState(false);
  const [selectedIdsState, setSelectedIdsState] = useState(null);
  const [simulations, setSimulations] = useState({});
  const [editingSimIds, setEditingSimIds] = useState({});
  const [prefsVersion, setPrefsVersion] = useState(0);

  // Reseta estado local ao trocar de curso para não herdar seleção/simulações do curso anterior.
  useEffect(() => {
    setActivitySearch('');
    setStatusFilter('all');
    setShowQuizzes(false);
    setSelectedIdsState(null);
    setSimulations({});
    setEditingSimIds({});
  }, [courseId]);

  useEffect(() => {
    let cancelled = false;
    ensureUiPreferencesSynced().then(() => {
      if (!cancelled) setPrefsVersion((v) => v + 1);
    });
    const onChange = () => setPrefsVersion((v) => v + 1);
    window.addEventListener('vertice:student-grade-selections-change', onChange);
    return () => {
      cancelled = true;
      window.removeEventListener('vertice:student-grade-selections-change', onChange);
    };
  }, []);

  const activeSelectedIds = useMemo(() => {
    if (!courseKey) return [];
    const eligibleIds = new Set(eligible.map((a) => Number(a.id)));
    if (Array.isArray(selectedIdsState)) {
      return selectedIdsState.filter((id) => eligibleIds.has(Number(id)));
    }
    const stored = getStoredCourseGradeSelection(courseKey);
    if (Array.isArray(stored)) {
      return stored.filter((id) => eligibleIds.has(Number(id)));
    }
    return smartResult.selectedIds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseKey, selectedIdsState, eligible, smartResult.selectedIds, prefsVersion]);

  const activeSelectedSet = useMemo(() => new Set(activeSelectedIds.map(Number)), [activeSelectedIds]);

  const summary = useMemo(
    () => computeCourseGradeSummary(eligible, activeSelectedIds, simulations, 100),
    [eligible, activeSelectedIds, simulations],
  );

  const isUsingSmartPreset = useMemo(() => {
    if (activeSelectedIds.length !== smartResult.selectedIds.length) return false;
    const smartSet = new Set(smartResult.selectedIds);
    return activeSelectedIds.every((id) => smartSet.has(id));
  }, [activeSelectedIds, smartResult.selectedIds]);

  function updateCourseSelection(nextIds) {
    if (!courseKey) return;
    const unique = [...new Set(nextIds.map(Number))];
    setSelectedIdsState(unique);
    setStoredCourseGradeSelection(courseKey, unique, { syncRemote: true });
  }

  function handleToggleAssignment(assignmentId) {
    const id = Number(assignmentId);
    if (activeSelectedSet.has(id)) {
      updateCourseSelection(activeSelectedIds.filter((item) => item !== id));
    } else {
      updateCourseSelection([...activeSelectedIds, id]);
    }
  }

  function handleApplySmart() {
    updateCourseSelection(smartResult.selectedIds);
  }

  function handleSelectAll() {
    updateCourseSelection(eligible.map((a) => Number(a.id)));
  }

  function handleClearAll() {
    updateCourseSelection([]);
  }

  function handleSimulationChange(assignmentId, rawValue) {
    setSimulations((prev) => ({
      ...prev,
      [assignmentId]: rawValue,
    }));
  }

  function handleClearCourseSimulations() {
    setSimulations({});
    setEditingSimIds({});
  }

  const visibleEligible = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return eligible.filter((item) => {
      if (q && !String(item.name || '').toLowerCase().includes(q)) return false;
      const status = getSubmissionStatus(item);
      if (statusFilter === 'graded') return status.key === 'graded';
      if (statusFilter === 'pending') return status.key !== 'graded' && status.key !== 'excused';
      return true;
    });
  }, [eligible, activitySearch, statusFilter]);

  const earnedPctOn100 = Math.min(100, Math.max(0, summary.earnedPoints));
  const simEarnedPctOn100 = Math.min(100, Math.max(0, summary.simulatedEarnedPoints));
  const barEarnedPct =
    summary.hasSimulation && summary.simulatedEarnedPoints < summary.earnedPoints
      ? simEarnedPctOn100
      : earnedPctOn100;
  const simDelta = summary.hasSimulation ? Math.max(0, summary.simulatedEarnedPoints - summary.earnedPoints) : 0;
  const simPctOn100 = Math.min(100 - barEarnedPct, simDelta);
  const displayedEarned = summary.hasSimulation ? summary.simulatedEarnedPoints : summary.earnedPoints;
  const displayedPct = summary.hasSimulation ? summary.simulatedPercentage : summary.percentageOnGraded;

  return (
    <section className="notas-course-panel notas-course-panel--embedded">
      <header className="notas-panel-header">
        <div>
          {courseName ? <h2>{courseName}</h2> : null}
          <p className="notas-panel-subtitle">
            {courseCode ? `${courseCode} · ` : ''}
            {eligible.length} atividades elegíveis
            {quizzes.length > 0 ? ` · ${quizzes.length} quiz(zes) 100+ pts desconsiderado(s)` : ''}
            {zeroPoint.length > 0 ? ` · ${zeroPoint.length} sem nota/rascunho` : ''}
          </p>
        </div>
        <div className="notas-panel-header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => gradesQuery.refetch()}
            disabled={gradesQuery.isFetching}
            title="Atualizar notas do Canvas"
          >
            <RotateCw size={14} className={gradesQuery.isFetching ? 'spin' : ''} aria-hidden="true" />
            <span>{gradesQuery.isFetching ? 'Atualizando...' : 'Atualizar'}</span>
          </button>
          {courseHtmlUrl && (
            <a
              href={`${courseHtmlUrl}/grades`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              title="Abrir notas no Canvas"
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>Canvas</span>
            </a>
          )}
        </div>
      </header>

      <div className="gr-subtabs" role="tablist" aria-label="Visões das suas notas" style={{ marginBottom: '1rem' }}>
        {[
          ['simulacao', 'Meta de 100 pts e simulação'],
          ['consolidacao', 'Consolidação e PDF'],
        ].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'consolidacao' ? (
        <StudentGradesConsolidation courseId={courseId} courseName={courseName || courseCode} />
      ) : (isRestoring || (gradesQuery.isPending && !gradesQuery.data)) ? (
        <div className="notas-loading">Carregando atividades e notas...</div>
      ) : gradesQuery.error ? (
        <div className="notas-error">
          <p>Erro ao carregar atividades: {gradesQuery.error.message}</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => gradesQuery.refetch()}>
            Tentar novamente
          </button>
        </div>
      ) : eligible.length === 0 ? (
        <div className="notas-empty-inline">
          Nenhuma atividade pontuada elegível encontrada neste curso.
          {quizzes.length > 0 ? ` (${quizzes.length} quiz(zes) de 100+ pts desconsiderado(s).)` : ''}
        </div>
      ) : (
        <>
          <div className="notas-kpi-grid">
            <div className="notas-kpi-card">
              <span className="notas-kpi-label">{summary.hasSimulation ? 'Nota simulada' : 'Nota obtida'}</span>
              <strong className="notas-kpi-value">
                {formatPoints(displayedEarned)}
                <span className="notas-kpi-unit"> pts</span>
              </strong>
              <span className="notas-kpi-meta">
                {summary.hasSimulation
                  ? `Real: ${formatPoints(summary.earnedPoints)} pts · ${formatPoints(summary.simulatedGradedPossiblePoints)} pts considerados`
                  : `Em ${formatPoints(summary.gradedPossiblePoints)} pts já corrigidos`}
              </span>
            </div>

            <div className={`notas-kpi-card notas-kpi-card--status-${summary.status}`}>
              <span className="notas-kpi-label">Pontos considerados (meta 100)</span>
              <strong className="notas-kpi-value">
                {formatPoints(summary.selectedPossiblePoints)}
                <span className="notas-kpi-unit"> / 100 pts</span>
              </strong>
              <span className="notas-kpi-badge">
                {summary.status === 'exact_100' && (
                  <>
                    <CheckCircle2 size={13} aria-hidden="true" /> Total fechado em 100 pts
                  </>
                )}
                {summary.status === 'under_100' && (
                  <>
                    <Info size={13} aria-hidden="true" /> Faltam {formatPoints(Math.abs(summary.deltaToTarget))} pts para
                    100
                  </>
                )}
                {summary.status === 'over_100' && (
                  <>
                    <AlertTriangle size={13} aria-hidden="true" /> Excede 100 pts em{' '}
                    {formatPoints(summary.deltaToTarget)} pts
                  </>
                )}
              </span>
            </div>

            <div className="notas-kpi-card">
              <span className="notas-kpi-label">
                {summary.hasSimulation ? 'Aproveitamento simulado' : 'Aproveitamento atual'}
              </span>
              <strong className="notas-kpi-value">
                {displayedPct != null ? `${formatPoints(displayedPct)}%` : '—'}
              </strong>
              <span className="notas-kpi-meta">
                {summary.hasSimulation && summary.percentageOnGraded != null
                  ? `Real: ${formatPoints(summary.percentageOnGraded)}% · ${summary.selectedCount}/${eligible.length} selecionadas`
                  : `${summary.selectedCount} de ${eligible.length} atividades selecionadas`}
              </span>
            </div>

            <div className="notas-kpi-card">
              <span className="notas-kpi-label">
                {summary.hasSimulation ? 'Máximo possível (real)' : 'Máximo possível'}
              </span>
              <strong className="notas-kpi-value">
                {formatPoints(summary.maxPossiblePoints)}
                <span className="notas-kpi-unit"> pts</span>
              </strong>
              <span className="notas-kpi-meta">
                {summary.pendingPossiblePoints > 0
                  ? `+${formatPoints(summary.pendingPossiblePoints)} pts em aberto`
                  : 'Todas as selecionadas corrigidas'}
              </span>
            </div>
          </div>

          <div className="notas-progress-wrap" aria-label="Progresso rumo a 100 pontos">
            <div className="notas-progress-bar">
              <div
                className="notas-progress-fill notas-progress-fill--earned"
                style={{ width: `${barEarnedPct}%` }}
              />
              {simPctOn100 > 0 && (
                <div className="notas-progress-fill notas-progress-fill--sim" style={{ width: `${simPctOn100}%` }} />
              )}
            </div>
            <div className="notas-progress-legend">
              <span>
                <i className="dot dot--earned" /> Obtido ({formatPoints(summary.earnedPoints)} pts)
              </span>
              {summary.hasSimulation && (
                <span>
                  <i className="dot dot--sim" /> Simulado ({formatPoints(summary.simulatedEarnedPoints)} pts)
                </span>
              )}
              <span>Restante das selecionadas em aberto: {formatPoints(summary.pendingPossiblePoints)} pts</span>
            </div>
          </div>

          <div className="notas-toolbar">
            <div className="notas-toolbar-actions">
              <button
                type="button"
                className={`btn-smart${isUsingSmartPreset ? ' is-active' : ''}`}
                onClick={handleApplySmart}
                title="Seleciona automaticamente atividades elegíveis cuja soma feche 100 pontos"
              >
                <Sparkles size={15} aria-hidden="true" />
                <span>Seleção inteligente (100 pts)</span>
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleSelectAll}>
                <CheckSquare size={14} aria-hidden="true" />
                <span>Selecionar todas</span>
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearAll}>
                <Square size={14} aria-hidden="true" />
                <span>Limpar</span>
              </button>
              {summary.hasSimulation && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleClearCourseSimulations}
                  title="Remover todas as notas simuladas deste curso"
                >
                  <X size={14} aria-hidden="true" />
                  <span>Limpar simulações</span>
                </button>
              )}
            </div>

            <div className="notas-toolbar-filters">
              <div className="notas-filter-pills" role="group" aria-label="Filtrar por situação">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'graded', label: 'Corrigidas' },
                  { id: 'pending', label: 'Pendentes' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`notas-filter-pill${statusFilter === opt.id ? ' is-active' : ''}`}
                    onClick={() => setStatusFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="notas-search-box">
                <Search size={14} aria-hidden="true" />
                <input
                  type="search"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Buscar atividade..."
                  aria-label="Buscar atividade"
                />
              </div>
            </div>
          </div>

          {visibleEligible.length === 0 ? (
            <div className="notas-empty-inline">Nenhuma atividade corresponde ao filtro ou busca atual.</div>
          ) : (
            <div className="notas-activity-list" role="list">
              {visibleEligible.map((item) => {
                const id = Number(item.id);
                const checked = activeSelectedSet.has(id);
                const status = getSubmissionStatus(item);
                const isExcused = status.key === 'excused';
                const maxPts = Number(item.points_possible) || 0;
                const score = item.submission?.score != null ? Number(item.submission.score) : null;
                const simVal = simulations[id] ?? '';
                const isGraded = !isExcused && score != null && Number.isFinite(score);
                const hasSimVal = !isExcused && simVal !== '' && Number.isFinite(Number(simVal));
                const isSimEditorOpen = !isExcused && (!isGraded || hasSimVal || Boolean(editingSimIds[id]));
                const maxAllowed = Math.max(maxPts, isGraded ? score : 0);
                const effectiveScore = hasSimVal
                  ? Math.max(0, Math.min(maxAllowed, Number(simVal)))
                  : isGraded
                    ? score
                    : null;
                const itemPct =
                  effectiveScore != null && maxPts > 0 ? Math.min(100, (effectiveScore / maxPts) * 100) : 0;

                return (
                  <div
                    key={id}
                    role="listitem"
                    className={`notas-activity-row${checked ? ' is-selected' : ' is-excluded'}`}
                  >
                    <label className="notas-activity-check">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleAssignment(id)}
                        aria-label={`Considerar ${item.name}`}
                      />
                    </label>

                    <div className="notas-activity-main" onClick={() => handleToggleAssignment(id)}>
                      <div className="notas-activity-title-row">
                        <span className="notas-activity-name">{item.name}</span>
                        {isQuizAssignment(item) && (
                          <span className="notas-tag notas-tag--quiz" title="Quiz contabilizado (< 100 pontos)">
                            Quiz
                          </span>
                        )}
                        {item.omit_from_final_grade && (
                          <span
                            className="notas-tag notas-tag--muted"
                            title="Marcada no Canvas como omitida da nota final"
                          >
                            Omitida no Canvas
                          </span>
                        )}
                      </div>
                      <div className="notas-activity-meta">
                        <span>Entrega: {formatDueDate(item.due_at)}</span>
                        <span className={`notas-status-badge notas-status-badge--${status.key}`}>{status.label}</span>
                        {hasSimVal && <span className="notas-tag notas-tag--sim">Simulada</span>}
                      </div>
                    </div>

                    <div className="notas-activity-score-col">
                      {isExcused ? (
                        <div className="notas-score-display">
                          <span>Dispensada</span>
                        </div>
                      ) : isSimEditorOpen ? (
                        <div className="notas-sim-input-wrap">
                          <input
                            type="number"
                            min="0"
                            max={maxAllowed}
                            step="0.5"
                            value={simVal}
                            onChange={(e) => handleSimulationChange(id, e.target.value)}
                            placeholder={isGraded ? formatPoints(score) : 'Simular'}
                            aria-label={`Simular nota para ${item.name}`}
                            className="notas-sim-input"
                          />
                          <span className="notas-sim-max">/ {formatPoints(maxPts)} pts</span>
                          {(isGraded || hasSimVal) && (
                            <button
                              type="button"
                              className="notas-sim-clear"
                              title="Limpar simulação desta atividade"
                              aria-label={`Limpar simulação de ${item.name}`}
                              onClick={() => {
                                handleSimulationChange(id, '');
                                setEditingSimIds((prev) => ({ ...prev, [id]: false }));
                              }}
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="notas-score-display">
                          <strong>{formatPoints(score)}</strong>
                          <span> / {formatPoints(maxPts)} pts</span>
                          <button
                            type="button"
                            className="notas-sim-toggle"
                            title="Simular outra nota para esta atividade"
                            aria-label={`Simular outra nota para ${item.name}`}
                            onClick={() => {
                              setEditingSimIds((prev) => ({ ...prev, [id]: true }));
                              if (simVal === '') handleSimulationChange(id, String(score));
                            }}
                          >
                            <SlidersHorizontal size={12} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      <div className="notas-mini-bar">
                        <div
                          className={`notas-mini-bar-fill${hasSimVal ? ' is-sim' : ''}`}
                          style={{ width: `${itemPct}%` }}
                        />
                      </div>
                    </div>

                    {item.html_url && (
                      <a
                        href={item.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="notas-activity-link"
                        title="Abrir atividade no Canvas"
                      >
                        <ExternalLink size={15} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {quizzes.length > 0 && (
            <div className="notas-quizzes-footer">
              <button
                type="button"
                className="notas-quizzes-toggle"
                onClick={() => setShowQuizzes((v) => !v)}
                aria-expanded={showQuizzes}
              >
                {showQuizzes ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                <span>Quizzes de 100+ pts desconsiderados automaticamente ({quizzes.length})</span>
              </button>
              {showQuizzes && (
                <ul className="notas-quizzes-list">
                  {quizzes.map((q) => (
                    <li key={q.id}>
                      <span>{q.name}</span>
                      <span className="notas-quizzes-pts">
                        {q.points_possible ? `${formatPoints(q.points_possible)} pts` : 'Sem pontuação'}
                        {q.submission?.score != null ? ` · Nota: ${formatPoints(q.submission.score)}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
