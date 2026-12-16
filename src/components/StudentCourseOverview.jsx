'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Files,
  LayoutGrid,
  ListChecks,
  Mail,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  NotebookText,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import CourseWorkspaceTabs from './CourseWorkspaceTabs';
import { isPublished } from '@/lib/dashboard';
import { canvasKeys, fetchCourseAssignments, fetchCourseFiles, useMessagesInboxQuery } from '@/lib/query/canvasQueries';
import { STALE } from '@/lib/query/queryClient';
import { listCourseNotes } from '@/lib/courseNotes/courseNotesRepo';
import { useMissedAssignments } from '@/lib/missedAssignments';
import { getStoredStudentGradeSelections } from '@/lib/studentGradePreferences';
import {
  WINDOW_DAYS,
  atRisk,
  capitalize,
  difficulty,
  dotSize,
  dueSentence,
  applyMissedMarks,
  formatNumber,
  gradeSelectionIds,
  nextDue,
  openItems,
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
    return window.localStorage.getItem(LAYOUT_KEY) === 'cartoes' ? 'cartoes' : 'mapa';
  } catch {
    return 'mapa';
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

function courseCourseIds(conversation) {
  return Object.keys(conversation.audience_contexts?.courses || {});
}

function senderName(conversation, currentUserId) {
  if (conversation.properties?.includes('last_author')) return 'Você';
  const people = (conversation.participants || []).filter((p) => !currentUserId || p.id !== currentUserId);
  return people[0]?.name ?? '—';
}

// ---------------------------------------------------------------------------

export default function StudentCourseOverview({ courses, currentUserId = null, onToggleFavorite, pendingFavoriteId }) {
  const wide = useMedia(wideQuery);
  const split = useMedia(splitQuery);
  const today = useMemo(() => startOfDay(), []);

  const [layout, setLayoutState] = useState('mapa');
  useEffect(() => setLayoutState(readLayout()), []);
  const setLayout = (value) => {
    setLayoutState(value);
    saveLayout(value);
  };
  const [order, setOrder] = useState('prazo');
  const [search, setSearch] = useState('');
  const [showOthers, setShowOthers] = useState(false);
  const [open, setOpen] = useState(null); // { courseId, section, assignmentId? }
  const [enlarged, setEnlarged] = useState(false);
  const returnFocusRef = useRef(null);
  const panelTitleRef = useRef(null);

  const studentCourses = useMemo(
    () =>
      (courses ?? []).filter(
        (c) => isPublished(c) && (c.user_roles ?? [c.user_role]).some((r) => STUDENT_ROLES.has(r)),
      ),
    [courses],
  );

  // Só busca os detalhes dos cursos que aparecem: favoritos sempre, os demais
  // quando "Outros cursos" está aberto ou há busca.
  // Com busca, só os cursos cujo nome/código bate entram na fila (a busca
  // por atividade usa o que já carregou), para não disparar 2 requisições
  // por curso de uma vez.
  const loadIds = useMemo(() => {
    const q = normalize(search.trim());
    return studentCourses
      .filter(
        (c) =>
          c.is_favorite ||
          showOthers ||
          open?.courseId === String(c.id) ||
          (q && normalize(`${c.name} ${c.course_code}`).includes(q)),
      )
      .map((c) => String(c.id));
  }, [studentCourses, showOthers, search, open]);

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
      const latestConversation = conversations
        .filter((c) => courseCourseIds(c).includes(id))
        .sort((a, b) => new Date(b.last_message_at ?? 0) - new Date(a.last_message_at ?? 0))[0];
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
        loading: { atividades: aq?.isPending && aq?.fetchStatus !== 'idle', arquivos: fq?.isPending && fq?.fetchStatus !== 'idle' },
        failed: {
          atividades: Boolean(aq?.isError && !aq?.data),
          notas: Boolean(aq?.isError && !aq?.data),
          arquivos: Boolean((fq?.isError && !fq?.data) || fq?.data?.loadError),
          mensagens: Boolean(inboxQuery.isError && !inboxQuery.data),
        },
        retry: { atividades: aq?.refetch, notas: aq?.refetch, arquivos: fq?.refetch, mensagens: inboxQuery.refetch },
        latestFile: files[0] ?? null,
        latestConversation: latestConversation ?? null,
        note: note ?? null,
      };
    });
  }, [studentCourses, assignmentsQueries, filesQueries, inboxQuery, notesQuery.data, today, missedMap, gradeSelections]);

  const visible = useMemo(() => {
    const q = normalize(search.trim());
    const list = rows.filter(
      (r) => !q || normalize(`${r.course.name} ${r.course.course_code} ${r.items.map((i) => i.name).join(' ')}`).includes(q),
    );
    const byName = (a, b) => a.course.name.localeCompare(b.course.name, 'pt-BR');
    const due = (r) => nextDue(r.items)?.d ?? (r.failed.atividades ? 998 : 999);
    if (order === 'nome') return list.sort(byName);
    if (order === 'nota') return list.sort((a, b) => difficulty(b.board) - difficulty(a.board) || byName(a, b));
    return list.sort((a, b) => due(a) - due(b) || byName(a, b));
  }, [rows, search, order]);

  const favorites = visible.filter((r) => r.course.is_favorite);
  const others = visible.filter((r) => !r.course.is_favorite);
  const ordered = [...favorites, ...others];
  const othersOpen = showOthers || Boolean(search.trim()) || (open && others.some((r) => r.id === open.courseId));

  const urgent = useMemo(
    () =>
      rows
        .filter((r) => r.course.is_favorite)
        .flatMap((r) => openItems(r.items).filter((i) => i.d < WINDOW_DAYS).map((item) => ({ item, row: r })))
        .sort((a, b) => a.item.d - b.item.d),
    [rows],
  );
  const failedNames = rows.filter((r) => r.course.is_favorite && r.failed.atividades).map((r) => r.course.name);
  const favoritesLoading = rows.some((r) => r.course.is_favorite && r.loading.atividades);

  // Sem nada nos próximos 14 dias: a faixa vira "Tudo em dia", com a próxima
  // entrega depois da janela e o que já foi entregue no semestre.
  const clear = useMemo(() => {
    const fav = rows.filter((r) => r.course.is_favorite);
    const later = fav
      .map((r) => ({ item: nextDue(r.items), row: r }))
      .filter((x) => x.item)
      .sort((a, b) => a.item.d - b.item.d)[0];
    const done = fav.flatMap((r) => r.items).filter((i) => i.s === 'entregue' || i.s === 'nota');
    return { later: later ?? null, delivered: done.length, graded: done.filter((i) => i.s === 'nota').length };
  }, [rows]);

  // ---- abrir / fechar o painel -------------------------------------------

  const openSection = useCallback(
    (courseId, section, assignmentId = null) => {
      setOpen((prev) => {
        if (!prev) returnFocusRef.current = document.activeElement;
        return {
          courseId: String(courseId),
          section: section || prev?.section || 'atividades',
          assignmentId: assignmentId != null ? String(assignmentId) : null,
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
  const step = (n) => {
    if (!ordered.length || !open) return;
    const i = ordered.findIndex((r) => r.id === open.courseId);
    const next = ordered[(i + n + ordered.length) % ordered.length];
    setOpen({ courseId: next.id, section: open.section });
  };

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

  if (studentCourses.length === 0) {
    return <p className="lede">Nenhum curso publicado em que você seja aluno.</p>;
  }

  const compact = Boolean(openRow) && split;
  const useMap = wide && layout === 'mapa' && !compact;
  const shared = { today, onOpen: openSection, onToggleFavorite, pendingFavoriteId, currentUserId };

  const renderList = (list) => (
    <ul className={compact ? 'so-compact-list' : useMap ? 'so-map-rows' : 'so-cards'}>
      {list.map((r) =>
        compact ? (
          <CompactRow key={r.id} row={r} open={open} {...shared} />
        ) : useMap ? (
          <MapRow key={r.id} row={r} {...shared} />
        ) : (
          <CourseCard key={r.id} row={r} {...shared} />
        ),
      )}
    </ul>
  );

  return (
    <div className={`so${compact ? ' is-split' : ''}${compact && enlarged ? ' is-enlarged' : ''}`}>
      <section className="so-overview" aria-label="Visão geral dos cursos" inert={overlay || undefined}>
        {favoritesLoading && urgent.length === 0 ? (
          <p className="so-summary">Carregando prazos…</p>
        ) : (urgent.length > 0 || failedNames.length > 0) && (
          <p className="so-summary">{summarySentence(urgent, failedNames)}</p>
        )}

        {!compact && !favoritesLoading && urgent.length === 0 && favorites.length > 0 && (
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
            <label className="so-search">
              <Search size={16} strokeWidth={2} aria-hidden="true" />
              <span className="sr-only">Buscar curso ou atividade</span>
              <input
                type="search"
                className="search-input"
                placeholder="Buscar curso ou atividade"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoComplete="off"
              />
            </label>
            <label className="provider-select so-order">
              <span>Ordenar por</span>
              <select value={order} onChange={(e) => setOrder(e.target.value)}>
                <option value="prazo">Prazo mais próximo</option>
                <option value="nome">Nome</option>
                <option value="nota">Mais difícil de passar</option>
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
        )}

        {visible.length === 0 ? (
          <div className="so-empty">
            <p>Nenhum curso ou atividade com esse nome.</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearch('')}>
              Mostrar todos os cursos
            </button>
          </div>
        ) : (
          <>
            {favorites.length > 0 && (
              <div className="so-board">
                {useMap && <MapHeader today={today} />}
                {renderList(favorites)}
              </div>
            )}
            {others.length > 0 && (
              <>
                <button type="button" className="so-others" aria-expanded={Boolean(othersOpen)} onClick={() => setShowOthers((v) => !v)}>
                  {othersOpen ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                  Outros cursos ({others.length})
                </button>
                {othersOpen && (
                  <div className="so-board">
                    {useMap && favorites.length === 0 && <MapHeader today={today} />}
                    {renderList(others)}
                  </div>
                )}
              </>
            )}
            {useMap && <Legend />}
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
              {openRow.course.course_code && <small>{openRow.course.course_code}</small>}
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
              key={`${openRow.id}:${open.section}:${open.assignmentId ?? ''}`}
              courseId={openRow.course.id}
              courseCode={openRow.course.course_code}
              initialTab={SECTIONS.find((s) => s.id === open.section)?.tab}
              expandHref={`/courses/${openRow.course.id}`}
              focusNearest={open.section === 'atividades' && !open.assignmentId}
              focusAssignmentId={open.section === 'atividades' ? open.assignmentId : null}
              onTabChange={(tab) => {
                const section = SECTION_BY_TAB[tab];
                if (section && section !== open.section) setOpen((prev) => (prev ? { ...prev, section, assignmentId: null } : prev));
              }}
            />
          </div>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Peças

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
    return { text: c.subject || '(sem assunto)', sub: [senderName(c, currentUserId), d].filter(Boolean).join(', '), unread: c.workflow_state === 'unread' };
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

function MapHeader({ today }) {
  return (
    <div className="so-map-head">
      <span>Curso</span>
      <DaysHeader today={today} />
      {SECTIONS.slice(1).map((s) => (
        <span key={s.id}>
          <s.Icon size={16} strokeWidth={1.8} aria-hidden="true" />
          {s.label}
        </span>
      ))}
    </div>
  );
}

function MapRow({ row, today, onOpen, onToggleFavorite, pendingFavoriteId, currentUserId }) {
  return (
    <li className="so-map-row">
      <CourseName row={row} onOpen={onOpen} onToggleFavorite={onToggleFavorite} pendingFavoriteId={pendingFavoriteId} />
      <div className="so-track-cell">
        <Timeline row={row} today={today} onOpen={onOpen} />
        <SectionCell row={row} section="atividades" today={today} onOpen={onOpen} currentUserId={currentUserId} />
      </div>
      {SECTIONS.slice(1).map((s) => (
        <SectionCell key={s.id} row={row} section={s.id} today={today} onOpen={onOpen} currentUserId={currentUserId} />
      ))}
    </li>
  );
}

function CourseCard({ row, today, onOpen, onToggleFavorite, pendingFavoriteId, currentUserId }) {
  return (
    <li className="so-card">
      <CourseName row={row} onOpen={onOpen} onToggleFavorite={onToggleFavorite} pendingFavoriteId={pendingFavoriteId} />
      {row.items.length > 0 && !row.failed.atividades && (
        <div className="so-card-track">
          <DaysHeader today={today} />
          <Timeline row={row} today={today} onOpen={onOpen} />
        </div>
      )}
      {SECTIONS.map((s) => (
        <SectionCell key={s.id} row={row} section={s.id} today={today} onOpen={onOpen} currentUserId={currentUserId} withTitle />
      ))}
    </li>
  );
}

function CompactRow({ row, open, today, onOpen }) {
  const current = open?.courseId === row.id;
  return (
    <li className={`so-compact${current ? ' is-current' : ''}`}>
      <button type="button" className="so-compact-name" onClick={() => onOpen(row.id, open.section)} aria-current={current || undefined}>
        <CourseBadge course={row.course} />
        <span>
          {row.course.name}
          <small>{row.failed.atividades ? 'Atividades não carregaram' : nextDueText(row, today)}</small>
        </span>
      </button>
      <div className="so-compact-shortcuts">
        {SECTIONS.map((s) => (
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
