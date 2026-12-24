---
title: Cursos e Mensagens usam os tokens globais do Bento e o shell comum
status: accepted
date: 2026-12-22
supersedes: ["0033", "0035"]
superseded_by: []
---

# ADR-0038: Bento global em Cursos e Mensagens

## Contexto

A ADR-0033 adotou o Bento por escopo de rota, com uma cópia própria dos tokens `--ds-*`, e a
ADR-0035 deu a Cursos e Mensagens uma Sidebar clara. Depois disso, a master levou o Bento a
todo o app: três paletas (Verde, Clássico, Essencial), fontes globais e fim dos tokens
legados (`--paper`, `--ink`, `--accent`…). As duas definições de `--ds-*` se sobrescreviam.

## Decisão

- `theme-tokens.css` e `foundation-tokens.css` são a única fonte de cor, tipografia e espaço.
  `design-system.css` só compõe as telas de Cursos e Mensagens.
- Sidebar e Topbar são iguais em todas as rotas: não há mais exceção clara.
- A abertura dessas telas (`PageHero`) usa a faixa e o motivo do Dashboard.
- `.ds-bento`/`.courses-bento` continuam como escopo de composição, sem redefinir `--ds-*`.
- A cor do workspace selecionado (`--ws-accent`) segue nos destaques do conteúdo, fora do shell.

## Consequências

- As três paletas e os dois modos funcionam nessas telas sem blocos próprios de tema.
- Botões, campos, abas, tabelas e alertas seguem as primitivas de `globals.css`.
