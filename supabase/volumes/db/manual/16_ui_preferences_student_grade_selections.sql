-- Seleção customizada de atividades por curso na aba Notas do aluno.
alter table public.ui_preferences
  add column if not exists student_grade_selections jsonb not null default '{}'::jsonb;
