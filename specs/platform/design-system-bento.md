---
title: Design System Bento (tokens v0.1, Cursos e Mensagens)
status: implemented
domain: ux
updated: 2026-12-16
---

# Design System Bento

> Linguagem visual **Bento verde** do documento "Vértice — Design System" v0.1, adotada
> primeiro nos módulos da frente Lourdes (Canvas Tools: Cursos e Mensagens). Os demais
> módulos continuam com os tokens legados de [design-system.md](design-system.md), que já
> equivalem à paleta **Clássico** ([ADR-0033](../decisions/0033-bento-por-escopo-de-rota.md)).

## Tokens (`src/app/design-system.css`)

Três níveis: primitivo (hex) → semântico (`--ds-*`) → componente (regras do escopo).
Só os semânticos são lidos fora deste arquivo.

- Superfície: `--ds-page` (`#F7F5ED`), `--ds-surface`, `--ds-surface-support` (`#E8EEE2`),
  `--ds-divider`, `--ds-nav` (`#10282B`).
- Texto: `--ds-text` (`#132E32`), `--ds-text-soft` (`#475B56`). No claro, divisórias, fundos de apoio e bordas de campo são mais escuros que no documento original, para contraste sobre o creme.
- Ação: `--ds-action-bg/-fg/-hover/-pressed` (lima `#D4EE87`, texto petróleo),
  `--ds-secondary`/`--ds-secondary-border`, `--ds-danger*`, `--ds-link*`, `--ds-focus`
  (`#557958`), `--ds-selected-fg/-bg`, `--ds-disabled-fg/-bg`.
- Estado (texto sobre fundo): `info`, `success`, `warning`, `error`, `pending`.
- Forma: `--ds-radius` 5px; escala `--ds-space-1…8` = 4/8/12/16/24/32/40/48; alvo 44px.
- Tipo: `--ds-font-serif` Libre Baskerville 400 (títulos; itálico p/ destaque),
  `--ds-font-sans` Inter 400/500/600 (interface), `--ds-font-mono` IBM Plex Mono 500
  (datas, contexto, rótulos curtos em caixa alta).

Paletas: Bento verde é o padrão; `data-palette="classico"` em `<html>` troca os mesmos
tokens por azul/laranja. Claro/escuro seguem o `data-theme` existente (3 estados); os
pares escuros de estado e ação vêm do documento (seção 2.2).

## Escopo `.ds-bento`

- Aplicado pelos layouts de rota `courses/layout.jsx` e `mensagens/layout.jsx` — cobre
  `/courses`, `/courses/[id]/**` e `/mensagens`.
- Dentro do escopo, os tokens legados (`--paper`, `--ink`, `--line`, `--accent`,
  `--brand*`, `--ok`/`--err`/`--warn`, `--radius`) são remapeados para os `--ds-*`; as
  primitivas existentes passam a falar Bento sem mudar o JSX.
- Overrides de componente no escopo: `.page` (card 5px), títulos serifados, `.btn-primary`
  (lima, uma por contexto), `.btn-secondary`, `.segmented`/`.tab-folder` (selecionado =
  `--ds-selected-*`), `.data-table` (cabeçalho mono), `.alert-*`, `.badge`, campos.
- `PageHero` (`src/components/PageHero.jsx`): faixa petróleo com rótulo mono
  (`CANVAS TOOLS / CURSOS`), título serifado e área para ações/InfoHint. Losangos
  decorativos ficam à direita, só na área sem texto.
- Mensagens: grupos por curso viram cards Bento; não lida = título em 600 + texto
  "Não lida" para leitores de tela.

## Acessibilidade

- Foco: anel externo 2px com afastamento 2px (`--ds-focus`; sobre petróleo, `--ds-focus-on-dark`).
- Contrastes do documento: petróleo/creme 13,14:1, secundário/creme 5,45:1, petróleo/lima 11,18:1.
- `prefers-reduced-motion` remove transições no escopo.

## Invariantes e gotchas

- A Sidebar continua sempre escura e **fora** do escopo `.ds-bento`; só o escopo `.courses-bento`
  (`/courses`, `/mensagens`) a deixa clara no tema claro (ADR-0035).
- Nunca usar hex dentro de componentes do escopo: só `--ds-*` ou o token legado remapeado.
- Ao levar o Bento a outro módulo, envolver a rota com `.ds-bento` em vez de copiar regras.

## Dependências

- [design-system.md](design-system.md) · [messages.md](../capabilities/messages.md) ·
  [course-browser.md](../capabilities/course-browser.md) · [ADR-0033](../decisions/0033-bento-por-escopo-de-rota.md)
