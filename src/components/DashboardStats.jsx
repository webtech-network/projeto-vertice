function StatTile({ label, value, sub, loading, stale, failed }) {
  return (
    <div className={`stat-tile${stale ? ' is-stale' : ''}`}>
      <span className="stat-tile-label">{label}</span>
      <span className="stat-tile-value" title={failed ? 'Não foi possível carregar' : undefined}>
        {loading ? '…' : value == null ? '—' : value}
      </span>
      {sub && !loading && value != null && <span className="stat-tile-sub">{sub}</span>}
    </div>
  );
}

export default function DashboardStat({ id, summary, loading, stale, role }) {
  const { courses, students, messages, grading, todo } = summary;
  const tiles = {
    activeCourses: { label: 'Disciplinas ativas', value: courses?.total },
    totalStudents: { label: 'Alunos ao todo', value: students?.total },
    pendingMessages: {
      label: 'Mensagens pendentes',
      value: messages?.pendingCount,
      failed: Boolean(messages) && messages.pendingCount == null,
    },
    pendingCount:
      role === 'teacher'
        ? {
            label: 'Pendências a corrigir',
            value: grading?.pendingGradingSum,
            sub: grading?.pendingAssignmentsCount
              ? `${grading.pendingAssignmentsCount} atividade(s)`
              : null,
            failed: Boolean(grading) && grading.pendingGradingSum == null,
          }
        : {
            label: 'Pendências a fazer',
            value: todo?.total,
            failed: Boolean(todo) && todo.total == null,
          },
  };

  return <StatTile {...tiles[id]} loading={loading} stale={stale} />;
}
