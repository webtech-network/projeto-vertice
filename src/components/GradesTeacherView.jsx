'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Sigma,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileDown,
  RotateCw,
  X,
} from 'lucide-react';
import SortIcon from './SortIcon';
import GradesStatsDialog from './GradesStatsDialog';
import {
  SitBadge,
  DistBar,
  HeatCell,
  BarsHead,
  CmpRow,
  GroupLegend,
  GroupMark,
  NormalCurve,
  barsStyle,
  groupColor,
} from './GradesParts';
import { ResizeHandle, useColumnWidths } from './GradesResize';
import { abbreviateAll } from '@/lib/grades/abbrev';
import {
  APROV_PCT,
  computeClassHighlights,
  countBySituation,
  filterStudents,
  fmt,
  itemMeanPct,
  itemStats,
  mean,
  median,
  pct,
  pendingActivities,
  reconcileWithCanvas,
  scopeToGroup,
  studentRank,
} from '@/lib/grades/consolidate';
import { useGroupCategoriesQuery, canvasKeys, fetchCategoryGroups, readThrough } from '@/lib/query/canvasQueries';
import { STALE } from '@/lib/query/queryClient';

const SUBTABS = [
  { key: 'alunos', label: 'Alunos' },
  { key: 'atividades', label: 'Atividades' },
  { key: 'aluno', label: 'Análise individual' },
];

// Conferência com a nota final do Canvas (ADR-0032): só aparece com divergências.
function CanvasCheck({ c }) {
  const r = useMemo(() => reconcileWithCanvas(c), [c]);
  if (!r || r.mismatches.length === 0) return null;
  const names = r.mismatches.slice(0, 5).map((d) => `${d.name} (Vértice ${fmt(d.ours)} × Canvas ${fmt(d.canvas)})`);
  return (
    <p className="gr-sub gr-check" role="status">
      ⚠ {r.mismatches.length} de {r.checked} notas diferem da nota final do Canvas por mais de 0,5 ponto: {names.join('; ')}
      {r.mismatches.length > 5 ? '…' : ''}. Notas não postadas, tarefas ocultas ou dispensas podem explicar.
    </p>
  );
}

