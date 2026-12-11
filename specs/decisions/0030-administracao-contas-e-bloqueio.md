---
title: Administração — modelo de conta, bloqueio em camadas e envio no processo
status: accepted
date: 2026-12-09
supersedes: []
superseded_by: []
---

# ADR-0030: Administração, contas e bloqueio

## Contexto

A seção de Administração supõe tabela de usuários e sessões revogáveis. O Vértice usa Supabase
Auth: o JWT vale 1 h e o navegador fala direto com PostgREST/Realtime.

## Decisão

- `app_accounts` guarda papel e situação; **sem linha = usuário ativo**. Nada de trigger em `auth`.
- **Bloqueio em três camadas**, numa única função SQL transacional: `status`, `banned_until`
  (impede login e refresh) e `DELETE` em `auth.sessions` (o `getUser()` passa a falhar).
  Além disso, policy **restritiva** `account_is_active()` (não bloqueada e sessão existente) barra
  o JWT ainda válido no acesso direto ao banco.
- Verificado no GoTrue 2.189.0: sessão apagada → 403 `session_not_found`; só banir **não** derruba
  sessão aberta; login/refresh de banido → `user_banned`.
- Senha SMTP no **Vault**, não AES com chave em env: mesma convenção de tokens e chaves de IA.
- Fila de envio no próprio processo Node (container único), sem broker.

## Consequências

- Toda tabela de usuário nova precisa receber a policy restritiva.
- Várias instâncias do app exigiriam fila persistente e limite de taxa compartilhado.
- Uma assinatura Realtime já aberta pode durar até o JWT expirar (limite conhecido).

## Alternativas consideradas

- Só checar no proxy: não protege o acesso direto ao PostgREST.
- Trigger em `auth.users` para criar a conta: mais um ponto de falha no login.
