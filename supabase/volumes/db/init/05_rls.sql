-- RLS da Fase 1. Ver plano para o racional.

alter table public.workspaces enable row level security;
alter table public.projects   enable row level security;
alter table public.tasks      enable row level security;
alter table public.integrations enable row level security;
alter table public.shortcuts enable row level security;
alter table public.custom_prompts enable row level security;
alter table public.course_notes enable row level security;
alter table public.course_workspace_links enable row level security;
alter table public.ai_integrations enable row level security;
alter table public.ui_preferences enable row level security;
alter table public.student_engagement_snapshots enable row level security;

-- workspaces / projects / tasks: dono só enxerga e mexe no próprio dado.
-- Sem policy de DELETE físico — soft delete via UPDATE (deleted_at) já cobre
-- a exclusão que a app usa; DELETE fica negado por padrão. ui_preferences
-- entra no mesmo grupo por um motivo diferente: nunca faz sentido deletar,
-- só atualizar (uma linha por usuário, pra sempre).
-- student_engagement_snapshots também entra aqui: é um log apensado (nunca
-- deletado), mas ainda precisa da policy de UPDATE — o upsert de "1
-- snapshot/aluno/dia" (ver studentEngagementRepo.js) é um
-- "insert ... on conflict (...) do update", e esse branch de conflito é
-- avaliado sob RLS como um UPDATE de verdade.
do $$
declare
  t text;
begin
  foreach t in array array['workspaces', 'projects', 'tasks', 'ui_preferences', 'student_engagement_snapshots'] loop
    execute format('create policy "select own" on public.%I for select using (auth.uid() = user_id)', t);
    execute format('create policy "insert own" on public.%I for insert with check (auth.uid() = user_id)', t);
    execute format('create policy "update own" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

-- shortcuts / custom_prompts / course_notes: mesmo select/insert/update de
-- cima. shortcuts também libera DELETE físico — ao contrário de
-- workspaces/projects/tasks, nunca teve conceito de tombstone/merge
-- multi-dispositivo mesmo no modelo antigo (era um dbDelete de verdade no
-- IndexedDB); custom_prompts/course_notes também têm DELETE liberado pelo
-- mesmo motivo (clearCustomPrompt existia; course_notes não tinha delete no
-- modelo antigo, mas não há razão pra negar).
do $$
declare
  t text;
begin
  foreach t in array array['shortcuts', 'custom_prompts', 'course_notes', 'course_workspace_links'] loop
    execute format('create policy "select own" on public.%I for select using (auth.uid() = user_id)', t);
    execute format('create policy "insert own" on public.%I for insert with check (auth.uid() = user_id)', t);
    execute format('create policy "update own" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('create policy "delete own" on public.%I for delete using (auth.uid() = user_id)', t);
  end loop;
end $$;

-- integrations / ai_integrations: RLS ativo, ZERO policies para
-- anon/authenticated — de propósito. Único acesso é via service_role (que
-- ignora RLS por definição no Postgres do Supabase), sempre a partir de
-- rotas server-side do Next.js. Isso é o que garante que os tokens/chaves
-- não vazem nem por engano via REST/Realtime, mesmo antes de considerar a
-- cifra do Vault.

-- user_course_roles: cache relacional opcional de papéis por curso (ADR-0028);
-- leitura restrita ao próprio usuário, escrita exclusiva via service_role.
alter table public.user_course_roles enable row level security;
create policy "user_course_roles_select_own"
  on public.user_course_roles for select
  using (auth.uid() = user_id);
