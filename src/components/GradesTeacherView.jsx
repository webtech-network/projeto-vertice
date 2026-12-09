'use client';

import { useEffect, useMemo, useState } from 'react';
import { FileDown, X } from 'lucide-react';
import SortIcon from './SortIcon';
import { SitBadge, DistBar, HeatCell, BarsHead, CmpRow, GroupLegend, GroupMark, groupColor } from './GradesParts';
import {
  APROV_PCT,
  SIT,
  computeClassHighlights,
  countBySituation,
  filterStudents,
  fmt,
  itemMeanPct,
  mean,
  median,
  pct,
  scopeToGroup,
  studentRank,
} from '@/lib/grades/consolidate';

const SUBTABS = [
  { key: 'alunos', label: 'Alunos' },
  { key: 'atividades', label: 'Atividades' },
  { key: 'aluno', label: 'Análise do aluno' },
];

// Visão do professor/tutor da aba Notas: consolidação da turma.
// A barra de filtros vale para a aba inteira (painel, KPIs, destaques, tabelas,
// mapa, análise e PDF): o grupo de atividades recorta a consolidação (60 % do grupo);
// aluno, busca, situação e "sem nota" recortam a lista de alunos.
// Especificação: specs/capabilities/course-grades.md.
export default function GradesTeacherView({ c, pdfBusy, onPdf, focusStudent = null }) {
  const [sub, setSub] = useState(() => (focusStudent?.studentId != null ? 'aluno' : 'alunos'));
  const [onlyActive, setOnlyActive] = useState(true);
  const [studentFilter, setStudentFilter] = useState(() =>
    focusStudent?.studentId != null ? String(focusStudent.studentId) : '',
  );
  const [search, setSearch] = useState('');
  const [sitFilter, setSitFilter] = useState('all'); // all | good | warn | crit
  const [groupFilter, setGroupFilter] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);

  useEffect(() => {
    if (focusStudent?.studentId == null) return;
    setStudentFilter(String(focusStudent.studentId));
    setSub('aluno');
  }, [focusStudent?.studentId, focusStudent?.token]);

  const byName = useMemo(() => [...c.students].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [c.students]);
  // Consolidação no escopo do grupo escolhido (ou a completa, sem grupo).
  const view = useMemo(() => scopeToGroup(c, groupFilter), [c, groupFilter]);
  const groupObj = groupFilter ? c.groups.find((g) => String(g.id) === groupFilter) : null;
  // Base de comparação "turma": toda a turma (respeitando só o recorte de ativos).
  const classPool = useMemo(() => view.students.filter((s) => !onlyActive || s.active), [view.students, onlyActive]);
  // Alunos exibidos: aplicam-se os filtros da barra.
  const scoped = useMemo(
    () => filterStudents(view.students, { search, sit: sitFilter, onlyMissing, studentId: studentFilter }),
    [view.students, search, sitFilter, onlyMissing, studentFilter],
  );
  // Base das estatísticas: os alunos filtrados (ou a turma, quando há um aluno só).
  const pool = useMemo(
    () => (studentFilter ? classPool : scoped.filter((s) => !onlyActive || s.active)),
    [studentFilter, classPool, scoped, onlyActive],
  );
  const totals = useMemo(() => pool.map((s) => s.total), [pool]);
  const cnt = useMemo(() => countBySituation(pool), [pool]);
  const inactive = useMemo(() => c.students.filter((s) => !s.active), [c.students]);
  const highlights = useMemo(() => computeClassHighlights(view, pool, 3), [view, pool]);

  const hasActiveFilters = Boolean(studentFilter || search.trim() || sitFilter !== 'all' || groupFilter || onlyMissing);
  const filteredStudentObj = studentFilter ? c.students.find((s) => String(s.id) === studentFilter) : null;
  const warnMin = Math.max(0, view.aprov - view.pendingMax);

  const kpis = [
    ['Média atual', fmt(mean(totals), 1), `de ${fmt(view.releasedMax)} pts lançados`],
    [
      'Mediana',
      fmt(median(totals), 1),
      totals.length ? `mín. ${fmt(Math.min(...totals), 1)} · máx. ${fmt(Math.max(...totals), 1)}` : '—',
    ],
    ['✓ Já atingiram 60 %', cnt.good, 'alunos'],
    ...(view.pendingMax > 0
      ? [['! Dependem dos pendentes', cnt.warn, `entre ${fmt(warnMin)} e ${fmt(view.aprov)} pts`]]
      : []),
    ['✕ Não alcançam 60 %', cnt.crit, view.pendingMax > 0 ? 'nem com os pendentes' : 'notas finais'],
  ];

  function openStudent(id) {
    setStudentFilter(String(id));
    setSub('aluno');
  }

  function handleStudentFilterChange(val) {
    setStudentFilter(val);
    if (val) {
      setSub('aluno');
    } else if (sub === 'aluno') {
      setSub('alunos');
    }
  }

  function handleSubtabChange(nextSub) {
    if (nextSub === 'aluno' && !studentFilter && byName[0]) {
      setStudentFilter(String(byName[0].id));
    }
    setSub(nextSub);
  }

  function clearFilters() {
    setStudentFilter('');
    setSearch('');
    setSitFilter('all');
    setGroupFilter('');
    setOnlyMissing(false);
    if (sub === 'aluno') setSub('alunos');
  }

  // O PDF segue exatamente o que está na tela: mesmo recorte de grupo e mesmos alunos.
  function handlePdf() {
    const notes = [
      groupObj && `Grupo: ${groupObj.name}`,
      filteredStudentObj && `Aluno: ${filteredStudentObj.name}`,
      !studentFilter && search.trim() && `Busca: "${search.trim()}"`,
      !studentFilter && sitFilter !== 'all' && `Situação: ${SIT[sitFilter].label}`,
      !studentFilter && onlyMissing && 'Só com atividades sem nota',
    ].filter(Boolean);
    onPdf({
      onlyActive,
      scope: { ...view, students: scoped, classStudents: view.students, filterNote: notes.join(' · ') },
    });
  }

  return (
    <div className="gr">
      <div className="gr-top">
        <p>
          {c.students.length} alunos · {fmt(view.releasedMax)} de {fmt(view.totalMax)} pontos já lançados · aprovação com{' '}
          {fmt(view.aprov)} pts ({APROV_PCT}%) ·{' '}
          {c.scope === 'sis'
            ? 'somente atividades marcadas para sincronização com o SIS'
            : 'todas as atividades publicadas (nenhuma marcada para o SIS)'}
        </p>
        <button type="button" className="btn btn-primary" onClick={handlePdf} disabled={pdfBusy}>
          <FileDown size={16} strokeWidth={1.8} aria-hidden="true" />
          {pdfBusy ? 'Gerando PDF…' : 'Gerar PDF'}
        </button>
      </div>

      <div className="browser-controls gr-filters" aria-label="Filtros da ficha de notas">
        <select
          className="group-select"
          aria-label="Filtrar por aluno"
          value={studentFilter}
          onChange={(e) => handleStudentFilterChange(e.target.value)}
        >
          <option value="">Todos os alunos (visão da turma)</option>
          {byName.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.name}
            </option>
          ))}
        </select>
        {c.groups.length > 1 && (
          <select
            className="group-select"
            aria-label="Filtrar por grupo de atividades"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
          >
            <option value="">Todos os grupos</option>
            {c.groups.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>
        )}
        {!studentFilter && (
          <>
            <input
              type="search"
              className="search-input"
              placeholder="Buscar aluno pelo nome…"
              aria-label="Buscar aluno pelo nome"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="group-select"
              aria-label="Filtrar por situação"
              value={sitFilter}
              onChange={(e) => setSitFilter(e.target.value)}
            >
              <option value="all">Todas as situações</option>
              <option value="good">✓ Já atingiram 60 %</option>
              {view.pendingMax > 0 && <option value="warn">! Dependem dos pendentes</option>}
              <option value="crit">✕ Não alcançam 60 %</option>
            </select>
            <label className="gr-filter-check">
              <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
              Só com atividades sem nota
            </label>
          </>
        )}
        <label className="gr-filter-check">
          <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} />
          Estatísticas só com alunos ativos
        </label>
        {hasActiveFilters && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
            <X size={14} strokeWidth={2} aria-hidden="true" />
            Limpar filtros
          </button>
        )}
      </div>

      {filteredStudentObj ? (
        <div className="gr-filter-banner" role="status">
          <span>
            Filtro ativo: exibindo notas detalhadas de <strong>{filteredStudentObj.name}</strong>
            {groupObj ? (
              <>
                {' '}
                no grupo <strong>{groupObj.name}</strong>
              </>
            ) : null}
            .
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleStudentFilterChange('')}>
            Voltar para visão da turma
          </button>
        </div>
      ) : (
        <p className="gr-scope" role="status">
          Exibindo <strong>{scoped.length}</strong> de {c.students.length} alunos
          {groupObj && (
            <>
              {' '}
              · pontuação só do grupo <strong>{groupObj.name}</strong> ({fmt(view.totalMax)} pts; aprovação com{' '}
              {fmt(view.aprov)} pts)
            </>
          )}{' '}
          · estatísticas {onlyActive ? 'só com alunos ativos' : 'com todos os alunos'}
        </p>
      )}
      {inactive.length > 0 && (
        <p className="gr-inline-note">
          Inativos (matrícula inativa ou nota em menos da metade das atividades): {inactive.map((s) => s.name).join(', ')}
        </p>
      )}

      <div className="gr-card">
        <h3>
          Distribuição dos {fmt(view.totalMax)} pontos{groupObj ? ` — ${groupObj.name}` : ''}
        </h3>
        <p className="gr-sub">Atividades ainda sem nota lançada para a turma são contadas como pendentes.</p>
        <DistBar groups={view.groups} groupMax={view.groupMax} pendingByGroup={view.pendingByGroup} />
      </div>

      {!studentFilter && (
        <>
          <div className="gr-kpis">
            {kpis.map(([l, v, h]) => (
              <div key={l} className="gr-kpi">
                <div className="gr-kpi-l">{l}</div>
                <div className="gr-kpi-v">{v}</div>
                <div className="gr-kpi-h">{h}</div>
              </div>
            ))}
          </div>
          <ClassHighlights c={view} highlights={highlights} onOpen={openStudent} />
        </>
      )}

      <div className="gr-subtabs" role="tablist" aria-label="Visões das notas">
        {SUBTABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={sub === t.key}
            onClick={() => handleSubtabChange(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'alunos' && <StudentsTable c={view} students={scoped} onOpen={openStudent} />}
      {sub === 'atividades' && <ActivitiesView c={view} pool={pool} students={scoped} />}
      {sub === 'aluno' && <StudentAnalysis c={view} pool={classPool} selectedId={studentFilter} />}
    </div>
  );
}

