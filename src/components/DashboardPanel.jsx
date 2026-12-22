'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useDashboardSummaryQuery, cacheStatus } from '@/lib/query/canvasQueries';
import { useViewRole } from './ViewRoleProvider';
import DashboardStat from './DashboardStats';
import DashboardCalendar from './DashboardCalendar';
import RecentDeadlines from './RecentDeadlines';
import DashboardDoingTasks from './DashboardDoingTasks';
import DashboardShortcuts from './DashboardShortcuts';
import PendingGradingList from './PendingGradingList';
import PendingTodoList from './PendingTodoList';
import DashboardOverview from './DashboardOverview';

const EMPTY_SUMMARY = {
  courses: null,
  students: null,
  messages: null,
  grading: null,
  todo: null,
  calendar: null,
  recent: null,
};

const sharedWidgets = {
  calendar: 'Calendário',
  activeCourses: 'Disciplinas ativas',
  pendingMessages: 'Mensagens pendentes',
  doingTasks: 'Tarefas em andamento',
  shortcuts: 'Atalhos',
  recent: 'Atividades recentes',
};

const widgetsByRole = {
  student: {
    first: 'Próximas tarefas',
    second: 'Próximas avaliações',
    wide: 'Últimas notas',
    notices: 'Avisos recentes',
    ...sharedWidgets,
    pendingCount: 'Total de pendências a fazer',
    pendingList: 'Lista de pendências a fazer',
  },
  teacher: {
    first: 'Correções pendentes',
    second: 'Próximas atividades',
    wide: 'Minhas turmas',
    notices: 'Avisos recentes',
    ...sharedWidgets,
    totalStudents: 'Alunos ao todo',
    pendingCount: 'Total de pendências a corrigir',
    pendingList: 'Lista de pendências a corrigir',
  },
};

// Stale-while-revalidate via TanStack Query (ADR-0015): pinta na hora com o
// que veio do IndexedDB (marcado `stale`) e revalida em segundo plano quando
// passou da faixa `live`. Primeira visita (sem cache algum) mostra o estado de
// carregamento em vez de números vazios; erro só aparece se não há cache.
export default function DashboardPanel({ name, today }) {
  const { viewRole, rolesLoaded, canvasConnected } = useViewRole();
  const role = viewRole === 'teacher' ? 'teacher' : 'student';
  const isStudentView = role === 'student';
  const widgets = widgetsByRole[role];
  const storageKey = `vertice:dashboard-widgets:${role}`;
  const [selection, setSelection] = useState(null);
  const overrides = selection?.role === role ? selection.overrides : {};

  useEffect(() => {
    let overrides = {};
    try {
      const value = JSON.parse(window.localStorage.getItem(storageKey));
      // A versão anterior armazenava somente os IDs dos widgets desativados.
      const entries = Array.isArray(value)
        ? value.map((id) => [id, false])
        : Object.entries(value ?? {});
      overrides = Object.fromEntries(
        entries.filter(
          ([id, enabled]) => Object.hasOwn(widgets, id) && typeof enabled === 'boolean',
        ),
      );
    } catch {
      // Aplica os padrões quando a preferência local está indisponível.
    }
    setSelection({ role, overrides });
  }, [role, storageKey, widgets]);

  function isEnabled(id) {
    return Object.hasOwn(widgets, id) && (overrides[id] ?? id !== 'calendar');
  }

  function toggleWidget(id) {
    const next = { ...overrides, [id]: !isEnabled(id) };
    setSelection({ role, overrides: next });
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // A seleção continua válida enquanto o painel estiver aberto.
    }
  }

  const query = useDashboardSummaryQuery(viewRole, { enabled: rolesLoaded && canvasConnected });
  const { hasData, stale, initialLoading } = cacheStatus(query);
  const summary = query.data ?? EMPTY_SUMMARY;
  const error = query.error?.message;
  const showLoading =
    !rolesLoaded || (canvasConnected && (initialLoading || (query.isPending && !hasData)));
  const status =
    !hasData &&
    (showLoading ? (
      <p className="lede" role="status">
        Carregando dados do painel…
      </p>
    ) : error ? (
      <p className="alert alert-error" role="alert">
        {error}
      </p>
    ) : null);

  const extraWidgets = {
    calendar: (
      <section className="bento-widget-calendar" aria-labelledby="dashboard-calendar-title">
        <div className="dashboard-calendar-widget-header">
          <h2 id="dashboard-calendar-title">Calendário</h2>
          <Link href="/calendario" className="bento-widget-inline">
            Abrir calendário <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <DashboardCalendar
          embedded
          items={summary.calendar?.items}
          loading={showLoading}
          isStudentView={isStudentView}
        />
      </section>
    ),
    ...Object.fromEntries(
      ['activeCourses', 'totalStudents', 'pendingMessages', 'pendingCount'].map((id) => [
        id,
        <DashboardStat id={id} summary={summary} loading={showLoading} stale={stale} role={role} />,
      ]),
    ),
    doingTasks: <DashboardDoingTasks />,
    shortcuts: <DashboardShortcuts />,
    pendingList: (
      <div id="dashboard-pending">
        {isStudentView ? (
          <PendingTodoList items={summary.todo?.items} loading={showLoading} />
        ) : (
          <PendingGradingList items={summary.grading?.items} loading={showLoading} />
        )}
      </div>
    ),
    recent: (
      <RecentDeadlines
        items={summary.recent?.items}
        loading={showLoading}
        isStudentView={isStudentView}
      />
    ),
  };

  return (
    <DashboardOverview
      key={role}
      name={name}
      today={today}
      role={role}
      summary={summary}
      loading={showLoading && !hasData}
      widgets={widgets}
      isEnabled={isEnabled}
      onToggle={toggleWidget}
      extraWidgets={extraWidgets}
      status={status}
    />
  );
}
