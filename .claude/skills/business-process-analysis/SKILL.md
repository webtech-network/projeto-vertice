---
name: business-process-analysis
description: Como mapear o processo de negócio atual e o desejado, encontrar
atores, decisões, gargalos e processos implícitos. Use ao entrevistar sobre
processo de negócio (tema 1 da entrevista) ou sempre que o usuário descrever
um fluxo de trabalho.
---

# Análise de processos de negócio

## Objetivo

Transformar a descrição informal do usuário em um processo estruturado em
passos, com atores e pontos de decisão explícitos, cobrindo tanto o processo
atual (como é hoje, mesmo que manual ou informal) quanto o desejado (como
deveria ser com o produto).

## Passos para mapear o processo atual

1. Peça para o usuário descrever o fluxo do início ao fim, em ordem
   cronológica, com um exemplo real recente.
2. Para cada passo, identifique:
   - Quem executa (ator).
   - O que entra (gatilho, informação, documento).
   - O que sai (resultado, decisão, artefato).
   - Quanto tempo leva, aproximadamente.
3. Para cada ponto em que alguém decide algo, marque como ponto de decisão
   explícito: "quem decide, com base em quê, quais são as opções."
4. Pergunte por exceções em cada passo ("e se isso não acontecer assim?").
5. Pergunte por gargalos: "qual parte desse processo mais atrasa ou mais
   gera retrabalho hoje?"
6. Pergunte por processos implícitos que o usuário não citou mas que o tipo
   de negócio normalmente exige (ex.: estorno, cancelamento, auditoria,
   conformidade, atendimento a reclamação). Se o usuário confirmar que
   existem, inclua; se não, registre como non-goal ou premissa.

## Passos para mapear o processo desejado

1. A partir do processo atual, pergunte o que deveria mudar e por quê (ligue
   cada mudança a um objetivo do produto, seção 4 do brief).
2. Repita a identificação de atores, decisões e exceções para o processo
   desejado.
3. Pergunte o que do processo atual deve se manter igual — nem tudo muda.
4. Confirme com o usuário que o processo desejado resolve o problema descrito
   no Overview (seção 2 do brief).

## Como identificar gargalos e retrabalho

- Pergunte onde o processo mais "trava" ou onde mais acontece retrabalho.
- Pergunte quantas vezes, em média, algo precisa ser refeito ou revisado.
- Se o usuário não souber quantificar, peça um exemplo do último caso em que
  isso aconteceu.

## Formato de saída (vai para working/notas.md)

```
### Processo: <nome>

#### Atual
1. [Ator] <passo> → <resultado>
2. [Ator] Decisão: <o quê> com base em <critério> → opções: <A> ou <B>
3. Exceção: <situação> → <o que acontece>

#### Desejado
1. ...

#### Gargalos identificados
- ...

#### Processos implícitos confirmados / recusados
- ...
```

Esse formato alimenta diretamente as seções 3 (Processo de negócio), 5
(Atores) e 6 (Casos de uso) do Product Brief.
