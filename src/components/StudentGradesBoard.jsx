'use client';

import { useEffect, useMemo, useState } from 'react';
import { useIsRestoring, useQueries, useQuery } from '@tanstack/react-query';
import {
  Sparkles,
  CheckSquare,
  Square,
  RotateCw,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronRight,
  Award,
  AlertTriangle,
  CheckCircle2,
  Info,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  canvasKeys,
  fetchCourses,
  fetchCourseStudentGrades,
} from '@/lib/query/canvasQueries';
import { STALE } from '@/lib/query/queryClient';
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

function formatPoints(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '');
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

export default function StudentGradesBoard() {
  const isRestoring = useIsRestoring();
  const coursesQuery = useQuery({
    queryKey: canvasKeys.courses,
    queryFn: fetchCourses,
    staleTime: STALE.volatile,
    enabled: !isRestoring,
  });

  const studentCourses = useMemo(() => {
    const list = coursesQuery.data || [];
    const filtered = list.filter(
      (c) => Array.isArray(c.user_roles) && (c.user_roles.includes('student') || c.user_roles.includes('observer')),
    );
    return [...filtered].sort((a, b) => {
      if (Boolean(b.is_favorite) !== Boolean(a.is_favorite)) return b.is_favorite ? 1 : -1;
      return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
    });
  }, [coursesQuery.data]);

  // Busca as atividades de todos os cursos de aluno em paralelo (com cache
  // persistido no IndexedDB) para ocultar cursos vazios automaticamente.
  const courseGradeQueries = useQueries({
    queries: studentCourses.map((course) => ({
      queryKey: canvasKeys.studentGrades(course.id),
      queryFn: () => fetchCourseStudentGrades(course.id),
      staleTime: STALE.volatile,
      enabled: !isRestoring,
    })),
  });

  const courseEntries = useMemo(() => {
    return studentCourses
      .map((course, idx) => {
        const query = courseGradeQueries[idx];
        const raw = query?.data || [];
        const split = splitCourseAssignments(raw);
        const isPending = Boolean(query?.isPending && !query?.data);
        const isEmpty = !isPending && !query?.error && split.eligible.length === 0;
        return { course, query, split, isPending, isEmpty };
      })
      .filter((entry) => !entry.isEmpty);
  }, [studentCourses, courseGradeQueries]);

  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [courseSearch, setCourseSearch] = useState('');
  const [activitySearch, setActivitySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | graded | pending
  const [showQuizzes, setShowQuizzes] = useState(false);

  // Mapa por curso: { [courseId]: number[] | null }
  const [selectionsByCourse, setSelectionsByCourse] = useState({});
  // Simulações por curso: { [courseId]: { [assignmentId]: string } }
  const [simulationsByCourse, setSimulationsByCourse] = useState({});
  // Itens já corrigidos com editor de simulação aberto
  const [editingSimIds, setEditingSimIds] = useState({});
  const [prefsVersion, setPrefsVersion] = useState(0);

  // Garante que preferências do Postgres tenham sido sincronizadas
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

  // Seleciona o primeiro curso não-vazio automaticamente
  useEffect(() => {
    if (courseEntries.length === 0) {
      setSelectedCourseId(null);
      return;
    }
    const stillExists = courseEntries.some((entry) => String(entry.course.id) === String(selectedCourseId));
    if (!selectedCourseId || !stillExists) {
      setSelectedCourseId(courseEntries[0].course.id);
    }
  }, [courseEntries, selectedCourseId]);

  const activeEntry = useMemo(
    () => courseEntries.find((entry) => String(entry.course.id) === String(selectedCourseId)) || null,
    [courseEntries, selectedCourseId],
  );

  const activeCourse = activeEntry?.course || null;
  const gradesQuery = activeEntry?.query || null;
  const { eligible, quizzes, zeroPoint } = activeEntry?.split || { eligible: [], quizzes: [], zeroPoint: [] };

  const smartResult = useMemo(() => selectSmart100Points(eligible, 100), [eligible]);
  const activeCourseKey = activeCourse ? String(activeCourse.id) : null;

  // Resolve os IDs selecionados para o curso ativo:
  // 1) estado em memória -> 2) localStorage/Postgres -> 3) algoritmo inteligente 100 pts
  const activeSelectedIds = useMemo(() => {
    if (!activeCourseKey) return [];
    const eligibleIds = new Set(eligible.map((a) => Number(a.id)));
    const inMemory = selectionsByCourse[activeCourseKey];
    if (Array.isArray(inMemory)) {
      return inMemory.filter((id) => eligibleIds.has(Number(id)));
    }
    const stored = getStoredCourseGradeSelection(activeCourseKey);
    if (Array.isArray(stored)) {
      return stored.filter((id) => eligibleIds.has(Number(id)));
    }
    return smartResult.selectedIds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCourseKey, selectionsByCourse, eligible, smartResult.selectedIds, prefsVersion]);

  const activeSelectedSet = useMemo(() => new Set(activeSelectedIds.map(Number)), [activeSelectedIds]);
  const activeSimulations = useMemo(
    () => (activeCourseKey ? simulationsByCourse[activeCourseKey] || {} : {}),
    [activeCourseKey, simulationsByCourse],
  );

  const summary = useMemo(
    () => computeCourseGradeSummary(eligible, activeSelectedIds, activeSimulations, 100),
    [eligible, activeSelectedIds, activeSimulations],
  );

  const isUsingSmartPreset = useMemo(() => {
    if (activeSelectedIds.length !== smartResult.selectedIds.length) return false;
    const smartSet = new Set(smartResult.selectedIds);
    return activeSelectedIds.every((id) => smartSet.has(id));
  }, [activeSelectedIds, smartResult.selectedIds]);

  function updateCourseSelection(nextIds) {
    if (!activeCourseKey) return;
    const unique = [...new Set(nextIds.map(Number))];
    setSelectionsByCourse((prev) => ({ ...prev, [activeCourseKey]: unique }));
    setStoredCourseGradeSelection(activeCourseKey, unique, { syncRemote: true });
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
    if (!activeCourseKey) return;
    setSimulationsByCourse((prev) => ({
      ...prev,
      [activeCourseKey]: {
        ...(prev[activeCourseKey] || {}),
        [assignmentId]: rawValue,
      },
    }));
  }

  function handleClearCourseSimulations() {
    if (!activeCourseKey) return;
    setSimulationsByCourse((prev) => {
      const next = { ...prev };
      delete next[activeCourseKey];
      return next;
    });
    setEditingSimIds({});
  }

  const visibleEntries = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return courseEntries;
    return courseEntries.filter(
      ({ course }) =>
        String(course.name || '').toLowerCase().includes(q) ||
        String(course.course_code || '').toLowerCase().includes(q),
    );
  }, [courseEntries, courseSearch]);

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

  if (isRestoring || (coursesQuery.isPending && !coursesQuery.data)) {
    return (
      <div className="notas-empty">
        <p>Carregando seus cursos de aluno...</p>
      </div>
    );
  }

  if (coursesQuery.error) {
    return (
      <div className="notas-empty">
        <p>Não foi possível carregar seus cursos: {coursesQuery.error.message}</p>
        <button type="button" className="btn-secondary" onClick={() => coursesQuery.refetch()}>
          Tentar novamente
        </button>
      </div>
    );
  }

  if (studentCourses.length === 0 || courseEntries.length === 0) {
    return (
      <div className="notas-empty">
        <Award size={32} strokeWidth={1.6} />
        <h2>Nenhum curso com atividades pontuadas encontrado</h2>
        <p>
          Esta aba exibe apenas cursos em que você está matriculado como aluno e que possuem atividades pontuadas
          (excluindo quizzes de 100+ pontos).
        </p>
      </div>
    );
  }

  const earnedPctOn100 = Math.min(100, Math.max(0, summary.earnedPoints));
  const simDelta = summary.hasSimulation ? Math.max(0, summary.simulatedEarnedPoints - summary.earnedPoints) : 0;
  const simPctOn100 = Math.min(100 - earnedPctOn100, simDelta);
  const displayedEarned = summary.hasSimulation ? summary.simulatedEarnedPoints : summary.earnedPoints;
  const displayedPct = summary.hasSimulation ? summary.simulatedPercentage : summary.percentageOnGraded;

  return (
    <div className="notas-board">
      <section className="notas-course-picker" aria-label="Cursos como aluno">
        <div className="notas-course-picker-header">
          <span className="notas-section-label">Seus cursos com atividades ({courseEntries.length})</span>
          {courseEntries.length > 5 && (
            <div className="notas-search-box notas-search-box--compact">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Filtrar curso..."
                aria-label="Filtrar cursos"
              />
            </div>
          )}
        </div>

        <div className="notas-course-tabs" role="tablist" aria-label="Selecionar curso">
          {visibleEntries.map(({ course, split, isPending }) => {
            const active = activeCourse && String(course.id) === String(activeCourse.id);
            return (
              <button
                key={course.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`notas-course-pill${active ? ' is-active' : ''}`}
                onClick={() => {
                  setSelectedCourseId(course.id);
                  setActivitySearch('');
                  setStatusFilter('all');
                  setShowQuizzes(false);
                }}
              >
                <span className="notas-course-pill-code">
                  {course.course_code || 'Curso'}
                  {!isPending ? ` · ${split.eligible.length} ativ.` : ''}
                </span>
                <span className="notas-course-pill-name">{course.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {activeCourse && (
        <section className="notas-course-panel">
          <header className="notas-panel-header">
            <div>
              <h2>{activeCourse.name}</h2>
              <p className="notas-panel-subtitle">
                {activeCourse.course_code ? `${activeCourse.course_code} · ` : ''}
                {eligible.length} atividades elegíveis
                {quizzes.length > 0 ? ` · ${quizzes.length} quiz(zes) 100+ pts desconsiderado(s)` : ''}
                {zeroPoint.length > 0 ? ` · ${zeroPoint.length} sem nota/rascunho` : ''}
              </p>
            </div>
            <div className="notas-panel-header-actions">
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => gradesQuery?.refetch()}
                disabled={gradesQuery?.isFetching}
                title="Atualizar notas do Canvas"
              >
                <RotateCw size={14} className={gradesQuery?.isFetching ? 'spin' : ''} aria-hidden="true" />
                <span>{gradesQuery?.isFetching ? 'Atualizando...' : 'Atualizar'}</span>
              </button>
              {activeCourse.html_url && (
                <a
                  href={`${activeCourse.html_url}/grades`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary btn-sm"
                  title="Abrir notas no Canvas"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  <span>Canvas</span>
                </a>
              )}
            </div>
          </header>

          {gradesQuery?.isPending && !gradesQuery?.data ? (
            <div className="notas-loading">Carregando atividades e notas de {activeCourse.name}...</div>
          ) : gradesQuery?.error ? (
            <div className="notas-error">
              <p>Erro ao carregar atividades: {gradesQuery.error.message}</p>
              <button type="button" className="btn-secondary btn-sm" onClick={() => gradesQuery.refetch()}>
                Tentar novamente
              </button>
            </div>
          ) : (
            <>
              <div className="notas-kpi-grid">
                <div className="notas-kpi-card">
                  <span className="notas-kpi-label">
                    {summary.hasSimulation ? 'Nota simulada' : 'Nota obtida'}
                  </span>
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
                        <Info size={13} aria-hidden="true" /> Faltam {formatPoints(Math.abs(summary.deltaToTarget))} pts
                        para 100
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
                  <span className="notas-kpi-label">Máximo possível</span>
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
                    style={{ width: `${earnedPctOn100}%` }}
                  />
                  {simPctOn100 > 0 && (
                    <div
                      className="notas-progress-fill notas-progress-fill--sim"
                      style={{ width: `${simPctOn100}%` }}
                    />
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
                  <button type="button" className="btn-secondary btn-sm" onClick={handleSelectAll}>
                    <CheckSquare size={14} aria-hidden="true" />
                    <span>Selecionar todas</span>
                  </button>
                  <button type="button" className="btn-secondary btn-sm" onClick={handleClearAll}>
                    <Square size={14} aria-hidden="true" />
                    <span>Limpar</span>
                  </button>
                  {summary.hasSimulation && (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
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
                <div className="notas-empty-inline">
                  Nenhuma atividade corresponde ao filtro ou busca atual.
                </div>
              ) : (
                <div className="notas-activity-list" role="list">
                  {visibleEligible.map((item) => {
                    const id = Number(item.id);
                    const checked = activeSelectedSet.has(id);
                    const status = getSubmissionStatus(item);
                    const maxPts = Number(item.points_possible) || 0;
                    const score = item.submission?.score != null ? Number(item.submission.score) : null;
                    const simVal = activeSimulations[id] ?? '';
                    const isGraded = score != null && Number.isFinite(score);
                    const hasSimVal = simVal !== '' && Number.isFinite(Number(simVal));
                    const isSimEditorOpen = !isGraded || hasSimVal || Boolean(editingSimIds[id]);
                    const effectiveScore = hasSimVal
                      ? Math.max(0, Math.min(maxPts, Number(simVal)))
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
                            <span className={`notas-status-badge notas-status-badge--${status.key}`}>
                              {status.label}
                            </span>
                            {hasSimVal && <span className="notas-tag notas-tag--sim">Simulada</span>}
                          </div>
                        </div>

                        <div className="notas-activity-score-col">
                          {isSimEditorOpen ? (
                            <div className="notas-sim-input-wrap">
                              <input
                                type="number"
                                min="0"
                                max={maxPts}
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
                            rel="noreferrer"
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
      )}
    </div>
  );
}
