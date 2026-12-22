'use client';

import { SIT, fmt, pct, heatStep, normalCurveData } from '@/lib/grades/consolidate';
import { ruleLabel } from '@/lib/grades/gradeRules';
import { ResizeHandle } from './GradesResize';

// Peças visuais compartilhadas das visões de professor e aluno da aba Notas.
// Cor nunca sozinha: situação sempre com ícone + texto.

export const groupColor = (g) => `var(--ds-data-series-${(g?.colorIndex ?? 0) + 1})`;

// Marca de cor do grupo de atividades (a cor nunca vem sozinha: o nome do grupo acompanha).
export function GroupMark({ group }) {
  return <i className="gr-sw" style={{ background: groupColor(group) }} aria-hidden="true" />;
}

// Peso e regra de descarte do grupo, para a legenda (modo `canvas`, ADR-0032).
function ruleText(g) {
  const parts = [];
  if (g.weight > 0) parts.push(`peso ${g.weight}%`);
  const r = ruleLabel(g.rules);
  if (r) parts.push(r);
  return parts.join(' · ');
}

/**
 * Legenda dos grupos de tarefas. Com `onChange`, cada grupo vira um controle de visibilidade:
 * clicar marca/desmarca (cor cheia = visível, esmaecida = oculto; `aria-pressed`) e o botão final
 * marca/desmarca todos. `abbrs` (id → sigla) acrescenta "(SIGLA)"; `children` entra antes do botão.
 */
export function GroupLegend({ groups, showRules = false, hidden = null, onChange = null, abbrs = null, children = null }) {
  if (!groups?.length) return null;
  const interactive = typeof onChange === 'function' && hidden;
  const allShown = interactive && groups.every((g) => !hidden.has(g.id));
  const toggle = (id) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };
  return (
    <div className="gr-legend gr-legend-groups" role={interactive ? 'group' : undefined} aria-label="Grupos de tarefas">
      <span className="gr-legend-title">Grupos de tarefas:</span>
      {groups.map((g) => {
        const content = (
          <>
            <GroupMark group={g} />
            {g.name}
            {abbrs?.[g.id] && <b> ({abbrs[g.id]})</b>}
            {showRules && ruleText(g) && <small className="gr-rule"> ({ruleText(g)})</small>}
          </>
        );
        return interactive ? (
          <button
            key={g.id}
            type="button"
            className={`gr-chip${hidden.has(g.id) ? ' off' : ''}`}
            aria-pressed={!hidden.has(g.id)}
            title={hidden.has(g.id) ? 'Oculto — clique para mostrar' : 'Visível — clique para ocultar'}
            onClick={() => toggle(g.id)}
          >
            {content}
          </button>
        ) : (
          <span key={g.id}>{content}</span>
        );
      })}
      {children}
      {interactive && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onChange(allShown ? new Set(groups.map((g) => g.id)) : new Set())}
        >
          {allShown ? 'Desmarcar todos' : 'Marcar todos'}
        </button>
      )}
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
  return (
    <>
      <div className="gr-dist" role="img" aria-label="Distribuição dos pontos por grupo de tarefas">
        {groups.map((g) => (
          <div
            key={g.id}
            className="gr-dist-seg"
            style={{ flex: `${groupMax[g.id]} 1 0`, background: groupColor(g) }}
            title={`${g.name}: ${fmt(groupMax[g.id])} pts`}
          >
            {fmt(groupMax[g.id])}
          </div>
        ))}
      </div>
      <div className="gr-legend">
        <span className="gr-legend-title">Grupos de tarefas:</span>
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

export function HeatCell({ p, tip, text, dropped = false }) {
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
      style={{
        background: `var(--ds-heat-${k + 1})`,
        color: k >= 4 ? 'var(--ds-heat-fg-high)' : 'var(--ds-heat-fg-low)',
        ...(dropped ? { textDecoration: 'line-through', opacity: 0.55 } : null),
      }}
    >
      {text}
    </div>
  );
}

// Cabeçalho das linhas comparativas. Com `cols` (useColumnWidths + chaves c0..c2), as três
// primeiras colunas ganham alça de redimensionamento.
export function BarsHead({ first, a, b, chart, last, cols = null }) {
  const h = (i, label) =>
    cols ? <ResizeHandle label={label} width={cols.widthOf(`c${i}`)} onResize={(w) => cols.setWidth(`c${i}`, w)} onReset={() => cols.reset(`c${i}`)} /> : null;
  return (
    <div className="r hd">
      <div className="gr-hd-cell">
        {first}
        {h(0, first)}
      </div>
      <div className="n gr-hd-cell">
        {a}
        {h(1, a)}
      </div>
      <div className="n gr-hd-cell">
        {b}
        {h(2, b)}
      </div>
      <div>{chart}</div>
      <div className="n">{last}</div>
    </div>
  );
}

