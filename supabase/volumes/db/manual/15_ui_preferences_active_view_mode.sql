-- Migração manual: adiciona a coluna active_view_mode na tabela
-- public.ui_preferences para sincronizar a visão ativa entre dispositivos
-- (ADR-0027; papéis granulares em ADR-0028).
--
-- Idempotente e independente da ordem em relação à 12_granular_roles.sql: ambas
-- garantem a coluna e recriam o CHECK com os 5 papéis.
--
-- Como aplicar em ambientes já provisionados:
--   docker compose exec -T db psql -U supabase_admin -d postgres < volumes/db/manual/15_ui_preferences_active_view_mode.sql

alter table public.ui_preferences
  add column if not exists active_view_mode text;

alter table public.ui_preferences
  drop constraint if exists ui_preferences_active_view_mode_check;

alter table public.ui_preferences
  add constraint ui_preferences_active_view_mode_check
  check (active_view_mode in ('teacher', 'ta', 'student', 'designer', 'observer'));
