---
name: moscow-prioritization
description: Critérios e perguntas para priorizar itens do brief com MoSCoW
(Must, Should, Could, Won't). Use ao entrevistar sobre priorização, depois
que requisitos, histórias e casos de uso já foram levantados.
---

# Priorização MoSCoW

## Definições

- **Must**: sem isso o produto não resolve o problema descrito no Overview.
  Falha de lançamento se faltar.
- **Should**: importante, agrega valor real, mas o produto ainda funciona
  (de forma degradada) sem isso na primeira entrega.
- **Could**: desejável, impacto pequeno se ficar de fora; costuma depender de
  tempo/orçamento sobrando.
- **Won't** (desta vez): foi considerado e conscientemente adiado ou
  descartado para esta versão — diferente de non-goal, que é escopo que
  nunca entra.

## Perguntas para decidir

- "Se esse item não existir no lançamento, o produto ainda resolve o
  problema principal?" (Não → Must)
- "O que acontece de concreto se isso ficar de fora da primeira versão?"
- "Isso é bloqueador para algum outro item já classificado como Must?"
- "Quantos usuários ou casos seriam afetados pela ausência disso?"

## Regra

**Must sem justificativa é inválido.** Toda linha da tabela de priorização
(seção 10 do brief) precisa de uma frase explicando por que aquele item tem
aquela prioridade — especialmente para Must, já que é fácil inflar essa
categoria.

Sinal de alerta: se mais da metade dos itens virou Must, volte e desafie o
usuário com a pergunta de impacto concreto acima — "tudo é prioritário" quase
sempre significa que a priorização não foi feita de verdade.

## Formato de saída

```
| Item | Prioridade | Justificativa |
| RF-003 | Must | Sem isso o pedido não pode ser confirmado, que é o fluxo principal do produto. |
| RF-007 | Could | Melhora a experiência mas o usuário pode fazer manualmente sem perda de função. |
```
