---
title: Design System Bento adotado por escopo de rota, a começar por Cursos e Mensagens
status: superseded
date: 2026-12-16
supersedes: []
superseded_by: ["0038"]
---

# ADR-0033: Bento por escopo de rota

## Contexto

O documento "Vértice — Design System" v0.1 define o **Bento verde** como direção oficial e o
**Clássico** (azul/laranja) como paleta opcional. Os tokens que o app usa hoje em
`globals.css` já são, valor por valor, a paleta Clássico. O trabalho está dividido em frentes:
Lourdes (Canvas Tools: Cursos e Mensagens) começa agora; Coreu (Dashboard, Tarefas) depois.
Trocar `:root` de uma vez mudaria todas as telas sem revisão das outras frentes.

## Decisão

- Os tokens Bento vivem em `src/app/design-system.css` como `--ds-*`, com as duas paletas e
  os dois modos (claro/escuro).
- A adoção é **por rota**: um layout de segmento envolve as páginas em `.ds-bento`, que
  remapeia os tokens legados para os `--ds-*` e aplica as regras de componente.
- Primeiras rotas: `/courses/**` e `/mensagens`. O shell (Sidebar/Topbar) fica fora.
- Paleta Clássico = `data-palette="classico"` em `<html>`; ainda sem controle na interface.

## Consequências

- Cada frente adota o Bento quando revisar suas telas, sem mexer no CSS das outras.
- Enquanto a adoção é parcial, o conteúdo de Cursos/Mensagens usa creme/petróleo e o shell
  segue a paleta atual. Quando todas as rotas estiverem no escopo, o remapeamento sobe para
  `:root` e `.ds-bento` deixa de ser necessário.
- Fontes novas (Libre Baskerville, Inter, IBM Plex Mono) carregam via `next/font` no layout raiz.
