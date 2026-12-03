---
name: metrics-and-risks
description: Como transformar objetivos em métricas mensuráveis e levantar
riscos com probabilidade, impacto e mitigação. Use ao entrevistar sobre
métricas de sucesso ou riscos, e sempre que um goal (seção 4) não tiver
métrica associada (seção 11).
---

# Métricas e riscos

## De objetivo para métrica

Todo goal (GOAL-NNN) precisa de ao menos uma métrica (MET-NNN) ligada a ele.
Para transformar um objetivo em métrica, levante quatro coisas:

1. **Indicador**: o que será medido, em uma unidade clara (tempo, taxa,
   contagem, percentual).
2. **Linha de base**: o valor atual, mesmo que seja uma estimativa do
   usuário ("hoje não medimos, mas acho que é uns 20 minutos").
3. **Meta**: o valor desejado após o produto.
4. **Prazo**: até quando a meta deve ser atingida.

Perguntas úteis:
- "Como vocês vão saber se isso deu certo?"
- "Hoje, mesmo que informalmente, dá pra estimar esse número?"
- "Em quanto tempo esperam ver essa melhora?"

Se o usuário não souber estimar a linha de base, registre como premissa
("linha de base não medida hoje, assumindo X como estimativa inicial") em
vez de inventar um número preciso sem base.

- Bom: "MET-001 (GOAL-001): tempo médio de conferência de estoque por
  pedido — hoje ~20min — meta 5min — em 3 meses após lançamento."
- Ruim: "MET-001: sistema mais rápido." (sem indicador nem linha de base)

## Como levantar riscos

Pergunte, para cada parte sensível do processo ou requisito:
- "O que poderia dar errado aqui?"
- "Isso depende de algo fora do nosso controle (fornecedor, integração,
  regulação)?"
- "Já aconteceu algo parecido antes? O que vocês fizeram?"

Para cada risco levantado, registre:
1. **Descrição**: o que pode acontecer.
2. **Probabilidade**: baixa, média ou alta (com base em frequência histórica
   ou julgamento do usuário).
3. **Impacto**: baixo, médio ou alto, em termos de negócio (não técnico).
4. **Mitigação**: ação concreta para reduzir probabilidade ou impacto —
   nunca deixe "mitigação: monitorar" sem dizer o quê ou como.

- Bom: "RISK-002: fornecedor de pagamento indisponível no horário de pico —
  probabilidade média, impacto alto — mitigação: ter um segundo provedor de
  fallback configurado."
- Ruim: "RISK-002: pode dar erro." (sem probabilidade, impacto ou mitigação)

## Formato de saída

```
### Métricas
- MET-001 (GOAL-001): indicador — linha de base — meta — prazo.

### Riscos
- RISK-001: descrição — probabilidade: média — impacto: alto — mitigação: ...
```
