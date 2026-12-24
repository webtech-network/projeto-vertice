'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { NotebookText, ListChecks, Mail, Users, Maximize2, Files, Award, GripVertical, GraduationCap } from 'lucide-react';
import CourseNoteEditor from './CourseNoteEditor';
import AssignmentsTable from './AssignmentsTable';
import dynamic from 'next/dynamic';
import MessageList from './MessageList';
import { MessageFavorites, MessageArchived } from './MessageSections';
import MessageFilterBar, { EMPTY_MESSAGE_FILTERS, useFilteredConversations } from './MessageFilterBar';
import StudentCourseGradesPanel from './StudentCourseGradesPanel';
import { useRole, useViewRole } from './ViewRoleProvider';
import { clearActiveCourseId, setActiveCourseId } from '@/lib/activeCourseStore';
import { buildStudentRows } from '@/lib/studentReport';
import {
  DEFAULT_COURSE_TABS_ORDER,
  getStoredCourseTabsOrder,
  setStoredCourseTabsOrder,
} from '@/lib/courseTabsPreference';
import { ensureUiPreferencesSynced } from './UiPreferencesSync';
import {
  canvasKeys,
  cacheStatus,
  fetchCourseRecipients,
  useCanvasStatusQuery,
  useConfiguredAiIntegrationsQuery,
  useCourseAssignmentsQuery,
  useCourseFilesQuery,
  useCourseGradesQuery,
  useCourseMessagesQuery,
  useCourseStudentsQuery,
} from '@/lib/query/canvasQueries';

// Painéis que só abrem numa aba específica ou por clique: saem do pacote
// inicial e são baixados quando aparecem (a aba padrão, Notas, continua direta).
const ComposeMessage = dynamic(() => import('./ComposeMessage'));
const StudentReport = dynamic(() => import('./StudentReport'));
const CourseFiles = dynamic(() => import('./CourseFiles'));
const CourseGrades = dynamic(() => import('./CourseGrades'));

const TABS = [
  { key: 'notas-aluno', label: 'Notas', Icon: Award },
  { key: 'notas', label: 'Anotações', Icon: NotebookText },
  { key: 'atividades', label: 'Atividades', Icon: ListChecks },
  { key: 'consolidacao', label: 'Notas', Icon: GraduationCap },
  { key: 'mensagens', label: 'Mensagens', Icon: Mail },
  { key: 'alunos', label: 'Alunos', Icon: Users },
  { key: 'arquivos', label: 'Arquivos', Icon: Files },
];
const TAB_KEYS = TABS.map((t) => t.key);

