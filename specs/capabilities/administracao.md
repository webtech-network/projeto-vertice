---
title: Administração (acesso e usuários)
status: implemented
domain: frontend
updated: 2026-12-09
---

# Administração

> Seção só para administradores: contas, e-mail do sistema e comunicados.

## Propósito

Gerir quem usa o Vértice sem acessar o banco. O administrador vê **contas**, nunca o conteúdo
que as pessoas guardam no app.

## Comportamento

- Item **Administração** na Sidebar, separado dos demais, só para `app_role = admin`. Abre
  `/admin` com as abas `#usuarios` (padrão), `#configuracoes` e `#mensagens`.
- Quem não é admin é redirecionado para `/`; `/api/admin/*` responde 401 (sem sessão) ou 403.
- **Primeiro admin**: `ADMIN_EMAIL`. Só promove quem tem identidade Google ou GitHub com esse
  e-mail verificado (login pelo Canvas não promove).
- **Usuários**: tabela (e-mail/nome, perfil, situação, criado em, último acesso, sessões), busca,
  filtro por situação, ordenação e total. Ações com confirmação: bloquear/desbloquear,
  tornar/remover administrador, encerrar sessões.
- Regras (no banco, dentro da transação): ninguém bloqueia ou rebaixa a si mesmo; sempre resta um
  admin ativo; a conta de `ADMIN_EMAIL` não é rebaixável.
- Conta bloqueada que tenta entrar vê "Este acesso está bloqueado. Fale com o administrador."

## Arquivos-chave

| Arquivo | Papel |
| --- | --- |
| `supabase/volumes/db/manual/19_administration.sql` | tabelas, RPCs, RLS restritiva |
| `src/lib/admin/guard.js` | `requireAdmin()`, promoção inicial, origem |
| `src/app/(dashboard)/admin/page.jsx` | página com abas |
| `src/app/api/admin/users/route.js` | lista e ações |

## Decisões

- [ADR-0030](../decisions/0030-administracao-contas-e-bloqueio.md)

## Invariantes e gotchas

- `app_role` (admin/user) não tem relação com os papéis do Canvas (`src/lib/roles/`).
- Datas em `dd/mm/aaaa hh:mm`, fuso `America/Sao_Paulo`.

## Dependências

- [admin-email.md](admin-email.md) · [admin-mensagens.md](admin-mensagens.md) ·
  [auth-and-session.md](../platform/auth-and-session.md) · [supabase-schema.md](../contracts/supabase-schema.md)
