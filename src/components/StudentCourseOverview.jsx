'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Files,
  FileText,
  Folder,
  Image as ImageIcon,
  LayoutGrid,
  ListChecks,
  Mail,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  NotebookPen,
  NotebookText,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import CourseWorkspaceTabs from './CourseWorkspaceTabs';
import PageHero from './PageHero';
import { useWorkspaceScope } from './WorkspaceScopeProvider';
import { ensureUiPreferencesSynced } from './UiPreferencesSync';
import { DEFAULT_COURSE_TABS_ORDER, getStoredCourseTabsOrder } from '@/lib/courseTabsPreference';
import { isPublished } from '@/lib/dashboard';
import { canvasKeys, fetchCourseAssignments, fetchCourseFiles, useMessagesInboxQuery } from '@/lib/query/canvasQueries';
import { STALE } from '@/lib/query/queryClient';
import { listCourseNotes } from '@/lib/courseNotes/courseNotesRepo';
import { useMissedAssignments } from '@/lib/missedAssignments';
import { conversationCourseId } from '@/lib/messageInsights';
import { getStoredStudentGradeSelections } from '@/lib/studentGradePreferences';
import {
  WINDOW_DAYS,
  atRisk,
  capitalize,
  courseModality,
  getWeekDays,
  orderSectionsByTabs,
  headerStats as computeHeaderStats,
  weekMapItems,
  difficulty,
  dotSize,
  dueSentence,
  applyMissedMarks,
  formatNumber,
  gradeSelectionIds,
  matchesQuickFilter,
  nextDue,
  openItems,
  parseCourseMeta,
  relativeDay,
  scoreSentence,
  scoreboard,
  situation,
  startOfDay,
  summarySentence,
  timelineItems,
  toItems,
} from '@/lib/studentOverview';

// Seções do curso na ordem do protótipo, com a aba correspondente de
// CourseWorkspaceTabs (as chaves de aba são históricas: "notas" = Anotações).
const SECTIONS = [
  { id: 'atividades', label: 'Atividades', Icon: ListChecks, tab: 'atividades' },
  { id: 'notas', label: 'Notas', Icon: Award, tab: 'notas-aluno' },
  { id: 'mensagens', label: 'Mensagens', Icon: Mail, tab: 'mensagens' },
  { id: 'arquivos', label: 'Arquivos', Icon: Files, tab: 'arquivos' },
  { id: 'anotacoes', label: 'Anotações', Icon: NotebookText, tab: 'notas' },
];
const SECTION_BY_TAB = Object.fromEntries(SECTIONS.map((s) => [s.tab, s.id]));

// Atalhos da lista compacta na mesma ordem das abas do curso (o aluno
// reordena as abas arrastando; CourseWorkspaceTabs salva e avisa pelo evento).
function useSectionsInTabOrder() {
  const [order, setOrder] = useState(DEFAULT_COURSE_TABS_ORDER);
  useEffect(() => {
    const read = () => setOrder(getStoredCourseTabsOrder());
    read();
    let cancelled = false;
    ensureUiPreferencesSynced().then(() => {
      if (!cancelled) read();
    });
    window.addEventListener('vertice:course-tabs-order-change', read);
    return () => {
      cancelled = true;
      window.removeEventListener('vertice:course-tabs-order-change', read);
    };
  }, []);
  return useMemo(() => orderSectionsByTabs(SECTIONS, order), [order]);
}

// Curso aberto no painel fica na URL (?curso=&secao=), para o "Voltar" do
// navegador fechar o painel e voltar à lista, e para voltar da página
// completa do curso com o painel ainda aberto.
function readPanelFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const courseId = params.get('curso');
  if (!courseId) return null;
  const section = SECTIONS.some((s) => s.id === params.get('secao')) ? params.get('secao') : 'atividades';
  return { courseId, section, assignmentId: null };
}
function panelUrl(open) {
  const url = new URL(window.location.href);
  if (open) {
    url.searchParams.set('curso', open.courseId);
    url.searchParams.set('secao', open.section);
  } else {
    url.searchParams.delete('curso');
    url.searchParams.delete('secao');
  }
  return url;
}
// Só `student`: o Canvas não devolve a entrega do observado para o
// observador, e sem ela tudo pareceria atrasado. O observador fica de fora até
// a Q-005 do brief ser decidida.
const STUDENT_ROLES = new Set(['student']);

const wideQuery = '(min-width: 1240px)';

// Mapa | Cartões: a última escolha do aluno vale na próxima visita (neste navegador).
const LAYOUT_KEY = 'vertice:student-courses-layout';
function readLayout() {
  try {
    return window.localStorage.getItem(LAYOUT_KEY) === 'mapa' ? 'mapa' : 'cartoes';
  } catch {
    return 'cartoes';
  }
}
function saveLayout(value) {
  try {
    window.localStorage.setItem(LAYOUT_KEY, value);
  } catch {
    // best-effort
  }
}
const splitQuery = '(min-width: 960px)';

function useMedia(query) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return matches;
}

