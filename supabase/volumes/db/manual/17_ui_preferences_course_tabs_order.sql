-- Ordem customizada das abas do workspace do curso (drag-and-drop).
alter table public.ui_preferences
  add column if not exists course_tabs_order text[] not null default '{}';
