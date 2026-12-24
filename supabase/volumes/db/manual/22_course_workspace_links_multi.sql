-- Migração 22: permite vincular um curso a múltiplos workspaces (N:N por usuário).
-- Idempotente — segura para reaplicar em bancos já inicializados.

begin;

alter table public.course_workspace_links
  drop constraint if exists course_workspace_links_pkey;

alter table public.course_workspace_links
  add constraint course_workspace_links_pkey
  primary key (user_id, course_id, workspace_id);

commit;

notify pgrst, 'reload schema';
