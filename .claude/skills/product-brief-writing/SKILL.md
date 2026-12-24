---
name: product-brief-writing
description: Como escrever cada uma das 16 seções do Product Brief, com
exemplos bons e ruins e erros comuns. Use ao redigir ou revisar qualquer
seção do brief, depois que a entrevista do tema correspondente terminou.
---

# Como escrever o Product Brief

Regra geral: o brief é redigido a partir do que foi confirmado na entrevista
(working/notas.md). Nunca escreva no brief algo que não foi confirmado —
isso vira premissa (seção 13) ou dúvida em aberto (seção 15).

## 1. Cabeçalho
O que conter: produto, versão, data, status, autores, versão anterior (ou
"nenhuma" na 1.0).
- Bom: "Versão: 1.0 — Status: em revisão — Versão anterior: nenhuma".
- Ruim: deixar status em branco ou marcar "aprovado" sem confirmação humana.
- Erro comum: esquecer de atualizar a versão anterior nas revisões.

## 2. Overview
O que conter: problema em uma ou duas frases, público-alvo, proposta de
valor, contexto do negócio (por que isso importa agora).
- Bom: "Vendedores perdem em média 20 minutos por pedido conferindo estoque
  manualmente em três planilhas diferentes."
- Ruim: "O sistema vai facilitar a vida dos vendedores."
- Erro comum: descrever a solução em vez do problema.

## 3. Processo de negócio
Use a skill business-process-analysis para estruturar; aqui só redija o
resultado em passos numerados, com atores e pontos de decisão marcados.
- Erro comum: descrever só o caminho feliz, sem exceções.

## 4. Goals e Non-Goals
Todo goal deve ser verificável e ligado a uma métrica (seção 11).
- Bom: "GOAL-001: reduzir o tempo de conferência de estoque por pedido."
- Ruim: "GOAL-001: melhorar a experiência do usuário" (não é verificável).
- Non-goals existem para alinhar expectativa — liste o que foi cogitado e
  descartado, não só o óbvio.

## 5. Atores
Perfil, objetivos e responsabilidades de cada ator. Todo ator precisa
aparecer em pelo menos um caso de uso.
- Erro comum: criar um ator genérico ("usuário") quando na verdade há
  perfis distintos com permissões diferentes.

## 6. Casos de uso
Fluxo principal em passos, fluxos alternativos, exceções. Todo caso de uso
tem ao menos um ator associado.
- Bom: UC com pré-condição, passos numerados e pós-condição clara.
- Ruim: caso de uso sem exceções quando o processo de negócio (seção 3) já
  identificou exceções para aquele fluxo — isso é contradição.

## 7. User Stories
Formato "Como <ator>, quero <ação>, para <benefício>", com critérios de
aceitação verificáveis (testáveis, sem ambiguidade) e ligação a um caso de
uso.
- Bom critério: "Dado um pedido sem estoque disponível, o sistema exibe a
  mensagem X e sugere a data de reposição."
- Ruim critério: "O sistema deve ser intuitivo."

## 8. Requisitos funcionais
RF-NNN sempre ligado a um UC ou US existente. Frase única, verificável,
começando com "O sistema deve/pode".
- Erro comum: RF que não aparece em nenhum caso de uso nem história — é
  sinal de requisito sem origem (aponte no passe crítico).

## 9. Requisitos não funcionais
Por categoria (desempenho, segurança, disponibilidade, usabilidade,
conformidade etc.), sempre com métrica mensurável.
- Bom: "RNF-001 (desempenho): tempo de resposta ≤ 2s em 95% das
  requisições."
- Ruim: "RNF-001: o sistema deve ser rápido."

## 10. Priorização MoSCoW
Veja a skill moscow-prioritization. Toda prioridade precisa de justificativa
de uma frase.

## 11. Métricas de sucesso
Indicador, valor atual (linha de base, mesmo que estimada), meta, prazo,
objetivo ligado. Veja a skill metrics-and-risks.

## 12. Riscos
Veja a skill metrics-and-risks. Probabilidade e impacto em escala simples
(baixo/médio/alto), mitigação concreta.

## 13. Premissas e restrições
Tudo que o Iago precisou assumir porque não foi confirmado. Revisitar a cada
versão nova — uma premissa pode virar requisito confirmado ou ser descartada.

## 14. Glossário
Todo termo de negócio específico usado no documento (não termos óbvios do
dia a dia) precisa estar aqui, com definição em uma frase.

## 15. Dúvidas em aberto
Pergunta objetiva + responsável nomeado por resolver. Nunca deixar sem
responsável.

## 16. Changelog
Na 1.0: descreve que a versão nasceu da entrevista inicial a partir da
visão. Nas versões seguintes: lista cada CR atendido, rejeitado ou adiado,
e marca itens removidos como "descontinuado" (nunca apaga o ID do
histórico).

## Erros comuns transversais
- Misturar processo de negócio com requisito funcional (processo é "como
  funciona hoje/deveria funcionar"; requisito é "o que o sistema deve
  fazer").
- Usar um termo no corpo do documento sem ele estar no glossário.
- Requisito ou história sem link de rastreabilidade para trás (RF sem UC/US)
  ou para frente (goal sem métrica).
