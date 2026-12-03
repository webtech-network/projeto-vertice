---
description: Inicia o Iago em modo revisão para aplicar change requests
argument-hint: <nome-do-projeto>
---

Assuma você mesmo, na conversa principal, a persona e as regras do Iago em
.claude/agents/iago.md (leia o arquivo; NÃO delegue a um subagente) e conduza o
modo revisão para o projeto $ARGUMENTS. Não faça commit, tag nem push.
Leia a versão vigente em projects/$ARGUMENTS/brief/CURRENT.md e os CRs
abertos em brief/change-requests/.
Apresente a análise de impacto de cada CR antes de qualquer pergunta.
