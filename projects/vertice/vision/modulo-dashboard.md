# Módulo Dashboard (+ produtividade)

> Estado: **entra na v1**. Atenção: o backlog anterior (`anterior/`) é só um **rascunho**
> e **nada dele foi implementado**. Seções "O que já existe" vêm das specs; "Desejo do dono"
> vem da reunião e das mensagens dele; "Lacunas" são perguntas, não requisitos.

## Papel do módulo

O Dashboard é a **página inicial** (`/`) do Vértice. Na reunião foi definido que ele passa
a ser **composto de widgets**, e que **cada módulo tem seus widgets específicos**. Ele é a
vitrine dos outros módulos: Canvas Tools, Projetos/Tarefas e Trilhas.

## O que já existe (fato, das specs: `capabilities/dashboard.md`, `pendencias.md`)

A home hoje é um painel-resumo do dia a dia, para professor e aluno, com cache local
(pinta do cache e revalida) e dados do Canvas mais tarefas/atalhos próprios.

Widgets atuais:
- **Estatísticas:** disciplinas ativas, alunos, mensagens pendentes, correções pendentes.
- **Tarefas em andamento** (`DashboardDoingTasks`) e **atalhos** (`DashboardShortcuts`).
- **Calendário de prazos** (`DueDateCalendar`) e **prazos recentes** (`RecentDeadlines`).
- **Pendências a corrigir** (professor) e **a fazer** (aluno).
- Clicar numa linha de correção abre a correção dentro do Vértice; o ícone externo abre o
  SpeedGrader do Canvas.

Decisão anterior (ADR-0010): a home virou painel; pitch e features foram para `/sobre`.

Limitações apontadas no rascunho anterior (a verificar antes de tratar como fato): o
resumo mistura cursos como professor e como aluno; o dashboard só considera cursos
favoritos; só a página de Tarefas cria tarefas; clicar no calendário só funciona em dias
com itens e "hoje" não se atualiza.

## Desejo do dono (reunião e mensagens)

- Dashboard = página inicial **por widgets**, **um conjunto de widgets por módulo**.
- Em **Canvas Tools**, **cada papel** (aluno, professor, etc.) tem seus widgets próprios.
- Dashboard **+ produtividade**: o manuscrito da reunião marca "produtividade" junto ao
  Dashboard (o que isso inclui não foi detalhado).
- Melhorar o **calendário** e o **dashboard**, com **ligação com Tarefas**.
- O formato descrito no backlog rascunho (grade Bento) **não será como foi escrito lá**;
  o que vale é a ideia de widgets por módulo.
- Projetos tem sua própria visão de widgets (ver `modulo-projetos-tarefas.md`); a imagem
  enviada pelo dono é a de uma página, não do dashboard.

## Widgets por módulo (inventário para o Iago detalhar)

| Módulo | Widgets existentes hoje | Widgets desejados (a definir) |
| --- | --- | --- |
| Canvas Tools, professor | estatísticas, pendências a corrigir, prazos | a definir pelo dono |
| Canvas Tools, aluno | pendências a fazer, prazos (os demais widgets atuais são do professor) | **conjunto próprio do aluno, a criar** (decisão de 2026-12-01); clicar numa matéria abre a visão do aluno daquele curso (ver `modulo-canvas-tools.md`); lista exata a definir |
| Canvas Tools, outros papéis (tutor, designer, observador) | — | a definir (o Canvas expõe esses papéis; ver `modulo-canvas-tools.md`) |
| Projetos/Tarefas | tarefas em andamento, atalhos | ligação com o calendário; produtividade |
| Trilhas | — (módulo novo) | ex.: "Minhas trilhas" — **a confirmar** |

## Lacunas (para o Iago perguntar)

- O dashboard continua único para todos ou muda por papel/módulo ativo? O usuário escolhe
  quais widgets ver e onde? Isso é salvo por usuário? (O rascunho anterior propunha isso,
  mas nunca foi aprovado.)
- O que é "produtividade": métricas de uso do tempo, foco, metas, "atenção pessoal" (como no
  widget da página Projetos)?
- Lista final de widgets de cada papel do Canvas e de cada módulo.
- Calendário: o que melhorar exatamente, e qual a relação com Tarefas (criar tarefa
  clicando em um dia, tarefa ligada a atividade do Canvas, etc.).
- Dashboard no celular (hoje o app é PWA).
- Estados de widget: carregando, erro, vazio.
- Quem faz o Dashboard: Lourdes, Coração Eucarístico ou ambos (**não decidido**).
