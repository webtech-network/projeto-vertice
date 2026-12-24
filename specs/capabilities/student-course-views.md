---
title: Cartões e mapa dos cursos do aluno
status: implemented
domain: canvas
updated: 2026-12-17
---

# Cartões e mapa dos cursos do aluno

> As duas formas de ver os cursos em [student-course-overview.md](student-course-overview.md).
> Cartões é o padrão; a escolha fica em `vertice:student-courses-layout`; abaixo de 1240 px,
> sempre cartões.

## Cartões

- Grade de até 3 colunas (1 mobile, 2 tablet, 3 desktop), altura uniforme: cabeçalho
  (iniciais, nome limpo do curso, tags de modalidade/local/horário, pílula com bolinhas dos
  workspaces ao lado do favorito), notas (barra com meta de 60 e selo de situação), próxima
  atividade (mini linha do tempo de 14 dias) e mensagem/arquivo recentes; rodapé em 3 colunas
  com Anotações à esquerda, código `#XXXXXXX` selecionável ao centro e botão de ação à direita.
- Legenda abaixo da grade: atrasada, hoje, hoje ou amanhã, a entregar, entregue, fim de semana,
  pontos ganhos, em risco e 60% para passar. Some com o painel aberto.

## Mapa

- Uma linha por curso: Curso, linha do tempo semanal, Notas, Mensagens, Arquivos, Anotações.
- Semana de segunda a domingo, com `<`, `>` e "Hoje"; hoje e fim de semana marcados.
- Coluna **Antes**: só entregas **atrasadas** com prazo antes da semana exibida, em pontinhos
  clicáveis; entrega no prazo nunca vai para Antes.
- Nos dias, cada entrega é um círculo que cresce com os pontos; cor pela situação (atrasada,
  hoje/amanhã, a entregar, entregue). Abaixo, a próxima entrega em texto. Legenda própria.

## Identificação do curso

- `course_code` começando com 4+ dígitos (ex.: `(4350100)`): selo **Teórico** (final `00`) ou
  **Lab**. Ano/semestre como `2026/2` não ganha selo.
- Depois do código, uma bolinha com a cor de cada workspace do curso (borda de contraste,
  cresce ao passar o mouse, nome do workspace no título).

## Visual

- Composição `.courses-bento`, usada em `/courses` e `/mensagens`, sobre os tokens globais; abertura com `PageHero`.
- A cor do workspace ativo é o destaque: clareada no tema escuro e escurecida no claro.
- Sidebar e Topbar seguem o shell comum (ADR-0038).

## Arquivos-chave

- `src/components/StudentCourseOverview.jsx` (`CourseCard`, `MapRow`, `CardLegend`) ·
  `getWeekDays`/`weekMapItems`/`courseModality` em `src/lib/studentOverview.js`.
