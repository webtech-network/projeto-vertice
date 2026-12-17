---
title: Mensagens — favoritadas e arquivadas
status: implemented
domain: canvas
updated: 2026-12-17
---

# Mensagens favoritadas e arquivadas

> Separado de [messages.md](messages.md) (limite de tamanho das specs).

Iguais para **todos os papéis**: professor, aluno, tutor…,
  na tela Mensagens e na aba Mensagens do curso): cada linha tem uma **estrela** (`starred` do
  Canvas — `PUT /api/canvas/conversations/[id]` com `{ starred }`, exige só `viewMessages`) e a
  coluna **Ações** traz **Responder** e **Arquivar**. Há duas seções:
  **Mensagens favoritadas** (fechada por padrão; fica **dentro de cada grupo** — Mensagens diretas ou
  o curso —, acima da tabela, e as favoritas saem da tabela principal; na aba do curso, acima da lista) e **Mensagens arquivadas** (**abaixo**; `GET /api/canvas/messages/archived[?course=id]`, Canvas `scope=archived`, até 300,
  buscadas ao abrir a seção). Com um curso escolhido no Contexto (ou na aba do curso), as duas
  seções mostram só as daquele curso. Arquivar só muda o estado no Canvas (pasta Arquivadas de lá). Na seção de arquivadas, a ação **Desarquivar**
  (`PUT …/conversations/[id]` com `{ archived: false, workflowState }`) devolve a
  conversa à Caixa de Entrada **sem marcá-la como lida**: o Canvas perde o estado ao arquivar, então
  o Vértice guarda no navegador (`archivedReadState.js`, `localStorage` escopado por usuário, só id + lida/não lida) como a
  conversa estava e a restaura (`workflowState` no corpo); sem registro (arquivada fora do Vértice),
  volta como não lida (`unread`). Desarquivar e arquivar exigem `sendMessages`; favoritar, só
  `viewMessages`.
