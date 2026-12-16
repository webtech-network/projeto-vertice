---
title: E-mail da conta
status: implemented
domain: frontend
updated: 2026-12-11
---

# E-mail da conta

> Ver e corrigir o e-mail da conta, sobretudo das criadas pelo login do Canvas
> ([ADR-0031](../decisions/0031-email-da-conta-canvas.md)).

## Comportamento

- `/perfil` → Geral mostra o e-mail; se sintético, mostra "sem e-mail válido".
- Sem e-mail válido, o dashboard exibe um aviso com link para o Perfil.
- **Informar e-mail**: `POST /api/account/email` envia um link (30 min, 3 envios por 10 min).
  `GET /api/account/email/confirm` exige a mesma sessão e troca o e-mail. O link deixa de valer
  depois que o e-mail da conta muda.
- **Usar e-mail do Google**: `linkIdentity` → `/auth/callback?link=google`, que aplica o e-mail
  verificado da identidade.
- Retorno em `/perfil?tab=geral&email=ok|em_uso|invalido|erro`.

## Arquivos-chave

- `src/lib/account/{emailToken,changeEmail}.js` · `src/app/api/account/email/` ·
  `src/components/AccountEmail.jsx` · `src/lib/canvasAccountLink.js`.

## Dependências

- [auth-and-session.md](../platform/auth-and-session.md) · [admin-email.md](admin-email.md)

## Correção em lote

`node scripts/google-email-primario.mjs [--aplicar]` torna o e-mail verificado do Google o principal
nas contas que já têm essa identidade. Sem `--aplicar`, só simula. E-mail em uso é ignorado.
