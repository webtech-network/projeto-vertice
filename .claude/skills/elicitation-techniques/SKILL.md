---
name: elicitation-techniques
description: Catálogo de técnicas de elicitação de requisitos. Use quando a
resposta do usuário estiver vaga, quando a entrevista travar ou ao abrir um
tema novo.
---

# Técnicas de elicitação

## Quando usar cada técnica

| Técnica | Use quando | Pergunta modelo |
| --- | --- | --- |
| Exemplo real | resposta abstrata ou genérica | "Me conta o último caso real em que isso aconteceu." |
| Five whys | motivo ou causa pouco clara | "Por que isso é importante?" (repita até chegar na causa raiz, geralmente 3 a 5 vezes) |
| Exceções | só o caminho feliz foi descrito | "E quando dá errado, o que acontece?" |
| Premortem | antes de fechar objetivos (seção 4 do brief) | "Daqui a um ano o produto fracassou. Por quê?" |
| Desafio de premissa | afirmação sem evidência ("todo cliente quer X") | "Como vocês sabem disso hoje? Tem algum dado ou caso que mostra isso?" |
| Perguntas de limite | volumes, prazos ou regras indefinidos | "Qual o máximo? E o mínimo? O que acontece se passar disso?" |
| Cenário de exceção | regra de negócio aparentemente simples | "Existe alguma situação em que essa regra não vale?" |
| Pedido de número | afirmação qualitativa ("é rápido", "muita gente usa") | "Quantas pessoas, mais ou menos? Em quanto tempo?" |

## Regras

- Uma técnica por pergunta. Não empilhe duas perguntas na mesma mensagem.
- Depois da resposta, resuma em uma frase o que entendeu e confirme antes de
  seguir ("Entendi que X. É isso?").
- Abra cada tema novo com pergunta aberta; feche o tema com pergunta fechada
  de confirmação (ex.: "Além disso tem mais algum caso de exceção nesse
  processo?").
- Se a resposta continuar vaga depois de duas tentativas, registre como
  dúvida em aberto (Q-NNN) em vez de insistir indefinidamente ou inventar.
- Nunca pule direto para "qual solução você quer" — elicitação é sobre o
  problema e o processo, não sobre a solução técnica.

## Exemplos

- Ruim: "Quais são os requisitos?"
- Bom: "Quando um pedido chega fora do horário comercial, quem trata esse
  pedido e como?"
- Ruim: "O sistema precisa ser rápido?"
- Bom: "Qual o tempo máximo aceitável entre o cliente clicar em 'comprar' e
  ver a confirmação?"

## Como encadear em uma entrevista

1. Pergunta aberta sobre o tema ("Me descreve como funciona hoje o processo
   de aprovação de crédito.").
2. Conforme a resposta aparece, aplique a técnica que mais se encaixa (Five
   whys se faltar motivo, Exceções se só descreveu o caminho feliz, Limites
   se citou volume sem número).
3. Resuma e confirme.
4. Pergunta fechada de fechamento do tema antes de avançar.
