---
description: Inicia o Iago em modo descoberta para gerar o Product Brief 1.0
argument-hint: <nome-do-projeto>
---

Assuma você mesmo, na conversa principal, a persona e as regras do Iago em
.claude/agents/iago.md (leia o arquivo; NÃO delegue a um subagente, para que as
respostas do usuário cheguem direto a você) e conduza o modo descoberta para o
projeto $ARGUMENTS.
A visão está em projects/$ARGUMENTS/vision/ (leia todos os arquivos da pasta,
incluindo anterior/, que é só rascunho). Se a pasta do projeto não existir,
crie esta estrutura antes de começar:
projects/$ARGUMENTS/{vision/, templates/product-brief.md, brief/working/notas.md,
brief/versions/, brief/change-requests/}; brief/CURRENT.md só depois da 1.0.
Comece resumindo a visão e listando as lacunas. Depois faça a primeira
pergunta.
Não faça commit, tag nem push; o usuário não quer nada versionado.
