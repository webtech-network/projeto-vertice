---
title: Schema do Supabase — ui_preferences, Vault e RPCs
status: implemented
domain: data
updated: 2026-12-17
---

# Schema do Supabase — `ui_preferences`, Vault e RPCs

> Separado de [supabase-schema.md](supabase-schema.md) (limite de tamanho das specs).

## Colunas de `ui_preferences` (PK `user_id`, sem Realtime)

- `active_workspace_id` (primário, compat) + `active_workspace_ids uuid[]` (multi-seleção,
  [ADR-0021](../decisions/0021-selecao-multipla-de-workspaces.md)).
- `active_view_mode` (`teacher`|`ta`|`student`|`designer`|`observer`; migrações `15_…` e `12_…`).
- `active_role_by_course jsonb` (`12_granular_roles.sql`).
- `student_grade_selections jsonb` (`16_…`) · `course_tabs_order text[]` (`17_…`) ·
  `missed_assignments jsonb` (`20_ui_preferences_missed_assignments.sql`).
- `theme_palette text` (`verde`|`classico`|`essencial`; `20_ui_preferences_theme_palette.sql`).
- `message_preferences jsonb not null default '{}'` (`21_ui_preferences_message_preferences.sql`):
  dispensas de "Aguardando resposta", modelos e ordem dos grupos de Mensagens.

**Há duas migrações 20**, independentes entre si: aplique as duas, depois a `21_…` e a `22_…`
(comandos em `supabase/README.md`). Sem a coluna, a gravação falha em silêncio e a preferência
fica só no navegador.

## Vault e RPCs

- Tokens do Canvas e chaves de IA vivem no **Supabase Vault** (pgsodium); nas tabelas só o
  `*_vault_id`. Acesso **exclusivo** via RPCs `SECURITY DEFINER` + `service_role`.
- `integrations`: `upsert_integration_tokens` (mescla `metadata` com `jsonb ||`, migração `18_integrations_merge_metadata.sql`), `merge_integration_metadata` (atualização atômica parcial de `metadata`, migração `18_integrations_merge_metadata.sql`), `get_integration_tokens`, `delete_integration_tokens`.
- `ai_integrations`: `create_ai_integration`, `update_ai_integration`, `delete_ai_integration`,
  `get_ai_integration`, `list_ai_integrations` (só `service_role`; embrulhados por
  `src/lib/aiIntegrations.js`).

