---
title: Visão Professor/Aluno do Canvas Tools escolhida no Topbar, por conta
status: accepted
date: 2026-12-16
supersedes: [0027]
superseded_by: []
---

# ADR-0034: Visão global do Canvas Tools

## Contexto

Em 2026-12-08 o papel passou a valer só dentro de um curso, e `/courses` listava todos os
cursos com um filtro "Papel". Com a tela nova do aluno (mapa de cursos, prazos de 14 dias,
notas e painel por seção), a lista do aluno e a do professor deixaram de ser a mesma tabela:
precisam de telas diferentes, e o filtro não decide qual mostrar.

## Decisão

- Uma visão do Canvas Tools por conta: Professor ou Aluno, escolhida num switch no Topbar,
  visível em `/courses/**` e no Dashboard (`/`), que mostra o resumo da visão ativa.
- Quem tem um papel só fica cravado nele (selo, sem switch).
- Dentro de um curso vale o papel desse curso. Ninguém é professor e aluno no mesmo curso: o
  switch existe para quem é professor em uns cursos e aluno em outros.
- O filtro "Papel" de `/courses` sai.

## Consequências

- `resolveViewRole` deixa de oferecer o switch para quem é só professor.
- `useRole(courseId)` no modo padrão usa `resolveCourseView`; a preferência por curso
  (`vertice:active-view-role-by-course`) não é mais lida nesse modo.
- Tarefas, Mensagens e Perfil continuam fora da visão (sem selo nem switch).
- Quem é só professor perde a "pré-visualização como aluno" do ADR-0027 (pedido do produto:
  um papel só fica cravado).
- Observador (`observer`) fica fora da tela de aluno até a Q-005 do brief: o Canvas não devolve a
  entrega do observado, e tudo pareceria atrasado.

