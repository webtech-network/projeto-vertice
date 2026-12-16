-- Seção de Administração (ADR-0030): contas, bloqueio, configurações e comunicados.
-- Idempotente. Aplicar ANTES do deploy, como superusuário:
--   docker compose exec -T db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < volumes/db/manual/19_administration.sql
--   docker compose exec -T db psql -U postgres -d postgres -c "notify pgrst, 'reload schema'"

-- Tudo ou nada: um erro no meio não deixa a seção aplicada pela metade.
begin;

-- Só superusuário: as policies exigem o dono das tabelas e as funções
-- SECURITY DEFINER precisam alcançar auth e vault.
do $$
begin
  if not (select rolsuper from pg_roles where rolname = current_user) then
    raise exception 'Rode este script como supabase_admin (usuário atual: %).', current_user
      using hint = 'psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < 19_administration.sql';
  end if;
end $$;

-- =====================================================================
-- Tabelas (RLS ligado e zero policies: só service_role)
-- =====================================================================

-- Sem linha = usuário comum e ativo.
create table if not exists public.app_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  app_role text not null default 'user' check (app_role in ('admin', 'user')),
  status text not null default 'ativo' check (status in ('ativo', 'bloqueado')),
  updated_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  secret_vault_id uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create table if not exists public.broadcast_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  sender_id uuid references auth.users(id) on delete set null,
  subject text not null,
  body_text text not null,
  body_html text not null,
  audience text not null check (audience in ('all', 'selected'))
);

-- user_id sem FK de propósito: conta excluída continua no histórico.
create table if not exists public.broadcast_recipients (
  message_id uuid not null references public.broadcast_messages(id) on delete cascade,
  user_id uuid not null,
  status text not null default 'pendente' check (status in ('pendente', 'enviado', 'falhou')),
  error text,
  sent_at timestamptz,
  primary key (message_id, user_id)
);

create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  entity text not null check (entity in ('user', 'settings', 'message')),
  entity_id text,
  action text not null,
  before jsonb,
  after jsonb
);

alter table public.app_accounts enable row level security;
alter table public.app_settings enable row level security;
alter table public.broadcast_messages enable row level security;
alter table public.broadcast_recipients enable row level security;
alter table public.admin_log enable row level security;

revoke all on public.app_accounts, public.app_settings, public.broadcast_messages,
  public.broadcast_recipients, public.admin_log from anon, authenticated;
grant all on public.app_accounts, public.app_settings, public.broadcast_messages,
  public.broadcast_recipients to service_role;
-- admin_log é só de inclusão.
revoke all on public.admin_log from service_role;
grant select, insert on public.admin_log to service_role;

-- =====================================================================
-- Bloqueio no acesso direto ao banco (PostgREST/Realtime)
-- =====================================================================

-- Conta não bloqueada E sessão do JWT ainda existente: um JWT emitido antes do
-- bloqueio (ou de "encerrar sessões") deixa de valer na hora.
create or replace function public.account_is_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    not exists (
      select 1 from public.app_accounts a where a.user_id = auth.uid() and a.status = 'bloqueado'
    )
    and exists (
      select 1 from auth.sessions s
       where s.user_id = auth.uid()
         and s.id = nullif(
           nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id', ''
         )::uuid
    );
$$;

revoke all on function public.account_is_active() from public, anon;
grant execute on function public.account_is_active() to authenticated, service_role;

-- Toda tabela de usuário (nova também) precisa desta policy. Tabelas de
-- migrações ainda não aplicadas são ignoradas: rode este arquivo de novo depois.
do $$
declare
  t text;
