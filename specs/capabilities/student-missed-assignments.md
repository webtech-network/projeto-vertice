---
title: Marcar atividade como não entregue (aluno)
status: implemented
domain: canvas
updated: 2026-12-17
---

# Marcar atividade como não entregue

> Parte de [student-course-overview.md](student-course-overview.md): o aluno tira da frente
> uma atividade vencida que não vai mais entregar.

## Comportamento

- Na aba Atividades (visão aluno), atividade vencida, sem entrega e sem nota ganha o botão
  "Marcar como não entregue", primeiro da coluna Ações; clicar de novo desfaz.
- Marcada, sai do resumo, de "Comece por aqui" e da linha do tempo, e conta como nota 0 no
  placar e na aba Notas. Se o Canvas registrar entrega ou nota, vale o Canvas.

## Persistência

- `{ [courseId]: assignmentId[] }` em localStorage (`vertice:missed-assignments`,
  `src/lib/missedAssignments.js`) com write-through para `ui_preferences.missed_assignments`
  (migração `20_ui_preferences_missed_assignments.sql`).
- É dado da conta, não do dispositivo: o logout apaga a chave (junto com a seleção de notas e o
  papel por curso, `src/lib/userLocalPreferences.js`); no primeiro acesso de uma conta o que
  estiver no navegador é limpo, nunca semeado; e uma linha com a coluna vazia limpa o
  navegador. Sem a coluna (migração não aplicada), o navegador é mantido.
