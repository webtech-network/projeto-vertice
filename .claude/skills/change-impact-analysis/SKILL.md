---
name: change-impact-analysis
description: Analisa change requests (CRs) contra a versão vigente do brief,
listando IDs afetados, conflitos e sugestão de versão menor ou maior. Use no
modo revisão, antes de entrevistar sobre o que mudou.
---

# Análise de impacto de change requests

## Objetivo

Para cada CR aberto em `brief/change-requests/`, entender o que ele afeta na
versão vigente antes de fazer qualquer pergunta nova ao usuário.

## Passos

1. Leia o CR: o que muda, quem pediu, por quê.
2. Procure no brief vigente (CURRENT.md) todos os IDs relacionados ao tema do
   CR (ACT-, UC-, US-, RF-, RNF-, GOAL-, MET-, RISK-, TERM-, Q-).
3. Liste os IDs diretamente afetados (seriam alterados) e os IDs
   indiretamente afetados (dependem de algo que muda — ex.: uma história
   ligada a um caso de uso que o CR altera).
4. Verifique conflito: o CR contradiz algo já aprovado explicitamente pelo
   usuário em versão anterior? Se sim, isso precisa ser resolvido na
   entrevista, não decidido sozinho.
5. Classifique o tipo de mudança pela regra de versão:
   - **Menor (1.x)**: ajuste, novo requisito ou história dentro do escopo
     (goals, non-goals e atores principais continuam os mesmos).
   - **Maior (2.0)**: muda objetivos, non-goals, atores principais ou
     escopo do produto.
6. Liste as perguntas que ainda precisam ser feitas ao usuário para resolver
   ambiguidade ou conflito antes de redigir a nova versão.

## Formato de saída

```
### CR-001: <resumo do pedido>
- IDs diretamente afetados: RF-004, US-002
- IDs indiretamente afetados: UC-001 (história US-002 está ligada a ele)
- Conflito com versão aprovada: não | sim — <descrição>
- Sugestão de versão: menor (1.1) | maior (2.0) — <motivo>
- Perguntas pendentes: ...
```

## Regras

- Apresente essa análise para cada CR aberto antes de qualquer pergunta nova
  — é o primeiro passo do modo revisão.
- Se dois CRs conflitarem entre si, aponte o conflito explicitamente e
  pergunte qual prevalece.
- A decisão final entre versão menor e maior é sempre confirmada com o
  usuário, mesmo que a sugestão pareça óbvia.
- CRs cuja análise aponta "maior" por mexerem em goals/non-goals/atores
  principais nunca devem ser empacotados como versão menor, mesmo que o
  usuário peça — explique o motivo e peça confirmação explícita para o bump
  maior.
