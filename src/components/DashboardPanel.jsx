'use client';

import { useEffect, useState } from 'react';
import { useDashboardSummaryQuery, cacheStatus } from '@/lib/query/canvasQueries';
import { useViewRole } from './ViewRoleProvider';
import DashboardStats from './DashboardStats';
import DueDateCalendar from './DueDateCalendar';
import CalendarDaySummary from './CalendarDaySummary';
import RecentDeadlines from './RecentDeadlines';
import DashboardDoingTasks from './DashboardDoingTasks';
import DashboardShortcuts from './DashboardShortcuts';
import PendingGradingList from './PendingGradingList';
import PendingTodoList from './PendingTodoList';

const EMPTY_SUMMARY = {
  courses: null,
  students: null,
  messages: null,
  grading: null,
  todo: null,
  calendar: null,
  recent: null,
};

// Stale-while-revalidate via TanStack Query (ADR-0015): pinta na hora com o
// que veio do IndexedDB (marcado `stale`) e revalida em segundo plano quando
// passou da faixa `live`. Primeira visita (sem cache algum) mostra o estado de
// carregamento em vez de números vazios; erro só aparece se não há cache.
export default function DashboardPanel() {
  const { viewRole, isTeacherView, isStudentView, rolesLoaded, canvasConnected } = useViewRole();
  // Inicializa `selectedDate` no cliente para evitar hydration mismatch entre UTC (SSR) e fuso local (BRT).
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedDayItems, setSelectedDayItems] = useState([]);

  useEffect(() => {
    setSelectedDate((prev) => prev ?? new Date());
  }, []);

  const query = useDashboardSummaryQuery(viewRole, { enabled: rolesLoaded && canvasConnected });
  const { hasData, stale, initialLoading } = cacheStatus(query);
  const summary = query.data ?? EMPTY_SUMMARY;
  const error = query.error?.message;
  const showLoading = !rolesLoaded || (canvasConnected && (initialLoading || (query.isPending && !hasData)));
  const hasCache = hasData;

  return (
    <div className="dashboard-panel">
      {showLoading && !hasCache && (
        <p className="lede" role="status">
          Carregando dados do painel…
        </p>
      )}
      {error && !hasCache && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      <DashboardStats
        courses={summary.courses}
        students={summary.students}
        messages={summary.messages}
        grading={summary.grading}
        todo={summary.todo}
        loading={showLoading}
        stale={stale}
        viewRole={viewRole}
      />

      <div className="dashboard-grid">
        <DashboardDoingTasks />
        <DashboardShortcuts />
      </div>

      <div className="dashboard-grid dashboard-calendar-grid">
        <DueDateCalendar
          items={summary.calendar?.items}
          loading={showLoading}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onSelectedItemsChange={setSelectedDayItems}
        />
        <CalendarDaySummary
          date={selectedDate}
          items={selectedDayItems}
          loading={showLoading}
          isStudentView={isStudentView}
        />
      </div>

      {/* Pendências (pendencias.md + ADR-0027) lado a lado com Atividades recentes */}
      <div className="dashboard-grid">
        {isTeacherView && (showLoading || summary.courses?.total !== 0) && (
          <PendingGradingList items={summary.grading?.items} loading={showLoading} />
        )}
        {isStudentView && <PendingTodoList items={summary.todo?.items} loading={showLoading} />}
        <RecentDeadlines items={summary.recent?.items} loading={showLoading} isStudentView={isStudentView} />
      </div>
    </div>
  );
}
