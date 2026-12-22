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

export default function DashboardStats({ summary, loading, stale, role, isEnabled }) {
  const { courses, students, messages, grading, todo } = summary;
  const tiles = [
    { id: 'activeCourses', label: 'Disciplinas ativas', value: courses?.total },
    { id: 'totalStudents', label: 'Alunos ao todo', value: students?.total },
    {
      id: 'pendingMessages',
      label: 'Mensagens pendentes',
      value: messages?.pendingCount,
      failed: Boolean(messages) && messages.pendingCount == null,
    },
    role === 'teacher'
      ? {
          id: 'pendingCount',
          label: 'Pendências a corrigir',
          value: grading?.pendingGradingSum,
          sub: grading?.pendingAssignmentsCount
            ? `${grading.pendingAssignmentsCount} atividade(s)`
            : null,
          failed: Boolean(grading) && grading.pendingGradingSum == null,
        }
      : {
          id: 'pendingCount',
          label: 'Pendências a fazer',
          value: todo?.total,
          failed: Boolean(todo) && todo.total == null,
        },
  ].filter(({ id }) => isEnabled(id));

  if (!tiles.length) return null;

  return (
    <div className="stat-tile-grid">
      {tiles.map(({ id, ...tile }) => (
        <StatTile key={id} {...tile} loading={loading} stale={stale} />
      ))}
    </div>
  );
}
