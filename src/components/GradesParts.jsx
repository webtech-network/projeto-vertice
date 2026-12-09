'use client';

import { SIT, fmt, pct, heatStep } from '@/lib/grades/consolidate';

// Peças visuais compartilhadas das visões de professor e aluno da aba Notas.
// Cor nunca sozinha: situação sempre com ícone + texto.

export const groupColor = (g) => `var(--chart-${(g?.colorIndex ?? 0) + 1})`;

// Marca de cor do grupo de atividades (a cor nunca vem sozinha: o nome do grupo acompanha).
export function GroupMark({ group }) {
  return <i className="gr-sw" style={{ background: groupColor(group) }} aria-hidden="true" />;
}

export function GroupLegend({ groups }) {
  if (!groups?.length) return null;
  return (
    <div className="gr-legend gr-legend-groups" aria-label="Grupos de atividades">
      {groups.map((g) => (
        <span key={g.id}>
          <GroupMark group={g} />
          {g.name}
        </span>
      ))}
    </div>
  );
}

export function SitBadge({ sit }) {
  const s = SIT[sit];
  return (
    <span className={`gr-badge ${s.cls}`}>
      <span aria-hidden="true">{s.icon}</span>
      {s.label}
    </span>
  );
}

export function DistBar({ groups, groupMax, pendingByGroup }) {
  const sum = groups.reduce((a, g) => a + groupMax[g.id], 0) || 1;
  return (
    <>
      <div className="gr-dist" role="img" aria-label="Distribuição dos pontos por grupo de atividades">
        {groups.map((g) => (
          <div
            key={g.id}
            style={{ flex: groupMax[g.id], background: groupColor(g) }}
            title={`${g.name}: ${fmt(groupMax[g.id])} pts`}
          >
            {groupMax[g.id] / sum >= 0.07 ? fmt(groupMax[g.id]) : ''}
          </div>
        ))}
      </div>
      <div className="gr-legend">
        {groups.map((g) => (
          <span key={g.id}>
            <i className="gr-sw" style={{ background: groupColor(g) }} />
            {g.name} · <b>{fmt(groupMax[g.id])} pts</b>
            {pendingByGroup[g.id] ? ` (${fmt(pendingByGroup[g.id])} pendentes)` : ''}
          </span>
        ))}
      </div>
    </>
  );
}

export function HeatCell({ p, tip, text }) {
  if (p == null) {
    return (
      <div className="gr-cell null" title={tip}>
        —
      </div>
    );
  }
  const k = heatStep(p);
  return (
    <div
      className="gr-cell"
      title={tip}
      style={{ background: `var(--heat-${k + 1})`, color: k >= 4 ? 'var(--heat-fg-dark)' : 'var(--heat-fg-light)' }}
    >
      {text}
    </div>
  );
}

export function BarsHead({ first, a, b, chart, last }) {
  return (
    <div className="r hd">
      <div>{first}</div>
      <div className="n">{a}</div>
      <div className="n">{b}</div>
      <div>{chart}</div>
      <div className="n">{last}</div>
    </div>
  );
}

// Linha "aluno × turma" (turma opcional: o aluno não vê dados da turma).
export function CmpRow({ label, sp, tp, color, tip, sub, c1, c2, mark = false }) {
  const showTurma = tp !== undefined;
  return (
    <div className="r">
      <div className="t" title={label}>
        {mark && <i className="gr-sw" style={{ background: color, marginRight: '0.35rem' }} aria-hidden="true" />}
        {label}
      </div>
      <div className="n">
        <b>{c1}</b>
      </div>
      <div className="n">{c2}</div>
      <div title={tip}>
        <div className="gr-track">
          <div className="gr-fill" style={{ width: `${Math.min(100, sp ?? 0)}%`, background: color }} />
          <div className="gr-mk" style={{ left: '60%' }} />
        </div>
        {showTurma && (
          <div className="gr-track t2">
            <div className="gr-fill" style={{ width: `${Math.min(100, tp ?? 0)}%`, background: 'var(--turma)' }} />
          </div>
        )}
      </div>
      <div className="val">
        <b>{pct(sp)}</b>
        {showTurma && (
          <>
            <br />
            <span style={{ fontSize: '0.7rem' }}>{pct(tp)}</span>
          </>
        )}
      </div>
      {sub ? <div className="gr-sub2">{sub}</div> : null}
    </div>
  );
}