function normalize(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function initials(name) {
  const words = String(name ?? '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 || /\d/.test(w));
  return (words.slice(0, 2).map((w) => w[0]).join('') || String(name ?? '?').slice(0, 2)).toUpperCase();
}

function senderName(conversation, currentUserId) {
  if (conversation.properties?.includes('last_author')) return 'Você';
  const people = (conversation.participants || []).filter((p) => !currentUserId || p.id !== currentUserId);
  return people[0]?.name ?? '—';
}

// ---------------------------------------------------------------------------

export default function StudentCourseOverview({
  courses,
  currentUserId = null,
  onToggleFavorite,
  pendingFavoriteId,
  infoHint = null,
  bannerError = null,
}) {
  const wide = useMedia(wideQuery);
  const split = useMedia(splitQuery);
  const today = useMemo(() => startOfDay(), []);

  const [layout, setLayoutState] = useState('cartoes');
  useEffect(() => setLayoutState(readLayout()), []);
  const setLayout = (value) => {
    setLayoutState(value);
    saveLayout(value);
  };
  const [order, setOrder] = useState('prazo');
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState(null); // null | 'late' | 'below60'
  const [showOthers, setShowOthers] = useState(false);
  const [weekNav, setWeekNav] = useState({ offset: 0, dir: 'reset', seq: 0 });
  const weekOffset = weekNav.offset;
  const [messagesModalCourseId, setMessagesModalCourseId] = useState(null);
  const closeMessagesModal = useCallback(() => setMessagesModalCourseId(null), []);
  const [open, setOpen] = useState(null); // { courseId, section, assignmentId? }
  const [enlarged, setEnlarged] = useState(false);
  const returnFocusRef = useRef(null);
  const panelTitleRef = useRef(null);
  const searchInputRef = useRef(null);

  const shiftWeek = useCallback((delta) => {
    setWeekNav((prev) => ({
      offset: prev.offset + delta,
      dir: delta > 0 ? 'next' : 'prev',
      seq: prev.seq + 1,
    }));
  }, []);
  const resetWeek = useCallback(() => {
    setWeekNav((prev) => (prev.offset === 0 ? prev : { offset: 0, dir: prev.offset > 0 ? 'prev' : 'next', seq: prev.seq + 1 }));
  }, []);

  const studentCourses = useMemo(
    () =>
      (courses ?? []).filter(
        (c) => isPublished(c) && (c.user_roles ?? [c.user_role]).some((r) => STUDENT_ROLES.has(r)),
      ),
    [courses],
  );

  const hasFavorites = useMemo(() => studentCourses.some((c) => c.is_favorite), [studentCourses]);

  // Só busca os detalhes dos cursos que aparecem: favoritos sempre, os demais
  // quando "Outros cursos" está aberto, não há favoritos ou há busca.
  // Com busca, só os cursos cujo nome/código bate entram na fila (a busca
  // por atividade usa o que já carregou), para não disparar 2 requisições
  // por curso de uma vez.
  const loadIds = useMemo(() => {
    const q = normalize(search.trim());
    return studentCourses
      .filter(
        (c) =>
          c.is_favorite ||
          !hasFavorites ||
          showOthers ||
          Boolean(quickFilter) ||
          open?.courseId === String(c.id) ||
          (q && normalize(`${c.name} ${c.course_code}`).includes(q)),
      )
      .map((c) => String(c.id));
  }, [studentCourses, hasFavorites, showOthers, quickFilter, search, open]);

  const assignmentsQueries = useQueries({
    queries: studentCourses.map((c) => ({
      queryKey: canvasKeys.assignmentsWithSubmission(c.id),
      queryFn: () => fetchCourseAssignments(c.id, { withSubmission: true }),
      staleTime: STALE.volatile,
      enabled: loadIds.includes(String(c.id)),
    })),
  });
  const filesQueries = useQueries({
    queries: studentCourses.map((c) => ({
      queryKey: canvasKeys.courseFiles(c.id),
      queryFn: () => fetchCourseFiles(c.id),
      staleTime: STALE.volatile,
      enabled: loadIds.includes(String(c.id)),
    })),
  });
  const inboxQuery = useMessagesInboxQuery();
  const { map: missedMap } = useMissedAssignments();
  // Seleção de atividades da aba Notas (salva por curso); muda quando o aluno
  // mexe nela no painel.
  const [gradeSelections, setGradeSelections] = useState({});
  useEffect(() => {
    const read = () => setGradeSelections(getStoredStudentGradeSelections());
    read();
    window.addEventListener('vertice:student-grade-selections-change', read);
    return () => window.removeEventListener('vertice:student-grade-selections-change', read);
  }, []);
  const notesQuery = useQuery({ queryKey: ['course-notes', 'all'], queryFn: listCourseNotes, staleTime: STALE.live });

  // Tudo o que a tela precisa de cada curso, já calculado.
  const rows = useMemo(() => {
    const conversations = inboxQuery.data?.conversations ?? [];
    const notes = notesQuery.data ?? [];
    return studentCourses.map((course, idx) => {
      const id = String(course.id);
      const aq = assignmentsQueries[idx];
      const fq = filesQueries[idx];
      const items = aq?.data ? toItems(aq.data, today, new Set(missedMap[id] ?? [])) : [];
      const files = [...(fq?.data?.files ?? [])]
        .filter((f) => !f.hidden)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      const courseConversations = conversations
        // Só conversas cujo curso é certo (`conversationCourseId`): uma mensagem
        // a quem tem vários cursos em comum não aparece em todos eles.
        .filter((c) => conversationCourseId(c) === id)
        .sort((a, b) => new Date(b.last_message_at ?? 0) - new Date(a.last_message_at ?? 0));
      const latestConversation = courseConversations[0];
      const note = notes.find((n) => n.courseCode === course.course_code || String(n.courseId) === id);
      return {
        course,
        id,
        items,
        // Placar só com as atividades da seleção da aba Notas (inteligente 100 pts).
        board: aq?.data
          ? scoreboard(
              items,
              gradeSelectionIds(
                applyMissedMarks(aq.data, new Set(missedMap[id] ?? []), today),
                gradeSelections[id]?.selectedIds ?? null,
              ),
            )
          : scoreboard([]),
        loading: {
          atividades: aq?.isPending && aq?.fetchStatus !== 'idle',
          arquivos: fq?.isPending && fq?.fetchStatus !== 'idle',
          mensagens: Boolean(inboxQuery.isPending && !inboxQuery.data),
        },
        failed: {
          atividades: Boolean(aq?.isError && !aq?.data),
          notas: Boolean(aq?.isError && !aq?.data),
          arquivos: Boolean((fq?.isError && !fq?.data) || fq?.data?.loadError),
          mensagens: Boolean(inboxQuery.isError && !inboxQuery.data),
        },
        retry: { atividades: aq?.refetch, notas: aq?.refetch, arquivos: fq?.refetch, mensagens: inboxQuery.refetch },
        latestFile: files[0] ?? null,
        latestConversation: latestConversation ?? null,
        unreadMessages: courseConversations.filter((c) => c.workflow_state === 'unread').length,
        recentConversations: courseConversations.slice(0, 6),
        note: note ?? null,
      };
    });
  }, [studentCourses, assignmentsQueries, filesQueries, inboxQuery, notesQuery.data, today, missedMap, gradeSelections]);

  const visible = useMemo(() => {
    const q = normalize(search.trim());
    const list = rows.filter((r) => {
      if (q && !normalize(`${r.course.name} ${r.course.course_code} ${r.items.map((i) => i.name).join(' ')}`).includes(q)) {
        return false;
      }
      return matchesQuickFilter(r, quickFilter);
    });
    const byName = (a, b) => a.course.name.localeCompare(b.course.name, 'pt-BR');
    const due = (r) => nextDue(r.items)?.d ?? (r.failed.atividades ? 998 : 999);
    if (order === 'nome') return list.sort(byName);
    if (order === 'pontuacao') return list.sort((a, b) => (b.board.gained - a.board.gained) || byName(a, b));
    if (order === 'nota') return list.sort((a, b) => difficulty(b.board) - difficulty(a.board) || byName(a, b));
    return list.sort((a, b) => due(a) - due(b) || byName(a, b));
  }, [rows, search, order, quickFilter]);

  // Pílula do cabeçalho: mesmo recorte do resumo (favoritos carregados).
  const headerStats = useMemo(() => computeHeaderStats(rows), [rows]);

  const favorites = visible.filter((r) => r.course.is_favorite);
  const others = visible.filter((r) => !r.course.is_favorite);
  const ordered = [...favorites, ...others];
  const othersOpen =
    favorites.length === 0 || showOthers || Boolean(search.trim()) || Boolean(quickFilter) || (open && others.some((r) => r.id === open.courseId));

  const summaryScope = useMemo(() => {
    const fav = rows.filter((r) => r.course.is_favorite);
    return fav.length > 0 ? fav : rows;
  }, [rows]);

  const urgent = useMemo(
    () =>
      summaryScope
        .flatMap((r) => openItems(r.items).filter((i) => i.d < WINDOW_DAYS).map((item) => ({ item, row: r })))
        .sort((a, b) => a.item.d - b.item.d),
    [summaryScope],
  );
  const failedNames = summaryScope.filter((r) => r.failed.atividades).map((r) => r.course.name);
  const favoritesLoading = summaryScope.some((r) => r.loading.atividades);

  // Sem nada nos próximos 14 dias: a faixa vira "Tudo em dia", com a próxima
  // entrega depois da janela e o que já foi entregue no semestre.
  const clear = useMemo(() => {
    const later = summaryScope
      .map((r) => ({ item: nextDue(r.items), row: r }))
      .filter((x) => x.item)
      .sort((a, b) => a.item.d - b.item.d)[0];
    const done = summaryScope.flatMap((r) => r.items).filter((i) => i.s === 'entregue' || i.s === 'nota');
    return { later: later ?? null, delivered: done.length, graded: done.filter((i) => i.s === 'nota').length };
  }, [summaryScope]);

  // ---- abrir / fechar o painel -------------------------------------------

  const openSection = useCallback(
    (courseId, section, assignmentId = null, conversationId = null, fileId = null) => {
      setOpen((prev) => {
        if (!prev) returnFocusRef.current = document.activeElement;
        return {
          courseId: String(courseId),
          section: section || prev?.section || 'atividades',
          assignmentId: assignmentId != null ? String(assignmentId) : null,
          conversationId: conversationId != null ? String(conversationId) : null,
          fileId: fileId != null ? String(fileId) : null,
        };
      });
    },
    [],
  );
  // Histórico: abrir um curso empilha uma entrada; trocar de curso ou de seção
  // só substitui a atual; fechar desempilha. O "Voltar" do navegador, então,
  // fecha o painel em vez de sair de /courses.
  const pushedRef = useRef(false);
  const restoringRef = useRef(false); // abrindo a partir da URL: não mexer nela ainda
  useEffect(() => {
    const fromUrl = readPanelFromUrl();
    if (fromUrl) {
      restoringRef.current = true;
      setOpen(fromUrl);
    }
    const onPop = () => {
      const next = readPanelFromUrl();
      pushedRef.current = Boolean(next && window.history.state?.soPanel);
      setOpen(next);
      if (!next) setEnlarged(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    if (restoringRef.current) {
      if (!open) return;
      restoringRef.current = false;
    }
    const inUrl = new URLSearchParams(window.location.search).has('curso');
    if (open) {
      if (inUrl) window.history.replaceState(window.history.state, '', panelUrl(open));
      else {
        window.history.pushState({ ...window.history.state, soPanel: true }, '', panelUrl(open));
        pushedRef.current = true;
      }
    } else if (inUrl) {
      if (pushedRef.current || window.history.state?.soPanel) {
        pushedRef.current = false;
        window.history.back();
      } else {
        window.history.replaceState(window.history.state, '', panelUrl(null));
      }
    }
  }, [open]);

  const close = useCallback(() => {
    setOpen(null);
    setEnlarged(false);
    const el = returnFocusRef.current;
    if (el && document.contains(el)) requestAnimationFrame(() => el.focus());
  }, []);
  const step = useCallback(
    (n) => {
      if (!ordered.length || !open) return;
      const i = ordered.findIndex((r) => r.id === open.courseId);
      const next = ordered[(i + n + ordered.length) % ordered.length];
      setOpen({ courseId: next.id, section: open.section });
    },
    [ordered, open],
  );

  // Atalhos de teclado contextuais na aba Cursos:
  // `/` foca busca, `←`/`→` troca semanas no Mapa, `↑`/`↓` navega cursos no painel.
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      const isEditable =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      const inCompositeWidget =
        target instanceof HTMLElement &&
        Boolean(target.closest('[role="radiogroup"], [role="tablist"], [role="menu"], [role="listbox"]'));
      if (isEditable || inCompositeWidget) return;
      const otherDialog = document.querySelector('dialog[open], [role="dialog"]:not(.so-panel)');
      if (otherDialog || messagesModalCourseId) return;

      if (e.key === '/' && !open) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (!open && wide && layout === 'mapa') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          shiftWeek(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          shiftWeek(1);
        }
        return;
      }
      const inCompactList = target instanceof HTMLElement && Boolean(target.closest('.so-compact-list'));
      if (open && inCompactList && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        step(e.key === 'ArrowUp' ? -1 : 1);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, wide, layout, messagesModalCourseId, shiftWeek, step]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      // Outro diálogo aberto (compose, modal) fica com o Esc; o próprio painel
      // em tela cheia também tem role="dialog" e não conta.
      const otherDialog = document.querySelector('dialog[open], [role="dialog"]:not(.so-panel)');
      if (e.key === 'Escape' && !e.defaultPrevented && !otherDialog) close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  const openKey = open ? `${open.courseId}` : null;
  useEffect(() => {
    if (openKey) panelTitleRef.current?.focus({ preventScroll: true });
  }, [openKey]);

  // Painel por cima da tela no celular: trava a rolagem do fundo.
  // Curso da URL que não está (mais) na lista: não abre painel nenhum — e a
  // URL é limpa, senão a tela ficaria travada sem painel.
  const openRow = open ? (rows.find((r) => r.id === open.courseId) ?? null) : null;
  useEffect(() => {
    if (open && !studentCourses.some((c) => String(c.id) === open.courseId)) setOpen(null);
  }, [open, studentCourses]);

  const weekDays = useMemo(() => getWeekDays(today, weekOffset), [today, weekOffset]);
  const sections = useSectionsInTabOrder();

  const overlay = Boolean(openRow) && !split;
  useEffect(() => {
    if (!overlay) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [overlay]);

  // ---- render -------------------------------------------------------------

  const headerNode = (
    <PageHero eyebrow="Canvas Tools / Cursos" title="Painel de Cursos">
      {headerStats.hasStats && (
        <div className="cb-stats-pill" role="group" aria-label="Filtros rápidos do painel">
          <button
            type="button"
            className={`cb-stat cb-stat-btn${quickFilter === 'late' ? ' is-active' : ''}`}
            aria-pressed={quickFilter === 'late'}
            disabled={headerStats.lateCount === 0 && quickFilter !== 'late'}
            onClick={() => setQuickFilter((f) => (f === 'late' ? null : 'late'))}
            title={
              headerStats.lateCount > 0
                ? 'Filtrar apenas cursos com entregas atrasadas'
                : 'Nenhuma entrega atrasada'
            }
          >
            <span className="cb-stat-label">Pendências</span>
            <span className={`cb-stat-value${headerStats.lateCount > 0 ? ' is-error' : ' is-ok'}`}>
              {headerStats.lateCount > 0
                ? `${headerStats.lateCount} ${headerStats.lateCount === 1 ? 'atrasada' : 'atrasadas'}`
                : 'Em dia'}
            </span>
          </button>
          <div className="cb-stat-divider" aria-hidden="true" />
          <button
            type="button"
            className={`cb-stat cb-stat-btn${quickFilter === 'below60' ? ' is-active' : ''}`}
            aria-pressed={quickFilter === 'below60'}
            disabled={headerStats.approvedCount >= headerStats.gradedCoursesCount && quickFilter !== 'below60'}
            onClick={() => setQuickFilter((f) => (f === 'below60' ? null : 'below60'))}
            title={
              headerStats.approvedCount < headerStats.gradedCoursesCount
                ? 'Filtrar cursos avaliados abaixo de 60 pontos'
                : 'Todos os cursos avaliados já atingiram 60 pontos'
            }
          >
            <span className="cb-stat-label">Aprovação 60+</span>
            <span className="cb-stat-value is-accent">
              {headerStats.approvedCount} de {headerStats.gradedCoursesCount}
            </span>
          </button>
        </div>
      )}
      {infoHint}
    </PageHero>
  );

  if (studentCourses.length === 0) {
    return (
      <>
        {headerNode}
        {bannerError}
        <p className="lede">Nenhum curso publicado em que você seja aluno.</p>
      </>
    );
  }

  const compact = Boolean(openRow) && split;
  const useMap = wide && layout === 'mapa' && !compact;
  const messagesModalRow = messagesModalCourseId ? (rows.find((r) => r.id === messagesModalCourseId) ?? null) : null;
  const shared = {
    today,
    sections,
    weekDays,
    onOpen: openSection,
    onOpenMessagesModal: setMessagesModalCourseId,
    onToggleFavorite,
    pendingFavoriteId,
    currentUserId,
  };

  const renderList = (list) =>
    useMap ? (
      <table className="cb-map-table">
        <MapHeader
          weekDays={weekDays}
          weekOffset={weekOffset}
          onPrevWeek={() => shiftWeek(-1)}
          onNextWeek={() => shiftWeek(1)}
          onResetWeek={resetWeek}
        />
        <tbody>
          {list.map((r, idx) => (
            <MapRow key={r.id} row={r} index={idx} weekNav={weekNav} {...shared} />
          ))}
        </tbody>
      </table>
    ) : (
      <ul className={compact ? 'so-compact-list' : 'so-cards'}>
        {list.map((r, idx) =>
          compact ? (
            <CompactRow key={r.id} row={r} index={idx} open={open} {...shared} />
          ) : (
            <CourseCard key={r.id} row={r} index={idx} {...shared} />
          ),
        )}
      </ul>
    );

  return (
    <>
      {headerNode}
      {bannerError}
      <div className={`so${compact ? ' is-split' : ''}${compact && enlarged ? ' is-enlarged' : ''}`}>
      <section className="so-overview" aria-label="Visão geral dos cursos" inert={overlay || undefined}>
        {favoritesLoading && urgent.length === 0 ? (
          <p className="so-summary">Carregando prazos…</p>
        ) : (urgent.length > 0 || failedNames.length > 0) && (
          <p className="so-summary">{summarySentence(urgent, failedNames)}</p>
        )}

        {!compact && !favoritesLoading && urgent.length === 0 && summaryScope.length > 0 && (
          <div className="so-first is-clear">
            <h2 className="so-first-title">
              Nada por <br />
              agora
            </h2>
            <div className="so-clear-main">
              <span className="so-clear-check" aria-hidden="true">
                <Check size={20} strokeWidth={2.5} />
              </span>
              <span className="so-first-text">
                <strong>Tudo em dia</strong>
                <small>Nenhuma entrega nos próximos {WINDOW_DAYS} dias.</small>
              </span>
            </div>
            {clear.later ? (
              <button
                type="button"
                className="so-first-item"
                onClick={() => openSection(clear.later.row.id, 'atividades', clear.later.item.id)}
              >
                <span className="so-first-text">
                  <b className="is-aberta">Próxima: {relativeDay(clear.later.item.d, today)}</b>
                  <strong>{clear.later.item.name}</strong>
                  <small>{clear.later.row.course.name}</small>
                </span>
              </button>
            ) : (
              <div className="so-first-item is-static">
                <span className="so-first-text">
                  <b className="is-aberta">Próxima entrega</b>
                  <strong>Nenhuma prevista</strong>
                  <small>Nos seus cursos favoritos</small>
                </span>
              </div>
            )}
            <div className="so-first-item is-static">
              <span className="so-first-text">
                <b className="is-aberta">No semestre</b>
                <strong>
                  {clear.delivered} {clear.delivered === 1 ? 'entregue' : 'entregues'}
                </strong>
                <small>
                  {clear.graded} {clear.graded === 1 ? 'já tem nota' : 'já têm nota'}
                </small>
              </span>
            </div>
          </div>
        )}

        {!compact && urgent.length > 0 && (
          <div className="so-first">
            <h2 className="so-first-title">
              Comece <br />
              por aqui
            </h2>
            {urgent.slice(0, 3).map(({ item, row }) => (
              <button key={`${row.id}:${item.id}`} type="button" className="so-first-item" onClick={() => openSection(row.id, 'atividades', item.id)}>
                <span className={`so-dot is-${situation(item)}`} style={{ '--t': `${dotSize(item.pts) + 8}px` }} aria-hidden="true" />
                <span className="so-first-text">
                  <b className={`is-${situation(item)}`}>{capitalize(dueSentence(item, today))}</b>
                  <strong>{item.name}</strong>
                  <small>
                    {row.course.name}, {formatNumber(item.pts)} pts
                  </small>
                </span>
              </button>
            ))}
          </div>
        )}

        {!compact && (
          <div className="browser-controls so-controls">
            <div className="cb-toolbar-left">
              <label className="so-search">
                <Search size={16} strokeWidth={2} aria-hidden="true" />
                <span className="sr-only">Buscar curso ou atividade</span>
                <input
                  ref={searchInputRef}
                  type="search"
                  className="search-input"
                  placeholder="Buscar curso ou atividade"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && search) {
                      e.preventDefault();
                      setSearch('');
                    }
                  }}
                  autoComplete="off"
                />
                {!search && <kbd className="cb-kbd" aria-hidden="true">/</kbd>}
              </label>
              {quickFilter && (
                <button
                  type="button"
                  className="cb-active-filter-chip"
                  onClick={() => setQuickFilter(null)}
                  title="Remover filtro rápido"
                >
                  <span>{quickFilter === 'late' ? 'Com pendências' : 'Abaixo de 60 pts'}</span>
                  <X size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="cb-toolbar-right">
              <label className="provider-select so-order">
                <span>Ordenar por</span>
                <select value={order} onChange={(e) => setOrder(e.target.value)}>
                  <option value="prazo">Prazo mais próximo</option>
                  <option value="pontuacao">Maior pontuação</option>
                  <option value="nota">Mais difícil de passar</option>
                  <option value="nome">Ordem alfabética</option>
                </select>
              </label>
              {wide && (
                <div className="segmented" role="group" aria-label="Forma de ver os cursos">
                  <button type="button" className={`segmented-btn${layout === 'mapa' ? ' active' : ''}`} aria-pressed={layout === 'mapa'} onClick={() => setLayout('mapa')}>
                    <MapIcon size={14} strokeWidth={2} aria-hidden="true" />
                    Mapa
                  </button>
                  <button type="button" className={`segmented-btn${layout === 'cartoes' ? ' active' : ''}`} aria-pressed={layout === 'cartoes'} onClick={() => setLayout('cartoes')}>
                    <LayoutGrid size={14} strokeWidth={2} aria-hidden="true" />
                    Cartões
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {visible.length === 0 ? (
          <div className="so-empty">
            <p>
              {quickFilter
                ? quickFilter === 'late'
                  ? 'Nenhum curso com entregas atrasadas no momento.'
                  : 'Nenhum curso avaliado abaixo de 60 pontos.'
                : 'Nenhum curso ou atividade com esse nome.'}
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch('');
                setQuickFilter(null);
              }}
            >
              Mostrar todos os cursos
            </button>
          </div>
        ) : (
          <>
            {favorites.length > 0 && (
              <div className="so-board">
                {renderList(favorites)}
              </div>
            )}
            {others.length > 0 && (
              <>
                <button type="button" className="so-others" aria-expanded={Boolean(othersOpen)} onClick={() => setShowOthers((v) => !v)}>
                  <ChevronDown size={18} className="so-others-chevron" aria-hidden="true" />
                  <span>Outros cursos</span>
                  <span className="cb-count-badge" role="status">
                    {others.length}
                  </span>
                </button>
                <div className={`cb-collapsible${othersOpen ? ' is-open' : ''}`} aria-hidden={!othersOpen || undefined}>
                  <div className="cb-collapsible-inner">
                    {othersOpen && (
                      <div className="so-board">
                        {renderList(others)}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
            {useMap ? <Legend /> : !compact && <CardLegend />}
          </>
        )}
      </section>

      {openRow && (
        <section
          className={`so-panel${overlay ? ' is-overlay' : ''}`}
          aria-labelledby="so-panel-title"
          role={overlay ? 'dialog' : undefined}
          aria-modal={overlay || undefined}
        >
          <header className="so-panel-head">
            {overlay && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={close}>
                <ArrowLeft size={16} aria-hidden="true" />
                Cursos
              </button>
            )}
            <CourseBadge course={openRow.course} />
            <div className="so-panel-name">
              <h2 id="so-panel-title" tabIndex={-1} ref={panelTitleRef}>
                {openRow.course.name}
              </h2>
              {(openRow.course.course_code || courseModality(openRow.course)) && (
                <div className="cb-course-subrow">
                  <ModalityBadge course={openRow.course} />
                  {openRow.course.course_code && (
                    <small>
                      {openRow.course.course_code}
                      <WorkspaceDots courseId={openRow.course.id} />
                    </small>
                  )}
                </div>
              )}
            </div>
            <div className="so-panel-actions">
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => step(-1)} aria-label="Curso anterior" title="Curso anterior">
                <ChevronUp size={18} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => step(1)} aria-label="Próximo curso" title="Próximo curso">
                <ChevronDown size={18} aria-hidden="true" />
              </button>
              {!overlay && (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon"
                    aria-pressed={enlarged}
                    onClick={() => setEnlarged((v) => !v)}
                    aria-label={enlarged ? 'Mostrar a lista de cursos' : 'Ampliar o curso'}
                    title={enlarged ? 'Mostrar a lista' : 'Ampliar'}
                  >
                    {enlarged ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
                  </button>
                  <button type="button" className="btn btn-secondary btn-icon" onClick={close} aria-label="Fechar o curso" title="Fechar (Esc)">
                    <X size={18} aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </header>
          <div className="so-panel-body">
            <CourseWorkspaceTabs
              key={openRow.id}
              courseId={openRow.course.id}
              courseCode={openRow.course.course_code}
              initialTab={SECTIONS.find((s) => s.id === open.section)?.tab}
              expandHref={`/courses/${openRow.course.id}`}
              focusNearest={open.section === 'atividades' && !open.assignmentId}
              focusAssignmentId={open.section === 'atividades' ? open.assignmentId : null}
              focusConversationId={open.section === 'mensagens' ? open.conversationId : null}
              focusFileId={open.section === 'arquivos' ? open.fileId : null}
              onTabChange={(tab) => {
                const section = SECTION_BY_TAB[tab];
                if (section && section !== open.section) {
                  setOpen((prev) => (prev ? { ...prev, section, assignmentId: null, conversationId: null, fileId: null } : prev));
                }
              }}
            />
          </div>
        </section>
      )}
    </div>
    {messagesModalRow && (
      <MessagesPreviewModal
        row={messagesModalRow}
        today={today}
        currentUserId={currentUserId}
        onClose={closeMessagesModal}
        onOpenFull={(conversationId = null) => {
          const targetId = messagesModalRow.id;
          setMessagesModalCourseId(null);
          openSection(targetId, 'mensagens', null, conversationId);
        }}
      />
    )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Peças

// Bolinha com a cor de cada workspace em que o curso está (na ordem dos
// workspaces). Sem vínculo, ou workspace sem cor, não mostra nada.
// `pill`: encapsula as bolinhas numa pílula discreta ao lado da estrela nos cartões.
function WorkspaceDots({ courseId, pill = false }) {
  const { workspaces, getWorkspaceIdsForResource } = useWorkspaceScope();
  const ids = new Set(getWorkspaceIdsForResource('course', courseId));
  const linked = workspaces.filter((w) => ids.has(w.id) && w.color);
  if (!linked.length) return null;
  if (pill) {
    const names = linked.map((w) => w.name).join(', ');
    return (
      <span
        className="cb-ws-pill"
        title={`Workspaces: ${names}`}
        aria-label={`Workspaces do curso: ${names}`}
      >
        {linked.map((w) => (
          <span
            key={w.id}
            className="cb-ws-pill-dot"
            style={{ '--ws-dot': w.color }}
            aria-hidden="true"
          />
        ))}
      </span>
    );
  }
  return (
    <span className="cb-ws-dots">
      {linked.map((w) => (
        <span
          key={w.id}
          className="cb-ws-dot"
          style={{ '--ws-dot': w.color }}
          role="img"
          aria-label={`Workspace ${w.name}`}
          title={`Workspace ${w.name}`}
        />
      ))}
    </span>
  );
}

function ModalityBadge({ course }) {
  const mod = courseModality(course);
  if (!mod) return null;
  return (
    <span
      className={`cb-modality-pill is-${mod.key}`}
      title={mod.key === 'teorico' ? 'Turma teórica (código terminado em 00)' : 'Turma de laboratório'}
    >
      {mod.label}
    </span>
  );
}

function CourseBadge({ course }) {
  const hue = (Number(course.id) * 47) % 6;
  return (
    <span className={`so-badge so-hue-${hue}`} aria-hidden="true">
      {initials(course.name)}
    </span>
  );
}

function FavoriteButton({ course, onToggleFavorite, pendingFavoriteId }) {
  if (!onToggleFavorite) return null;
  const on = Boolean(course.is_favorite);
  return (
    <button
      type="button"
      className={`so-star${on ? ' is-on' : ''}`}
      aria-pressed={on}
      disabled={pendingFavoriteId === course.id}
      onClick={() => onToggleFavorite(course)}
      aria-label={`${on ? 'Tirar' : 'Pôr'} ${course.name} ${on ? 'dos' : 'nos'} favoritos`}
      title={on ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}
    >
      <Star size={16} strokeWidth={1.8} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}

function CourseName({ row, onOpen, onToggleFavorite, pendingFavoriteId }) {
  return (
    <div className="so-course">
      <CourseBadge course={row.course} />
      <button type="button" className="so-course-name" onClick={() => onOpen(row.id, null)}>
        {row.course.name}
      </button>
      <FavoriteButton course={row.course} onToggleFavorite={onToggleFavorite} pendingFavoriteId={pendingFavoriteId} />
    </div>
  );
}

function ScoreBar({ board, large = false }) {
  const w = (v) => `${(v / board.scale) * 100}%`;
  return (
    <span className={`so-bar${large ? ' is-large' : ''}`} aria-hidden="true">
      <i className="is-gained" style={{ width: w(board.gained) }} />
      <i className="is-inplay" style={{ width: w(board.inPlay) }} />
      <i className="is-lost" style={{ width: w(board.lost) }} />
      <em style={{ left: `${(board.cut / board.scale) * 100}%` }} />
    </span>
  );
}

function nextDueText(row, today) {
  const item = nextDue(row.items);
  if (item && item.d < WINDOW_DAYS) {
    return (
      <>
        <b className={`is-${situation(item)}`}>{capitalize(dueSentence(item, today))}</b> {item.name}
      </>
    );
  }
  if (item) return `Nada em ${WINDOW_DAYS} dias. Próxima ${relativeDay(item.d, today)}`;
  return 'Nenhuma entrega prevista';
}

// Resumo de uma seção: o que dá para saber sem abrir.
function sectionSummary(row, section, today, currentUserId) {
  if (row.failed[section]) return { text: 'Não carregou', sub: 'Tentar de novo', failed: true };
  if (section === 'atividades') {
    if (row.loading.atividades) return { text: 'Carregando…', empty: true };
    return { node: nextDueText(row, today), none: !nextDue(row.items) };
  }
  if (section === 'notas') {
    if (row.loading.atividades) return { text: 'Carregando…', empty: true };
    if (!row.items.length) return { text: 'Sem atividades', empty: true };
    const p = row.board;
    if (!p.gradedCount) return { text: scoreSentence(p), empty: true, bar: true };
    return {
      text: `${formatNumber(p.gained)} de ${formatNumber(p.worth)}`,
      sub: scoreSentence(p),
      strong: true,
      risk: atRisk(p),
      bar: true,
    };
  }
  if (section === 'mensagens') {
    const c = row.latestConversation;
    if (!c) return { text: 'Nenhuma mensagem', empty: true };
    const d = c.last_message_at ? relativeDay(Math.round((startOfDay(new Date(c.last_message_at)) - today) / 86400000), today) : '';
    return {
      text: c.subject || '(sem assunto)',
      sub: [senderName(c, currentUserId), d].filter(Boolean).join(', '),
      unread: c.workflow_state === 'unread',
      unreadCount: row.unreadMessages ?? 0,
    };
  }
  if (section === 'arquivos') {
    if (row.loading.arquivos) return { text: 'Carregando…', empty: true };
    const f = row.latestFile;
    if (!f) return { text: 'Nenhum arquivo', empty: true };
    const d = Math.round((startOfDay(new Date(f.created_at)) - today) / 86400000);
    return { text: f.display_name, sub: capitalize(relativeDay(d, today)) };
  }
  const n = row.note;
  if (!n?.text?.trim()) return { text: 'Escrever', empty: true };
  const first = n.text.replace(/[#>*_`-]/g, '').trim().split('\n')[0];
  const d = Math.round((startOfDay(new Date(n.updatedAt)) - today) / 86400000);
  return { text: first, sub: capitalize(relativeDay(d, today)) };
}

function SectionCell({ row, section, today, onOpen, currentUserId, withTitle = false }) {
  const s = SECTIONS.find((x) => x.id === section);
  const r = sectionSummary(row, section, today, currentUserId);
  const label = `${s.label} de ${row.course.name}`;
  const click = () => {
    if (r.failed) row.retry[section]?.();
    else onOpen(row.id, section, section === 'atividades' ? (nextDue(row.items)?.id ?? null) : null);
  };
  return (
    <button
      type="button"
      className={`so-cell is-${section}${r.empty ? ' is-empty' : ''}${r.none ? ' is-none' : ''}${r.failed ? ' is-failed' : ''}`}
      onClick={click}
      aria-label={r.failed ? `${label}: não carregou. Tentar de novo` : undefined}
      title={r.failed ? undefined : `Abrir ${label}`}
    >
      {withTitle && (
        <span className="so-cell-title">
          <s.Icon size={16} strokeWidth={1.8} aria-hidden="true" />
          {s.label}
        </span>
      )}
      <span className={`so-cell-text${r.strong ? ' is-strong' : ''}${r.unread ? ' is-unread' : ''}`}>
        {r.unread && <span className="sr-only">Não lida: </span>}
        {r.node ?? r.text}
      </span>
      {r.bar && !r.failed && <ScoreBar board={row.board} />}
      {r.sub && (
        <span className={`so-cell-sub${r.risk ? ' is-risk' : ''}`}>
          {r.failed && <RefreshCw size={13} aria-hidden="true" />}
          {r.sub}
        </span>
      )}
    </button>
  );
}

function dayLabels(today) {
  const out = [];
  for (let d = 0; d < WINDOW_DAYS; d++) {
    const x = new Date(today);
    x.setDate(x.getDate() + d);
    out.push({ d, date: x, weekend: [0, 6].includes(x.getDay()) });
  }
  return out;
}

function DaysHeader({ today }) {
  return (
    <div className="so-days" aria-hidden="true">
      <span className="is-before" title="Atrasadas">
        Antes
      </span>
      {dayLabels(today).map(({ d, date, weekend }) => (
        <span key={d} className={`${d === 0 ? 'is-today' : ''}${weekend ? ' is-weekend' : ''}`}>
          <small>{date.toLocaleDateString('pt-BR', { weekday: 'narrow' })}</small>
          {date.getDate()}
        </span>
      ))}
    </div>
  );
}

function Timeline({ row, today, onOpen }) {
  if (row.failed.atividades || row.loading.atividades) return <div className="so-track is-blank" />;
  return (
    <div className="so-track">
      <span className="so-day is-before" style={{ gridColumn: 1 }} />
      {dayLabels(today).map(({ d, weekend }) => (
        <span key={d} className={`so-day${d === 0 ? ' is-today' : ''}${weekend ? ' is-weekend' : ''}`} style={{ gridColumn: d + 2 }} />
      ))}
      {timelineItems(row.items).map((item) => {
        const st = situation(item);
        const label = `${item.name}, ${formatNumber(item.pts)} pontos, ${dueSentence(item, today)}`;
        return (
          <button
            key={item.id}
            type="button"
            className={`so-dot is-${st}`}
            style={{ gridColumn: item.d < 0 ? 1 : item.d + 2, '--t': `${dotSize(item.pts)}px` }}
            onClick={() => onOpen(row.id, 'atividades', item.id)}
            aria-label={label}
            title={`${item.name} — ${formatNumber(item.pts)} pts, ${dueSentence(item, today)}`}
          >
            {st === 'entregue' && <Check size={11} strokeWidth={3} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

function formatWeekRange(days) {
  if (!days.length) return '';
  const first = days[0].date;
  const last = days[days.length - 1].date;
  if (first.getMonth() === last.getMonth()) {
    const month = first.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    return `${first.getDate()}–${last.getDate()} ${month}`;
  }
  return `${shortDate(first)}–${shortDate(last)}`;
}

function MapHeader({ weekDays, weekOffset, onPrevWeek, onNextWeek, onResetWeek }) {
  return (
    <thead>
      <tr>
        <th scope="col" className="cb-map-th-course">
          Curso
        </th>
        <th scope="col" className="cb-map-th-timeline">
          <div className="cb-map-week-nav">
            <button
              type="button"
              className="cb-map-week-btn"
              onClick={onPrevWeek}
              aria-label="Semana anterior"
              title="Semana anterior"
            >
              <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
            </button>
            <span className="cb-map-week-label">
              <span>{formatWeekRange(weekDays)}</span>
              {weekOffset !== 0 && (
                <button type="button" className="cb-map-week-today" onClick={onResetWeek} title="Voltar para a semana atual">
                  Hoje
                </button>
              )}
            </span>
            <button
              type="button"
              className="cb-map-week-btn"
              onClick={onNextWeek}
              aria-label="Próxima semana"
              title="Próxima semana"
            >
              <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <div className="cb-map-days" aria-hidden="true">
            <span className="cb-map-days-before" title="Atrasadas antes da semana exibida">
              Antes
            </span>
            {weekDays.map(({ d, date, isToday }) => (
              <div key={d} className={`cb-map-day-hdr${isToday ? ' is-today' : ''}`}>
                <span>{date.toLocaleDateString('pt-BR', { weekday: 'narrow' }).toUpperCase()}</span>
                <span>{date.getDate()}</span>
              </div>
            ))}
          </div>
        </th>
        <th scope="col" className="cb-map-th-grades">
          <span className="cb-map-th-inner">
            <Award size={14} strokeWidth={1.8} aria-hidden="true" />
            Notas
          </span>
        </th>
        <th scope="col" className="cb-map-th-messages">
          <span className="cb-map-th-inner">
            <Mail size={14} strokeWidth={1.8} aria-hidden="true" />
            Mensagens
          </span>
        </th>
        <th scope="col" className="cb-map-th-files">
          <span className="cb-map-th-inner">
            <Files size={14} strokeWidth={1.8} aria-hidden="true" />
            Arquivos
          </span>
        </th>
        <th scope="col" className="cb-map-th-right">
          <span className="cb-map-th-inner">
            <NotebookPen size={14} strokeWidth={1.8} aria-hidden="true" />
            Anotações
          </span>
        </th>
      </tr>
    </thead>
  );
}

// Quantas conversas do curso estão não lidas (specs/capabilities/messages-inbox-tools.md).
function UnreadCount({ count }) {
  const label = `${count} não lida${count === 1 ? '' : 's'}`;
  return (
    <span className="cb-unread-count" title={label} aria-label={label}>
      {count > 99 ? '99+' : count}
    </span>
  );
}

function MapRow({ row, index = 0, weekNav, today, weekDays, onOpen, onOpenMessagesModal, onToggleFavorite, pendingFavoriteId, currentUserId }) {
  const { course, board } = row;
  const meta = parseCourseMeta(course);
  const mod = courseModality(course);
  const on = Boolean(course.is_favorite);
  const tone = Math.abs(Number(course.id) || 0) % 4;
  const next = nextDue(row.items);
  const lastDayOffset = weekDays[weekDays.length - 1]?.d ?? 6;
  const { before: beforeItems, byCol: weekItemsByCol } = weekMapItems(row.items, weekDays);
  const hasUrgentNext = Boolean(next && next.d <= lastDayOffset);
  const nextSituation = next ? situation(next) : null;
  const isApproved = board.gradedCount > 0 && !board.missing;
  const isRisk = board.gradedCount > 0 && (atRisk(board) || board.missing > board.inPlay);

  const denom = board.worth > 0 ? board.worth : board.scale;
  const progressPct = board.gradedCount > 0 && denom > 0 ? Math.min(100, (board.gained / denom) * 100) : 0;
  const showCutMarker = board.gradedCount > 0 && board.cut <= denom && denom > 0;
  const cutPct = showCutMarker ? (board.cut / denom) * 100 : 0;
  const delta = board.gained - board.cut;
  const deltaSuffix =
    board.gradedCount > 0
      ? delta >= 0
        ? ` (+${formatNumber(delta)})`
        : ` (-${formatNumber(-delta)})`
      : '';
  const gradeLabelClass = isApproved ? 'is-success' : isRisk ? 'is-warning' : 'is-info';

  const msgSummary = sectionSummary(row, 'mensagens', today, currentUserId);
  const fileSummary = sectionSummary(row, 'arquivos', today, currentUserId);
  const noteSummary = sectionSummary(row, 'anotacoes', today, currentUserId);

  const handleOpenActivities = () => {
    if (row.failed.atividades) row.retry.atividades?.();
    else onOpen(row.id, 'atividades', next?.id ?? null);
  };
  const handleOpenGrades = () => {
    if (row.failed.notas) row.retry.notas?.();
    else onOpen(row.id, 'notas');
  };
  const handleOpenMessages = () => {
    if (row.failed.mensagens) row.retry.mensagens?.();
    else onOpenMessagesModal(row.id);
  };
  const handleOpenFiles = () => {
    if (row.failed.arquivos) row.retry.arquivos?.();
    else onOpen(row.id, 'arquivos', null, null, row.latestFile?.id ?? null);
  };

  const weekSlideClass =
    weekNav && weekNav.seq > 0
      ? weekNav.dir === 'next'
        ? ' is-week-next'
        : weekNav.dir === 'prev'
          ? ' is-week-prev'
          : ''
      : '';

  return (
    <tr className="cb-map-row" style={{ '--cb-i': Math.min(index, 8) }}>
      {/* 1. Curso */}
      <td className="cb-map-td-course">
        <div className="cb-map-course-cell">
          <div className="cb-map-course-ident">
            <span className={`cb-initials is-sm is-tone-${tone}`} aria-hidden="true">
              {initials(course.name)}
            </span>
            <div className="cb-title-wrap">
              <button type="button" className="cb-map-course-name" onClick={() => onOpen(row.id, null)}>
                {course.name}
              </button>
              {(course.course_code || courseModality(course)) && (
                <div className="cb-course-subrow">
                  <ModalityBadge course={course} />
                  {course.course_code && (
                    <p className="cb-map-course-sub">
                      <span className="cb-code-text">{course.course_code}</span>
                      <WorkspaceDots courseId={course.id} />
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
          {onToggleFavorite && (
            <button
              type="button"
              className={`cb-star${on ? ' is-on' : ''}`}
              aria-pressed={on}
              disabled={pendingFavoriteId === course.id}
              onClick={() => onToggleFavorite(course)}
              aria-label={`${on ? 'Tirar' : 'Pôr'} ${course.name} ${on ? 'dos' : 'nos'} favoritos`}
              title={on ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}
            >
              <Star size={16} strokeWidth={1.8} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          )}
        </div>
      </td>

      {/* 2. Linha do tempo semanal + próxima entrega */}
      <td className="cb-map-td-timeline">
        <div className="cb-map-track-wrap">
          {row.failed.atividades || row.loading.atividades ? (
            <div className="cb-map-track" />
          ) : (
            <div key={weekNav?.seq ?? 0} className={`cb-map-track${weekSlideClass}`}>
              <span className="so-day is-before" style={{ gridColumn: 1 }} />
              {weekDays.map(({ d, isToday, weekend }, idx) => (
                <span
                  key={d}
                  className={`so-day${isToday ? ' is-today' : ''}${weekend ? ' is-weekend' : ''}`}
                  style={{ gridColumn: idx + 2 }}
                />
              ))}
              {beforeItems.length > 0 && (
                <div className="cb-map-before-dots">
                  {beforeItems.slice(0, 5).map((item) => {
                    const label = `${item.name}, ${formatNumber(item.pts)} pontos, ${dueSentence(item, today)}`;
                    const tip = `${item.name} · ${formatNumber(item.pts)} pts · ${dueSentence(item, today)}`;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="cb-map-mini-dot cb-has-tip"
                        onClick={() => onOpen(row.id, 'atividades', item.id)}
                        aria-label={label}
                        data-tooltip={tip}
                      />
                    );
                  })}
                  {beforeItems.length > 5 && (
                    <span
                      className="cb-map-mini-more cb-has-tip"
                      data-tooltip={`${beforeItems.length} entregas atrasadas antes da semana exibida`}
                    >
                      +{beforeItems.length - 5}
                    </span>
                  )}
                </div>
              )}
              {[...weekItemsByCol.entries()].map(([col, colItems]) => (
                <div key={col} className="cb-map-day-dots" style={{ gridColumn: col }}>
                  {colItems.map((item) => {
                    const st = situation(item);
                    const label = `${item.name}, ${formatNumber(item.pts)} pontos, ${dueSentence(item, today)}`;
                    const tip = `${item.name} · ${formatNumber(item.pts)} pts · ${dueSentence(item, today)}`;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`so-dot is-${st} cb-has-tip`}
                        style={{ '--t': `${Math.min(dotSize(item.pts), colItems.length > 1 ? 14 : 22)}px` }}
                        onClick={() => onOpen(row.id, 'atividades', item.id)}
                        aria-label={label}
                        data-tooltip={tip}
                      >
                        {st === 'entregue' && <Check size={11} strokeWidth={3} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            className={`cb-map-next-btn${!hasUrgentNext && !row.failed.atividades ? ' is-none' : ''}`}
            onClick={handleOpenActivities}
            title={row.failed.atividades ? 'Tentar carregar entregas' : `Abrir Atividades de ${course.name}`}
          >
            {row.loading.atividades ? (
              <span>Carregando prazos…</span>
            ) : row.failed.atividades ? (
              <span className="cb-map-next-status is-atrasada">Não carregou · Tentar de novo</span>
            ) : hasUrgentNext ? (
              <>
                <span className={`cb-map-next-status is-${nextSituation}`}>{capitalize(dueSentence(next, today))}</span>
                <span className="cb-map-next-name">{next.name}</span>
              </>
            ) : (
              <span>{next ? `Próxima ${relativeDay(next.d, today)}` : 'Nenhuma entrega prevista'}</span>
            )}
          </button>
        </div>
      </td>

      {/* 3. Notas */}
      <td className="cb-map-td-center">
        <button
          type="button"
          className="cb-map-cell-btn"
          onClick={handleOpenGrades}
          title={row.failed.notas ? 'Tentar carregar notas' : `Abrir Notas de ${course.name}`}
        >
          {row.loading.atividades ? (
            <span className="cb-map-cell-sub">Carregando…</span>
          ) : row.failed.notas ? (
            <span className="cb-meta-text is-error">Não carregou</span>
          ) : !row.items.length ? (
            <span className="cb-map-cell-sub">Sem atividades</span>
          ) : !board.gradedCount ? (
            <>
              <span className="cb-map-cell-sub">Nenhuma nota ainda</span>
              <div className="cb-progress-track">
                <div className="cb-progress-cut" style={{ left: '60%' }} />
              </div>
            </>
          ) : (
            <>
              <span className="cb-score-main">
                {formatNumber(board.gained)} de {formatNumber(board.worth)}
              </span>
              <div className="cb-progress-track">
                <div
                  className={`cb-progress-fill${isRisk ? ' is-warning' : ''}`}
                  style={{ width: `${progressPct}%` }}
                />
                {showCutMarker && <div className="cb-progress-cut" style={{ left: `${cutPct}%` }} />}
              </div>
              <span className={`cb-map-grade-label ${gradeLabelClass}`}>
                {scoreSentence(board)}
                {deltaSuffix}
              </span>
            </>
          )}
        </button>
      </td>

      {/* 4. Mensagens */}
      <td className="cb-map-td-center">
        <button
          type="button"
          className="cb-map-cell-btn"
          onClick={handleOpenMessages}
          title={row.failed.mensagens ? 'Tentar carregar mensagens' : `Abrir Mensagens de ${course.name}`}
        >
          {msgSummary.failed ? (
            <span className="cb-meta-text is-error">Não carregou</span>
          ) : msgSummary.empty ? (
            <span className="cb-map-cell-sub">Nenhuma mensagem</span>
          ) : (
            <>
              <span className={`cb-map-cell-title${msgSummary.unread ? ' is-unread' : ''}`}>
                {msgSummary.unreadCount > 0 && <UnreadCount count={msgSummary.unreadCount} />}
                {msgSummary.text}
              </span>
              {msgSummary.sub && <span className="cb-map-cell-sub">{msgSummary.sub.replace(', ', ' · ')}</span>}
            </>
          )}
        </button>
      </td>

      {/* 5. Arquivos */}
      <td className="cb-map-td-center">
        <button
          type="button"
          className="cb-map-cell-btn"
          onClick={handleOpenFiles}
          title={row.failed.arquivos ? 'Tentar carregar arquivos' : `Abrir Arquivos de ${course.name}`}
        >
          {row.loading.arquivos ? (
            <span className="cb-map-cell-sub">Carregando…</span>
          ) : fileSummary.failed ? (
            <span className="cb-meta-text is-error">Não carregou</span>
          ) : fileSummary.empty ? (
            <span className="cb-map-cell-sub">Nenhum arquivo</span>
          ) : (
            <>
              <span className="cb-map-cell-title is-file">{fileSummary.text}</span>
              {fileSummary.sub && <span className="cb-map-cell-sub is-mono">{fileSummary.sub}</span>}
            </>
          )}
        </button>
      </td>

      {/* 6. Anotações */}
      <td className="cb-map-td-right">
        <button
          type="button"
          className={`cb-map-note-btn${!noteSummary.empty ? ' is-has-note' : ''}`}
          onClick={() => onOpen(row.id, 'anotacoes')}
          title={`Abrir Anotações de ${course.name}`}
        >
          <NotebookPen size={13} strokeWidth={1.8} aria-hidden="true" />
          <span className="cb-map-note-label">{noteSummary.empty ? 'Escrever' : noteSummary.text}</span>
        </button>
      </td>
    </tr>
  );
}

function shortDate(date) {
  return date
    .toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
    .replace('.', '')
    .replace(' de ', ' ');
}

function windowRange(today) {
  const end = new Date(today);
  end.setDate(end.getDate() + WINDOW_DAYS - 1);
  if (today.getMonth() === end.getMonth()) {
    const month = today.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    return `${today.getDate()}–${end.getDate()} ${month}`;
  }
  return `${shortDate(today)}–${shortDate(end)}`;
}

function isImageFile(name) {
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(String(name ?? ''));
}

function CompactCardTimeline({ items, today, calm = false }) {
  const tl = timelineItems(items);
  const lateItems = tl.filter((i) => i.d < 0 && situation(i) === 'atrasada');
  const hasLate = lateItems.length > 0;
  const byDay = new Map();
  const namesByDay = new Map();
  for (const item of tl) {
    if (item.d >= 0 && item.d < WINDOW_DAYS) {
      const st = situation(item);
      const prev = byDay.get(item.d);
      // Prioridade: urgente > aberta > entregue
      if (!prev || st === 'urgente' || (st === 'aberta' && prev === 'entregue')) {
        byDay.set(item.d, st);
      }
      const list = namesByDay.get(item.d) ?? [];
      list.push(`${item.name} (${formatNumber(item.pts)} pts)`);
      namesByDay.set(item.d, list);
    }
  }
  const days = dayLabels(today);
  return (
    <div className={`cb-card-timeline${calm ? ' is-calm' : ''}`} aria-hidden="true">
      {hasLate && (
        <span
          className="cb-tl-late-dot cb-has-tip"
          data-tooltip={
            lateItems.length === 1
              ? `Atrasada: ${lateItems[0].name}`
              : `${lateItems.length} entregas atrasadas`
          }
        />
      )}
      {days.map(({ d, weekend }) => {
        const st = byDay.get(d);
        const dayItems = namesByDay.get(d);
        const tip = dayItems
          ? `${capitalize(relativeDay(d, today))}: ${dayItems.slice(0, 2).join(', ')}${dayItems.length > 2 ? ` +${dayItems.length - 2}` : ''}`
          : d === 0
            ? 'Hoje'
            : undefined;
        const cls = [
          'cb-tl-slot',
          d === 0 ? 'is-today' : '',
          weekend && d !== 0 && !st ? 'is-weekend' : '',
          st ? `is-${st}` : '',
          tip ? 'cb-has-tip' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return <span key={d} className={cls} data-tooltip={tip} />;
      })}
    </div>
  );
}

function CourseCard({ row, index = 0, today, onOpen, onOpenMessagesModal, onToggleFavorite, pendingFavoriteId, currentUserId }) {
  const { course, board } = row;
  const meta = parseCourseMeta(course);
  const mod = courseModality(course);
  const on = Boolean(course.is_favorite);
  const tone = Math.abs(Number(course.id) || 0) % 4;
  const next = nextDue(row.items);
  const hasUrgentNext = Boolean(next && next.d < WINDOW_DAYS);
  const nextSituation = next ? situation(next) : null;
  const isApproved = board.gradedCount > 0 && !board.missing;
  const isRisk = board.gradedCount > 0 && (atRisk(board) || board.missing > board.inPlay);

  // Barra de progresso: usa os pontos avaliados (worth) quando > 0, exatamente como o cartão de referência.
  const denom = board.worth > 0 ? board.worth : board.scale;
  const progressPct = board.gradedCount > 0 && denom > 0 ? Math.min(100, (board.gained / denom) * 100) : 0;
  const showCutMarker = board.gradedCount > 0 && board.cut <= denom && denom > 0;
  const cutPct = showCutMarker ? (board.cut / denom) * 100 : 0;
  const delta = board.gained - board.cut;

  // Resumos auxiliares
  const msgSummary = sectionSummary(row, 'mensagens', today, currentUserId);
  const fileSummary = sectionSummary(row, 'arquivos', today, currentUserId);
  const noteSummary = sectionSummary(row, 'anotacoes', today, currentUserId);

  const rangeLabel = windowRange(today);

  const nextPillClass =
    nextSituation === 'atrasada'
      ? 'is-error'
      : nextSituation === 'urgente'
        ? 'is-warning'
        : 'is-info';

  const gradePillClass = isApproved ? 'is-success' : isRisk ? 'is-warning' : 'is-info';

  const handleOpenGrades = () => {
    if (row.failed.notas) row.retry.notas?.();
    else onOpen(row.id, 'notas');
  };

  const handleOpenActivities = () => {
    if (row.failed.atividades) row.retry.atividades?.();
    else onOpen(row.id, 'atividades', next?.id ?? null);
  };

  const handleOpenMessages = () => {
    if (row.failed.mensagens) row.retry.mensagens?.();
    else onOpenMessagesModal(row.id);
  };

  const handleOpenFiles = () => {
    if (row.failed.arquivos) row.retry.arquivos?.();
    else onOpen(row.id, 'arquivos', null, null, row.latestFile?.id ?? null);
  };

  const FileIcon = row.latestFile
    ? isImageFile(row.latestFile.display_name)
      ? ImageIcon
      : FileText
    : Folder;

  return (
    <li className="cb-card" style={{ '--cb-i': Math.min(index, 8) }}>
      <div className="cb-card-body">
        {/* Grupo 1: Cabeçalho */}
        <header className="cb-card-head">
          <div className="cb-card-ident">
            <span className={`cb-initials is-tone-${tone}`} aria-hidden="true">
              {initials(meta.title)}
            </span>
            <div className="cb-title-wrap">
              <button
                type="button"
                className="cb-course-title"
                onClick={() => onOpen(row.id, null)}
                title={meta.title !== course.name ? course.name : undefined}
              >
                {meta.title}
              </button>
              {(mod || meta.location || meta.shift) && (
                <div className="cb-course-subrow">
                  <ModalityBadge course={course} />
                  {meta.location && <span className="cb-meta-pill is-location">{meta.location}</span>}
                  {meta.shift && <span className="cb-meta-pill is-shift">{meta.shift}</span>}
                </div>
              )}
            </div>
          </div>
          <div className="cb-card-head-actions">
            <WorkspaceDots courseId={course.id} pill />
            {onToggleFavorite && (
              <button
                type="button"
                className={`cb-star${on ? ' is-on' : ''}`}
                aria-pressed={on}
                disabled={pendingFavoriteId === course.id}
                onClick={() => onToggleFavorite(course)}
                aria-label={`${on ? 'Tirar' : 'Pôr'} ${course.name} ${on ? 'dos' : 'nos'} favoritos`}
                title={on ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}
              >
                <Star size={18} strokeWidth={1.8} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {/* Grupo 2: Progresso Acadêmico (Atual, Meta 60, Diferença) */}
        <button
          type="button"
          className="cb-grade-btn"
          onClick={handleOpenGrades}
          title={row.failed.notas ? 'Tentar carregar notas novamente' : `Abrir Notas de ${course.name}`}
        >
          <div className="cb-grade-top">
            {row.loading.atividades ? (
              <span className="cb-score-sub">Carregando notas…</span>
            ) : row.failed.notas ? (
              <>
                <span className="cb-meta-text is-error">Não carregou</span>
                <span className="cb-pill is-error">Tentar de novo</span>
              </>
            ) : !row.items.length ? (
              <>
                <span className="cb-score-sub">Sem atividades avaliadas</span>
                <span className="cb-pill is-neutral">Meta: 60 pts</span>
              </>
            ) : !board.gradedCount ? (
              <>
                <span className="cb-score-sub">Nenhuma nota ainda</span>
                <span className="cb-pill is-neutral">Meta: 60 pts</span>
              </>
            ) : (
              <>
                <span className="cb-score-nums">
                  <span className="cb-score-main">{formatNumber(board.gained)}</span>
                  <span className="cb-score-sub">de {formatNumber(board.worth)} pts</span>
                </span>
                <span className={`cb-pill ${gradePillClass}`}>{scoreSentence(board)}</span>
              </>
            )}
          </div>
          <div
            className="cb-progress-track"
            role="progressbar"
            aria-valuenow={board.gradedCount > 0 ? Math.round(board.gained * 10) / 10 : 0}
            aria-valuemin={0}
            aria-valuemax={Math.round(denom)}
            aria-label={
              board.gradedCount > 0
                ? `Progresso de nota: ${formatNumber(board.gained)} de ${formatNumber(board.worth)} pontos`
                : 'Sem notas avaliadas'
            }
          >
            {board.gradedCount > 0 && (
              <div
                className={`cb-progress-fill${isRisk ? ' is-warning' : ''}`}
                style={{ width: `${progressPct}%` }}
              />
            )}
            {showCutMarker && (
              <div
                className="cb-progress-cut"
                style={{ left: `${cutPct}%` }}
                title={`Meta de aprovação: ${formatNumber(board.cut)} pontos`}
              />
            )}
          </div>
          {board.gradedCount > 0 && (
            <div className="cb-grade-delta">
              <span>Meta: {formatNumber(board.cut)} pts</span>
              {delta >= 0 ? (
                <span className="is-above">+{formatNumber(delta)} acima da meta</span>
              ) : (
                <span className="is-below">Faltam {formatNumber(-delta)} pts</span>
              )}
            </div>
          )}
        </button>

        {/* Grupo 3: Timeline 14 dias + Próxima Atividade */}
        {row.loading.atividades ? (
          <div className="cb-activity-box is-idle">
            <span className="cb-idle-left">
              <CalendarCheck size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>Carregando prazos…</span>
            </span>
          </div>
        ) : row.failed.atividades ? (
          <button type="button" className="cb-activity-box" onClick={handleOpenActivities}>
            <div className="cb-activity-top">
              <span className="cb-activity-eyebrow">Timeline · {rangeLabel}</span>
              <span className="cb-pill is-error">
                <RefreshCw size={11} aria-hidden="true" />
                Tentar de novo
              </span>
            </div>
            <p className="cb-activity-name">Não foi possível carregar as entregas.</p>
          </button>
        ) : hasUrgentNext ? (
          <button
            type="button"
            className="cb-activity-box"
            onClick={handleOpenActivities}
            title={`Abrir atividade: ${next.name}`}
          >
            <div className="cb-activity-top">
              <span className="cb-activity-eyebrow">Timeline · {rangeLabel}</span>
              <span className={`cb-pill ${nextPillClass}`}>{capitalize(dueSentence(next, today))}</span>
            </div>
            <CompactCardTimeline items={row.items} today={today} />
            <p className="cb-activity-name">{next.name}</p>
          </button>
        ) : row.items.length > 0 ? (
          <button
            type="button"
            className="cb-activity-box is-calm"
            onClick={handleOpenActivities}
            title={`Abrir Atividades de ${course.name}`}
          >
            <div className="cb-activity-top">
              <span className="cb-activity-eyebrow">Timeline · {rangeLabel}</span>
              <span className="cb-activity-status-muted">Sem pendências</span>
            </div>
            <CompactCardTimeline items={row.items} today={today} calm />
            <span className="cb-activity-status-muted">
              {next ? `Próxima ${relativeDay(next.d, today)}` : 'Nenhuma entrega prevista'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            className="cb-activity-box is-idle"
            onClick={handleOpenActivities}
            title={`Abrir Atividades de ${course.name}`}
          >
            <span className="cb-activity-status-muted">Nenhuma entrega prevista</span>
            <span className="cb-idle-range">{rangeLabel}</span>
          </button>
        )}

        {/* Grupo 4: Informações Complementares */}
        <div className="cb-meta-list">
          <button
            type="button"
            className="cb-meta-row"
            onClick={handleOpenMessages}
            title={row.failed.mensagens ? 'Tentar carregar mensagens' : `Abrir Mensagens de ${course.name}`}
          >
            <span className="cb-meta-left">
              <Mail size={15} strokeWidth={1.8} className="cb-meta-icon" aria-hidden="true" />
              {msgSummary.unreadCount > 0 && <UnreadCount count={msgSummary.unreadCount} />}
              <span
                className={`cb-meta-text${msgSummary.empty ? ' is-muted' : ''}${msgSummary.unread ? ' is-unread' : ''}${msgSummary.failed ? ' is-error' : ''}`}
              >
                {msgSummary.text}
              </span>
            </span>
            {msgSummary.sub && (() => {
              const sep = msgSummary.sub.lastIndexOf(', ');
              if (sep < 0) return <span className="cb-meta-date">{msgSummary.sub}</span>;
              return (
                <span className="cb-meta-right">
                  <span className="cb-meta-sender">{msgSummary.sub.slice(0, sep)}</span>
                  <span className="cb-meta-when">· {msgSummary.sub.slice(sep + 2)}</span>
                </span>
              );
            })()}
          </button>

          <button
            type="button"
            className="cb-meta-row"
            onClick={handleOpenFiles}
            title={row.failed.arquivos ? 'Tentar carregar arquivos' : `Abrir Arquivos de ${course.name}`}
          >
            <span className="cb-meta-left">
              <FileIcon size={15} strokeWidth={1.8} className="cb-meta-icon" aria-hidden="true" />
              <span
                className={`cb-meta-text${fileSummary.empty ? ' is-muted' : ''}${fileSummary.failed ? ' is-error' : ''}`}
              >
                {fileSummary.text}
              </span>
            </span>
            {fileSummary.sub && <span className="cb-meta-date">{fileSummary.sub}</span>}
          </button>
        </div>
      </div>

      {/* Footer: Anotações, Código centralizado e Ação */}
      <footer className="cb-card-foot">
        <button
          type="button"
          className="cb-foot-left"
          onClick={() => onOpen(row.id, 'anotacoes')}
          title={`Abrir Anotações de ${course.name}`}
        >
          <NotebookPen size={15} strokeWidth={1.8} aria-hidden="true" />
          {noteSummary.empty ? (
            <span>Anotações</span>
          ) : (
            <span className="cb-foot-preview">{noteSummary.text}</span>
          )}
        </button>
        {meta.code && (
          <span className="cb-foot-code" title={course.course_code || meta.code}>
            <span className="cb-foot-hash" aria-hidden="true">#</span>
            {meta.code}
          </span>
        )}
        <button
          type="button"
          className="cb-foot-action"
          onClick={() => onOpen(row.id, 'anotacoes')}
          title={`Abrir Anotações de ${course.name}`}
        >
          <span>{noteSummary.empty ? 'Escrever' : noteSummary.sub || 'Abrir'}</span>
          <ChevronRight size={13} strokeWidth={2} aria-hidden="true" />
        </button>
      </footer>
    </li>
  );
}

function CompactRow({ row, index = 0, open, today, onOpen, sections = SECTIONS }) {
  const current = open?.courseId === row.id;
  return (
    <li className={`so-compact${current ? ' is-current' : ''}`} style={{ '--cb-i': Math.min(index, 8) }}>
      <button type="button" className="so-compact-name" onClick={() => onOpen(row.id, open.section)} aria-current={current || undefined}>
        <CourseBadge course={row.course} />
        <span>
          {row.course.name}
          <small>{row.failed.atividades ? 'Atividades não carregaram' : nextDueText(row, today)}</small>
        </span>
      </button>
      <div className="so-compact-shortcuts">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            className={current && open.section === s.id ? 'is-on' : ''}
            onClick={() => onOpen(row.id, s.id)}
            aria-label={`${s.label} de ${row.course.name}`}
            title={s.label}
          >
            <s.Icon size={17} strokeWidth={1.8} aria-hidden="true" />
            {row.failed[s.id] && <b className="so-flag">!</b>}
          </button>
        ))}
      </div>
    </li>
  );
}

// Legenda do modo Cartões: as mesmas peças que aparecem nos cartões (mini
// linha do tempo de 14 dias e barra de notas), com as mesmas classes.
function CardLegend() {
  return (
    <ul className="so-legend cb-card-legend">
      <li>
        <i className="cb-tl-late-dot" />
        Atrasada
      </li>
      <li>
        <i className="cb-tl-slot is-today" />
        Hoje
      </li>
      <li>
        <i className="cb-tl-slot is-urgente" />
        Hoje ou amanhã
      </li>
      <li>
        <i className="cb-tl-slot is-aberta" />
        A entregar
      </li>
      <li>
        <i className="cb-tl-slot is-entregue" />
        Entregue
      </li>
      <li>
        <i className="cb-tl-slot is-weekend" />
        Fim de semana
      </li>
      <li className="is-sep">
        <i className="cb-legend-bar">
          <i className="cb-progress-fill" />
        </i>
        Pontos ganhos
      </li>
      <li>
        <i className="cb-legend-bar">
          <i className="cb-progress-fill is-warning" />
        </i>
        Em risco
      </li>
      <li>
        <i className="cb-legend-cut" />
        60% para passar
      </li>
    </ul>
  );
}

function Legend() {
  return (
    <ul className="so-legend">
      <li>
        <i className="so-dot is-atrasada" />
        Atrasada
      </li>
      <li>
        <i className="so-dot is-urgente" />
        Hoje ou amanhã
      </li>
      <li>
        <i className="so-dot is-aberta" />
        A entregar
      </li>
      <li>
        <i className="so-dot is-entregue">
          <Check size={9} strokeWidth={3} aria-hidden="true" />
        </i>
        Entregue
      </li>
      <li>
        <i className="so-dot is-aberta" style={{ '--t': '9px' }} />
        <i className="so-dot is-aberta" style={{ '--t': '17px' }} />
        Quanto maior, mais pontos
      </li>
      <li className="is-sep">
        <i className="so-swatch is-gained" />
        Ganhos
      </li>
      <li>
        <i className="so-swatch is-inplay" />
        Em jogo
      </li>
      <li>
        <i className="so-swatch is-lost" />
        Perdidos
      </li>
      <li>
        <i className="so-swatch is-cut" />
        60% para passar
      </li>
    </ul>
  );
}

function MessagesPreviewModal({ row, today, currentUserId, onClose, onOpenFull }) {
  const { course, recentConversations } = row;
  const tone = Math.abs(Number(course.id) || 0) % 4;
  const closeBtnRef = useRef(null);
  const [isClosing, setIsClosing] = useState(false);
  const isClosingRef = useRef(false);
  // `onClose` num ref: o efeito roda só ao abrir, então re-renders do pai
  // (refetch de dados) não puxam o foco de volta para "Fechar".
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closingTimerRef = useRef(null);

  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsClosing(true);
    closingTimerRef.current = window.setTimeout(() => {
      onCloseRef.current?.();
    }, 150);
  }, []);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      if (closingTimerRef.current) window.clearTimeout(closingTimerRef.current);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [requestClose]);

  return (
    <div
      className={`cb-msg-backdrop${isClosing ? ' is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        className={`cb-msg-modal${isClosing ? ' is-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cb-msg-modal-title"
      >
        <header className="cb-msg-modal-head">
          <div className="cb-msg-modal-ident">
            <span className={`cb-initials is-sm is-tone-${tone}`} aria-hidden="true">
              {initials(course.name)}
            </span>
            <div className="cb-msg-modal-title-wrap">
              <h2 id="cb-msg-modal-title" className="cb-msg-modal-title">
                Mensagens recentes
              </h2>
              <p className="cb-msg-modal-sub">{course.name}</p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="cb-msg-close"
            onClick={requestClose}
            aria-label="Fechar mensagens recentes"
            title="Fechar (Esc)"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <div className="cb-msg-modal-body">
          {row.loading.mensagens ? (
            <div className="cb-msg-empty">Carregando mensagens…</div>
          ) : recentConversations.length === 0 ? (
            <div className="cb-msg-empty">
              <Mail size={22} strokeWidth={1.6} aria-hidden="true" />
              <span>Nenhuma mensagem recente para este curso.</span>
            </div>
          ) : (
            <ul className="cb-msg-list">
              {recentConversations.map((c, idx) => {
                const unread = c.workflow_state === 'unread';
                const d = c.last_message_at
                  ? relativeDay(Math.round((startOfDay(new Date(c.last_message_at)) - today) / 86400000), today)
                  : '';
                return (
                  <li key={c.id} style={{ '--cb-i': Math.min(idx, 6) }}>
                    <button type="button" className="cb-msg-item" onClick={() => onOpenFull(c.id)}>
                      <div className="cb-msg-item-top">
                        <span className="cb-msg-item-subject">
                          {unread && <i className="cb-msg-unread-dot" aria-label="Não lida" />}
                          <span>{c.subject || '(sem assunto)'}</span>
                        </span>
                        {d && <span className="cb-msg-item-date">{capitalize(d)}</span>}
                      </div>
                      <span className="cb-msg-item-sender">{senderName(c, currentUserId)}</span>
                      {c.last_message && <p className="cb-msg-item-preview">{c.last_message}</p>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="cb-msg-modal-foot">
          <button type="button" className="cb-msg-btn-secondary" onClick={requestClose}>
            Fechar
          </button>
          <button type="button" className="cb-msg-btn-primary" onClick={() => onOpenFull()}>
            <span>Ver visualização completa</span>
            <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>
  );
}
