'use client';

import Link from 'next/link';
import { CalendarDays, CheckCircle2, ExternalLink, Flag, FolderKanban, GraduationCap, Zap } from 'lucide-react';
import { STATUS_META } from '@/lib/tasks/statusMeta';

const PRIORITY_LABELS = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

function formatSelectedDate(date) {
  if (!date) return 'Resumo do dia';
  const today = new Date();
  const isToday =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();

  const formatted = date.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
  });
  return isToday ? `Hoje · ${formatted}` : formatted;
}

function formatPointsBadge(item) {
  if (item.convertedQuiz) return '100 pts (convertido)';
  if (item.pointsPossible != null) {
    const pts = Number.isInteger(item.pointsPossible) ? item.pointsPossible : item.pointsPossible.toFixed(1);
    return `${pts} pts`;
  }
  return 'Sem nota';
}

export default function CalendarDaySummary({ date, items = [], loading = false, isStudentView = false }) {
  const taskItems = items.filter((i) => i.source === 'task');
  const canvasItems = items.filter((i) => i.source !== 'task');

  return (
    <section className="dashboard-card calendar-summary-card">
      <div className="dashboard-card-header">
        <h3 className="calendar-summary-heading">
          <CalendarDays size={17} strokeWidth={1.8} aria-hidden="true" />
          <span>{formatSelectedDate(date)}</span>
        </h3>
        {!loading && <span className="pending-badge">{items.length}</span>}
      </div>

      {loading && items.length === 0 ? (
        <p className="lede">Carregando atividades do dia…</p>
      ) : items.length === 0 ? (
        <p className="lede">Nenhuma tarefa ou atividade prevista para este dia.</p>
      ) : (
        <div className="calendar-summary-sections">
          {loading && (
            <p className="field-note" role="status" style={{ margin: 0 }}>
              Sincronizando atividades do Canvas…
            </p>
          )}
          {canvasItems.length > 0 && (
            <div className="calendar-summary-group">
              <div className="calendar-summary-group-title">
                <GraduationCap size={14} strokeWidth={1.8} aria-hidden="true" />
                <span>{isStudentView ? 'Entregas no Canvas' : 'Atividades postadas no Canvas'}</span>
              </div>
              <ul className="card-list">
                {canvasItems.map((item) => {
                  const level = item.priorityLevel || 'low';
                  const href = isStudentView
                    ? item.htmlUrl
                    : `/courses/${item.courseId}/assignments/${item.id}/grade`;
                  const linkProps = isStudentView
                    ? { href, target: '_blank', rel: 'noopener noreferrer' }
                    : { href };
                  const LinkTag = isStudentView ? 'a' : Link;

                  const submitted = isStudentView && Boolean(item.submitted);
                  const isOverdue =
                    !submitted &&
                    (item.overdue ?? (item.dueAt instanceof Date && item.dueAt.getTime() < Date.now()));
                  return (
                    <li key={`canvas-${item.id}`}>
                      <LinkTag
                        {...linkProps}
                        className={`card-link calendar-summary-item${submitted ? ' calendar-summary-item--submitted' : ''}`}
                      >
                        <span className="calendar-summary-item-main">
                          <span
                            className={`calendar-dot calendar-dot--${level}${submitted ? ' calendar-dot--submitted' : ''}`}
                            title={submitted ? 'Atividade entregue' : `Prioridade ${PRIORITY_LABELS[level]}`}
                            aria-hidden="true"
                          />
                          <span className="card-link-text">
                            <span className="card-meta">{item.courseName}</span>
                            <span className="card-title">{item.name}</span>
                          </span>
                        </span>
                        <span className="calendar-summary-badges">
                          {isStudentView &&
                            (submitted ? (
                              <span className="calendar-badge calendar-badge--submitted">
                                <CheckCircle2 size={11} strokeWidth={2} aria-hidden="true" />
                                Entregue
                              </span>
                            ) : isOverdue ? (
                              <span className="calendar-badge calendar-badge--high">Atrasada</span>
                            ) : (
                              <span className="calendar-badge calendar-badge--pending">A fazer</span>
                            ))}
                          {item.isQuiz && <span className="calendar-badge calendar-badge--quiz">Quiz</span>}
                          <span className={`calendar-badge calendar-badge--${level}`}>{formatPointsBadge(item)}</span>
                          {isStudentView ? (
                            <ExternalLink size={13} strokeWidth={1.8} aria-hidden="true" />
                          ) : (
                            item.needsGradingCount > 0 && (
                              <span className="pending-badge has-pending" title="Pendentes para corrigir">
                                {item.needsGradingCount}
                              </span>
                            )
                          )}
                        </span>
                      </LinkTag>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {taskItems.length > 0 && (
            <div className="calendar-summary-group">
              <div className="calendar-summary-group-title">
                <FolderKanban size={14} strokeWidth={1.8} aria-hidden="true" />
                <span>Tarefas e Projetos</span>
              </div>
              <ul className="card-list">
                {taskItems.map((task) => {
                  const level = task.priorityLevel || 'low';
                  const statusLabel = STATUS_META[task.status]?.label ?? task.status;
                  return (
                    <li key={`task-${task.id}`}>
                      <Link href="/tarefas" className="card-link calendar-summary-item">
                        <span className="calendar-summary-item-main">
                          <span
                            className={`calendar-dot calendar-dot--${level}`}
                            title={`Prioridade ${PRIORITY_LABELS[level]}`}
                            aria-hidden="true"
                          />
                          <span className="card-link-text">
                            <span className="card-meta">
                              {task.projectName || 'Sem projeto'} · {statusLabel}
                            </span>
                            <span className="card-title">{task.name}</span>
                          </span>
                        </span>
                        <span className="calendar-summary-badges">
                          {task.important && (
                            <span className="kanban-card-flag" title="Importante">
                              <Flag size={13} strokeWidth={1.8} />
                            </span>
                          )}
                          {task.urgent && (
                            <span className="kanban-card-urgent" title="Urgente">
                              <Zap size={13} strokeWidth={1.8} />
                            </span>
                          )}
                          {!task.important && !task.urgent && (
                            <CheckCircle2
                              size={13}
                              strokeWidth={1.8}
                              style={{ color: 'var(--ds-success)' }}
                              aria-hidden="true"
                            />
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
