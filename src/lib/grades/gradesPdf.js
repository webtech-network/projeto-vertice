// PDF da consolidação de notas (jsPDF, A4 retrato, marcadores + índice).
// Carregado sob demanda por CourseGrades.jsx (import() no clique).
// Especificação: specs/capabilities/course-grades.md.
import { jsPDF } from 'jspdf';
import {
  APROV_PCT,
  SIT,
  computeClassHighlights,
  countBySituation,
  fmt,
  heatStep,
  itemMeanPct,
  mean,
  median,
  normalCurveData,
  pct,
  pendingActivities,
  studentRank,
} from './consolidate';

const W = 595;
const H = 842;
const M = 36;
const CW = W - 2 * M;
const BOT = H - M - 8;
const INK = '#191919';
const MUT = '#5f6670';
const FAINT = '#8a919b';
const LINE = '#e2e5ea';
const SOFT = '#f0f2f5';
const TURMA = '#9aa1ab';
const BLUE = '#257de0';
const CHART = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#7a5af8', '#0e9fbf', '#8a919b'];
const SITC = { good: '#006c10', warn: '#8a5a00', crit: '#b42324' };
const RAMP = ['#eef5fe', '#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];

// Helvetica padrão do PDF cobre Latin-1 + alguns símbolos; o resto é descartado.
const clean = (s) => String(s ?? '').replace(/[^ -ÿ–—‘’“”•…]/g, '');

export async function generateGradesPdf(c, { courseName = '', onlyActive = true } = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const teacher = c.role === 'teacher';
  const totalMaxSafe = c.totalMax || 1;
  const gen = new Date(c.generated);
  const genStr = gen.toLocaleDateString('pt-BR');
  const title = `Consolidação de notas${courseName ? ` — ${courseName}` : ''}`;
  const gcol = Object.fromEntries(c.groups.map((g) => [g.id, CHART[g.colorIndex % CHART.length]]));
  const toc = [];
  let y = M;

  doc.setProperties({ title: clean(title), subject: `Notas consolidadas do Canvas em ${genStr}`, creator: 'Vértice' });

  // ---- helpers ----
  const fit = (t, w) => {
    if (doc.getTextWidth(t) <= w) return t;
    let n = t.length;
    while (n > 1 && doc.getTextWidth(`${t.slice(0, n)}…`) > w) n--;
    return `${t.slice(0, n).trimEnd()}…`;
  };
  function T(s, x, yy, o = {}) {
    doc.setFont('helvetica', o.b ? 'bold' : 'normal');
    doc.setFontSize(o.s || 9);
    doc.setTextColor(o.c || INK);
    let t = clean(s);
    if (o.w) t = fit(t, o.w);
    const op = {};
    if (o.a) op.align = o.a;
    if (o.angle) op.angle = o.angle;
    doc.text(t, x, yy, op);
  }
  function para(s, x, yy, w, o = {}) {
    doc.setFont('helvetica', o.b ? 'bold' : 'normal');
    doc.setFontSize(o.s || 8.5);
    const ls = doc.splitTextToSize(clean(s), w);
    const lh = (o.s || 8.5) * 1.35;
    ls.forEach((l, i) => T(l, x, yy + (i + 1) * lh - 2, { s: o.s || 8.5, c: o.c || MUT, b: o.b }));
    return ls.length * lh;
  }
  const R = (x, yy, w, h, col) => {
    if (w <= 0) return;
    doc.setFillColor(col);
    doc.rect(x, yy, w, h, 'F');
  };
  const VL = (x, y1, y2, col = INK, lw = 0.8) => {
    doc.setDrawColor(col);
    doc.setLineWidth(lw);
    doc.line(x, y1, x, y2);
  };
  const HL = (x1, x2, yy, col = LINE, lw = 0.5) => {
    doc.setDrawColor(col);
    doc.setLineWidth(lw);
    doc.line(x1, yy, x2, yy);
  };
  const newPage = () => {
    doc.addPage();
    y = M;
    return doc.getNumberOfPages();
  };
  const mark = (t, level, parent, page) => {
    const n = doc.outline.add(parent, clean(t), { pageNumber: page });
    toc.push({ title: t, level, page });
    return n;
  };
  function h1(t, sub, crumb) {
    if (crumb) {
      T(crumb, M, y + 8, { s: 8, c: FAINT });
      y += 12;
    }
    T(t, M, y + 14, { s: 17, b: 1 });
    y += 24;
    if (sub) y += para(sub, M, y, CW) + 6;
  }
  const ensure = (h, redo) => {
    if (y + h > BOT) {
      newPage();
      if (redo) redo();
    }
  };
  const heatFill = (p) => RAMP[heatStep(p)];
  const heatInk = (p) => (heatStep(p) >= 4 ? '#ffffff' : INK);
  const scopeNote =
    c.scope === 'sis'
      ? 'Somente tarefas marcadas para sincronização com o SIS.'
      : 'Todas as tarefas publicadas (nenhuma marcada para o SIS).';
  const canvasNote =
    c.grading?.mode === 'canvas'
      ? ' Nota calculada como no Canvas (escala 0–100, pesos dos grupos e tarefas descartadas por regra).'
      : '';
  const aprovNote = `Aprovação: ${fmt(c.aprov)} de ${fmt(c.totalMax)} pontos (${APROV_PCT}%). Tarefas pendentes não entram no total.`;
  const sorted = [...c.students].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt-BR'));
  const pool = onlyActive ? c.students.filter((s) => s.active) : c.students;
  const reg = c.groups.filter((g) => c.released.some((i) => i.group === g.id));
  const orderAct = reg.flatMap((g) => c.released.filter((i) => i.group === g.id));

  function summary(kpis) {
    doc.outline.add(null, 'Resumo', { pageNumber: 1 });
    toc.push({ title: 'Resumo', level: 0, page: 1 });
    T('Consolidação de notas', M, y + 26, { s: 26, b: 1 });
    y += 40;
    if (courseName) {
      T(courseName, M, y + 4, { s: 12, c: MUT });
      y += 18;
    }
    T(
      `${teacher ? `${c.students.length} alunos · ` : ''}dados do Canvas em ${genStr} · ${fmt(c.releasedMax)} de ${fmt(c.totalMax)} pontos já lançados`,
      M,
      y + 4,
      { s: 10, c: MUT },
    );
    y += 14;
    T(
      teacher
        ? onlyActive
          ? 'Estatísticas calculadas somente com alunos ativos.'
          : 'Estatísticas calculadas com todos os alunos do curso.'
        : 'Suas notas no curso.',
      M,
      y + 4,
      {
        s: 9,
        c: FAINT,
      },
    );
    y += 28;
    T(`Distribuição dos ${fmt(c.totalMax)} pontos por grupo de tarefas`, M, y, { s: 11, b: 1 });
    y += 10;
    let dx = M;
    c.groups.forEach((g) => {
      const w = (CW * c.groupMax[g.id]) / totalMaxSafe;
      R(dx, y, w - 2, 28, gcol[g.id]);
      if (w > 28) T(fmt(c.groupMax[g.id]), dx + (w - 2) / 2, y + 18, { s: 10, b: 1, c: '#ffffff', a: 'center' });
      dx += w;
    });
    y += 44;
    let lx = M;
    T('Grupos de tarefas:', lx, y, { s: 8.5, b: 1 });
    lx += doc.getTextWidth('Grupos de tarefas:') + 14;
    c.groups.forEach((g) => {
      const lab = `${g.name} · ${fmt(c.groupMax[g.id])} pts`;
      R(lx, y - 7, 8, 8, gcol[g.id]);
      T(lab, lx + 12, y, { s: 8.5, c: MUT });
      lx += 18 + doc.getTextWidth(clean(lab)) + 16;
      if (lx > W - M - 120) {
        lx = M;
        y += 14;
      }
    });
    y += 28;
    const per = Math.min(3, kpis.length);
    const kw = (CW - (per - 1) * 10) / per;
    kpis.forEach((k, i) => {
      const x = M + (i % per) * (kw + 10);
      const yy = y + Math.floor(i / per) * 74;
      doc.setDrawColor(LINE);
      doc.setLineWidth(0.6);
      doc.roundedRect(x, yy, kw, 64, 5, 5, 'S');
      T(k[0], x + 10, yy + 16, { s: 8.5, c: MUT, w: kw - 20 });
      T(k[1], x + 10, yy + 42, { s: 24, b: 1, w: kw - 20 });
      T(k[2], x + 10, yy + 56, { s: 7.5, c: FAINT, w: kw - 20 });
    });
    y += Math.ceil(kpis.length / per) * 74 + 18;
    T('Como navegar', M, y, { s: 11, b: 1 });
    y += 14;
    y += para('Este PDF tem marcadores (painel de marcadores do leitor) e um índice clicável na página 2.', M, y, CW, {
      s: 9,
    });
    y += 8;
    para(`${scopeNote}${canvasNote} ${aprovNote}`, M, y, CW, { s: 8, c: FAINT });
  }


  // Página "Estatísticas gerais": curva normal, maiores/menores notas e tarefas com lançamento pendente.
  function statsPage(tot) {
    const pg = newPage();
    mark('Estatísticas gerais', 0, null, pg);
    h1(
      'Estatísticas gerais',
      `Curva normal das notas, maiores e menores notas e tarefas com lançamento de notas pendente. ${onlyActive ? 'Somente alunos ativos.' : 'Todos os alunos do curso.'}`,
    );
    y += 4;
    const top = y;
    // --- curva normal (histograma + normal ajustada)
    T('Curva normal das notas', M, top + 8, { s: 10, b: 1 });
    const cx = M + 26;
    const cy = top + 22;
    const cwid = CW - 36;
    const ch = 130;
    const d = normalCurveData(tot, c.releasedMax, 8);
    if (!d.ok) {
      para('Dados insuficientes para a curva normal: são necessários pelo menos 2 alunos com notas diferentes.', M, cy, CW, { s: 8.5 });
    } else {
      const yTop = Math.max(1, ...d.bins.map((b) => b.count), ...d.curve.map((p) => p.y));
      const X = (v) => cx + (v / d.max) * cwid;
      const Y = (v) => cy + ch - (v / yTop) * ch;
      d.bins.forEach((b) => R(X(b.from) + 1, Y(b.count), Math.max(0, X(b.to) - X(b.from) - 2), cy + ch - Y(b.count), '#9dc8f7'));
      HL(cx, cx + cwid, cy + ch, '#c9ced6', 0.8);
      doc.setDrawColor(INK);
      doc.setLineWidth(1.4);
      for (let i = 1; i < d.curve.length; i++) {
        doc.line(X(d.curve[i - 1].x), Y(d.curve[i - 1].y), X(d.curve[i].x), Y(d.curve[i].y));
      }
      VL(X(d.mean), cy, cy + ch, INK, 0.8);
      if (c.aprov > 0 && c.aprov <= d.max) VL(X(c.aprov), cy, cy + ch, SITC.crit, 1.2);
      [0, 0.25, 0.5, 0.75, 1].forEach((f) => T(fmt(f * d.max), X(f * d.max), cy + ch + 11, { s: 7, c: MUT, a: 'center' }));
      T(String(Math.round(yTop)), cx - 4, cy + 6, { s: 7, c: MUT, a: 'right' });
      para(
        `Média ${fmt(d.mean)} · desvio-padrão ${fmt(d.sd)} · ${d.n} alunos. Barras: alunos por faixa de pontos; curva: normal ajustada; linha preta: média${c.aprov <= d.max ? '; vermelho: corte de 60%' : ''}.`,
        M,
        cy + ch + 14,
        CW,
        { s: 7.5, c: FAINT },
      );
    }
    y = cy + ch + 48;

    // --- maiores e menores notas (duas colunas)
    const hl = computeClassHighlights(c, pool, 3);
    T('Maiores e menores notas', M, y + 8, { s: 10, b: 1 });
    y += 24;
    const colW = (CW - 24) / 2;
    let yEnd = y;
    [
      ['Maiores notas', hl.topStudents],
      ['Menores notas', hl.bottomStudents],
    ].forEach(([ttl, list], k) => {
      const rx = M + k * (colW + 24);
      let ry = y;
      T(ttl, rx, ry, { s: 8, b: 1, c: MUT });
      ry += 12;
      if (list.length === 0) {
        T('Sem alunos para exibir.', rx, ry, { s: 8.5, c: FAINT });
        ry += 13;
      }
      list.forEach((st) => {
        T(st.name, rx, ry, { s: 8.5, w: colW - 80 });
        T(`${fmt(st.total)} / ${fmt(c.releasedMax)}`, rx + colW, ry, { s: 8.5, b: 1, a: 'right' });
        ry += 13;
      });
      yEnd = Math.max(yEnd, ry);
    });
    y = yEnd + 18;

    // --- tarefas com lançamento de notas pendente
    const pend = pendingActivities(c, pool);
    const hd = () => {
      T('Tarefas com lançamento de notas pendente', M, y + 8, { s: 10, b: 1 });
      y += 16;
      T('Tarefa', M, y + 8, { s: 7.5, b: 1, c: MUT });
      T('Valor (pts)', M + 370, y + 8, { s: 7.5, b: 1, c: MUT, a: 'right' });
      T('Situação do lançamento', M + 392, y + 8, { s: 7.5, b: 1, c: MUT });
      y += 13;
      HL(M, M + CW, y - 2, '#c9ced6', 0.8);
    };
    ensure(60, null);
    hd();
    if (pend.length === 0) {
      T('Todas as tarefas têm nota lançada para todos os alunos considerados.', M, y + 10, { s: 8.5, c: MUT });
      y += 18;
    }
    pend.forEach(({ item, kind, missing, total }) => {
      ensure(20, hd);
      R(M, y + 5, 8, 8, gcol[item.group]);
      T(item.name, M + 14, y + 12, { s: 8.5, w: 330 });
      T(fmt(item.max), M + 370, y + 12, { s: 8.5, a: 'right' });
      T(
        kind === 'none' ? 'Nenhuma nota lançada' : `${missing} de ${total} ${missing === 1 ? 'aluno' : 'alunos'} sem nota`,
        M + 392,
        y + 12,
        { s: 8.5, b: 1, c: kind === 'none' ? SITC.crit : SITC.warn, w: CW - 392 },
      );
      HL(M, M + CW, y + 18);
      y += 19;
    });
  }

  // Legenda "Grupos de tarefas" (cor de cada grupo) usada nas tabelas e gráficos.
  function groupLegend(list = reg) {
    let lx = M;
    T('Grupos de tarefas:', lx, y + 8, { s: 8, b: 1 });
    lx += doc.getTextWidth('Grupos de tarefas:') + 12;
    list.forEach((g) => {
      const w = 12 + doc.getTextWidth(clean(g.name)) + 16;
      if (lx + w > M + CW) {
        lx = M;
        y += 13;
      }
      R(lx, y + 1, 8, 8, gcol[g.id]);
      T(g.name, lx + 12, y + 8, { s: 8, c: MUT });
      lx += w;
    });
    y += 16;
  }

  // índice reservado na página 2
  function reserveIndex() {
    newPage();
    doc.outline.add(null, 'Índice', { pageNumber: 2 });
    toc.push({ title: 'Índice', level: 0, page: 2 });
  }

  function cmpBar(x, yy, hw, label, nota, turma, sp, tp, color) {
    const bw = hw - 250 - 34;
    const bx = x + 250;
    T(label, x, yy + 9, { s: 7.5, w: 128 });
    T(nota, x + 178, yy + 9, { s: 7.5, b: 1, a: 'right' });
    T(turma, x + 240, yy + 9, { s: 7.5, c: MUT, a: 'right' });
    R(bx, yy + 2, bw, 5, SOFT);
    if (sp != null) R(bx, yy + 2, (bw * Math.min(100, sp)) / 100, 5, color);
    if (tp !== undefined) {
      R(bx, yy + 8, bw, 3, SOFT);
      if (tp != null) R(bx, yy + 8, (bw * Math.min(100, tp)) / 100, 3, TURMA);
    }
    VL(bx + bw * 0.6, yy + 1, yy + 12);
    T(pct(sp), x + hw, yy + 9, { s: 7.5, b: 1, a: 'right' });
    HL(x, x + hw, yy + 14, '#eceef2', 0.4);
  }
  function pHead(x, yy, hw, ttl, first, secondCol) {
    T(ttl, x, yy + 8, { s: 10, b: 1 });
    HL(x, x + hw, yy + 12, '#c9ced6', 0.8);
    T(first, x, yy + 22, { s: 6.5, b: 1, c: FAINT });
    T('Nota', x + 178, yy + 22, { s: 6.5, b: 1, c: FAINT, a: 'right' });
    T(secondCol, x + 240, yy + 22, { s: 6.5, b: 1, c: FAINT, a: 'right' });
    T(teacher ? 'Aluno × turma' : 'Aproveitamento', x + 250, yy + 22, { s: 6.5, b: 1, c: FAINT });
    T('%', x + hw, yy + 22, { s: 6.5, b: 1, c: FAINT, a: 'right' });
    return yy + 26;
  }

  // Bloco "análise do aluno" (usado por professor, 1 por aluno, e aluno, 1 só).
  function studentPage(s, num, crumb, nAl) {
    const pg = newPage();
    mark(`${num} ${s.name}`, nAl ? 1 : 0, nAl ?? null, pg);
    const rank = studentRank(c.students, s);
    const falta = Math.max(0, c.aprov - s.total);
    const turmaMean = mean(pool.map((x) => x.total));
    T(crumb, M, y + 8, { s: 8, c: FAINT });
    y += 12;
    T(`${num} ${s.name}`, M, y + 18, { s: 18, b: 1, w: CW - 250 });
    T(`${fmt(s.total)} / ${fmt(c.releasedMax)}`, M + CW, y + 20, { s: 22, b: 1, a: 'right' });
    y += 30;
    T(SIT[s.sit].label, M, y + 8, { s: 9, b: 1, c: SITC[s.sit] });
    y += 12;
    y += para(
      `${falta ? `Faltam ${fmt(falta)} pts para ${fmt(c.aprov)}${c.pendingMax > 0 ? ` · restam ${fmt(c.pendingMax)} pts a lançar` : ''}` : `Já superou ${fmt(c.aprov)} pontos`} · Máximo possível: ${fmt(s.max)}${teacher ? ` · Média da turma: ${fmt(turmaMean)} · ${rank}º de ${c.students.length}` : ''}`,
      M,
      y,
      CW,
      { s: 8.5, c: MUT },
    );
    y += para(`Sem nota: ${s.missing.length ? s.missing.join(', ') : 'nenhuma tarefa'}`, M, y, CW, { s: 8.5, c: MUT });
    y += 10;
    // retrato: as duas listas ficam uma abaixo da outra, em largura total
    const hw = CW;
    const xa = M;
    const xb = M;
    const second = teacher ? 'Turma' : 'Valor';
    let ya = pHead(xa, y, hw, 'Por grupo de tarefas', 'Grupo', second);
    reg.forEach((g) => {
      const mx = c.releasedGroupMax[g.id];
      const av = teacher ? mean(pool.map((x) => x.byGroup[g.id] ?? 0)) : mx;
      cmpBar(
        xa,
        ya,
        hw,
        g.name,
        `${fmt(s.byGroup[g.id] ?? 0)} / ${fmt(mx)}`,
        teacher ? fmt(av) : fmt(mx),
        ((s.byGroup[g.id] ?? 0) / mx) * 100,
        teacher ? (av == null ? null : (av / mx) * 100) : undefined,
        gcol[g.id],
      );
      ya += 16;
    });
    y = ya + 14;
    let yb = pHead(xb, y, hw, 'Por tarefa', 'Tarefa', second);
    // tarefas podem exceder a página: continua numa nova
    c.released.forEach((i) => {
      if (yb + 16 > BOT) {
        newPage();
        yb = pHead(xb, y, hw, 'Por tarefa (cont.)', 'Tarefa', second);
      }
      const v = s.sc(i.id);
      const tp = teacher ? itemMeanPct(i, pool) : undefined;
      const avgPts = tp == null ? null : (tp * i.max) / 100;
      cmpBar(
        xb,
        yb,
        hw,
        i.short,
        `${v == null ? 'sem nota' : fmt(v)} / ${fmt(i.max)}${s.dropped?.has(i.id) ? ' (descartada)' : ''}`,
        teacher ? fmt(avgPts) : fmt(i.max),
        v == null ? null : (v / i.max) * 100,
        tp,
        gcol[i.group],
      );
      yb += 16;
    });
  }

  // ================= montagem =================
  if (teacher) {
    const cnt = countBySituation(pool);
    const tot = pool.map((s) => s.total);
    summary([
      ['Média atual', fmt(mean(tot), 1), `de ${fmt(c.releasedMax)} pts lançados`],
      [
        'Mediana',
        fmt(median(tot), 1),
        tot.length ? `mín. ${fmt(Math.min(...tot), 1)} · máx. ${fmt(Math.max(...tot), 1)}` : '—',
      ],
      ['Já atingiram 60%', String(cnt.good), 'alunos'],
      ...(c.pendingMax > 0
        ? [['Dependem dos pendentes', String(cnt.warn), `entre ${fmt(Math.max(0, c.aprov - c.pendingMax))} e ${fmt(c.aprov)} pts`]]
        : []),
      ['Não atingiram 60%', String(cnt.crit), c.pendingMax > 0 ? 'nem com os pendentes' : 'notas finais'],
    ]);
    reserveIndex();
    statsPage(tot);

    // 1. Notas por aluno
    let pg = newPage();
    mark('1. Notas por aluno', 0, null, pg);
    h1('1. Notas por aluno', 'Ordenado pelo total. A barra mostra a composição dos pontos por grupo; a linha vertical marca o corte de aprovação.');
    groupLegend();
    const nb = { x: M + 122, w: 64 };
    const ncols = [...reg.map((g) => [g.name, g.id]), ['Total', 'total']];
    const nx0 = M + 190;
    const nw = Math.min(46, (M + CW - 134 - nx0) / ncols.length);
    const head1 = () => {
      T('Aluno', M, y + 8, { s: 7.5, b: 1, c: MUT });
      T('Composição', nb.x, y + 8, { s: 7, b: 1, c: MUT });
      ncols.forEach((col, i) => T(col[0], nx0 + (i + 1) * nw, y + 8, { s: 6.5, b: 1, c: MUT, a: 'right', w: nw - 2 }));
      T('Situação', M + CW - 128, y + 8, { s: 7.5, b: 1, c: MUT });
      T('Sem nota', M + CW, y + 8, { s: 7.5, b: 1, c: MUT, a: 'right' });
      y += 13;
      HL(M, M + CW, y - 2, '#c9ced6', 0.8);
    };
    head1();
    sorted.forEach((s) => {
      ensure(22, head1);
      T(s.name + (s.active ? '' : ' (inativo)'), M, y + 13, { s: 8, c: s.active ? INK : FAINT, w: 116 });
      R(nb.x, y + 5, nb.w, 10, SOFT);
      let sx = nb.x;
      c.groups.forEach((g) => {
        const w = (nb.w * (s.byGroup[g.id] ?? 0)) / totalMaxSafe;
        R(sx, y + 5, w, 10, gcol[g.id]);
        sx += w;
      });
      VL(nb.x + nb.w * (c.aprov / totalMaxSafe), y + 2, y + 18);
      ncols.forEach((col, i) => {
        const v = col[1] === 'total' ? s.total : s.byGroup[col[1]];
        T(fmt(v), nx0 + (i + 1) * nw, y + 13, { s: 8.5, b: col[1] === 'total', a: 'right' });
      });
      T(SIT[s.sit].label, M + CW - 128, y + 13, { s: 7.5, b: 1, c: SITC[s.sit], w: 90 });
      T(s.missing.length ? String(s.missing.length) : '—', M + CW, y + 13, { s: 8.5, a: 'right', c: MUT });
      HL(M, M + CW, y + 21);
      y += 22;
    });

    // 2. Atividades
    pg = newPage();
    const nAtiv = mark('2. Atividades', 0, null, pg);
    mark('2.1 Mapa de desempenho por atividade', 1, nAtiv, pg);
    h1('2.1 Mapa de desempenho por atividade', 'Percentual da nota máxima de cada atividade (entre parênteses, o valor em pontos). Quanto mais escuro, melhor. Cinza = sem nota.', '2. Atividades');
    if (orderAct.length === 0) {
      para('Nenhuma atividade com nota lançada para a turma até o momento.', M, y + 4, CW, { s: 9, c: MUT });
    } else {
      groupLegend();
      const nameW = 150;
      const cw = Math.min(30, (CW - nameW) / Math.max(1, orderAct.length));
      const rh = 18;
      const perPage = Math.max(1, Math.floor((CW - nameW) / cw));
      // quebra horizontal: blocos de atividades que cabem na largura (cw fixo)
      for (let start = 0; start < orderAct.length; start += perPage) {
        const cols = orderAct.slice(start, start + perPage);
        if (start > 0) {
          newPage();
          h1('2.1 Mapa de desempenho (cont.)', null, '2. Atividades');
        }
        // cabeçalho (rótulos das tarefas + faixa de grupo), repetido a cada página do bloco
        const heatHead = () => {
          y += 6;
          cols.forEach((i, k) => T(`${i.short} (${fmt(i.max)})`, M + nameW + k * cw + cw / 2 - 2, y + 54, { s: 6.5, c: MUT, angle: 55 }));
          let gx = M + nameW;
          reg.forEach((g) => {
            const n = cols.filter((i) => i.group === g.id).length;
            if (!n) return;
            R(gx + 1, y + 6, cw * n - 2, 3, gcol[g.id]);
            gx += cw * n;
          });
          y += 62;
        };
        heatHead();
        sorted.forEach((s) => {
          if (y + rh > BOT - 20) {
            newPage();
            heatHead();
          }
          T(s.name, M, y + 12, { s: 8, w: nameW - 8, c: s.active ? INK : FAINT });
          cols.forEach((i, k) => {
            const v = s.sc(i.id);
            const x = M + nameW + k * cw;
            if (v == null) {
              R(x + 1, y + 1, cw - 2, rh - 2, SOFT);
              T('—', x + cw - 3, y + 12, { s: 7, c: FAINT, a: 'right' });
            } else {
              const p = (v / i.max) * 100;
              R(x + 1, y + 1, cw - 2, rh - 2, heatFill(p));
              T(fmt(v), x + cw - 3, y + 12, { s: 6.5, c: heatInk(p), a: 'right' });
            }
          });
          y += rh;
        });
        HL(M, M + CW, y + 2, '#c9ced6', 0.8);
        T('Média %', M, y + 14, { s: 8, b: 1 });
        cols.forEach((i, k) => T(pct(itemMeanPct(i, pool)), M + nameW + (k + 1) * cw - 3, y + 14, { s: 6.5, c: MUT, a: 'right' }));
        y += 22;
      }
    }
    pg = newPage();
    mark('2.2 Média da turma por atividade', 1, nAtiv, pg);
    h1('2.2 Média da turma por atividade', 'Média em % da nota máxima (sem nota conta como zero). A marca vertical indica 60%.', '2. Atividades');
    if (orderAct.length === 0) {
      para('Nenhuma atividade com nota lançada para a turma até o momento.', M, y + 4, CW, { s: 9, c: MUT });
    } else {
      groupLegend();
      const bx = M + 318;
      const bw = 135;
      const px = M + CW - 48;
      const hd = () => {
        T('Atividade', M, y + 8, { s: 7.5, b: 1, c: MUT });
        T('Valor (pts)', M + 236, y + 8, { s: 7.5, b: 1, c: MUT, a: 'right' });
        T('Média (pts)', M + 300, y + 8, { s: 7.5, b: 1, c: MUT, a: 'right' });
        T('Média em % (marca = 60%)', bx, y + 8, { s: 7, b: 1, c: MUT, w: bw });
        T('%', px, y + 8, { s: 7.5, b: 1, c: MUT, a: 'right' });
        y += 13;
        HL(M, M + CW, y - 2, '#c9ced6', 0.8);
      };
      hd();
      orderAct.forEach((i) => {
        ensure(22, hd);
        const m = itemMeanPct(i, pool);
        const avgPts = m == null ? null : (m * i.max) / 100;
        const sem = pool.filter((s) => s.sc(i.id) == null).length;
        T(i.name, M, y + 13, { s: 8.5, w: 180 });
        T(fmt(i.max), M + 236, y + 13, { s: 8.5, a: 'right' });
        T(fmt(avgPts), M + 300, y + 13, { s: 8.5, b: 1, a: 'right' });
        R(bx, y + 5, bw, 10, SOFT);
        if (m != null) R(bx, y + 5, (bw * Math.min(100, m)) / 100, 10, gcol[i.group]);
        VL(bx + bw * 0.6, y + 2, y + 18);
        T(pct(m), px, y + 13, { s: 8.5, b: 1, a: 'right' });
        if (sem) T(`${sem} sem nota`, px + 8, y + 13, { s: 7, c: FAINT });
        HL(M, M + CW, y + 21);
        y += 22;
      });
    }

    // 3. Análise individual (só cria seção/bookmark se houver alunos)
    if (c.students.length > 0) {
      pg = doc.getNumberOfPages() + 1;
      const nAl = mark('3. Análise individual', 0, null, pg);
      [...c.students]
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .forEach((s, si) => studentPage(s, `3.${si + 1}`, `3. Análise individual / 3.${si + 1}`, nAl));
    }
  } else {
    const s = c.students[0];
    summary([
      ['Seu total', fmt(s.total, 1), `de ${fmt(c.releasedMax)} pts lançados`],
      ['Situação', SIT[s.sit].label, `corte: ${fmt(c.aprov)} pts`],
      ['Máximo possível', fmt(s.max), c.pendingMax > 0 ? `${fmt(c.pendingMax)} pts a lançar` : 'notas finais'],
    ]);
    reserveIndex();
    studentPage(s, '1', 'Minhas notas', null);
  }

  // ================= índice (página 2) + rodapés =================
  doc.setPage(2);
  y = M;
  h1('Índice', 'Clique em um item para ir à página. Os mesmos itens estão nos marcadores do leitor de PDF.');
  {
    const entries = toc.filter((t) => t.title !== 'Índice');
    const colCount = entries.length > 110 ? 3 : 2;
    const colGap = colCount === 3 ? 16 : 24;
    const colW = (CW - colGap * (colCount - 1)) / colCount;
    const y0 = y;
    const availH = BOT - y0 - 16;
    const perCol = Math.max(1, Math.ceil(entries.length / colCount));
    const stepSub = Math.min(14, Math.max(10, availH / perCol));
    const stepTop = Math.min(17, stepSub + 2.5);
    const fontSub = stepSub < 12 ? 7.5 : 8.5;
    let col = 0;
    let yy = y0;
    let omitted = 0;
    for (const t of entries) {
      const step = t.level === 0 ? stepTop : stepSub;
      if (yy + step > BOT - 10) {
        if (col + 1 < colCount) {
          col++;
          yy = y0;
        } else {
          omitted++;
          continue;
        }
      }
      const x = M + col * (colW + colGap) + t.level * 12;
      const w = colW - t.level * 12;
      T(t.title, x, yy + step * 0.72, {
        s: t.level === 0 ? Math.min(9.5, fontSub + 1) : fontSub,
        b: t.level === 0,
        w: w - 26,
        c: t.level === 0 ? INK : MUT,
      });
      T(String(t.page), x + w, yy + step * 0.72, { s: fontSub, c: MUT, a: 'right' });
      doc.link(x, yy, w, step, { pageNumber: t.page });
      yy += step;
    }
    if (omitted > 0) {
      T(`… e mais ${omitted} itens (use o painel de marcadores do leitor de PDF).`, M, BOT - 2, { s: 8, c: FAINT });
    }
  }
  const n = doc.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.setPage(i);
    HL(M, M + CW, H - M + 6, LINE, 0.5);
    T(title, M, H - M + 17, { s: 7.5, c: FAINT, w: CW - 80 });
    T(`Página ${i} de ${n}`, M + CW, H - M + 17, { s: 7.5, c: FAINT, a: 'right' });
  }
  doc.setPage(1);
  doc.save(`notas-${(courseName || 'curso').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${gen.toISOString().slice(0, 10)}.pdf`);
}
