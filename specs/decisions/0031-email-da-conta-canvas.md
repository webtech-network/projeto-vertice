---
title: E-mail de contas criadas pelo login do Canvas
status: accepted
date: 2026-12-11
supersedes: []
superseded_by: []
---

# ADR-0031: E-mail de contas criadas pelo login do Canvas

## Contexto

O login consultava só `/users/self`, que em geral não traz e-mail; a conta nascia como
`canvas-<id>@<host>.vertice.invalid`, que não recebe comunicados. O e-mail do Canvas está em
`/users/self/profile`.

## Decisão

- O login lê `primary_email` de `/users/self/profile`.
- Ordem: conta vinculada ([ADR-0026](0026-login-canvas-pela-conta-vinculada.md)) → **conta própria
  do Canvas** → e-mail do Canvas → sintético.
- Conta própria: tem a integração com este ID do Canvas e o e-mail sintético ou
  `app_metadata.canvas_login_key` igual. Se ainda sintética, recebe o e-mail do Canvas quando livre.
- A pessoa pode trocar o e-mail no Perfil, sempre com posse comprovada: link enviado ao endereço
  ou identidade Google vinculada.

## Alternativas consideradas

- **Gravar o e-mail digitado sem confirmar**: o GoTrue une identidades por e-mail; quem digitasse o
  e-mail alheio receberia depois o login da outra pessoa na própria conta.
- **Confirmação pelo GoTrue**: está em autoconfirm e sem SMTP; a troca valeria na hora.

## Consequências

- O link usa o SMTP da Administração; sem ele, só a opção Google.
- "Usar e-mail do Google" exige `GOTRUE_SECURITY_MANUAL_LINKING_ENABLED=true`.
- E-mail que já pertence a outra conta é recusado; não há fusão de contas.
- Quem desconecta o Canvas de uma conta própria perde o reencontro pelo login do Canvas.
