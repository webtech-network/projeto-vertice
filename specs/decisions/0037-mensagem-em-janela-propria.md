---
title: Mensagem em janela própria do navegador
status: accepted
date: 2026-12-16
supersedes: []
superseded_by: []
---

# ADR-0037: Mensagem em janela própria do navegador

## Contexto

Ao receber uma mensagem, o professor precisa mantê-la aberta enquanto confere questões em outras
telas. A thread expandida some ao navegar, e o popup "Responder" bloqueia a tela.

## Decisão

- **Janela do navegador** (`window.open`), numa rota fora do grupo `(dashboard)`, sem o shell.
  Fica sob `/mensagens/`, já coberta pelo gate do proxy.
- O cache de consultas da janela **não é persistido** (`QueryProvider` sem `userId`), para ela não
  sobrescrever no IndexedDB o cache da janela principal.
- A principal é avisada por `BroadcastChannel` e atualiza o próprio cache.

## Alternativas consideradas

- Painel flutuante dentro do app — rejeitado: disputa espaço com as questões e não vai para outro
  monitor.
- Link com `target="_blank"` para o app inteiro — rejeitado: aba com o shell completo, sem foco na
  conversa.
