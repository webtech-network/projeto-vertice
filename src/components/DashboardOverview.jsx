'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Bell, Mail, Pencil, UsersRound } from 'lucide-react';
import { readWidgetLayout, widgetSize } from '@/lib/dashboardWidgetLayout';
import DashboardWidgetCatalog from './DashboardWidgetCatalog';
import DashboardWidgetGrid from './DashboardWidgetGrid';
import Modal from './Modal';

const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: 'short',
});
const fullDateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const gradeFormat = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const share = (score) => `${Math.min(100, Math.max(0, score * 10))}%`;

function dateParts(iso) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return ['—', ''];
  const parts = dayFormat.formatToParts(date);
  const day = parts.find((part) => part.type === 'day')?.value;
  const month = parts.find((part) => part.type === 'month')?.value.replace('.', '');
  return [day, month];
}

function DashboardLink({ href, children, className }) {
  if (typeof href === 'string' && /^https?:\/\//i.test(href)) {
    return (
      <a href={href} className={className} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  if (typeof href === 'string' && href.startsWith('/') && !href.startsWith('//')) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return <div className={className}>{children}</div>;
}

function BentoWidget({ id, title, count, icon: Icon, children, footer }) {
  return (
    <section className={`bento-widget bento-widget--${id}`} aria-label={title}>
      <div className="bento-widget-heading">
        <h2>{title}</h2>
        {count != null && (
          <span className="bento-widget-count">{String(count).padStart(2, '0')}</span>
        )}
        {Icon && <Icon size={16} aria-hidden="true" />}
      </div>
      {children}
      {footer}
    </section>
  );
}

function WidgetLink({ href, children, inline = false }) {
  return (
    <Link href={href} className={inline ? 'bento-widget-inline' : 'bento-widget-footer'}>
      {children} <ArrowRight size={13} aria-hidden="true" />
    </Link>
  );
}

function ActivityWidget({ id, title, items, loading, size, correction = false, footer }) {
  if (size === 'half') {
    return <BentoWidget id={id} title={title} count={loading ? '…' : items.length} />;
  }
  return (
    <BentoWidget id={id} title={title} count={loading ? null : items.length} footer={footer}>
      {items.length ? (
        <ul className="bento-widget-list">
          {items.slice(0, 3).map((item) => {
            const [day, month] = dateParts(item.dueAt);
            const href = correction
              ? `/courses/${item.courseId}/assignments/${item.id}/grade`
              : item.htmlUrl ||
                (item.courseId ? `/courses/${item.courseId}/atividades` : '/tarefas');
            return (
              <li key={item.id}>
                <DashboardLink className="bento-widget-row" href={href}>
                  <span className="bento-widget-date">
                    <strong>
                      {correction ? String(item.needsGradingCount).padStart(2, '0') : day}
                    </strong>
                    <small>{correction ? 'ENV' : month}</small>
                  </span>
                  <span className="bento-widget-row-text">
                    <strong>{item.name}</strong>
                    <small>{item.courseName}</small>
                  </span>
                </DashboardLink>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="bento-empty">{loading ? 'Carregando…' : 'Nenhum item por aqui.'}</p>
      )}
    </BentoWidget>
  );
}

function NoticeList({ items }) {
  return (
    <ul className="bento-widget-list bento-notice-list">
      {items.map((notice) => {
        const [day, month] = dateParts(notice.postedAt);
        return (
          <li key={notice.id}>
            <DashboardLink
              className="bento-notice"
              href={notice.htmlUrl || `/courses/${notice.courseId}`}
            >
              <small>
                {notice.courseName}
                {month && ` · ${day} ${month}`}
              </small>
              <strong>{notice.title}</strong>
              {notice.excerpt && <span>{notice.excerpt}</span>}
            </DashboardLink>
          </li>
        );
      })}
    </ul>
  );
}

function NoticeWidget({ notices, loading, size }) {
  const [open, setOpen] = useState(false);
  const items = notices?.items || [];
  if (size === 'half') {
    return (
      <BentoWidget id="notices" title="Avisos recentes" count={loading ? '…' : items.length} />
    );
  }
  return (
    <BentoWidget
      id="notices"
      title="Avisos recentes"
      icon={Bell}
      footer={
        <button type="button" className="bento-widget-footer" onClick={() => setOpen(true)}>
          Ver todos os avisos <ArrowRight size={13} aria-hidden="true" />
        </button>
      }
    >
      {items.length ? (
        <NoticeList items={items.slice(0, size === 'vertical' ? 4 : 2)} />
      ) : (
        <p className="bento-empty">
          {loading
            ? 'Carregando…'
            : notices?.unavailable
              ? 'Avisos indisponíveis no momento.'
              : 'Nenhum aviso recente.'}
        </p>
      )}
      {open &&
        createPortal(
          <Modal title="Avisos recentes" onClose={() => setOpen(false)}>
            {items.length ? <NoticeList items={items} /> : <p>Nenhum aviso disponível.</p>}
          </Modal>,
          document.body,
        )}
    </BentoWidget>
  );
}

function GradesWidget({ grades, loading }) {
  const activities = grades?.recent || [];
  const averages = grades?.averages || [];
  const empty = loading ? 'Carregando…' : 'Nenhuma nota disponível.';
  return (
    <BentoWidget id="wide" title="Últimas notas" icon={null}>
      <div className="bento-wide-link">
        <WidgetLink href="/notas" inline>
          Ver notas
        </WidgetLink>
      </div>
      <div className="bento-grade-columns">
        <div>
          <h3>Atividades corrigidas</h3>
          {activities.length ? (
            <ul className="bento-widget-list">
              {activities.slice(0, 3).map((item) => (
                <li key={item.id}>
                  <Link className="bento-widget-row" href={`/courses/${item.courseId}`}>
                    <span className="bento-widget-row-text">
                      <strong>{item.name}</strong>
                      <small>{item.courseName}</small>
                    </span>
                    <span className="bento-grade-value">{gradeFormat.format(item.score)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bento-empty">{empty}</p>
          )}
        </div>
        <div>
          <h3>Média por disciplina / 10</h3>
          {averages.length ? (
            <ul className="bento-widget-list">
              {averages.slice(0, 4).map((course) => (
                <li className="bento-grade-average" key={course.id}>
                  <div>
                    <span>{course.name}</span>
                    <span className="bento-grade-value">{gradeFormat.format(course.score)}</span>
                  </div>
                  <div className="bento-grade-track" aria-hidden="true">
                    <span style={{ width: share(course.score) }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bento-empty">{empty}</p>
          )}
        </div>
      </div>
    </BentoWidget>
  );
}

function ClassesWidget({ classes, loading }) {
  return (
    <BentoWidget id="wide" title="Minhas turmas">
      <div className="bento-wide-link">
        <WidgetLink href="/courses" inline>
          Ver turmas
        </WidgetLink>
      </div>
      {classes.length ? (
        <ul className="bento-class-list">
          {classes.slice(0, 4).map((course) => (
            <li key={course.id}>
              <Link className="bento-class-tile" href={`/courses/${course.id}`}>
                <UsersRound size={18} aria-hidden="true" />
                <strong>{course.name}</strong>
                {course.students != null && <small>{course.students} alunos</small>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="bento-empty">{loading ? 'Carregando…' : 'Nenhuma turma disponível.'}</p>
      )}
    </BentoWidget>
  );
}

function DashboardControls({
  role,
  widgets,
  isEnabled,
  getSize,
  onConfigure,
  onRemove,
  editing,
  onEditLayout,
}) {
  const [targets, setTargets] = useState(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setTargets({
      context: document.getElementById('dashboard-topbar-context'),
      actions: document.getElementById('dashboard-topbar-actions'),
    });
  }, []);
  const actions = (
    <div className="bento-topbar-actions">
      <Link className="btn btn-secondary btn-sm" href="/mensagens" aria-label="Mensagens">
        <Mail size={15} aria-hidden="true" /> <span>Mensagens</span>
      </Link>
      <button
        type="button"
        className="btn btn-secondary btn-sm btn-icon"
        onClick={() => setOpen(true)}
        disabled={editing}
        aria-label="Personalizar widgets"
        title="Personalizar widgets"
      >
        <Pencil size={15} aria-hidden="true" />
      </button>
    </div>
  );
  return (
    <>
      {targets?.actions ? createPortal(actions, targets.actions) : null}
      {role === 'teacher' &&
        targets?.context &&
        createPortal(
          <span className="bento-portal-context">Portal do professor</span>,
          targets.context,
        )}
      {open && (
        <DashboardWidgetCatalog
          widgets={widgets}
          role={role}
          isEnabled={isEnabled}
          getSize={getSize}
          onConfigure={onConfigure}
          onRemove={onRemove}
          onEditLayout={() => {
            setOpen(false);
            onEditLayout();
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export default function DashboardOverview({
  name,
  today,
  role,
  summary,
  loading,
  widgets,
  isEnabled,
  onToggle,
  extraWidgets,
  status,
}) {
  const [editing, setEditing] = useState(false);
  const [preferences, setPreferences] = useState({});
  const storageKey = `vertice:dashboard-layout:${role}`;

  useEffect(() => {
    try {
      setPreferences(readWidgetLayout(JSON.parse(window.localStorage.getItem(storageKey))));
    } catch {
      setPreferences({});
    }
  }, [storageKey]);

  function savePreferences(next) {
    setPreferences(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ ...next, version: 2 }));
    } catch {
      // As escolhas seguem disponíveis durante esta visita.
    }
  }

  const getSize = (id) => widgetSize(id, role, preferences.sizes);
  const teacher = role === 'teacher';
  const upcoming = (summary.calendar?.items || [])
    .filter((item) => Date.parse(item.dueAt) >= Date.parse(today) && (teacher || !item.submitted))
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
  const tasks = teacher ? summary.grading?.items || [] : upcoming.filter((item) => !item.isQuiz);
  const assessments = teacher ? upcoming : upcoming.filter((item) => item.isQuiz);
  const firstUpcoming = upcoming[0];
  const pending = summary.grading?.pendingGradingSum;
  const [day, month] = dateParts(firstUpcoming?.dueAt);
  const detail =
    teacher && pending > 0
      ? `Você tem ${pending} ${pending === 1 ? 'entrega para corrigir' : 'entregas para corrigir'}.`
      : firstUpcoming
        ? `Seu próximo prazo é ${day} ${month}${firstUpcoming.courseName ? ` em ${firstUpcoming.courseName}` : ''}.`
        : 'Acompanhe suas atividades e avisos.';
  const content = {
    first: (
      <ActivityWidget
        id="first"
        size={getSize('first')}
        title={widgets.first}
        items={tasks}
        loading={loading}
        correction={teacher}
        footer={
          <WidgetLink
            href={
              teacher ? (isEnabled('pendingList') ? '#dashboard-pending' : '/courses') : '/tarefas'
            }
          >
            {teacher ? 'Ver correções' : 'Ver tarefas'}
          </WidgetLink>
        }
      />
    ),
    second: (
      <ActivityWidget
        id="second"
        size={getSize('second')}
        title={widgets.second}
        items={assessments}
        loading={loading}
        footer={
          <WidgetLink href="/calendario">
            {teacher ? 'Ver atividades' : 'Ver avaliações'}
          </WidgetLink>
        }
      />
    ),
    notices: <NoticeWidget notices={summary.notices} loading={loading} size={getSize('notices')} />,
    wide: teacher ? (
      <ClassesWidget classes={summary.courses?.classes || []} loading={loading} />
    ) : (
      <GradesWidget grades={summary.grades} loading={loading} />
    ),
    ...extraWidgets,
  };
  const visibleWidgets = Object.fromEntries(
    Object.entries(content).filter(([id]) => isEnabled(id)),
  );

  return (
    <>
      <DashboardControls
        role={role}
        widgets={widgets}
        isEnabled={isEnabled}
        getSize={getSize}
        onConfigure={(id, size) => {
          savePreferences({ ...preferences, sizes: { ...preferences.sizes, [id]: size } });
          if (!isEnabled(id)) onToggle(id);
        }}
        onRemove={onToggle}
        editing={editing}
        onEditLayout={() => setEditing(true)}
      />
      <header className="bento-dashboard-hero">
        <div className="bento-hero-motif" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <i key={index} style={{ '--motif-step': index }} />
          ))}
        </div>
        <div className="bento-hero-copy">
          <time dateTime={today}>{fullDateFormat.format(new Date(today))}</time>
          <h1>
            Olá, <em>{name}.</em>
          </h1>
          <p>{detail}</p>
        </div>
      </header>
      {status && <div className="bento-dashboard-status">{status}</div>}
      <DashboardWidgetGrid
        role={role}
        labels={widgets}
        widgets={visibleWidgets}
        preferences={preferences}
        editing={editing}
        onSaveOrder={(order) => savePreferences({ ...preferences, ...order })}
        onCloseEditor={() => setEditing(false)}
      />
    </>
  );
}