// Visão do professor/tutor da aba Notas. Começa pela distribuição dos pontos por grupo de
// tarefas e pelas estatísticas gerais (colapsável); cada sub-página (Alunos, Atividades,
// Análise individual) tem os próprios filtros, independentes entre si.
// Especificação: specs/capabilities/course-grades.md.
export default function GradesTeacherView({
  c,
  courseId,
  pdfBusy,
  onPdf,
  onRefresh,
  refreshing = false,
  focusStudent = null,
}) {
  const [sub, setSub] = useState(() => (focusStudent?.studentId != null ? 'aluno' : 'alunos'));
  const [onlyActive, setOnlyActive] = useState(true);
  const [statsOpen, setStatsOpen] = useState(false);
  const statsBtnRef = useRef(null);
  const [selected, setSelected] = useState(() =>
    focusStudent?.studentId != null ? String(focusStudent.studentId) : '',
  );

  useEffect(() => {
    if (focusStudent?.studentId == null) return;
    setSelected(String(focusStudent.studentId));
    setSub('aluno');
  }, [focusStudent?.studentId, focusStudent?.token]);

  // Base das estatísticas: toda a turma, só os ativos ou todos (caixa de estatísticas).
  const pool = useMemo(() => c.students.filter((s) => !onlyActive || s.active), [c.students, onlyActive]);
  const totals = useMemo(() => pool.map((s) => s.total), [pool]);
  const cnt = useMemo(() => countBySituation(pool), [pool]);
  const highlights = useMemo(() => computeClassHighlights(c, pool, 3), [c, pool]);
  const pendings = useMemo(() => pendingActivities(c, pool), [c, pool]);
  const inactive = useMemo(() => c.students.filter((s) => !s.active), [c.students]);
  const warnMin = Math.max(0, c.aprov - c.pendingMax);

  const kpis = [
    ['Média atual', fmt(mean(totals)), `de ${fmt(c.releasedMax)} pts lançados`],
    [
      'Mediana',
      fmt(median(totals)),
      totals.length ? `mín. ${fmt(Math.min(...totals))} · máx. ${fmt(Math.max(...totals))}` : '—',
    ],
    ['✓ Já atingiram 60 %', cnt.good, 'alunos'],
    ...(c.pendingMax > 0
      ? [['! Dependem dos pendentes', cnt.warn, `entre ${fmt(warnMin)} e ${fmt(c.aprov)} pts`]]
      : []),
    ['✕ Não atingiram 60 %', cnt.crit, c.pendingMax > 0 ? 'nem com os pendentes' : 'notas finais'],
  ];

  function openStudent(id) {
    setStatsOpen(false);
    setSelected(String(id));
    setSub('aluno');
  }

  function handleSubtabChange(next) {
    if (next === 'aluno' && !selected) {
      const first = [...c.students].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))[0];
      if (first) setSelected(String(first.id));
    }
    setSub(next);
  }

  return (
    <div className="gr">
      <div className="gr-card">
        <div className="gr-card-head gr-card-head-row">
          <h3>Distribuição de Pontos</h3>
          <div className="gr-actions">
            <button
              ref={statsBtnRef}
              type="button"
              className="btn btn-secondary"
              aria-haspopup="dialog"
              aria-expanded={statsOpen}
              onClick={() => setStatsOpen(true)}
              title="Abrir as estatísticas gerais da turma"
            >
              <BarChart3 size={16} strokeWidth={1.8} aria-hidden="true" />
              Estatísticas gerais
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onRefresh}
              disabled={!onRefresh || refreshing}
              title="Buscar as notas novamente no Canvas"
            >
              <RotateCw size={16} strokeWidth={1.8} className={refreshing ? 'spin' : ''} aria-hidden="true" />
              {refreshing ? 'Atualizando…' : 'Atualizar dados'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onPdf({ onlyActive })}
              disabled={pdfBusy}
            >
              <FileDown size={16} strokeWidth={1.8} aria-hidden="true" />
              {pdfBusy ? 'Gerando PDF…' : 'Gerar PDF'}
            </button>
          </div>
        </div>
        <div style={{ marginBottom: '0.6rem' }}>
          <p className="gr-sub" style={{ marginBottom: 0 }}>
            {fmt(c.totalMax)} pontos por grupo de tarefas · {c.students.length} alunos · {fmt(c.releasedMax)} de{' '}
            {fmt(c.totalMax)} pontos já lançados · aprovação com{' '}
            {fmt(c.aprov)} pts ({APROV_PCT}%) ·{' '}
            {c.scope === 'sis'
              ? 'somente tarefas marcadas para sincronização com o SIS'
              : 'todas as tarefas publicadas (nenhuma marcada para o SIS)'}
            . Tarefas ainda sem nota lançada para a turma são contadas como pendentes.
            {c.grading?.mode === 'canvas' &&
              ' A nota segue o cálculo do Canvas (escala 0–100, com pesos dos grupos e tarefas descartadas por regra).'}
          </p>
          <CanvasCheck c={c} />
        </div>
        <DistBar groups={c.groups} groupMax={c.groupMax} pendingByGroup={c.pendingByGroup} />
      </div>

      {statsOpen && (
        <GradesStatsDialog
          title="Estatísticas gerais"
          returnFocusRef={statsBtnRef}
          onClose={() => setStatsOpen(false)}
          headerExtra={
            <label className="gr-filter-check">
              <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} />
              Só alunos ativos
            </label>
          }
        >
          <div id="gr-stats-body" className="gr-stats-body">
            {inactive.length > 0 && (
              <p className="gr-inline-note">
                Inativos (matrícula inativa ou nota em menos da metade das tarefas): {inactive.map((s) => s.name).join(', ')}
              </p>
            )}
            <div className="gr-kpis">
              {kpis.map(([l, v, h]) => (
                <div key={l} className="gr-kpi">
                  <div className="gr-kpi-l">{l}</div>
                  <div className="gr-kpi-v">{v}</div>
                  <div className="gr-kpi-h">{h}</div>
                </div>
              ))}
            </div>

            <div className="gr-stats-grid">
              <div className="gr-subcard">
                <h4>Curva normal das notas</h4>
                <NormalCurve totals={totals} max={c.releasedMax} aprov={c.aprov} />
              </div>
              <div className="gr-subcard">
                <h4>Maiores e menores notas</h4>
                <RankList title="Maiores notas" students={highlights.topStudents} c={c} onOpen={openStudent} />
                <RankList title="Menores notas" students={highlights.bottomStudents} c={c} onOpen={openStudent} />
              </div>
            </div>

            <div className="gr-subcard">
              <h4>Tarefas com lançamento de notas pendente</h4>
              {pendings.length === 0 ? (
                <p className="gr-inline-note">Todas as tarefas têm nota lançada para todos os alunos considerados.</p>
              ) : (
                <ul className="gr-pend-list">
                  {pendings.map(({ item, kind, missing, total }) => (
                    <li key={item.id}>
                      <span className="gr-pend-name" title={item.name}>
                        <GroupMark group={c.groups.find((g) => g.id === item.group)} /> {item.name}
                      </span>
                      <span className="gr-num">{fmt(item.max)} pts</span>
                      <span className={`gr-badge ${kind === 'none' ? 'crit' : 'warn'}`}>
                        {kind === 'none'
                          ? 'Nenhuma nota lançada'
                          : `${missing} de ${total} ${missing === 1 ? 'aluno' : 'alunos'} sem nota`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </GradesStatsDialog>
      )}

      <div className="gr-folder">
        <div className="tab-folder" role="tablist" aria-label="Visões das notas">
          {SUBTABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`gr-tab-${t.key}`}
              aria-selected={sub === t.key}
              aria-controls="gr-tabpanel"
              className={`tab-folder-btn${sub === t.key ? ' active' : ''}`}
              onClick={() => handleSubtabChange(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="tab-folder-panel" role="tabpanel" id="gr-tabpanel" aria-labelledby={`gr-tab-${sub}`}>
          {sub === 'alunos' && <StudentsPage c={c} courseId={courseId} onOpen={openStudent} />}
          {sub === 'atividades' && <ActivitiesPage c={c} pool={pool} onOpen={openStudent} />}
          {sub === 'aluno' && (
            <StudentAnalysisPage c={c} pool={pool} selectedId={selected} onSelect={setSelected} />
          )}
        </div>
      </div>
    </div>
  );
}

function RankList({ title, students, c, onOpen }) {
  return (
    <div className="gr-rank">
      <div className="gr-rank-title">{title}</div>
      {students.length === 0 ? (
        <p className="gr-inline-note">Sem alunos para exibir.</p>
      ) : (
        <ul className="gr-hl-list">
          {students.map((s) => (
            <li key={s.id}>
              <button type="button" className="gr-hl-link" onClick={() => onOpen(s.id)}>
                <span>{s.name}</span>
                <strong className="gr-num">
                  {fmt(s.total)} / {fmt(c.releasedMax)}
                </strong>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-página Alunos                                                   */
/* ------------------------------------------------------------------ */

function StudentsPage({ c, courseId, onOpen }) {
  const [search, setSearch] = useState('');
  const [sitFilter, setSitFilter] = useState('all'); // all | good | warn | crit
  const [taskGroup, setTaskGroup] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);

  // Grupos de pessoas (conjuntos de grupos do Canvas), como na aba Alunos do curso.
  const categoriesQuery = useGroupCategoriesQuery(courseId, { enabled: Boolean(courseId) });
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const [categoryId, setCategoryId] = useState('');
  const [peopleGroup, setPeopleGroup] = useState('');
  const [groupsByCategory, setGroupsByCategory] = useState({});
  const [groupsState, setGroupsState] = useState({ loading: false, error: null });
  const [collapsed, setCollapsed] = useState(() => new Set());

  async function handleSelectCategory(value) {
    setCategoryId(value);
    setPeopleGroup('');
    setCollapsed(new Set());
    setGroupsState({ loading: false, error: null });
    if (!value || groupsByCategory[value]) return;
    setGroupsState({ loading: true, error: null });
    try {
      const groups = await readThrough(
        canvasKeys.categoryGroups(courseId, value),
        () => fetchCategoryGroups(courseId, value),
        STALE.volatile,
      );
      setGroupsByCategory((prev) => ({ ...prev, [value]: groups }));
      setGroupsState({ loading: false, error: null });
    } catch (err) {
      setGroupsState({ loading: false, error: err.message || 'Falha ao carregar os grupos de pessoas do Canvas.' });
    }
  }

  const view = useMemo(() => scopeToGroup(c, taskGroup), [c, taskGroup]);
  const people = categoryId ? (groupsByCategory[categoryId] ?? null) : null;

  const students = useMemo(() => {
    let list = filterStudents(view.students, { search, sit: sitFilter, onlyMissing });
    if (people && peopleGroup) {
      const g = people.find((x) => String(x.id) === peopleGroup);
      const members = new Set(g?.memberIds ?? []);
      list = list.filter((s) => members.has(s.id));
    }
    return list;
  }, [view.students, search, sitFilter, onlyMissing, people, peopleGroup]);

  const hasFilters = Boolean(search.trim() || sitFilter !== 'all' || taskGroup || onlyMissing || peopleGroup);

  function clearFilters() {
    setSearch('');
    setSitFilter('all');
    setTaskGroup('');
    setOnlyMissing(false);
    setPeopleGroup('');
  }

  return (
    <div className="gr-page">
      <div className="browser-controls gr-filters" aria-label="Filtros da sub-página Alunos">
        <input
          type="search"
          className="search-input"
          placeholder="Buscar aluno pelo nome…"
          aria-label="Buscar aluno pelo nome"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {c.groups.length > 1 && (
          <select
            className="group-select"
            aria-label="Filtrar por grupo de tarefas"
            value={taskGroup}
            onChange={(e) => setTaskGroup(e.target.value)}
          >
            <option value="">Todos os grupos de tarefas</option>
            {c.groups.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>
        )}
        {categories.length > 0 && (
          <select
            className="group-select"
            aria-label="Agrupar por conjunto de grupos de pessoas"
            value={categoryId}
            onChange={(e) => handleSelectCategory(e.target.value)}
            disabled={groupsState.loading}
          >
            <option value="">Agrupar pessoas por…</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        )}
        {people && (
          <select
            className="group-select"
            aria-label="Filtrar por grupo de pessoas"
            value={peopleGroup}
            onChange={(e) => setPeopleGroup(e.target.value)}
          >
            <option value="">Todos os grupos de pessoas</option>
            {people.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>
        )}
        <select
          className="group-select"
          aria-label="Filtrar por situação"
          value={sitFilter}
          onChange={(e) => setSitFilter(e.target.value)}
        >
          <option value="all">Todas as situações</option>
          <option value="good">✓ Já atingiram 60 %</option>
          {view.pendingMax > 0 && <option value="warn">! Dependem dos pendentes</option>}
          <option value="crit">✕ Não atingiram 60 %</option>
        </select>
        <label className="gr-filter-check">
          <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
          Só com tarefas sem nota
        </label>
        {hasFilters && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
            <X size={14} strokeWidth={2} aria-hidden="true" />
            Limpar filtros
          </button>
        )}
      </div>

      {groupsState.error && (
        <p className="alert alert-error" role="alert">
          {groupsState.error}
        </p>
      )}
      <p className="gr-scope" role="status">
        Exibindo <strong>{students.length}</strong> de {c.students.length} alunos
        {taskGroup && (
          <>
            {' '}
            · pontuação só do grupo de tarefas <strong>{c.groups.find((g) => String(g.id) === taskGroup)?.name}</strong>{' '}
            ({fmt(view.totalMax)} pts; aprovação com {fmt(view.aprov)} pts)
          </>
        )}
      </p>

      <StudentsTable
        c={view}
        students={students}
        people={people}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        onOpen={onOpen}
      />
    </div>
  );
}

function StudentsTable({ c, students, people, collapsed, setCollapsed, onOpen }) {
  const [sort, setSort] = useState({ key: 'total', dir: -1 });
  const [abbr, setAbbr] = useState(false);
  const [hidden, setHidden] = useState(() => new Set());
  const abbrs = useMemo(() => {
    const list = abbreviateAll(c.groups.map((g) => g.name));
    return Object.fromEntries(c.groups.map((g, i) => [g.id, list[i]]));
  }, [c.groups]);
  // Grupos escondidos só somem da tabela (totais e barra seguem somando todos).
  const visGroups = c.groups.filter((g) => !hidden.has(g.id));
  const cols = [
    { key: 'name', label: 'Aluno' },
    { key: 'active', label: 'Ativo' },
    { key: 'bar', label: 'Composição', sub: `0–${fmt(c.totalMax)}` },
    ...visGroups.map((g) => ({
      key: `g${g.id}`,
      label: abbr ? abbrs[g.id] : g.name,
      sub: `/ ${fmt(c.groupMax[g.id])}`,
      full: `${g.name} /${fmt(c.groupMax[g.id])}`,
      num: true,
      group: g,
    })),
    { key: 'total', label: 'Total', sub: `/ ${fmt(c.releasedMax)}`, num: true },
    { key: 'max', label: 'Máx. possível', num: true },
    { key: 'sit', label: 'Situação' },
    { key: 'missing', label: 'Notas Pendentes', num: true },
  ];
  // Largura inicial que comporta o título inteiro (em uma linha); o usuário ajusta depois.
  const fit = (col) => {
    const chars = Math.max(String(col.label).length, String(col.sub ?? '').length);
    return Math.min(360, Math.max(84, Math.round(chars * 7.6 + (col.group ? 56 : 44))));
  };
  const widths = useColumnWidths({
    ...Object.fromEntries(cols.map((col) => [col.key, fit(col)])),
    name: 260,
    active: 76,
    bar: 170,
    sit: 170,
  });
  // Ao abreviar ou mudar os grupos visíveis, as colunas voltam a caber os títulos por inteiro.
  useEffect(() => {
    widths.resetAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abbr, hidden]);
  const tableWidth = cols.reduce((a, col) => a + widths.widthOf(col.key), 0);
  const groupKeys = new Set(visGroups.map((g) => `g${g.id}`));
  const activeSort = sort.key.startsWith('g') && !groupKeys.has(sort.key) ? { key: 'total', dir: -1 } : sort;
  const sitOrd = { good: 2, warn: 1, crit: 0 };
  const val = (s, k) =>
    k === 'name'
      ? s.name
      : k === 'sit'
        ? sitOrd[s.sit] * 1e6 + s.total
        : k === 'active'
          ? Number(s.active)
          : k === 'missing'
            ? s.missing.length
            : k.startsWith('g')
              ? (s.byGroup[k.slice(1)] ?? 0)
              : s[k];
  const sorted = useMemo(
    () =>
      [...students].sort((a, b) => {
        const x = val(a, activeSort.key);
        const y = val(b, activeSort.key);
        return (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y) * activeSort.dir;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [students, activeSort.key, activeSort.dir],
  );

  // Seções por grupo de pessoas (na ordem do Canvas) + "Sem grupo", como na aba Alunos.
  const sections = useMemo(() => {
    if (!people) return [{ key: 'all', title: null, rows: sorted }];
    const placed = new Set();
    const out = [];
    for (const g of people) {
      const members = new Set(g.memberIds);
      const rows = sorted.filter((r) => members.has(r.id) && !placed.has(r.id));
      rows.forEach((r) => placed.add(r.id));
      if (rows.length) out.push({ key: `g${g.id}`, title: g.name, rows });
    }
    const rest = sorted.filter((r) => !placed.has(r.id));
    if (rest.length) out.push({ key: 'none', title: 'Sem grupo', rows: rest });
    return out;
  }, [sorted, people]);

  const grouped = sections.some((sec) => sec.title);
  const sectionKeys = sections.filter((sec) => sec.title).map((sec) => sec.key);
  const allCollapsed = grouped && sectionKeys.every((k) => collapsed.has(k));
  const totalMaxSafe = c.totalMax || 1;
  const thr = (c.aprov / totalMaxSafe) * 100;

  function toggle(key) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="gr-card">
      <div className="gr-card-head">
        <div>
          <h3>Notas por aluno</h3>
          <p className="gr-sub" style={{ marginBottom: 0 }}>
            Clique no nome para abrir a análise individual e em um cabeçalho para ordenar. A linha vertical marca{' '}
            {fmt(c.aprov)} pontos ({APROV_PCT}%).
          </p>
        </div>
        {grouped && (
          <button
            type="button"
            className="btn btn-primary btn-icon"
            title={allCollapsed ? 'Expandir todos os grupos' : 'Colapsar todos os grupos'}
            aria-label={allCollapsed ? 'Expandir todos os grupos' : 'Colapsar todos os grupos'}
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(sectionKeys))}
          >
            {allCollapsed ? <ChevronsUpDown size={18} strokeWidth={1.8} /> : <ChevronsDownUp size={18} strokeWidth={1.8} />}
          </button>
        )}
      </div>
      <GroupLegend groups={c.groups} hidden={hidden} onChange={setHidden} abbrs={abbr ? abbrs : null}>
        {c.pendingMax > 0 && (
          <span>
            <i className="gr-sw gr-pend" style={{ background: 'var(--paper)' }} />
            Pendentes ({fmt(c.pendingMax)} pts)
          </span>
        )}
      </GroupLegend>
      <div className="gr-opts">
        <label className="gr-filter-check">
          <input type="checkbox" checked={abbr} onChange={(e) => setAbbr(e.target.checked)} />
          Abreviar títulos dos grupos
        </label>
      </div>
      <div className="data-table-wrap">
        <table className="data-table gr-fixed" style={{ width: tableWidth }}>
          <colgroup>
            {cols.map((col) => (
              <col key={col.key} style={{ width: widths.widthOf(col.key) }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {cols.map((col) => (
                <th
                  key={col.key}
                  className={`${col.num ? 'gr-num' : ''}${col.group ? ' gr-colhead' : ''}`.trim()}
                  title={col.full ?? (col.sub ? `${col.label} ${col.sub}` : col.label)}
                  style={col.group ? { '--gr-col': groupColor(col.group) } : undefined}
                  aria-sort={activeSort.key === col.key ? (activeSort.dir > 0 ? 'ascending' : 'descending') : 'none'}
                >
                  {col.key === 'bar' ? (
                    <span className="gr-th-txt">
                      <span className="gr-th-l">{col.label}</span>
                      <span className="gr-th-s">{col.sub}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() =>
                        setSort((p) => {
                          const base = p.key.startsWith('g') && !groupKeys.has(p.key) ? { key: 'total', dir: -1 } : p;
                          return { key: col.key, dir: base.key === col.key ? -base.dir : col.key === 'name' ? 1 : -1 };
                        })
                      }
                    >
                      <span className="gr-th-txt">
                        <span className="gr-th-l">
                          {col.group && <GroupMark group={col.group} />}
                          {col.label}
                        </span>
                        {col.sub && <span className="gr-th-s">{col.sub}</span>}
                      </span>
                      <SortIcon direction={activeSort.key === col.key ? (activeSort.dir > 0 ? 'asc' : 'desc') : null} />
                    </button>
                  )}
                  <ResizeHandle
                    label={col.full ?? col.label}
                    width={widths.widthOf(col.key)}
                    onResize={(w) => widths.setWidth(col.key, w)}
                    onReset={() => widths.reset(col.key)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={cols.length} className="gr-note" style={{ textAlign: 'center', padding: '1rem' }}>
                  Nenhum aluno corresponde aos filtros selecionados.
                </td>
              </tr>
            ) : (
              sections.map((section) => (
                <Fragment key={section.key}>
                  {section.title && (
                    <tr className="group-header-row">
                      <th colSpan={cols.length} scope="colgroup">
                        <button
                          type="button"
                          className="group-toggle-btn"
                          aria-expanded={!collapsed.has(section.key)}
                          onClick={() => toggle(section.key)}
                        >
                          {collapsed.has(section.key) ? (
                            <ChevronRight size={16} strokeWidth={2} />
                          ) : (
                            <ChevronDown size={16} strokeWidth={2} />
                          )}
                          {section.title} <span className="muted">({section.rows.length})</span>
                        </button>
                      </th>
                    </tr>
                  )}
                  {(collapsed.has(section.key) ? [] : section.rows).map((s) => (
                    <tr key={s.id} className={s.active ? '' : 'gr-inativo'}>
                      <td>
                        <button type="button" className="gr-name-link" onClick={() => onOpen(s.id)} title="Abrir análise individual">
                          {s.name}
                        </button>
                      </td>
                      <td>{s.active ? 'Sim' : <span className="gr-badge muted">Não</span>}</td>
                      <td>
                        <div className="gr-stack">
                          {c.groups.map((g) => (
                            <div
                              key={g.id}
                              className="gr-seg"
                              style={{
                                width: `${((s.byGroup[g.id] ?? 0) / totalMaxSafe) * 100}%`,
                                background: groupColor(g),
                              }}
                              title={`${g.name}: ${fmt(s.byGroup[g.id] ?? 0)} pts`}
                            />
                          ))}
                          {c.pendingMax > 0 && (
                            <div
                              className="gr-seg gr-pend"
                              style={{ width: `${(c.pendingMax / totalMaxSafe) * 100}%`, background: 'var(--paper)' }}
                              title={`Pendentes: ${c.items
                                .filter((i) => i.pending)
                                .map((i) => `${i.short} (${fmt(i.max)})`)
                                .join(' + ')}`}
                            />
                          )}
                          <div className="gr-thr" style={{ left: `${thr}%` }} title={`${fmt(c.aprov)} pontos`} />
                        </div>
                      </td>
                      {visGroups.map((g) => (
                        <td key={g.id} className="gr-num">
                          {fmt(s.byGroup[g.id] ?? 0)}
                        </td>
                      ))}
                      <td className="gr-num">
                        <b>{fmt(s.total)}</b>
                      </td>
                      <td className="gr-num">{fmt(s.max)}</td>
                      <td>
                        <SitBadge sit={s.sit} />
                      </td>
                      <td className="gr-num" title={s.missing.join(', ') || 'Nenhuma'}>
                        {s.missing.length || '—'}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-página Atividades (sem filtros)                                  */
/* ------------------------------------------------------------------ */

function ActivityStatsButton({ onOpen }) {
  return (
    <button
      type="button"
      className="btn btn-secondary btn-icon btn-sm"
      aria-haspopup="dialog"
      aria-label="Estatísticas por tarefa"
      title="Estatísticas por tarefa (desvio-padrão, mínimo, máximo…)"
      onClick={(e) => onOpen(e.currentTarget)}
    >
      <Sigma size={16} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

// Quadro de estatísticas por tarefa (abre num popup): uma linha por atividade visível.
function ActivityStatsTable({ c, items, pool }) {
  return (
    <div className="gr-stats-body">
      <p className="gr-sub">
        Notas em pontos, sobre {pool.length} {pool.length === 1 ? 'aluno' : 'alunos'} (sem nota conta zero).
        Desvio-padrão populacional; Q1 e Q3 são o 1º e o 3º quartis; "≥ {APROV_PCT} %" é a parcela dos alunos com
        pelo menos {APROV_PCT} % do valor da tarefa.
      </p>
      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Tarefa</th>
              {['Valor', 'Média', 'Média %', 'Mediana', 'Desvio-padrão', 'Mín.', 'Q1', 'Q3', 'Máx.', `≥ ${APROV_PCT} %`, 'Sem nota'].map(
                (h) => (
                  <th key={h} className="gr-num">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {items.map((i) => {
              const st = itemStats(i, pool);
              const g = c.groups.find((x) => x.id === i.group);
              return (
                <tr key={i.id}>
                  <td title={i.name}>
                    <GroupMark group={g} /> {i.name}
                  </td>
                  <td className="gr-num">{fmt(i.max)}</td>
                  {st ? (
                    <>
                      <td className="gr-num">{fmt(st.mean)}</td>
                      <td className="gr-num">{pct(st.meanPct)}</td>
                      <td className="gr-num">{fmt(st.median)}</td>
                      <td className="gr-num">{st.sd == null ? '—' : fmt(st.sd)}</td>
                      <td className="gr-num">{fmt(st.min)}</td>
                      <td className="gr-num">{fmt(st.q1)}</td>
                      <td className="gr-num">{fmt(st.q3)}</td>
                      <td className="gr-num">{fmt(st.max)}</td>
                      <td className="gr-num">{pct(st.aprovPct)}</td>
                      <td className="gr-num">{st.semNota || '—'}</td>
                    </>
                  ) : (
                    <td colSpan={10} className="gr-note">
                      Sem dados
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ActivitiesPage({ c, pool, onOpen }) {
  const [statsOpen, setStatsOpen] = useState(false);
  const statsReturn = useRef(null);
  const openStats = (el) => {
    statsReturn.current = el;
    setStatsOpen(true);
  };
  const [hidden, setHidden] = useState(() => new Set());
  const [abbr, setAbbr] = useState(false);
  const barCols = useColumnWidths({ c0: 260, c1: 90, c2: 70 });
  const allGrp = c.groups.filter((g) => c.released.some((i) => i.group === g.id));
  // Esconde só da tela.
  const grp = allGrp.filter((g) => !hidden.has(g.id));
  const order = grp.flatMap((g) => c.released.filter((i) => i.group === g.id));
  const abbrOf = useMemo(() => {
    const list = abbreviateAll(order.map((i) => i.name));
    return new Map(order.map((i, k) => [i.id, list[k]]));
  }, [order]);
  const sorted = [...c.students].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));

  if (allGrp.length === 0) {
    return (
      <div className="gr-card">
        <p className="lede">Nenhuma tarefa com nota lançada para a turma até o momento.</p>
      </div>
    );
  }

  return (
    <>
      {statsOpen && (
        <GradesStatsDialog title="Estatísticas por tarefa" returnFocusRef={statsReturn} onClose={() => setStatsOpen(false)}>
          <ActivityStatsTable c={c} items={order} pool={pool} />
        </GradesStatsDialog>
      )}
      <div className="gr-card">
        <h3 className="gr-title-row">
          Mapa de desempenho por tarefa <ActivityStatsButton onOpen={openStats} />
        </h3>
        <p className="gr-sub">
          Percentual da nota máxima de cada tarefa. Quanto mais escuro, melhor. Células hachuradas estão sem nota. As
          notas aparecem à direita, com uma casa decimal.
        </p>
        <GroupLegend groups={allGrp} showRules={c.grading?.mode === 'canvas'} hidden={hidden} onChange={setHidden} />
        <div className="gr-opts">
          <label className="gr-filter-check">
            <input type="checkbox" checked={abbr} onChange={(e) => setAbbr(e.target.checked)} />
            Abreviar títulos das atividades
          </label>
        </div>
        {order.length === 0 && <p className="gr-inline-note">Nenhum grupo de tarefas selecionado.</p>}
        <div className="data-table-wrap">
          <table className={`gr-heat${abbr ? ' compact' : ''}`}>
            <thead>
              <tr>
                <th className="gr-heat-corner" />
                {grp.map((g) => (
                  <th
                    key={g.id}
                    colSpan={c.released.filter((i) => i.group === g.id).length}
                    className="gr-grouphead"
                    style={{
                      borderBottomColor: groupColor(g),
                      background: `color-mix(in srgb, ${groupColor(g)} 18%, transparent)`,
                    }}
                  >
                    {g.name}
                  </th>
                ))}
              </tr>
              <tr>
                <th className="gr-heat-corner">Aluno</th>
                {order.map((i) => {
                  const col = groupColor(c.groups.find((g) => g.id === i.group));
                  return (
                    <th
                      key={i.id}
                      className="gr-act-head"
                      title={`${i.name} (${fmt(i.max)} pts)`}
                      style={{ borderBottomColor: col, background: `color-mix(in srgb, ${col} 10%, transparent)` }}
                    >
                      <span className="gr-act-title">{abbr ? abbrOf.get(i.id) : i.name}</span>
                      <span className="gr-act-max">{fmt(i.max)} pts</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'gr-inativo'}>
                  <td className="name" title={s.name}>
                    {onOpen ? (
                      <button
                        type="button"
                        className="gr-heat-name"
                        onClick={() => onOpen(s.id)}
                        title={`Abrir análise individual de ${s.name}`}
                      >
                        {s.name}
                      </button>
                    ) : (
                      <span className="gr-heat-name-text">{s.name}</span>
                    )}
                    {!s.active && <span className="gr-badge muted">inativo</span>}
                  </td>
                  {order.map((i) => {
                    const v = s.sc(i.id);
                    const p = v == null ? null : (v / i.max) * 100;
                    return (
                      <td key={i.id}>
                        <HeatCell
                          dropped={s.dropped?.has(i.id)}
                          p={p}
                          tip={`${s.name}\n${i.name}\n${v == null ? 'Sem nota' : `${fmt(v)} de ${fmt(i.max)} (${pct(p)})`}${s.dropped?.has(i.id) ? '\nDescartada pela regra do grupo' : ''}`}
                          text={v == null ? '—' : fmt(v)}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="name" style={{ border: 0 }}>
                  <b>Média %</b>
                </td>
                {order.map((i) => (
                  <td key={i.id} className="gr-num">
                    {pct(itemMeanPct(i, pool))}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="gr-card">
        <h3 className="gr-title-row">
          Média da turma por tarefa <ActivityStatsButton onOpen={openStats} />
        </h3>
        <p className="gr-sub">
          Média em % da nota máxima (sem nota conta como zero), valor da tarefa e média obtida em pontos. A marca
          vertical indica 60%.
        </p>
        <GroupLegend groups={allGrp} showRules={c.grading?.mode === 'canvas'} hidden={hidden} onChange={setHidden} />
        <div className="gr-bars" style={barsStyle(barCols)}>
          <BarsHead first="Tarefa" a="Valor" b="Média" chart="Média em % (marca = 60%)" last="%" cols={barCols} />
          {order.map((i) => {
            const m = itemMeanPct(i, pool);
            const avgPts = m == null ? null : (m * i.max) / 100;
            const sem = pool.filter((s) => s.sc(i.id) == null).length;
            const g = c.groups.find((x) => x.id === i.group);
            return (
              <CmpRow
                key={i.id}
                label={i.name}
                mark
                sp={m}
                color={groupColor(g)}
                tip={`${i.name}\nValor: ${fmt(i.max)} pts\nMédia: ${fmt(avgPts)} pts (${pct(m)})\nSem nota: ${sem}`}
                sub={sem ? `${sem} sem nota` : ''}
                c1={fmt(i.max)}
                c2={fmt(avgPts)}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-página Análise individual (só o seletor de aluno)                */
/* ------------------------------------------------------------------ */

function StudentAnalysisPage({ c, pool, selectedId, onSelect }) {
  const [sideBySide, setSideBySide] = useState(false);
  const groupCols = useColumnWidths({ c0: 200, c1: 110, c2: 64 });
  const taskCols = useColumnWidths({ c0: 200, c1: 110, c2: 64 });
  const byName = useMemo(() => [...c.students].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [c.students]);
  const s = c.students.find((x) => String(x.id) === String(selectedId)) || byName[0];
  if (!s) return <p className="lede">Nenhum aluno no curso.</p>;

  const rank = studentRank(c.students, s);
  const falta = Math.max(0, c.aprov - s.total);
  const turmaMean = mean(pool.map((x) => x.total));

  return (
    <div className="gr-page">
      <div className="browser-controls gr-filters">
        <label className="gr-select-label">
          Aluno
          <select
            className="group-select"
            aria-label="Selecionar aluno"
            value={String(s.id)}
            onChange={(e) => onSelect(e.target.value)}
          >
            {byName.map((x) => (
              <option key={x.id} value={String(x.id)}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className="gr-filter-check">
          <input type="checkbox" checked={sideBySide} onChange={(e) => setSideBySide(e.target.checked)} />
          Quadros lado a lado
        </label>
      </div>

      <div className="gr-card">
        <div className="gr-hero">
          <div>
            <div className="gr-note">{s.name}</div>
            <div className="gr-big">
              {fmt(s.total)} <small>/ {fmt(c.releasedMax)} lançados</small>
            </div>
          </div>
          <div>
            <SitBadge sit={s.sit} />
            <div className="gr-note" style={{ marginTop: '0.4rem' }}>
              {falta
                ? `Faltam ${fmt(falta)} pts para ${fmt(c.aprov)}${c.pendingMax > 0 ? ` · restam ${fmt(c.pendingMax)} pts a lançar` : ''}`
                : `Já superou ${fmt(c.aprov)} pontos`}
              <br />
              Máximo possível: <b>{fmt(s.max)}</b> · Média da turma: {fmt(turmaMean)} · {rank}º de {c.students.length}
            </div>
          </div>
          <div className="gr-note">Sem nota: {s.missing.length ? s.missing.join(', ') : 'nenhuma tarefa'}</div>
        </div>
      </div>
      <div className={sideBySide ? 'gr-grid2' : 'gr-grid1'}>
        <div className="gr-card">
          <h3>Por grupo de tarefas</h3>
          <p className="gr-sub">
            Nota = pontos obtidos / valor do grupo; Turma = média da turma em pontos. Barra colorida: aluno; barra
            cinza: turma; marca em 60%.
          </p>
          <div className="gr-bars" style={barsStyle(groupCols)}>
            <BarsHead first="Grupo" a="Nota" b="Turma" chart="Aluno × turma" last="%" cols={groupCols} />
            {c.groups
              .filter((g) => c.releasedGroupMax[g.id] > 0)
              .map((g) => {
                const mx = c.releasedGroupMax[g.id];
                const av = mean(pool.map((x) => x.byGroup[g.id] ?? 0));
                const sv = s.byGroup[g.id] ?? 0;
                return (
                  <CmpRow
                    key={g.id}
                    label={g.name}
                    mark
                    sp={(sv / mx) * 100}
                    tp={av == null ? null : (av / mx) * 100}
                    color={groupColor(g)}
                    tip={`${g.name}\nAluno: ${fmt(sv)} de ${fmt(mx)}\nTurma: ${fmt(av)} de ${fmt(mx)}`}
                    c1={`${fmt(sv)} / ${fmt(mx)}`}
                    c2={fmt(av)}
                  />
                );
              })}
          </div>
        </div>
        <div className="gr-card">
          <h3>Por tarefa</h3>
          <p className="gr-sub">
            Nota = pontos obtidos / valor da tarefa; Turma = média da turma em pontos. A cor indica o grupo de tarefas.
          </p>
          <div className="gr-bars" style={barsStyle(taskCols)}>
            <BarsHead first="Tarefa" a="Nota" b="Turma" chart="Aluno × turma" last="%" cols={taskCols} />
            {c.groups
              .flatMap((g) => c.released.filter((i) => i.group === g.id))
              .map((i) => {
                const v = s.sc(i.id);
                const tp = itemMeanPct(i, pool);
                const av = tp == null ? null : (tp * i.max) / 100;
                const g = c.groups.find((x) => x.id === i.group);
                return (
                  <CmpRow
                    key={i.id}
                    label={i.name}
                    mark
                    sp={v == null ? null : (v / i.max) * 100}
                    tp={tp}
                    color={groupColor(g)}
                    tip={`${i.name}\nAluno: ${v == null ? 'sem nota' : `${fmt(v)} de ${fmt(i.max)}`}\nTurma: ${fmt(av)} de ${fmt(i.max)}`}
                    sub={v == null ? 'sem nota' : ''}
                    c1={`${v == null ? '—' : fmt(v)} / ${fmt(i.max)}`}
                    c2={fmt(av)}
                  />
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
