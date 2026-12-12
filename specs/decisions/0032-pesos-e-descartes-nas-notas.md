---
title: Pesos de grupo e regras de descarte na consolidação de notas
status: accepted
date: 2026-12-12
supersedes: []
superseded_by: []
---

# ADR-0032: Pesos de grupo e regras de descarte na consolidação de notas

## Contexto

No Canvas, cada grupo de tarefas pode ter **peso** (`group_weight`, válido quando o curso usa
`apply_assignment_group_weights`) e **regras de descarte** (`rules`: `drop_lowest`, `drop_highest`
e `never_drop`, ids de tarefas protegidas). A [ADR-0029](0029-escopo-notas-sis-e-aprovacao.md)
somava pontos e ignorava os dois, então a nota do Vértice divergia da nota final do Canvas em
cursos que usam pesos ou "descartar a menor nota".

## Decisão

- **Fonte dos dados**: `GET /courses/:id/assignment_groups` (`group_weight`, `rules`) e
  `GET /courses/:id` (`apply_assignment_group_weights`). Regras são normalizadas (`dropLowest`,
  `dropHighest`, `neverDrop`); ausente/inválido = sem regra.
- **Dois modos** (`payload.grading.mode`):
  - `points` — nenhum peso efetivo e nenhuma regra nos grupos do escopo: comportamento da ADR-0029
    (soma de pontos, corte de 60 % do total).
  - `canvas` — há peso efetivo (curso com pesos **e** soma dos pesos > 0 nos grupos do escopo) **ou**
    alguma regra: a nota segue o cálculo do Canvas na escala **0–100**, e o corte de aprovação é
    **60 pontos** dessa escala (`APROV_PCT` de 100).
- **Cálculo** (porte de `lib/grade_calculator.rb` do Canvas), por aluno:
  1. Por grupo, entram as tarefas do escopo; **dispensadas saem** do grupo (não contam no possível);
     sem nota conta **zero** (equivale à "nota final" do Canvas).
  2. **Descarte** (`dropAssignments`): `never_drop` fica sempre; entre as demais, primeiro mantém as
     `n − drop_lowest` de **melhor** aproveitamento e, dessas, descarta as `drop_highest` de maior
     (limites do Canvas: `drop_lowest ≤ n − 1`; `drop_highest = 0` se `lowest + highest ≥ n`).
     Aproveitamento = razão ponderada (nota ÷ pontos) que **maximiza** a nota do grupo (Dinkelbach);
     empates resolvidos pelo id da tarefa. O **possível do grupo encolhe** com os descartes.
  3. **Sem pesos**: nota = Σ pontos mantidos ÷ Σ possível mantido × 100.
     **Com pesos**: nota = Σ (nota ÷ possível do grupo) × peso; grupos com possível 0 saem da conta e
     do total de pesos; se Σ pesos < 100 a nota é reescalada para 100; se > 100 não há reescala.
- **Total, máximo e pendentes** no modo `canvas`: `total` = nota com tarefas pendentes em zero (é a
  "nota final" do Canvas); `max` = o mesmo cálculo com as pendentes valendo o máximo (o descarte é
  reavaliado); `releasedMax` = nota de um aluno perfeito nas tarefas lançadas; `totalMax` = nota de um
  aluno perfeito em tudo (100 com pesos até 100). A contribuição de cada grupo é seu peso efetivo
  (pontos da escala 0–100); a distribuição passa a mostrar **pesos**.
- **Escopo SIS** (ADR-0029) continua: pesos e regras valem só sobre as tarefas do escopo.
- **Conferência**: a rota devolve `canvasFinal` (`enrollments[].grades.final_score`) por aluno; a
  tela compara com `total` quando `scope = all` e avisa divergências > 0,5 ponto.

## Consequências

- Cursos com pesos/descartes passam a bater com a nota final do Canvas; a escala é a do Canvas
  (0–100) e não mais "pontos somados".
- O Canvas resolve o descarte por bisecção numérica; usamos o ótimo exato. Em empates exatos ou
  quase empates com pontuações diferentes a tarefa descartada pode divergir.
- Notas não postadas/mudas, tarefas invisíveis ao aluno e `scope = sis` fazem a conferência
  divergir de propósito. Regras que citam tarefas fora do escopo só atuam sobre as do escopo.
- Validado contra o código público do Canvas e testes com dados fictícios; **ainda não** conferido
  contra um curso real (a conferência `canvasFinal` serve para isso).