// One integrated view of a course's Anotações/Atividades/Mensagens/Alunos,
// replacing what used to be CourseNoteEditor alone (inline row) plus three
// separate pages (courses/[courseId]/atividades|mensagens|alunos, now thin
// redirects here — see those files). Rendered in two places: inline, below a
// course's row in CourseBrowser.jsx (with `expandHref` pointing at the
// dedicated `/courses/[courseId]` page for a "tela cheia" version), and on
// that dedicated page itself (no `expandHref` — already full screen there).
//
// Each tab's data is fetched client-side, lazily, the first time that tab is
// opened (same "fetch on demand" pattern as IntegrationManager.jsx's model
// picker) — never all four at once, since a course row might get expanded
// just to jot down a quick note. Atividades/Alunos use the shared TanStack
// Query cache (ADR-0015, same keys TaskDetailModal's pickers read through
// canvasResolution.js): they paint at once from cache and revalidate in the
// background past the `volatile` tier, since both show live counters/grades.
export default function CourseWorkspaceTabs({
  courseId,
  courseCode,
  initialTab,
  expandHref,
  onTabChange,
  focusNearest = false,
  focusAssignmentId = null,
  focusLatestMessage = false,
  focusConversationId = null,
  focusFileId = null,
}) {
  const { rolesLoaded } = useViewRole();
  // Visão (aluno/professor) NESTE curso, não a global.
  const { role, can, rolesFeatureEnabled, isStudentView } = useRole(courseId);
  // Visão de aluno NESTE curso (papéis por curso, ADR-0028).
  const studentView = isStudentView;

  // Registra o curso aberto para o selo de papel do Topbar (em /courses o curso
  // é expandido na lista e não está na URL).
  useEffect(() => {
    setActiveCourseId(courseId);
    return () => clearActiveCourseId(courseId);
  }, [courseId]);

  const canSeeStudentGrades = rolesFeatureEnabled
    ? rolesLoaded && (role === 'student' || role === 'observer') && can('viewGrades')
    : rolesLoaded && isStudentView;
  const canSeeTeacherGrades = rolesFeatureEnabled
    ? rolesLoaded && (role === 'teacher' || role === 'ta') && can('viewGrades')
    : rolesLoaded && !isStudentView;

  const [tabsOrder, setTabsOrder] = useState(DEFAULT_COURSE_TABS_ORDER);
  const [draggedKey, setDraggedKey] = useState(null);
  const [dragOverKey, setDragOverKey] = useState(null);

  useEffect(() => {
    setTabsOrder(getStoredCourseTabsOrder());
    let cancelled = false;
    ensureUiPreferencesSynced().then(() => {
      if (!cancelled) setTabsOrder(getStoredCourseTabsOrder());
    });
    const onOrderChange = () => setTabsOrder(getStoredCourseTabsOrder());
    window.addEventListener('vertice:course-tabs-order-change', onOrderChange);
    return () => {
      cancelled = true;
      window.removeEventListener('vertice:course-tabs-order-change', onOrderChange);
    };
  }, []);

  const orderedTabs = useMemo(() => {
    const byKey = new Map(TABS.map((t) => [t.key, t]));
    return tabsOrder.map((key) => byKey.get(key)).filter(Boolean);
  }, [tabsOrder]);

  const visibleTabs = useMemo(() => {
    if (rolesFeatureEnabled) {
      if (!rolesLoaded) return orderedTabs.filter((t) => t.key === 'notas');
      return orderedTabs.filter((t) => {
        if (t.key === 'notas-aluno') return canSeeStudentGrades;
        if (t.key === 'consolidacao') return canSeeTeacherGrades;
        if (t.key === 'mensagens') return can('viewMessages');
        if (t.key === 'alunos') return can('viewStudents');
        return true;
      });
    }
    const hideTeacherTabs = isStudentView || !rolesLoaded;
    return orderedTabs.filter((t) => {
      if (t.key === 'notas-aluno') return canSeeStudentGrades;
      if (t.key === 'consolidacao') return canSeeTeacherGrades;
      if (hideTeacherTabs && t.key === 'alunos') return false;
      return true;
    });
  }, [orderedTabs, rolesFeatureEnabled, rolesLoaded, can, isStudentView, canSeeStudentGrades, canSeeTeacherGrades]);

  function reorderTabs(sourceKey, targetKey) {
    if (!sourceKey || !targetKey || sourceKey === targetKey) return;
    const next = [...tabsOrder];
    const fromIdx = next.indexOf(sourceKey);
    const toIdx = next.indexOf(targetKey);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setTabsOrder(next);
    setStoredCourseTabsOrder(next, { syncRemote: true });
  }

  const defaultTab = visibleTabs[0]?.key ?? (canSeeStudentGrades ? 'notas-aluno' : 'notas');
  const [rawTab, setTabState] = useState(TAB_KEYS.includes(initialTab) ? initialTab : null);
  useEffect(() => {
    if (TAB_KEYS.includes(initialTab)) setTabState(initialTab);
  }, [initialTab]);
  const currentTab = rawTab ?? defaultTab;
  const isTabAllowed = visibleTabs.some((t) => t.key === currentTab);
  const tab = rolesLoaded && !isTabAllowed ? defaultTab : currentTab;
  const canSeeStudents = rolesFeatureEnabled ? rolesLoaded && can('viewStudents') : rolesLoaded && !isStudentView;
  const canViewMessages = rolesFeatureEnabled ? rolesLoaded && can('viewMessages') : true;
  const canSendMessage = rolesFeatureEnabled ? can('sendMessages') : true;
  const canBroadcastCourseMessage = rolesFeatureEnabled
    ? canSendMessage && (role === 'teacher' || role === 'ta')
    : !isStudentView;
  const canMessageTeacher = studentView && canSendMessage && canViewMessages;
  const canViewStudentAnalytics = rolesFeatureEnabled ? can('viewStudentAnalytics') : !isStudentView;
  const canUseMessageAI = rolesFeatureEnabled ? can('useMessageAI') : true;
  const canSuggestReply = rolesFeatureEnabled ? can('useAI') : true;
  const canViewGrades = rolesFeatureEnabled ? can('viewGrades') : true;

  // The open tab must survive a trip to a drill-down page and back (see
  // BackButton.jsx): inline (CourseBrowser) the parent keeps it via
  // onTabChange; on the full page it lives in `?tab=`, written with a
  // history.replaceState (no server round trip, no new history entry) so
  // "Voltar" returns to /courses/[id]?tab=<this tab>.
  function setTab(key) {
    setTabState(key);
    onTabChange?.(key);
    if (!expandHref) {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', key);
      window.history.replaceState(window.history.state, '', url);
    }
  }

  // Visão de aluno: a lista traz a própria entrega (nota) e "Mensagem" abre o
  // compose com o assunto da atividade e os professores já escolhidos.
  const [composeDraft, setComposeDraft] = useState(null); // { subject, recipients, token } | null
  // Visão de professor: clicar em "Ver notas" na aba Alunos abre a aba Notas
  // já posicionada em "Análise do aluno" para aquele aluno.
  const [gradesFocus, setGradesFocus] = useState(null); // { studentId, token } | null

  function handleOpenStudentGrades(studentId) {
    setGradesFocus((prev) => ({ studentId, token: (prev?.token ?? 0) + 1 }));
    setTab('consolidacao');
  }

  const assignmentsQuery = useCourseAssignmentsQuery(courseId, {
    enabled: tab === 'atividades' && (!rolesFeatureEnabled || rolesLoaded),
    withSubmission: studentView && canViewGrades,
  });
  const assignments = {
    data: assignmentsQuery.data ?? [],
    loading: cacheStatus(assignmentsQuery).initialLoading,
  };

  const gradesQuery = useCourseGradesQuery(courseId, { enabled: tab === 'consolidacao' && canSeeTeacherGrades });
  const grades = {
    data: gradesQuery.data ?? null,
    loading: cacheStatus(gradesQuery).initialLoading,
    error: gradesQuery.data ? null : (gradesQuery.error?.message ?? null),
  };

  const studentsQuery = useCourseStudentsQuery(courseId, { enabled: tab === 'alunos' && canSeeStudents });
  const students = { data: studentsQuery.data ?? [], loading: cacheStatus(studentsQuery).initialLoading };
  const studentRows = useMemo(() => buildStudentRows(studentsQuery.data ?? []), [studentsQuery.data]);

  const queryClient = useQueryClient();
  const messagesQuery = useCourseMessagesQuery(courseId, { enabled: tab === 'mensagens' && canViewMessages });
  const conversations = {
    data: messagesQuery.data?.conversations ?? [],
    loading: cacheStatus(messagesQuery).initialLoading,
    // Falha parcial vem no payload (200); falha total, como erro da consulta.
    error: messagesQuery.data?.loadError ?? (messagesQuery.data ? null : (messagesQuery.error?.message ?? null)),
  };

  // Mensagens and Alunos both need the professor's configured AI
  // integrations (reply/message suggestions) plus the Canvas session's
  // baseUrl/currentUserId — separate cached queries, enabled once either of
  // those two tabs is open. Failures degrade gracefully to empty defaults:
  // the AI picker just doesn't show up (same "integrations.length === 0"
  // branch ComposeMessage/MessageList/StudentReport already handle).
  const filesQuery = useCourseFilesQuery(courseId, { enabled: tab === 'arquivos' });
  const files = {
    data: filesQuery.data?.files ?? [],
    loading: cacheStatus(filesQuery).initialLoading,
    error: filesQuery.data?.loadError ?? (filesQuery.data ? null : (filesQuery.error?.message ?? null)),
  };

  const needsSession =
    tab === 'mensagens' || tab === 'alunos' || tab === 'arquivos' || (studentView && tab === 'atividades');
  const statusQuery = useCanvasStatusQuery({ enabled: needsSession });
  const integrationsQuery = useConfiguredAiIntegrationsQuery({ enabled: needsSession });
  const session = {
    baseUrl: statusQuery.data?.baseUrl || '',
    currentUserId: statusQuery.data?.providerUserId ? Number(statusQuery.data.providerUserId) : null,
    integrations: integrationsQuery.data ?? [],
  };
  const [messageFilters, setMessageFilters] = useState(EMPTY_MESSAGE_FILTERS);
  const filteredConversations = useFilteredConversations(conversations.data, messageFilters, session.currentUserId);

  async function handleMessageAboutAssignment(assignment) {
    let teachers = [];
    try {
      const data = await queryClient.fetchQuery({
        queryKey: canvasKeys.recipients(courseId),
        queryFn: () => fetchCourseRecipients(courseId),
        staleTime: 5 * 60 * 1000,
      });
      teachers = data.teachers.map((t) => t.id);
    } catch {
      // sem professores pré-selecionados: o seletor do compose carrega de novo e o aluno escolhe
    }
    setComposeDraft((prev) => ({ subject: assignment.name, recipients: teachers, token: (prev?.token ?? 0) + 1 }));
    setTab('mensagens');
  }

  function handleTabKeyDown(e, key, idx) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + delta + visibleTabs.length) % visibleTabs.length;
    const target = visibleTabs[nextIdx];
    if (!target) return;
    if (e.altKey) {
      reorderTabs(key, target.key);
    } else {
      setTab(target.key);
    }
  }

  return (
    <div className="course-workspace-tabs">
      <div className="course-workspace-tabs-header">
        <div className="tab-folder" role="tablist" aria-label="Seções do curso">
          {visibleTabs.map(({ key, label, Icon }, idx) => (
            <button
              key={key}
              type="button"
              role="tab"
              draggable
              aria-selected={tab === key}
              title="Clique para abrir, arraste ou use Alt+Setas para reordenar"
              className={`tab-folder-btn${tab === key ? ' active' : ''}${draggedKey === key ? ' is-dragging' : ''}${dragOverKey === key ? ' is-drag-over' : ''}`}
              onClick={() => setTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, key, idx)}
              onDragStart={(e) => {
                setDraggedKey(key);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', key);
              }}
              onDragOver={(e) => {
                if (!draggedKey || draggedKey === key) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverKey !== key) setDragOverKey(key);
              }}
              onDragLeave={() => {
                if (dragOverKey === key) setDragOverKey(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const source = draggedKey || e.dataTransfer.getData('text/plain');
                reorderTabs(source, key);
                setDraggedKey(null);
                setDragOverKey(null);
              }}
              onDragEnd={() => {
                setDraggedKey(null);
                setDragOverKey(null);
              }}
            >
              <GripVertical size={12} className="tab-folder-grip" aria-hidden="true" />
              <Icon size={16} strokeWidth={1.8} />
              {label}
            </button>
          ))}
        </div>
        {expandHref && (
          <Link href={expandHref} className="btn btn-secondary btn-sm" title="Abrir o curso em uma página própria">
            <Maximize2 size={14} strokeWidth={2} aria-hidden="true" />
            Tela cheia
          </Link>
        )}
      </div>

      <div className="tab-folder-panel" role="tabpanel">
        {rolesFeatureEnabled && !rolesLoaded && rawTab === null ? (
          <p className="lede">Carregando curso…</p>
        ) : null}

        {tab === 'notas-aluno' && (
          <StudentCourseGradesPanel key={courseId} courseId={courseId} courseCode={courseCode} />
        )}

        {tab === 'notas' && (!rolesFeatureEnabled || rolesLoaded || rawTab === 'notas') && (
          <CourseNoteEditor courseId={courseId} courseCode={courseCode} />
        )}

        {tab === 'atividades' &&
          (assignments.loading && assignments.data.length === 0 ? (
            <p className="lede">Carregando atividades…</p>
          ) : (
            <AssignmentsTable
              courseId={courseId}
              assignments={assignments.data}
              focusNearest={focusNearest}
              focusAssignmentId={focusAssignmentId}
              baseUrl={session.baseUrl}
              currentUserId={session.currentUserId}
              onMessage={canMessageTeacher ? handleMessageAboutAssignment : undefined}
              onOpenGrades={canSeeStudentGrades ? () => setTab('notas-aluno') : undefined}
            />
          ))}

        {tab === 'consolidacao' &&
          canSeeTeacherGrades &&
          (grades.loading && !grades.data ? (
            <p className="lede">Carregando notas…</p>
          ) : grades.error ? (
            <p className="alert alert-error" role="alert">
              {grades.error}
            </p>
          ) : (
            <CourseGrades
              key={courseId}
              data={grades.data}
              courseId={courseId}
              courseName={courseCode}
              focusStudent={gradesFocus}
            />
          ))}

        {tab === 'arquivos' &&
          (files.loading && files.data.length === 0 ? (
            <p className="lede">Carregando arquivos…</p>
          ) : files.error ? (
            <p className="alert alert-error" role="alert">
              {files.error}
            </p>
          ) : (
            <CourseFiles
              courseId={courseId}
              files={files.data}
              baseUrl={session.baseUrl}
              focusFileId={focusFileId}
              onMessage={canMessageTeacher ? (file) => handleMessageAboutAssignment({ name: file.display_name }) : undefined}
            />
          ))}

        {tab === 'mensagens' && (
          <>
            {(canBroadcastCourseMessage || canMessageTeacher) && (
              <ComposeMessage
                key={composeDraft?.token ?? 0}
                courseId={courseId}
                integrations={session.integrations}
                studentView={studentView}
                initialOpen={Boolean(composeDraft)}
                initialSubject={composeDraft?.subject ?? ''}
                initialRecipients={composeDraft?.recipients ?? []}
              />
            )}
            {canViewMessages && conversations.data.length > 0 && (
              <MessageFilterBar
                conversations={filteredConversations}
                filters={messageFilters}
                onChange={setMessageFilters}
                integrations={session.integrations}
                canUseMessageAI={canUseMessageAI}
                resultCount={filteredConversations.length}
              />
            )}
            {canViewMessages && (
              <MessageFavorites
                conversations={filteredConversations}
                focusConversationId={focusConversationId}
                listProps={{
                  currentUserId: session.currentUserId,
                  baseUrl: session.baseUrl,
                  integrations: session.integrations,
                  courseId,
                  canUseMessageAI,
                  canSuggestReply,
                }}
              />
            )}
            {conversations.loading && conversations.data.length === 0 ? (
              <p className="lede">Carregando mensagens…</p>
            ) : conversations.error ? (
              <p className="alert alert-error" role="alert">
                {conversations.error}
              </p>
            ) : filteredConversations.length > 0 && filteredConversations.every((c) => c.starred) ? null : (
              <MessageList
                conversations={filteredConversations.filter((c) => !c.starred)}
                currentUserId={session.currentUserId}
                baseUrl={session.baseUrl}
                integrations={session.integrations}
                courseId={courseId}
                focusLatest={focusLatestMessage}
                focusConversationId={focusConversationId}
                canUseMessageAI={canUseMessageAI}
                canSuggestReply={canSuggestReply}
              />
            )}
            {canViewMessages && (
              <MessageArchived
                courseId={courseId}
                listProps={{
                  currentUserId: session.currentUserId,
                  baseUrl: session.baseUrl,
                  integrations: session.integrations,
                  courseId,
                  canUseMessageAI,
                  canSuggestReply,
                }}
              />
            )}
          </>
        )}

        {tab === 'alunos' && !rolesLoaded && <p className="lede">Verificando permissões…</p>}

        {canSeeStudents &&
          tab === 'alunos' &&
          (students.loading && studentRows.length === 0 ? (
            <p className="lede">Carregando alunos…</p>
          ) : (
            <StudentReport
              rows={studentRows}
              courseId={courseId}
              baseUrl={session.baseUrl}
              integrations={session.integrations}
              canViewAnalytics={canViewStudentAnalytics}
              canSendMessage={canSendMessage}
              canUseMessageAI={canUseMessageAI}
              onOpenStudentGrades={canSeeTeacherGrades ? handleOpenStudentGrades : undefined}
            />
          ))}
      </div>
    </div>
  );
}
