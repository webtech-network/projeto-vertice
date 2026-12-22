---
title: Iago (webtech-flow) como analista de requisitos para o backlog
status: accepted
date: 2026-12-01
supersedes: []
superseded_by: []
---

# ADR-0027: Iago como analista de requisitos para o backlog

## Contexto

O Vértice precisa de um backlog estruturado. O repositório `webtech-network/webtech-flow`
define o **Iago**, agente que entrevista o usuário e gera um Product Brief versionado (16
seções, IDs estáveis, MoSCoW, gate de qualidade). Ele não faz parte do app nem do fluxo de
specs técnicas.

## Decisão

- Trazer o Iago **sem alterações de comportamento** (agente, 7 skills e 4 comandos de barra
  em `.claude/`), com uma única seção extra no agente ("Contexto do Vértice").
- Projeto em `projects/vertice/` (mesma convenção do webtech-flow, para os comandos
  funcionarem iguais). O brief é a **fonte do backlog**; o backlog em si é uma etapa
  seguinte, derivada das user stories/RF priorizados.
- O Iago **não** entra em `specs/agents/` nem no orquestrador: é papel de produto, não de
  implementação. Ele lê `specs/index.md` só para conhecer o estado atual e nunca edita
  `specs/` ou `src/`.
- Versão do upstream: branch `develop` de 2026-12-01 (persona simples; a CLI `iago` da
  v0.1 ainda é só plano lá).

## Consequências

- Atualizações do upstream precisam ser copiadas manualmente.
- Specs do produto continuam sendo spec-first; o brief alimenta decisões, não as substitui.
