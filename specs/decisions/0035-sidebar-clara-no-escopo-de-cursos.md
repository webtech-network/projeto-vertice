---
title: Sidebar clara no tema claro dentro do escopo .courses-bento
status: superseded
date: 2026-12-17
supersedes: []
superseded_by: ["0038"]
---

# ADR-0035: Sidebar clara no escopo de Cursos e Mensagens

## Contexto

A regra "Sidebar sempre escura" existia porque o logo ficava na Sidebar, em traço
claro. O logo foi para o Topbar (versão clara e escura) e a Sidebar hoje só tem o
botão de recolher e os itens de navegação. O redesenho do Painel de Cursos
(`.courses-bento`, também usado em Mensagens) pede a Sidebar no mesmo tom da página.

## Decisão

- Em `/courses` e `/mensagens` (`.dashboard-shell:has(.courses-bento)`), a Sidebar é
  clara no tema claro e verde-escura no escuro; o item ativo usa a cor do workspace.
- Fora desse escopo vale a regra antiga: `--sidebar-bg`/`--sidebar-fg`, sempre escura.
- Nada com traço claro pode voltar à Sidebar enquanto ela puder ficar clara.

## Consequências

- O shell passa a mudar por rota nesse escopo (exceção ao design-system-bento).
- CLAUDE.md e design-system.md registram a exceção, para revisões não a "corrigirem".
