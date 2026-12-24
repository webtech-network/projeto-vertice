-- Atividades vencidas que o aluno marcou como "não entregue" (visão aluno de
-- /courses): { "<courseId>": ["<assignmentId>", ...] }.
alter table public.ui_preferences
  add column if not exists missed_assignments jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
