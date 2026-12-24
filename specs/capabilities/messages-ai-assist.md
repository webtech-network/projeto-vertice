---
title: Mensagens — tarefas, atividades citadas, modelos, rascunhos e IA
status: implemented
domain: canvas
updated: 2026-12-17
---

# Mensagens — integração e assistência

> Complementa [messages.md](messages.md) e [messages-inbox-tools.md](messages-inbox-tools.md).

## Transformar em tarefa

- Botão **Criar tarefa** na conversa aberta: cria uma tarefa (Backlog) com o assunto como título,
  a descrição com remetente, a última mensagem e o link do Canvas, e `canvasReferences.courseId`
  quando o curso é conhecido: o da lista (aba/grupo do curso) ou o da própria conversa
  (`context_code` `course_<id>`, ou um único curso em `audience_contexts`; com vários, nenhum —
  `conversationCourseId`). Mostra o link para `/tarefas`. Nada vai ao Canvas.

## Atividade citada

- Com a conversa aberta e um curso conhecido, as atividades do curso (cache já usado em Atividades)
  cujo nome aparece no assunto ou na thread (sem acento/maiúsculas, nomes com 4+ letras) viram
  selos com o prazo e atalho para `/courses/<id>?tab=atividades`. Falha ao buscar = sem selos.

## Compose do aluno

- Seletor múltiplo (busca + chips) de professores e colegas, vindos de
  `GET /api/canvas/courses/[id]/recipients` (Canvas `/search/recipients`, `course_<id>_teachers` /
  `course_<id>_students`, já filtrado pelas permissões do usuário). O `POST …/messages` aceita
  `recipients: [ids]` e **valida cada id contra essa mesma lista no servidor** (nunca confia no
  cliente); cada destinatário recebe uma cópia individual. Guarda (`requireRole`, ação
  `sendMessages`, papéis do **curso**): com `recipients`, qualquer papel com a permissão envia; sem
  `recipients` (envio em massa), só `teacher`/`ta` do curso. O aluno não vê "Enviar aos alunos".

## Enviar para quem não entregou (professor)

- O compose do professor ganha **Para**: todos os alunos · **quem não entregou** uma atividade ·
  **nota abaixo de** um valor numa atividade. O servidor resolve a lista (`listSubmissions` da
  atividade × alunos ativos), nunca o cliente: sem entrega = `workflow_state` `unsubmitted` ou marcada
  `missing` pelo Canvas (zero automático a deixa `graded`), sempre sem `submitted_at`; nota abaixo = `score` numérico menor que o valor; dispensado (`excused`) nunca
  entra. Mesma guarda do envio em massa (validação do corpo só depois dela).
  Lista vazia → 400 "Nenhum aluno nessa situação".

## Modelos de resposta

- **Modelos** (salvos na conta em `message_preferences.templates`, até 30, nome ≤ 60, texto ≤ 4000):
  inserir no compose, no "Responder" e na mensagem a um aluno; **Salvar como modelo** e excluir.
- Variáveis: `{curso}` e, quando conhecidas, `{atividade}`/`{prazo}` (envio a quem não entregou)
  são trocadas no navegador; `{aluno}` (primeiro nome) é trocada no servidor, uma conversa por
  destinatário. No "Responder" (popup e janela da conversa), `{curso}` e `{aluno}` (conversa com uma
  pessoa só) são trocadas também ao enviar. Variável desconhecida fica como está.

## Rascunho salvo

- Compose, "Responder" e mensagem a um aluno guardam assunto e texto no navegador a cada
  digitação (`vertice:message-drafts`, chave por contexto, até 50, apagado no logout) e restauram
  ao reabrir; enviar com sucesso apaga o rascunho (também pela janela própria).

## IA (integrações configuradas; exige `useMessageAI`)

- **Resumir conversa**: `POST /api/ai/integrations/[id]/summarize-conversation` com as mensagens
  da thread aberta (até 40, 1500 caracteres cada) → resumo curto em pt-BR.
- **Classificar com IA** (botão da barra): `POST …/triage-messages` com até 40 conversas visíveis
  (id, assunto, última mensagem) → `duvida`|`pedido`|`problema`|`aviso`|`outro`. Resultado guardado
  no navegador por conversa + `last_message_at` (`vertice:message-triage`, apagado no logout);
  mensagem nova invalida. Mostrado como selo e usado pelo filtro **Tipo** e pelo selo de resposta.
- Os dois reaproveitam `improveMessage` do driver como "texto livre com prompt de sistema"
  ([ai-adapter-contract.md](../contracts/ai-adapter-contract.md)); nenhum driver muda.
