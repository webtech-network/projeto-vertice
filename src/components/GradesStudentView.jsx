'use client';

import { FileDown, RotateCw } from 'lucide-react';
import { SitBadge, DistBar, BarsHead, CmpRow, groupColor } from './GradesParts';
import { APROV_PCT, fmt, pct } from '@/lib/grades/consolidate';

function fmtDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('pt-BR');
  } catch {
    return '—';
  }
}

// Visão do aluno da aba Notas: consolidação das PRÓPRIAS notas. Nunca mostra
// dados da turma (a rota nem os envia). Especificação: course-grades.md.
export default function GradesStudentView({ c, pdfBusy, onPdf, onRefresh, refreshing = false }) {
  const s = c.students[0];
  if (!s) return <p className="lede">Sem notas para exibir neste curso.</p>;

  const falta = Math.max(0, c.aprov - s.total);

  return (
    <div className="gr">
      <div className="gr-top">
        <p>
          Suas notas consolidadas · {fmt(c.releasedMax)} de {fmt(c.totalMax)} pontos já lançados · aprovação com{' '}
          {fmt(c.aprov)} pts ({APROV_PCT}%)
          {c.grading?.mode === 'canvas' && ' · nota calculada como no Canvas (pesos dos grupos e tarefas descartadas)'}
        </p>
        <div className="gr-actions">
          <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={!onRefresh || refreshing}>
            <RotateCw size={16} strokeWidth={1.8} className={refreshing ? 'spin' : ''} aria-hidden="true" />
            {refreshing ? 'Atualizando…' : 'Atualizar dados'}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onPdf()} disabled={pdfBusy}>
            <FileDown size={16} strokeWidth={1.8} aria-hidden="true" />
            {pdfBusy ? 'Gerando PDF…' : 'Gerar PDF'}
          </button>
        </div>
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
                : `Você já superou ${fmt(c.aprov)} pontos`}
              <br />
              Máximo possível: <b>{fmt(s.max)}</b>
            </div>
          </div>
          <div className="gr-note">Sem nota: {s.missing.length ? s.missing.join(', ') : 'nenhuma tarefa'}</div>
        </div>
      </div>

      <div className="gr-card">
        <h3>Distribuição dos {fmt(c.totalMax)} pontos</h3>
        <p className="gr-sub">Valor de cada grupo de tarefas do curso.</p>
        <DistBar groups={c.groups} groupMax={c.groupMax} pendingByGroup={c.pendingByGroup} />
      </div>

      <div className="gr-grid2">
        <div className="gr-card">
          <h3>Por grupo de tarefas</h3>
          <p className="gr-sub">Pontos obtidos / valor do grupo. A marca vertical indica 60%.</p>
          <div className="gr-bars">
            <BarsHead first="Grupo" a="Nota" b="Valor" chart="Aproveitamento" last="%" />
            {c.groups
              .filter((g) => c.releasedGroupMax[g.id] > 0)
              .map((g) => {
                const mx = c.releasedGroupMax[g.id];
                return (
                  <CmpRow
                    key={g.id}
                    label={g.name}
                    sp={(s.byGroup[g.id] / mx) * 100}
                    color={groupColor(g)}
                    tip={`${g.name}: ${fmt(s.byGroup[g.id])} de ${fmt(mx)}`}
                    c1={fmt(s.byGroup[g.id])}
                    c2={fmt(mx)}
                  />
                );
              })}
          </div>
        </div>

        <div className="gr-card">
          <h3>Por tarefa</h3>
          <p className="gr-sub">Pontos obtidos / valor da tarefa. Tarefas pendentes ainda não têm nota lançada.</p>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tarefa</th>
                  <th className="gr-num">Nota</th>
                  <th className="gr-num">%</th>
                  <th>Prazo</th>
                </tr>
              </thead>
              <tbody>
                {c.items.map((i) => {
                  const v = s.sc(i.id);
                  const g = c.groups.find((x) => x.id === i.group);
                  return (
                    <tr key={i.id}>
                      <td title={i.name}>
                        <i className="gr-sw" style={{ background: groupColor(g), marginRight: '0.4rem' }} />
                        {i.short}
                      </td>
                      <td className="gr-num">
                        {v == null ? <span className="gr-note">{i.pending ? 'a lançar' : 'sem nota'}</span> : fmt(v)} /{' '}
                        {fmt(i.max)}
                        {s.dropped?.has(i.id) && <span className="gr-note"> (descartada)</span>}
                      </td>
                      <td className="gr-num">{v == null ? '—' : pct((v / i.max) * 100)}</td>
                      <td>{fmtDate(i.due)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
