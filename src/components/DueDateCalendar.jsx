'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Settings } from 'lucide-react';
import {
  buildCalendarMonth,
  classifyCanvasAssignmentLevel,
  classifyTaskLevel,
  DEFAULT_POINT_THRESHOLDS,
} from '@/lib/dashboard';
import { getStoredPointThresholds, setStoredPointThresholds } from '@/lib/calendarPreferences';
import { fetchActiveProjects, fetchActiveTasks, localDataKeys } from '@/lib/query/localData';
import { useWorkspaceScope } from './WorkspaceScopeProvider';
import { BASE_WORKSPACE_ID } from '@/lib/workspaces/workspacesRepo';
import { applyFilters, EMPTY_FILTERS } from '@/lib/tasks/filters';

const WEEKDAY_LABELS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const EMPTY = [];

function isSameDate(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function parseTaskDueDate(dueDate) {
  if (!dueDate) return null;
  // `dueDate` no app é `YYYY-MM-DD`: cria Date local no meio do dia para evitar drift de fuso.
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dueDate));
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);
  }
  const parsed = new Date(dueDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export default function DueDateCalendar({
  items,
  loading,
  selectedDate,
  onSelectDate,
  onSelectedItemsChange,
}) {
  const today = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState(() => ({ year: today.getFullYear(), month: today.getMonth() }));
  const [thresholds, setThresholds] = useState(DEFAULT_POINT_THRESHOLDS);
  const [showSettings, setShowSettings] = useState(false);
  const [draftLowMax, setDraftLowMax] = useState(String(DEFAULT_POINT_THRESHOLDS.lowMax));
  const [draftMediumMax, setDraftMediumMax] = useState(String(DEFAULT_POINT_THRESHOLDS.mediumMax));
  const [draftHighMin, setDraftHighMin] = useState(String(DEFAULT_POINT_THRESHOLDS.highMin));

  const { activeWorkspaceId, getVisibleResourceIds } = useWorkspaceScope();
  const tasksQuery = useQuery({ queryKey: localDataKeys.tasks, queryFn: fetchActiveTasks, staleTime: 0 });
  const projectsQuery = useQuery({ queryKey: localDataKeys.projects, queryFn: fetchActiveProjects, staleTime: 0 });

  useEffect(() => {
    const stored = getStoredPointThresholds();
    setThresholds(stored);
    setDraftLowMax(String(stored.lowMax));
    setDraftMediumMax(String(stored.mediumMax));
    setDraftHighMin(String(stored.highMin));
  }, []);

  const canvasItems = useMemo(() => {
    return (items || [])
      .map((item) => {
        const dueAt = new Date(item.dueAt);
        if (Number.isNaN(dueAt.getTime())) return null;
        const classification = classifyCanvasAssignmentLevel(item, thresholds);
        return {
          ...item,
          dueAt,
          source: 'canvas',
          priorityLevel: classification.level,
          isQuiz: classification.isQuiz,
          convertedQuiz: classification.convertedQuiz,
          pointsPossible: classification.pointsPossible,
        };
      })
      .filter(Boolean);
  }, [items, thresholds]);

  const taskItems = useMemo(() => {
    const rawTasks = tasksQuery.data ?? EMPTY;
    const projects = projectsQuery.data ?? EMPTY;
    const scope =
      activeWorkspaceId === BASE_WORKSPACE_ID
        ? null
        : {
            visibleProjectIds: getVisibleResourceIds('project'),
            visibleCourseIds: getVisibleResourceIds('course'),
          };
    const scopedTasks = applyFilters(rawTasks, EMPTY_FILTERS, projects, scope);
    const projectById = new Map(projects.map((p) => [p.id, p]));

    return scopedTasks
      .filter((t) => t.status !== 'DONE' && t.dueDate)
      .map((t) => {
        const dueAt = parseTaskDueDate(t.dueDate);
        if (!dueAt) return null;
        const project = t.projectId ? projectById.get(t.projectId) : null;
        return {
          id: t.id,
          name: t.title,
          dueAt,
          source: 'task',
          status: t.status,
          projectName: project?.name ?? null,
          important: Boolean(t.priority?.important),
          urgent: Boolean(t.priority?.urgent),
          priorityLevel: classifyTaskLevel(t),
        };
      })
      .filter(Boolean);
  }, [tasksQuery.data, projectsQuery.data, activeWorkspaceId, getVisibleResourceIds]);

  const combinedItems = useMemo(() => [...canvasItems, ...taskItems], [canvasItems, taskItems]);
  const { weeks } = useMemo(() => buildCalendarMonth(combinedItems, cursor), [combinedItems, cursor]);

  const selectedDayItems = useMemo(() => {
    if (!selectedDate) return EMPTY;
    for (const week of weeks) {
      for (const day of week) {
        if (day && isSameDate(day.date, selectedDate)) return day.items;
      }
    }
    return combinedItems.filter((i) => isSameDate(i.dueAt, selectedDate));
  }, [weeks, selectedDate, combinedItems]);

  useEffect(() => {
    onSelectedItemsChange?.(selectedDayItems);
  }, [selectedDayItems, onSelectedItemsChange]);

  function goPrevMonth() {
    setCursor(({ year, month }) => (month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 }));
  }

  function goNextMonth() {
    setCursor(({ year, month }) => (month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 }));
  }

  function handleSaveThresholds(e) {
    e.preventDefault();
    const saved = setStoredPointThresholds({
      lowMax: draftLowMax,
      mediumMax: draftMediumMax,
      highMin: draftHighMin,
    });
    setThresholds(saved);
    setDraftLowMax(String(saved.lowMax));
    setDraftMediumMax(String(saved.mediumMax));
    setDraftHighMin(String(saved.highMin));
    setShowSettings(false);
  }

  function handleResetThresholds() {
    const saved = setStoredPointThresholds(DEFAULT_POINT_THRESHOLDS);
    setThresholds(saved);
    setDraftLowMax(String(saved.lowMax));
    setDraftMediumMax(String(saved.mediumMax));
    setDraftHighMin(String(saved.highMin));
    setShowSettings(false);
  }

  return (
    <section className="dashboard-card">
      <div className="calendar-nav">
        <div className="calendar-nav-controls">
          <button type="button" className="btn btn-ghost btn-sm" onClick={goPrevMonth} aria-label="Mês anterior">
            <ChevronLeft size={16} strokeWidth={2} />
          </button>
          <strong>
            {MONTH_LABELS[cursor.month]} {cursor.year}
          </strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={goNextMonth} aria-label="Próximo mês">
            <ChevronRight size={16} strokeWidth={2} />
          </button>
        </div>

        <button
          type="button"
          className={`btn btn-ghost btn-sm calendar-nav-settings${showSettings ? ' active' : ''}`}
          onClick={() => setShowSettings((v) => !v)}
          title="Configurar prioridade por pontos do Canvas"
          aria-label="Configurar prioridade por pontos do Canvas"
          aria-expanded={showSettings}
        >
          <Settings size={15} strokeWidth={1.8} />
        </button>
      </div>

      {showSettings && (
        <form className="calendar-settings-panel" onSubmit={handleSaveThresholds}>
          <p className="field-note" style={{ margin: 0 }}>
            Prioridade das atividades do Canvas por pontuação (quizzes de 100 pts seguem como média):
          </p>
          <div className="calendar-settings-fields">
            <label className="calendar-settings-field">
              <span>Baixa até (pts)</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={draftLowMax}
                onChange={(e) => setDraftLowMax(e.target.value)}
              />
            </label>
            <label className="calendar-settings-field">
              <span>Média até (pts)</span>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={draftMediumMax}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraftMediumMax(val);
                  setDraftHighMin(val);
                }}
              />
            </label>
            <label className="calendar-settings-field">
              <span>Alta a partir de (pts)</span>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={draftHighMin}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraftHighMin(val);
                  setDraftMediumMax(val);
                }}
              />
            </label>
          </div>
          <div className="calendar-settings-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleResetThresholds}>
              Padrão (2 / 8)
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Aplicar
            </button>
          </div>
        </form>
      )}

      {loading && combinedItems.length === 0 ? (
        <p className="lede">Carregando calendário…</p>
      ) : (
        <>
          <div className="calendar-grid calendar-weekdays">
            {WEEKDAY_LABELS.map((w, i) => (
              <span key={i} className="calendar-weekday">
                {w}
              </span>
            ))}
          </div>
          {weeks.map((week, wi) => (
            <div className="calendar-grid" key={wi}>
              {week.map((day, di) =>
                day ? (
                  <button
                    type="button"
                    key={di}
                    className={`calendar-cell${day.items.length ? ' has-items' : ''}${
                      isSameDate(day.date, today) ? ' is-today' : ''
                    }${selectedDate && isSameDate(selectedDate, day.date) ? ' is-selected' : ''}`}
                    onClick={() => onSelectDate?.(day.date)}
                  >
                    <span className="calendar-cell-number">{day.date.getDate()}</span>
                    {day.items.length > 0 && (
                      <span className="calendar-dots" aria-hidden="true">
                        {day.items.slice(0, 4).map((item, idx) => (
                          <span
                            key={`${item.source}-${item.id}-${idx}`}
                            className={`calendar-dot calendar-dot--${item.priorityLevel}${
                              item.submitted ? ' calendar-dot--submitted' : ''
                            }`}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                ) : (
                  <span key={di} className="calendar-cell calendar-cell-blank" />
                ),
              )}
            </div>
          ))}

          <div className="calendar-legend" aria-label="Legenda de prioridades">
            <span className="calendar-legend-item">
              <span className="calendar-dot calendar-dot--low" aria-hidden="true" />
              Baixa (≤ {thresholds.lowMax} pts)
            </span>
            <span className="calendar-legend-item">
              <span className="calendar-dot calendar-dot--medium" aria-hidden="true" />
              Média ({thresholds.lowMax}–{thresholds.mediumMax} pts / Quiz)
            </span>
            <span className="calendar-legend-item">
              <span className="calendar-dot calendar-dot--high" aria-hidden="true" />
              Alta (≥ {thresholds.highMin} pts)
            </span>
          </div>
          {loading && (
            <p className="field-note" role="status" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              Sincronizando atividades do Canvas…
            </p>
          )}
        </>
      )}
    </section>
  );
}
