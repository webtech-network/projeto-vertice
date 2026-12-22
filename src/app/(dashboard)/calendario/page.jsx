import { CalendarPageContent } from '@/components/DashboardCalendar';

export const metadata = { title: 'Calendário' };

export default function CalendarPage() {
  return (
    <main className="calendar-page">
      <div className="page-title-row">
        <h1>Calendário</h1>
      </div>
      <CalendarPageContent />
    </main>
  );
}
