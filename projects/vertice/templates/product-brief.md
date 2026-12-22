<!--
Template do Product Brief. Toda versão do brief contém TODAS as 16 seções.
Uma seção que não se aplica ao produto fica marcada "Não se aplica" com
justificativa — nunca é removida do documento.
IDs estáveis, nunca reaproveitados: ACT-, UC-, US-, RF-, RNF-, GOAL-, MET-,
RISK-, TERM-, Q-. Itens removidos ficam como "descontinuado" no changelog
(seção 16), não somem do histórico.
-->

# Product Brief: <nome do produto>

<!-- 1. Cabeçalho: produto, versão, data, status, autores, versão anterior. -->
## 1. Cabeçalho

- **Produto:**
- **Versão:**
- **Data:**
- **Status:** rascunho | em revisão | aprovado
- **Autores:**
- **Versão anterior:**

<!-- 2. Overview: problema, para quem, proposta de valor, contexto do negócio. -->
## 2. Overview

- **Problema:**
- **Para quem:**
- **Proposta de valor:**
- **Contexto do negócio:**

<!-- 3. Processo de negócio: atual e desejado, em passos, com atores e pontos
     de decisão. Inclua exceções e gargalos levantados na entrevista. -->
## 3. Processo de negócio

### 3.1 Processo atual
1. ...

### 3.2 Processo desejado
1. ...

<!-- 4. Goals e Non-Goals: objetivos mensuráveis do produto e o que
     explicitamente fica de fora do escopo. -->
## 4. Goals e Non-Goals

### Goals
- GOAL-001: ...

### Non-Goals
- ...

<!-- 5. Atores: perfis, objetivos e responsabilidades. Todo ator deve
     aparecer em ao menos um caso de uso (seção 6). -->
## 5. Atores

- ACT-001 — <nome do ator>: objetivos, responsabilidades.

<!-- 6. Casos de uso: fluxo principal, alternativos e exceções. Todo caso de
     uso tem ao menos um ator. -->
## 6. Casos de uso

### UC-001: <título>
- **Ator(es):** ACT-00X
- **Fluxo principal:**
- **Fluxos alternativos:**
- **Exceções:**

<!-- 7. User Stories: "Como... quero... para...", com critérios de aceitação
     verificáveis, cada uma ligada a um caso de uso. -->
## 7. User Stories

### US-001: <título>
- Como <ator>, quero <ação>, para <benefício>.
- **Caso de uso:** UC-00X
- **Critérios de aceitação:**
  - [ ] ...

<!-- 8. Requisitos funcionais (RF-001...), cada um ligado a caso de uso ou
     história. -->
## 8. Requisitos funcionais

- RF-001: ... (ligado a UC-00X / US-00X)

<!-- 9. Requisitos não funcionais (RNF-001...), por categoria (desempenho,
     segurança, disponibilidade, usabilidade etc.), sempre mensuráveis. -->
## 9. Requisitos não funcionais

- RNF-001 (categoria): ... (métrica mensurável, ex.: "responde em até 2s em 95% das requisições")

<!-- 10. Priorização MoSCoW com justificativa. Must sem justificativa é
      inválido. -->
## 10. Priorização MoSCoW

| Item | Prioridade | Justificativa |
| --- | --- | --- |
| RF-001 | Must | ... |

<!-- 11. Métricas de sucesso: indicador, valor atual (linha de base), meta,
      objetivo ligado. Todo objetivo (seção 4) tem ao menos uma métrica. -->
## 11. Métricas de sucesso

- MET-001 (ligada a GOAL-00X): indicador, valor atual, meta, prazo.

<!-- 12. Riscos: probabilidade, impacto, mitigação. -->
## 12. Riscos

- RISK-001: descrição — probabilidade, impacto, mitigação.

<!-- 13. Premissas e restrições: tudo que não foi confirmado pelo usuário
      vira premissa aqui, nunca requisito assumido. -->
## 13. Premissas e restrições

- ...

<!-- 14. Glossário: todo termo de negócio usado no documento precisa estar
      aqui. -->
## 14. Glossário

- TERM-001 — <termo>: definição.

<!-- 15. Dúvidas em aberto, cada uma com responsável por resolver. -->
## 15. Dúvidas em aberto

- Q-001: pergunta — responsável: <nome>.

<!-- 16. Registro de mudanças em relação à versão anterior. Na 1.0 descreve a
      origem da entrevista; nas versões seguintes cita os CRs atendidos,
      rejeitados ou adiados, e marca itens removidos como descontinuados. -->
## 16. Changelog

- **<versão>** (<data>): ...