// Estilo inline com as larguras das colunas (consumido por `.gr-bars .r` via --gr-cols).
export const barsStyle = (cols) =>
  cols
    ? {
        '--gr-cols': `${cols.widthOf('c0')}px ${cols.widthOf('c1')}px ${cols.widthOf('c2')}px minmax(80px, 1fr) 48px`,
        // largura mínima da linha: com colunas largas a tabela rola dentro do quadro em vez de vazar
        '--gr-min': `calc(${cols.widthOf('c0') + cols.widthOf('c1') + cols.widthOf('c2') + 128}px + 2.4rem)`,
      }
    : undefined;

// Linha "aluno × turma" (turma opcional: o aluno não vê dados da turma).
export function CmpRow({ label, title, sp, tp, color, tip, sub, c1, c2, mark = false }) {
  const showTurma = tp !== undefined;
  return (
    <div className="r">
      <div className="t" title={title ?? label}>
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
            <div
              className="gr-fill"
              style={{ width: `${Math.min(100, tp ?? 0)}%`, background: 'var(--ds-data-class)' }}
            />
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

// Histograma das notas da turma com a curva normal ajustada (média e desvio-padrão).
// Acessível: o resumo numérico acompanha o gráfico.
export function NormalCurve({ totals, max, aprov }) {
  const d = normalCurveData(totals, max, 8);
  if (!d.ok) {
    return (
      <p className="gr-inline-note">
        Dados insuficientes para a curva normal: são necessários pelo menos 2 alunos com notas diferentes.
      </p>
    );
  }
  const W = 520;
  const H = 190;
  const m = { l: 34, r: 12, t: 12, b: 28 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const X = (v) => m.l + (v / d.max) * iw;
  const yTop = Math.max(1, ...d.bins.map((b) => b.count), ...d.curve.map((p) => p.y));
  const Y = (v) => m.t + ih - (v / yTop) * ih;
  const path = d.curve.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * d.max);
  return (
    <div className="gr-curve">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Histograma das notas com curva normal: média ${fmt(d.mean)}, desvio-padrão ${fmt(d.sd)}, ${d.n} alunos.`}
      >
        <line x1={m.l} y1={m.t + ih} x2={W - m.r} y2={m.t + ih} stroke="var(--ds-divider)" />
        {d.bins.map((b) => (
          <rect
            key={b.from}
            x={X(b.from) + 1}
            y={Y(b.count)}
            width={Math.max(0, X(b.to) - X(b.from) - 2)}
            height={m.t + ih - Y(b.count)}
            fill="var(--ds-data-series-1)"
            opacity="0.55"
          >
            <title>{`${fmt(b.from)} a ${fmt(b.to)} pts: ${b.count} ${b.count === 1 ? 'aluno' : 'alunos'}`}</title>
          </rect>
        ))}
        <path d={path} fill="none" stroke="var(--ds-text)" strokeWidth="2" />
        <line
          x1={X(d.mean)}
          y1={m.t}
          x2={X(d.mean)}
          y2={m.t + ih}
          stroke="var(--ds-text)"
          strokeDasharray="4 3"
        />
        {aprov > 0 && aprov <= d.max && (
          <line
            x1={X(aprov)}
            y1={m.t}
            x2={X(aprov)}
            y2={m.t + ih}
            stroke="var(--ds-error)"
            strokeWidth="1.5"
          />
        )}
        {ticks.map((t) => (
          <text
            key={t}
            x={X(t)}
            y={H - 8}
            fontSize="10"
            textAnchor="middle"
            fill="var(--ds-text-soft)"
          >
            {fmt(t)}
          </text>
        ))}
        <text x="4" y={m.t + 8} fontSize="10" fill="var(--ds-text-soft)">
          {Math.round(yTop)}
        </text>
      </svg>
      <p className="gr-inline-note">
        Média {fmt(d.mean)} · desvio-padrão {fmt(d.sd)} · {d.n} alunos. Barras: alunos por faixa de pontos; curva:
        distribuição normal ajustada; tracejado: média{aprov <= d.max ? '; vermelho: corte de 60 %' : ''}.
      </p>
    </div>
  );
}