begin
  foreach t in array array[
    'workspaces', 'projects', 'tasks', 'shortcuts', 'custom_prompts', 'course_notes',
    'course_workspace_links', 'ui_preferences', 'student_engagement_snapshots', 'user_course_roles'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "conta ativa" on public.%I', t);
      execute format(
        'create policy "conta ativa" on public.%I as restrictive for all to authenticated '
        'using ((select public.account_is_active())) with check ((select public.account_is_active()))', t);
    end if;
  end loop;
end $$;

-- =====================================================================
-- Contas
-- =====================================================================

create or replace function public.admin_list_accounts()
returns table (
  user_id uuid,
  email text,
  name text,
  app_role text,
  status text,
  created_at timestamptz,
  last_login_at timestamptz,
  sessions integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    u.id,
    u.email::text,
    coalesce(
      u.raw_user_meta_data ->> 'full_name',
      u.raw_user_meta_data ->> 'name',
      u.raw_user_meta_data ->> 'user_name'
    ),
    coalesce(a.app_role, 'user'),
    coalesce(a.status, 'ativo'),
    u.created_at,
    u.last_sign_in_at,
    (select count(*)::int from auth.sessions s
      where s.user_id = u.id and (s.not_after is null or s.not_after > now()))
  from auth.users u
  left join public.app_accounts a on a.user_id = u.id
  where u.deleted_at is null
  order by u.created_at;
$$;

create or replace function public.admin_get_account(p_user_id uuid)
returns table (app_role text, status text)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((select a.app_role from public.app_accounts a where a.user_id = p_user_id), 'user'),
    coalesce((select a.status from public.app_accounts a where a.user_id = p_user_id), 'ativo');
$$;

-- A conta pertence ao ADMIN_EMAIL? Só identidade Google/GitHub com e-mail
-- verificado: o e-mail do login pelo Canvas não tem essa garantia.
create or replace function public.admin_is_bootstrap(p_user_id uuid, p_admin_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(p_admin_email, '') <> '' and exists (
    select 1 from auth.identities i
     where i.user_id = p_user_id
       and i.provider in ('google', 'github')
       and lower(i.identity_data ->> 'email') = lower(p_admin_email)
       and i.identity_data ->> 'email_verified' = 'true'
  );
$$;

create or replace function public.admin_promote_bootstrap(p_user_id uuid, p_admin_email text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_status text;
begin
  if not public.admin_is_bootstrap(p_user_id, p_admin_email) then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtext('vertice.admin'));
  select app_role, status into v_role, v_status from public.admin_get_account(p_user_id);
  if v_status <> 'ativo' then
    return false;
  end if;
  if v_role = 'admin' then
    return true;
  end if;

  insert into public.app_accounts (user_id, app_role) values (p_user_id, 'admin')
    on conflict (user_id) do update set app_role = 'admin', updated_at = now();
  insert into public.admin_log (actor_id, entity, entity_id, action, before, after)
    values (p_user_id, 'user', p_user_id::text, 'bootstrap_admin',
      jsonb_build_object('role', v_role), jsonb_build_object('role', 'admin'));
  return true;
end;
$$;

-- Erros de regra saem como 'ADMIN:<código>' (traduzidos em src/lib/admin).
create or replace function public.admin_apply_action(
  p_actor uuid,
  p_target uuid,
  p_action text,
  p_admin_email text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor record;
  v_before record;
  v_after record;
  v_email text;
  v_removed integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('vertice.admin'));

  select * into v_actor from public.admin_get_account(p_actor);
  if v_actor.app_role <> 'admin' or v_actor.status <> 'ativo' then
    raise exception 'ADMIN:forbidden';
  end if;

  select email into v_email from auth.users where id = p_target and deleted_at is null;
  if not found then
    raise exception 'ADMIN:not_found';
  end if;

  if p_target = p_actor and p_action in ('block', 'demote') then
    raise exception 'ADMIN:self';
  end if;

  select * into v_before from public.admin_get_account(p_target);

  if p_action = 'block' then
    insert into public.app_accounts (user_id, status) values (p_target, 'bloqueado')
      on conflict (user_id) do update set status = 'bloqueado', updated_at = now();
    update auth.users set banned_until = '2999-01-01T00:00:00Z' where id = p_target;
    delete from auth.sessions where user_id = p_target;
    get diagnostics v_removed = row_count;
  elsif p_action = 'unblock' then
    insert into public.app_accounts (user_id, status) values (p_target, 'ativo')
      on conflict (user_id) do update set status = 'ativo', updated_at = now();
    update auth.users set banned_until = null where id = p_target;
  elsif p_action = 'promote' then
    insert into public.app_accounts (user_id, app_role) values (p_target, 'admin')
      on conflict (user_id) do update set app_role = 'admin', updated_at = now();
  elsif p_action = 'demote' then
    if lower(coalesce(v_email, '')) = lower(coalesce(p_admin_email, ''))
       or public.admin_is_bootstrap(p_target, p_admin_email) then
      raise exception 'ADMIN:bootstrap';
    end if;
    insert into public.app_accounts (user_id, app_role) values (p_target, 'user')
      on conflict (user_id) do update set app_role = 'user', updated_at = now();
  elsif p_action = 'end_sessions' then
    delete from auth.sessions where user_id = p_target;
    get diagnostics v_removed = row_count;
  else
    raise exception 'ADMIN:invalid_action';
  end if;

  if not exists (
    select 1 from public.app_accounts a
      join auth.users u on u.id = a.user_id and u.deleted_at is null
     where a.app_role = 'admin' and a.status = 'ativo'
  ) then
    raise exception 'ADMIN:last_admin';
  end if;

  select * into v_after from public.admin_get_account(p_target);
  insert into public.admin_log (actor_id, entity, entity_id, action, before, after)
    values (p_actor, 'user', p_target::text, p_action,
      jsonb_build_object('role', v_before.app_role, 'status', v_before.status),
      jsonb_build_object('role', v_after.app_role, 'status', v_after.status, 'sessions_removed', v_removed));
end;
$$;

-- =====================================================================
-- Configuração de e-mail (senha no Vault)
-- =====================================================================

create or replace function public.admin_save_smtp(
  p_actor uuid,
  p_value jsonb,
  p_password text default null,
  p_clear_password boolean default false
) returns void
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_old jsonb;
  v_secret uuid;
  v_had boolean;
begin
  perform pg_advisory_xact_lock(hashtext('vertice.smtp'));
  select value, secret_vault_id into v_old, v_secret from public.app_settings where key = 'smtp';
  v_had := v_secret is not null;

  if p_clear_password and v_secret is not null then
    delete from vault.secrets where id = v_secret;
    v_secret := null;
  elsif coalesce(p_password, '') <> '' then
    if v_secret is null then
      v_secret := vault.create_secret(p_password, 'vertice:smtp:' || gen_random_uuid());
    else
      perform vault.update_secret(v_secret, p_password);
    end if;
  end if;

  insert into public.app_settings (key, value, secret_vault_id, updated_at, updated_by)
    values ('smtp', p_value, v_secret, now(), p_actor)
    on conflict (key) do update set
      value = excluded.value, secret_vault_id = excluded.secret_vault_id,
      updated_at = now(), updated_by = excluded.updated_by;

  insert into public.admin_log (actor_id, entity, entity_id, action, before, after)
    values (p_actor, 'settings', 'smtp', case when p_clear_password then 'remove_password' else 'update' end,
      case when v_old is null then null else v_old || jsonb_build_object('has_password', v_had) end,
      p_value || jsonb_build_object(
        'has_password', v_secret is not null,
        'password_changed', coalesce(p_password, '') <> ''));
end;
$$;

create or replace function public.admin_get_smtp()
returns table (value jsonb, has_password boolean, password text)
language sql
security definer
set search_path = public, vault
as $$
  select s.value, s.secret_vault_id is not null, d.decrypted_secret
    from public.app_settings s
    left join vault.decrypted_secrets d on d.id = s.secret_vault_id
   where s.key = 'smtp';
$$;

create or replace function public.admin_set_smtp_test(p_actor uuid, p_ok boolean, p_error text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.app_settings
     set value = value || jsonb_build_object(
       'last_test_at', now(), 'last_test_ok', p_ok, 'last_test_error', p_error)
   where key = 'smtp';
  insert into public.admin_log (actor_id, entity, entity_id, action, after)
    values (p_actor, 'settings', 'smtp', 'test', jsonb_build_object('ok', p_ok));
end;
$$;

-- =====================================================================
-- Comunicados
-- =====================================================================

create or replace function public.admin_create_broadcast(
  p_actor uuid,
  p_subject text,
  p_body_text text,
  p_body_html text,
  p_audience text,
  p_user_ids uuid[] default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_count integer;
begin
  insert into public.broadcast_messages (sender_id, subject, body_text, body_html, audience)
    values (p_actor, p_subject, p_body_text, p_body_html, p_audience)
    returning id into v_id;

  insert into public.broadcast_recipients (message_id, user_id)
    select v_id, a.user_id
      from public.admin_list_accounts() a
     where a.status = 'ativo'
       and a.email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
       and lower(a.email) not like '%.invalid'
       and case when p_audience = 'all' then a.user_id <> p_actor
                else a.user_id = any (p_user_ids) end;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'ADMIN:no_recipients';
  end if;

  insert into public.admin_log (actor_id, entity, entity_id, action, after)
    values (p_actor, 'message', v_id::text, 'send',
      jsonb_build_object('subject', p_subject, 'audience', p_audience, 'recipients', v_count));
  return v_id;
end;
$$;

create or replace function public.admin_retry_broadcast(p_actor uuid, p_message_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.broadcast_recipients
     set status = 'pendente', error = null
   where message_id = p_message_id and status <> 'enviado';
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'ADMIN:no_recipients';
  end if;
  insert into public.admin_log (actor_id, entity, entity_id, action, after)
    values (p_actor, 'message', p_message_id::text, 'retry', jsonb_build_object('recipients', v_count));
  return v_count;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_list_accounts()', 'admin_get_account(uuid)', 'admin_is_bootstrap(uuid, text)',
    'admin_promote_bootstrap(uuid, text)', 'admin_apply_action(uuid, uuid, text, text)',
    'admin_save_smtp(uuid, jsonb, text, boolean)', 'admin_get_smtp()',
    'admin_set_smtp_test(uuid, boolean, text)',
    'admin_create_broadcast(uuid, text, text, text, text, uuid[])', 'admin_retry_broadcast(uuid, uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
    execute format('alter function public.%s owner to supabase_admin', f);
  end loop;

  -- Corrige o dono do que uma execução anterior, com outro usuário, tenha criado.
  alter function public.account_is_active() owner to supabase_admin;
  foreach f in array array[
    'app_accounts', 'app_settings', 'broadcast_messages', 'broadcast_recipients', 'admin_log'
  ] loop
    execute format('alter table public.%I owner to supabase_admin', f);
  end loop;
end $$;

commit;
