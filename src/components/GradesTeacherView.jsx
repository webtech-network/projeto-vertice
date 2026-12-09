'use client';

import { useEffect, useMemo, useState } from 'react';
import { FileDown, X } from 'lucide-react';
import SortIcon from './SortIcon';
import { SitBadge, DistBar, HeatCell, BarsHead, CmpRow, groupColor } from './GradesParts';
import {
  APROV_PCT,
  computeClassHighlights,
  countBySituation,
  fmt,
  itemMeanPct,
  mean,
  median,
  pct,
} from '@/lib/grades/consolidate';

const SUBTABS = [
  { key: 'alunos', label: 'Alunos' },
  { key: 'atividades', label: 'Atividades' },
  { key: 'aluno', label: 'Análise do aluno' },
];

// Visão do professor/tutor da aba Notas: consolidação da turma.
// Especificação: specs/capabilities/course-grades.md.
export default function GradesTeacherView({ c, pdfBusy, onPdf, focusStudent = null }) {
  const [sub, setSub] = useState(() => (focusStudent?.studentId != null ? 'aluno' : 'alunos'));
  const [onlyActive, setOnlyActive] = useState(true);
  const [selected, setSelected] = useState(() => focusStudent?.studentId ?? c.students[0]?.id ?? null);
  const [studentFilter, setStudentFilter] = useState(() =>
    focusStudent?.studentId != null ? String(focusStudent.studentId) : '',
  );
  const [search, setSearch] = useState('');
  const [sitFilter, setSitFilter] = useState('all'); // all | good | warn | crit
  const [groupFilter, setGroupFilter] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);

  useEffect(() => {
    if (focusStudent?.studentId == null) return;
    setSelected(focusStudent.studentId);
    setStudentFilter(String(focusStudent.studentId));
    setSub('aluno');
  }, [focusStudent?.studentId, focusStudent?.token]);

  const byName = useMemo(() => [...c.students].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [c.students]);
  const pool = useMemo(() => c.students.filter((s) => !onlyActive || s.active), [c.students, onlyActive]);
  const totals = pool.map((s) => s.total);
  const cnt = countBySituation(pool);
  const inactive = c.students.filter((s) => !s.active);
  const highlights = useMemo(() => computeClassHighlights(c, pool, 3), [c, pool]);

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();
    return c.students.filter((s) => {
      if (studentFilter && String(s.id) !== studentFilter) return false;
      if (sitFilter !== 'all' && s.sit !== sitFilter) return false;
      if (onlyMissing && s.missing.length === 0) return false;
      if (term && !s.name.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [c.students, studentFilter, sitFilter, onlyMissing, search]);

  const hasActiveFilters = Boolean(studentFilter || search.trim() || sitFilter !== 'all' || groupFilter || onlyMissing);
  const filteredStudentObj = studentFilter ? c.students.find((s) => String(s.id) === studentFilter) : null;

  const pendingByGroup = Object.fromEntries(
    c.groups.map((g) => [g.id, c.items.filter((i) => i.pending && i.group === g.id).reduce((a, i) => a + i.max, 0)]),
  );

  const kpis = [
    ['Média atual', fmt(mean(totals), 1), `de ${fmt(c.releasedMax)} pts lançados`],
    [
      'Mediana',
      fmt(median(totals), 1),
      totals.length ? `mín. ${fmt(Math.min(...totals), 1)} · máx. ${fmt(Math.max(...totals), 1)}` : '—',
    ],
    ['✓ Já atingiram 60 %', cnt.good, 'alunos'],
    ...(c.pendingMax > 0
      ? [['! Dependem dos pendentes', cnt.warn, `entre ${fmt(c.aprov - c.pendingMax)} e ${fmt(c.aprov)} pts`]]
      : []),
    ['✕ Não alcançam 60 %', cnt.crit, c.pendingMax > 0 ? 'nem com os pendentes' : 'notas finais'],
  ];

  function openStudent(id) {
    setSelected(id);
    setStudentFilter(String(id));
    setSub('aluno');
  }

  function handleStudentFilterChange(val) {
    setStudentFilter(val);
    if (val) {
      setSelected(Number(val));
      setSub('aluno');
    } else if (sub === 'aluno') {
      setSub('alunos');
    }
  }

  function clearFilters() {
    setStudentFilter('');
    setSearch('');
    setSitFilter('all');
    setGroupFilter('');
    setOnlyMissing(false);
    if (sub === 'aluno') setSub('alunos');
  }

  return (
    <div className="gr">
      <div className="gr-top">
        <p>
          {c.students.length} alunos · {fmt(c.releasedMax)} de {fmt(c.totalMax)} pontos já lançados · aprovação com{' '}
          {fmt(c.aprov)} pts ({APROV_PCT}%) ·{' '}
          {c.scope === 'sis'
            ? 'somente atividades marcadas para sincronização com o SIS'
            : 'todas as atividades publicadas (nenhuma marcada para o SIS)'}
        </p>
        <button type="button" className="btn btn-primary" onClick={onPdf} disabled={pdfBusy}>
          <FileDown size={16} strokeWidth={1.8} aria-hidden="true" />
          {pdfBusy ? 'Gerando PDF…' : 'Gerar PDF'}
        </button>
      </div>

      <div className="gr-card">
        <h3>Distribuição dos {fmt(c.totalMax)} pontos</h3>
        <p className="gr-sub">Atividades ainda sem nota lançada para a turma são contadas como pendentes.</p>
        <DistBar groups={c.groups} groupMax={c.groupMax} pendingByGroup={pendingByGroup} />
      </div>

      <div className="gr-kpis">
        {kpis.map(([l, v, h]) => (
          <div key={l} className="gr-kpi">
            <div className="gr-kpi-l">{l}</div>
            <div className="gr-kpi-v">{v}</div>
            <div className="gr-kpi-h">{h}</div>
          </div>
        ))}
      </div>

      <div className="gr-toolbar">
        <label>
          <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} />
          Calcular estatísticas só com alunos ativos
        </label>
        {inactive.length > 0 && (
          <span>
            Inativos (matrícula inativa ou nota em menos da metade das atividades):{' '}
            {inactive.map((s) => s.name).join(', ')}
          </span>
        )}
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
              {c.pendingMax > 0 && <option value="warn">! Dependem dos pendentes</option>}
              <option value="crit">✕ Não alcançam 60 %</option>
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
            <label className="gr-filter-check">
              <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
              Só com atividades sem nota
            </label>
          </>
        )}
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
            Filtro ativo: exibindo notas detalhadas de <strong>{filteredStudentObj.name}</strong>.
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleStudentFilterChange('')}>
            Voltar para visão da turma
          </button>
        </div>
      ) : (
        <ClassHighlights c={c} highlights={highlights} onOpen={openStudent} />
      )}

      <div className="gr-subtabs" role="tablist" aria-label="Visões das notas">
        {SUBTABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={sub === t.key} onClick={() => setSub(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'alunos' && (
        <StudentsTable c={c} students={filteredStudents} groupFilter={groupFilter} onOpen={openStudent} />
      )}
      {sub === 'atividades' && (
        <ActivitiesView c={c} pool={pool} students={filteredStudents} groupFilter={groupFilter} />
      )}
      {sub === 'aluno' && (
        <StudentAnalysis
          c={c}
          pool={pool}
          selected={selected}
          onSelect={(id) => {
            setSelected(id);
            setStudentFilter(String(id));
          }}
        />
      )}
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

function StudentsTable({ c, students, groupFilter, onOpen }) {
  const [sort, setSort] = useState({ key: 'total', dir: -1 });
  const visibleGroups = groupFilter ? c.groups.filter((g) => String(g.id) === groupFilter) : c.groups;
  const cols = [
    { key: 'name', label: 'Aluno' },
    { key: 'bar', label: `Composição (0–${fmt(c.totalMax)})` },
    ...visibleGroups.map((g) => ({ key: `g${g.id}`, label: `${g.name} /${fmt(c.groupMax[g.id])}`, num: true })),
    { key: 'total', label: `Total /${fmt(c.releasedMax)}`, num: true },
    { key: 'max', label: 'Máx. possível', num: true },
    { key: 'sit', label: 'Situação' },
    { key: 'missing', label: 'Sem nota', num: true },
  ];
  const sitOrd = { good: 2, warn: 1, crit: 0 };
  const val = (s, k) =>
    k === 'name'
      ? s.name
      : k === 'sit'
        ? sitOrd[s.sit] * 1e6 + s.total
        : k === 'missing'
          ? s.missing.length
          : k.startsWith('g')
            ? s.byGroup[k.slice(1)]
            : s[k];
  const rows = [...students].sort((a, b) => {
    const x = val(a, sort.key);
    const y = val(b, sort.key);
    return (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y) * sort.dir;
  });
  const thr = (c.aprov / c.totalMax) * 100;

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
            <i className="gr-sw" style={{ background: groupColor(g) }} />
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
                  className={col.num ? 'gr-num' : ''}
                  aria-sort={sort.key === col.key ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}
                >
                  {col.key === 'bar' ? (
                    col.label
                  ) : (
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() =>
                        setSort((p) => ({ key: col.key, dir: p.key === col.key ? -p.dir : col.key === 'name' ? 1 : -1 }))
                      }
                    >
                      {col.label}
                      <SortIcon direction={sort.key === col.key ? (sort.dir > 0 ? 'asc' : 'desc') : null} />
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
                onKeyDown={(e) => e.key === 'Enter' && onOpen(s.id)}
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
                        style={{ width: `${(s.byGroup[g.id] / c.totalMax) * 100}%`, background: groupColor(g) }}
                        title={`${g.name}: ${fmt(s.byGroup[g.id])} pts`}
                      />
                    ))}
                    {c.pendingMax > 0 && (
                      <div
                        className="gr-seg gr-pend"
                        style={{ width: `${(c.pendingMax / c.totalMax) * 100}%`, background: 'var(--paper)' }}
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
                    {fmt(s.byGroup[g.id])}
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

function ActivitiesView({ c, pool, students, groupFilter }) {
  const grp = c.groups.filter(
    (g) => (!groupFilter || String(g.id) === groupFilter) && c.released.some((i) => i.group === g.id),
  );
  const order = grp.flatMap((g) => c.released.filter((i) => i.group === g.id));
  const sorted = [...students].sort((a, b) => b.total - a.total);

  return (
    <>
      <div className="gr-card">
        <h3>Mapa de desempenho por atividade</h3>
        <p className="gr-sub">
          Percentual da nota máxima de cada atividade. Quanto mais escuro, melhor. Células hachuradas estão sem nota.
        </p>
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
                    style={{ borderColor: groupColor(g) }}
                  >
                    {g.name}
                  </th>
                ))}
              </tr>
              <tr>
                <th />
                {order.map((i) => (
                  <th key={i.id} className="rot">
                    <span>
                      {i.short} ({fmt(i.max)})
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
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
              ))}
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
        <div className="gr-bars">
          <BarsHead first="Atividade" a="Valor" b="Média" chart="Média em % (marca = 60%)" last="%" />
          {order.map((i) => {
            const m = itemMeanPct(i, pool);
            const sem = pool.filter((s) => s.sc(i.id) == null).length;
            const g = c.groups.find((x) => x.id === i.group);
            return (
              <CmpRow
                key={i.id}
                label={i.short}
                sp={m}
                color={groupColor(g)}
                tip={`${i.name}\nValor: ${fmt(i.max)} pts\nMédia: ${fmt((m * i.max) / 100)} pts (${pct(m)})\nSem nota: ${sem}`}
                sub={sem ? `${sem} sem nota` : ''}
                c1={fmt(i.max)}
                c2={fmt((m * i.max) / 100)}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}

function StudentAnalysis({ c, pool, selected, onSelect }) {
  const s = c.students.find((x) => x.id === selected) || c.students[0];
  const byName = useMemo(() => [...c.students].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [c.students]);
  if (!s) return <p className="lede">Nenhum aluno no curso.</p>;

  const rank = [...c.students].sort((a, b) => b.total - a.total).findIndex((x) => x.id === s.id) + 1;
  const falta = Math.max(0, c.aprov - s.total);
  const turmaMean = mean(pool.map((x) => x.total));

  return (
    <>
      <div className="gr-toolbar">
        <label>
          Aluno
          <select className="group-select" value={s.id} onChange={(e) => onSelect(Number(e.target.value))}>
            {byName.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </div>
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
                const av = mean(pool.map((x) => x.byGroup[g.id]));
                return (
                  <CmpRow
                    key={g.id}
                    label={g.name}
                    sp={(s.byGroup[g.id] / mx) * 100}
                    tp={(av / mx) * 100}
                    color={groupColor(g)}
                    tip={`${g.name}\nAluno: ${fmt(s.byGroup[g.id])} de ${fmt(mx)}\nTurma: ${fmt(av)} de ${fmt(mx)}`}
                    c1={`${fmt(s.byGroup[g.id])} / ${fmt(mx)}`}
                    c2={fmt(av)}
                  />
                );
              })}
          </div>
        </div>
        <div className="gr-card">
          <h3>Por atividade</h3>
          <p className="gr-sub">Nota = pontos obtidos / valor da atividade; Turma = média da turma em pontos.</p>
          <div className="gr-bars">
            <BarsHead first="Atividade" a="Nota" b="Turma" chart="Aluno × turma" last="%" />
            {c.released.map((i) => {
              const v = s.sc(i.id);
              const tp = itemMeanPct(i, pool);
              const av = (tp * i.max) / 100;
              const g = c.groups.find((x) => x.id === i.group);
              return (
                <CmpRow
                  key={i.id}
                  label={i.short}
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
