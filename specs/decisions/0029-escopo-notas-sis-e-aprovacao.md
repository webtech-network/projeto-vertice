---
title: Escopo da consolidação de notas (SIS) e regra de aprovação
status: accepted
date: 2026-12-09
supersedes: []
superseded_by: []
---

# ADR-0029: Escopo da consolidação de notas (SIS) e regra de aprovação

## Contexto

O protótipo de consolidação (curso DIW) somava "100 pontos" só das atividades **marcadas para
sincronização com o SIS**, excluindo quizzes de treino, exercícios não publicados e reavaliação,
e usava 60 pontos como corte. Em outros cursos nada está marcado para o SIS, ou o total não é 100.

## Decisão

- Escopo: publicadas, com pontos, fora da nota final omitida. Se **alguma** tiver `post_to_sis`,
  vale **só** o conjunto marcado; senão, todas. A rota devolve `scope` e a UI exibe a regra.
- Aprovação = **60 % do total de pontos do escopo** (equivale a 60/100 no caso DIW), constante
  `APROV_PCT`. Não é configurável por enquanto.
- Pontos somados, não os pesos de grupo do Canvas (o protótipo fazia assim e o professor confere
  contra o SIS por pontos).
  **Refinado pela [ADR-0032](0032-pesos-e-descartes-nas-notas.md)**: cursos com pesos de grupo ou
  regras de descarte passam a usar o cálculo do Canvas.
- O aluno só recebe as próprias notas: estatísticas de turma existem apenas na visão do professor.

## Consequências

Cursos com pesos de grupo no Canvas podem ver totais diferentes da nota final do Canvas; a UI
deixa claro que é consolidação por pontos. Quem precisar de outro corte exigirá novo ADR.
