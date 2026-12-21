-- Para bancos já inicializados. O bootstrap de bancos novos está em init/04_schema.sql.
-- Execute com supabase_admin, proprietário de public.ui_preferences.
alter table public.ui_preferences
  add column if not exists theme_palette text
  check (theme_palette in ('verde', 'classico', 'essencial'));

notify pgrst, 'reload schema';
