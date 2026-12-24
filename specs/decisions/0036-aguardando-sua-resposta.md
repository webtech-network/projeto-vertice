---
title: Regra do selo "Aguardando sua resposta"
status: accepted
date: 2026-12-17
supersedes: []
superseded_by: []
---

# ADR-0036 — Regra do selo "Aguardando sua resposta"

- **Status**: aceito · **Data**: 2026-12-17

## Contexto

Queremos marcar conversas que provavelmente pedem resposta. Um aviso do professor à turma não
pede. Mas o envio em massa do Canvas (e do Vértice) usa `group_conversation:false`: cada aluno
recebe uma conversa só "eu e o professor", idêntica a uma mensagem pessoal, e a API não diz que
foi um envio em massa.

## Decisão

Selo quando a última mensagem não é sua, a conversa está na caixa de entrada, tem de 1 a 5
outras pessoas **e** há sinal de expectativa: você já escreveu nela ou a última mensagem tem "?".
A triagem por IA, quando feita, prevalece no sinal (`aviso` tira; `duvida`/`pedido`/`problema` dão).
O usuário pode dispensar ("Não precisa responder") até chegar mensagem nova.

## Consequências

- Avisos em massa sem pergunta não ganham selo; perguntas pessoais ganham.
- Falsos positivos (aviso com "?") e negativos (pedido sem "?") são corrigidos pela dispensa ou
  pela triagem. O limite de 5 e o "?" ficam em `messageInsights.js`, fáceis de ajustar.