function ClassHighlights({ c, highlights, onOpen }) {
  const { topStudents, bottomStudents, mostMissing, lowestActivity, highestActivity } = highlights;
  if (topStudents.length === 0 && !lowestActivity) return null;

  return (
    <div className="gr-highlights" aria-label="Destaques da turma">
      <div className="gr-card gr-hl-card">
        <h4>Maiores notas</h4>
        <ul className="gr-hl-list">
          {topStudents.map((s) => (
            <li key={s.id}>
              <button type="button" className="gr-hl-link" onClick={() => onOpen(s.id)}>
                <span>{s.name}</span>
                <strong>
                  {fmt(s.total, 1)} / {fmt(c.releasedMax)}
                </strong>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="gr-card gr-hl-card">
        <h4>Menores notas (atenção)</h4>
        <ul className="gr-hl-list">
          {bottomStudents.map((s) => (
            <li key={s.id}>
              <button type="button" className="gr-hl-link" onClick={() => onOpen(s.id)}>
                <span>{s.name}</span>
                <strong>
                  {fmt(s.total, 1)} / {fmt(c.releasedMax)}
                </strong>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {lowestActivity && highestActivity && (
        <div className="gr-card gr-hl-card">
          <h4>Médias por atividade</h4>
          <ul className="gr-hl-list">
            <li className="gr-hl-stat">
              <span className="gr-hl-tag crit">Menor média</span>
              <span className="gr-hl-title" title={lowestActivity.item.name}>
                <GroupMark group={c.groups.find((g) => g.id === lowestActivity.item.group)} />{' '}
                {lowestActivity.item.name}
              </span>
              <strong>
                {fmt(lowestActivity.meanPts, 1)} / {fmt(lowestActivity.item.max)} ({pct(lowestActivity.meanPct)})
              </strong>
            </li>
            {highestActivity.item.id !== lowestActivity.item.id && (
              <li className="gr-hl-stat">
                <span className="gr-hl-tag good">Maior média</span>
                <span className="gr-hl-title" title={highestActivity.item.name}>
                  <GroupMark group={c.groups.find((g) => g.id === highestActivity.item.group)} />{' '}
                  {highestActivity.item.name}
                </span>
                <strong>
                  {fmt(highestActivity.meanPts, 1)} / {fmt(highestActivity.item.max)} ({pct(highestActivity.meanPct)})
                </strong>
              </li>
            )}
          </ul>
        </div>
      )}

      {mostMissing.length > 0 && (
        <div className="gr-card gr-hl-card">
          <h4>Mais atividades sem nota</h4>
          <ul className="gr-hl-list">
            {mostMissing.map((s) => (
              <li key={s.id}>
                <button type="button" className="gr-hl-link" onClick={() => onOpen(s.id)}>
                  <span>{s.name}</span>
                  <strong>
                    {s.missing.length} {s.missing.length === 1 ? 'atividade' : 'atividades'}
                  </strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StudentsTable({ c, students, onOpen }) {
  const [sort, setSort] = useState({ key: 'total', dir: -1 });
  const visibleGroups = c.groups;
  const cols = [
    { key: 'name', label: 'Aluno' },
    { key: 'bar', label: `Composição (0–${fmt(c.totalMax)})` },
    ...visibleGroups.map((g) => ({ key: `g${g.id}`, label: `${g.name} /${fmt(c.groupMax[g.id])}`, num: true, group: g })),
    { key: 'total', label: `Total /${fmt(c.releasedMax)}`, num: true },
    { key: 'max', label: 'Máx. possível', num: true },
    { key: 'sit', label: 'Situação' },
    { key: 'missing', label: 'Sem nota', num: true },
  ];
  const visibleGroupKeys = new Set(visibleGroups.map((g) => `g${g.id}`));
  const activeSort =
    sort.key.startsWith('g') && !visibleGroupKeys.has(sort.key) ? { key: 'total', dir: -1 } : sort;
  const sitOrd = { good: 2, warn: 1, crit: 0 };
  const val = (s, k) =>
    k === 'name'
      ? s.name
      : k === 'sit'
        ? sitOrd[s.sit] * 1e6 + s.total
        : k === 'missing'
          ? s.missing.length
          : k.startsWith('g')
            ? (s.byGroup[k.slice(1)] ?? 0)
            : s[k];
  const rows = [...students].sort((a, b) => {
    const x = val(a, activeSort.key);
    const y = val(b, activeSort.key);
    return (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y) * activeSort.dir;
  });
  const totalMaxSafe = c.totalMax || 1;
  const thr = (c.aprov / totalMaxSafe) * 100;

  return (
    <div className="gr-card">
      <h3>Notas por aluno</h3>
      <p className="gr-sub">
        Clique em um aluno para ver a análise individual e em um cabeçalho para ordenar. A linha vertical marca{' '}
        {fmt(c.aprov)} pontos ({APROV_PCT}%).
      </p>
      <div className="gr-legend" style={{ marginBottom: '0.6rem' }}>
        {c.groups.map((g) => (
          <span key={g.id}>
            <GroupMark group={g} />
            {g.name}
          </span>
        ))}
        {c.pendingMax > 0 && (
          <span>
            <i className="gr-sw gr-pend" style={{ background: 'var(--paper)' }} />
            Pendentes ({fmt(c.pendingMax)} pts)
          </span>
        )}
      </div>
      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {cols.map((col) => (
                <th
                  key={col.key}
                  className={`${col.num ? 'gr-num' : ''}${col.group ? ' gr-colhead' : ''}`.trim()}
                  style={col.group ? { '--gr-col': groupColor(col.group) } : undefined}
                  aria-sort={activeSort.key === col.key ? (activeSort.dir > 0 ? 'ascending' : 'descending') : 'none'}
                >
                  {col.key === 'bar' ? (
                    col.label
                  ) : (
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() =>
                        setSort((p) => {
                          const base = p.key.startsWith('g') && !visibleGroupKeys.has(p.key) ? { key: 'total', dir: -1 } : p;
                          return { key: col.key, dir: base.key === col.key ? -base.dir : col.key === 'name' ? 1 : -1 };
                        })
                      }
                    >
                      {col.group && <GroupMark group={col.group} />}
                      {col.label}
                      <SortIcon direction={activeSort.key === col.key ? (activeSort.dir > 0 ? 'asc' : 'desc') : null} />
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={cols.length} className="gr-note" style={{ textAlign: 'center', padding: '1rem' }}>
                  Nenhum aluno corresponde aos filtros selecionados.
                </td>
              </tr>
            ) : (
              rows.map((s) => (
              <tr
                key={s.id}
                className={`gr-row${s.active ? '' : ' gr-inativo'}`}
                tabIndex={0}
                onClick={() => onOpen(s.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpen(s.id);
                  }
                }}
              >
                <td>
                  {s.name} {!s.active && <span className="gr-badge muted">inativo</span>}
                </td>
                <td>
                  <div className="gr-stack">
                    {c.groups.map((g) => (
                      <div
                        key={g.id}
                        className="gr-seg"
                        style={{ width: `${((s.byGroup[g.id] ?? 0) / totalMaxSafe) * 100}%`, background: groupColor(g) }}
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
                {visibleGroups.map((g) => (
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
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ActivitiesView({ c, pool, students }) {
  const grp = c.groups.filter((g) => c.released.some((i) => i.group === g.id));
  const order = grp.flatMap((g) => c.released.filter((i) => i.group === g.id));
  const sorted = [...students].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));

  if (c.released.length === 0) {
    return (
      <div className="gr-card">
        <p className="lede">Nenhuma atividade com nota lançada para a turma até o momento.</p>
      </div>
    );
  }

  return (
    <>
      <div className="gr-card">
        <h3>Mapa de desempenho por atividade</h3>
        <p className="gr-sub">
          Percentual da nota máxima de cada atividade. Quanto mais escuro, melhor. Células hachuradas estão sem nota.
        </p>
        <GroupLegend groups={grp} />
        <div className="data-table-wrap">
          <table className="gr-heat">
            <thead>
              <tr>
                <th />
                {grp.map((g) => (
                  <th
                    key={g.id}
                    colSpan={c.released.filter((i) => i.group === g.id).length}
                    className="gr-grouphead"
                    style={{
                      borderColor: groupColor(g),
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
                      <span className="gr-act-title">{i.short}</span>
                      <span className="gr-act-max">{fmt(i.max)} pts</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={order.length + 1} className="gr-note" style={{ textAlign: 'center', padding: '1rem' }}>
                    Nenhum aluno corresponde aos filtros selecionados.
                  </td>
                </tr>
              ) : (
                sorted.map((s) => (
                  <tr key={s.id} className={s.active ? '' : 'gr-inativo'}>
                    <td className="name" title={s.name}>
                      {s.name}
                    </td>
                    {order.map((i) => {
                      const v = s.sc(i.id);
                      const p = v == null ? null : (v / i.max) * 100;
                      return (
                        <td key={i.id}>
                          <HeatCell
                            p={p}
                            tip={`${s.name}\n${i.name}\n${v == null ? 'Sem nota' : `${fmt(v)} de ${fmt(i.max)} (${pct(p)})`}`}
                            text={v == null ? '—' : fmt(v, 1)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td className="name" style={{ border: 0 }}>
                  <b>Média %</b>
                </td>
                {order.map((i) => (
                  <td key={i.id}>{pct(itemMeanPct(i, pool))}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="gr-card">
        <h3>Média da turma por atividade</h3>
        <p className="gr-sub">
          Média em % da nota máxima (sem nota conta como zero), valor da atividade e média obtida em pontos. A marca
          vertical indica 60%.
        </p>
        <GroupLegend groups={grp} />
        <div className="gr-bars">
          <BarsHead first="Atividade" a="Valor" b="Média" chart="Média em % (marca = 60%)" last="%" />
          {order.map((i) => {
            const m = itemMeanPct(i, pool);
            const avgPts = m == null ? null : (m * i.max) / 100;
            const sem = pool.filter((s) => s.sc(i.id) == null).length;
            const g = c.groups.find((x) => x.id === i.group);
            return (
              <CmpRow
                key={i.id}
                label={i.short}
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

function StudentAnalysis({ c, pool, selectedId }) {
  const s = c.students.find((x) => String(x.id) === String(selectedId)) || c.students[0];
  if (!s) return <p className="lede">Nenhum aluno no curso.</p>;

  const rank = studentRank(c.students, s);
  const falta = Math.max(0, c.aprov - s.total);
  const turmaMean = mean(pool.map((x) => x.total));

  return (
    <>
      <div className="gr-card">
        <div className="gr-hero">
          <div>
            <div className="gr-note">{s.name}</div>
            <div className="gr-big">
              {fmt(s.total, 1)} <small>/ {fmt(c.releasedMax)} lançados</small>
            </div>
          </div>
          <div>
            <SitBadge sit={s.sit} />
            <div className="gr-note" style={{ marginTop: '0.4rem' }}>
              {falta
                ? `Faltam ${fmt(falta)} pts para ${fmt(c.aprov)}${c.pendingMax > 0 ? ` · restam ${fmt(c.pendingMax)} pts a lançar` : ''}`
                : `Já superou ${fmt(c.aprov)} pontos`}
              <br />
              Máximo possível: <b>{fmt(s.max)}</b> · Média da turma: {fmt(turmaMean, 1)} · {rank}º de {c.students.length}
            </div>
          </div>
          <div className="gr-note">Sem nota: {s.missing.length ? s.missing.join(', ') : 'nenhuma atividade'}</div>
        </div>
      </div>
      <div className="gr-grid2">
        <div className="gr-card">
          <h3>Por grupo de atividades</h3>
          <p className="gr-sub">
            Nota = pontos obtidos / valor do grupo; Turma = média da turma em pontos. Barra colorida: aluno; barra
            cinza: turma; marca em 60%.
          </p>
          <div className="gr-bars">
            <BarsHead first="Grupo" a="Nota" b="Turma" chart="Aluno × turma" last="%" />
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
          <h3>Por atividade</h3>
          <p className="gr-sub">Nota = pontos obtidos / valor da atividade; Turma = média da turma em pontos. A cor indica o grupo da atividade.</p>
          <div className="gr-bars">
            <BarsHead first="Atividade" a="Nota" b="Turma" chart="Aluno × turma" last="%" />
            {c.groups.flatMap((g) => c.released.filter((i) => i.group === g.id)).map((i) => {
              const v = s.sc(i.id);
              const tp = itemMeanPct(i, pool);
              const av = tp == null ? null : (tp * i.max) / 100;
              const g = c.groups.find((x) => x.id === i.group);
              return (
                <CmpRow
                  key={i.id}
                  label={i.short}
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
    </>
  );
}
