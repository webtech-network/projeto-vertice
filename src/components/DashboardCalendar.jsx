'use client';

import { useEffect, useState } from 'react';
import { useDashboardSummaryQuery } from '@/lib/query/canvasQueries';
import { useViewRole } from './ViewRoleProvider';
import DueDateCalendar from './DueDateCalendar';
import CalendarDaySummary from './CalendarDaySummary';

export default function DashboardCalendar({ items, loading, isStudentView, embedded = false }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedDayItems, setSelectedDayItems] = useState([]);

  useEffect(() => {
    setSelectedDate(new Date());
  }, []);

  return (
    <div className="dashboard-grid dashboard-calendar-grid">
      <DueDateCalendar
        embedded={embedded}
        items={items}
        loading={loading}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onSelectedItemsChange={setSelectedDayItems}
      />
      <CalendarDaySummary
        date={selectedDate}
        items={embedded ? selectedDayItems.slice(0, 2) : selectedDayItems}
        loading={loading}
        isStudentView={isStudentView}
      />
    </div>
  );
}

export function CalendarPageContent() {
  const { viewRole, rolesLoaded, canvasConnected } = useViewRole();
  const query = useDashboardSummaryQuery(viewRole, { enabled: rolesLoaded && canvasConnected });
  const loading = !rolesLoaded || (canvasConnected && !query.data && query.isPending);

  return (
    <>
      {canvasConnected && query.isError && !query.data && (
        <p className="alert alert-error" role="alert">
          Não foi possível carregar as atividades do Canvas. Suas tarefas continuam no calendário.
        </p>
      )}
      <DashboardCalendar
        items={query.data?.calendar?.items}
        loading={loading}
        isStudentView={viewRole === 'student'}
      />
    </>
  );
}
