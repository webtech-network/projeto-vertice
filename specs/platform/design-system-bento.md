---
title: Bento em Cursos e Mensagens (composição das telas)
status: implemented
domain: ux
updated: 2026-12-22
---

# Bento em Cursos e Mensagens

> Composição das telas de Canvas Tools sobre os tokens globais de
> [design-system.md](design-system.md) ([ADR-0038](../decisions/0038-bento-global-em-cursos-e-mensagens.md)).

## Escopos (`src/app/design-system.css`)

- Aplicados por `courses/layout.jsx` e `mensagens/layout.jsx`: `/courses`, `/courses/[id]/**` e
  `/mensagens`. O arquivo não define cor, fonte nem estilo do shell.
- `.ds-bento`: `.page` deixa de ser card único; os blocos são cards sobre `--ds-page`.
- `.courses-bento`: `--cb-*` são apelidos locais dos `--ds-*`. `--page-gutter` é a margem lateral
  (48, 24 ou 16 px conforme a largura).
- `--ws-accent` é a cor do workspace selecionado, usada nos destaques do conteúdo. Sem workspace
  colorido, vale `--ds-action-bg`.

## Abertura

- `PageHero`: faixa `--ds-hero` de borda a borda, com rótulo mono, título serifado e área de ações.
  O motivo (`HeroMotif`) é o mesmo do Dashboard.

## Regras próprias

- Em tabelas, a ação de cada linha é secundária: há uma ação primária por contexto.
- Mensagens: cada grupo é um card; não lida = título em 600 + texto "Não lida" para leitor de tela.
- `prefers-reduced-motion` remove transições e animações no escopo.

## Invariantes

- Nunca usar hex nem redefinir `--ds-*` neste arquivo.
- Não estilizar `.sidebar` ou `.topbar` por rota.

## Dependências

- [design-system.md](design-system.md) · [messages.md](../capabilities/messages.md) ·
  [course-browser.md](../capabilities/course-browser.md)
