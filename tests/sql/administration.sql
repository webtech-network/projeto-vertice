-- Regras SQL da Administração (ADR-0030). Tudo é desfeito no final.
--   docker exec -i vertice-supabase-db psql -q -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < tests/sql/administration.sql
begin;

create temp table ids (k text primary key, id uuid default gen_random_uuid());
insert into ids (k) values ('admin'), ('user'), ('canvas'), ('sa'), ('su');

insert into auth.users (id, email, aud, role, created_at)
  select id, k || '@teste.example.com', 'authenticated', 'authenticated', now() from ids where k in ('admin', 'user', 'canvas');
insert into auth.identities (id, user_id, provider, provider_id, identity_data, created_at, updated_at)
  select gen_random_uuid(), id, case k when 'canvas' then 'email' else 'google' end, id::text,
         jsonb_build_object('sub', id::text, 'email', k || '@teste.example.com', 'email_verified', true), now(), now()
    from ids where k in ('admin', 'user', 'canvas');
insert into auth.sessions (id, user_id, created_at)
  select (select id from ids where k = s.k), (select id from ids where k = s.u), now()
    from (values ('sa', 'admin'), ('su', 'user')) s(k, u);

create function pg_temp.id(text) returns uuid language sql as 'select id from ids where k = $1';
create function pg_temp.fails(q text, code text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'FALHOU: esperava % em %', code, q;
exception when raise_exception then
  if sqlerrm <> 'ADMIN:' || code then raise; end if;
end $$;

do $$
declare
  a uuid := pg_temp.id('admin');
  u uuid := pg_temp.id('user');
begin
  -- Isola o teste de admins que já existam no banco.
  update public.app_accounts set app_role = 'user';

  assert not public.admin_promote_bootstrap(pg_temp.id('canvas'), 'canvas@teste.example.com'), 'identidade não OAuth não promove';
  assert not public.admin_promote_bootstrap(u, 'admin@teste.example.com'), 'e-mail diferente não promove';
  assert public.admin_promote_bootstrap(a, 'ADMIN@teste.example.com'), 'promove o ADMIN_EMAIL';

  perform pg_temp.fails(format('select public.admin_apply_action(%L, %L, ''block'')', u, a), 'forbidden');
  perform pg_temp.fails(format('select public.admin_apply_action(%L, %L, ''block'')', a, a), 'self');
  perform pg_temp.fails(format('select public.admin_apply_action(%L, %L, ''demote'')', a, a), 'self');

  perform public.admin_apply_action(a, u, 'promote');
  perform pg_temp.fails(
    format('select public.admin_apply_action(%L, %L, ''demote'', ''admin@teste.example.com'')', u, a), 'bootstrap');
  perform public.admin_apply_action(a, u, 'demote');

  perform public.admin_apply_action(a, u, 'block');
  assert (select status from public.admin_get_account(u)) = 'bloqueado';
  assert not exists (select 1 from auth.sessions where user_id = u), 'bloqueio apaga sessões';
  assert (select banned_until from auth.users where id = u) is not null, 'bloqueio bane';
  perform public.admin_apply_action(a, u, 'unblock');
  assert (select banned_until from auth.users where id = u) is null;

  assert (select count(*) from public.admin_log where entity = 'user' and actor_id = a) = 5, 'auditoria';
end $$;

-- RLS restritiva: o mesmo JWT para de valer quando a sessão some ou a conta é bloqueada.
insert into public.workspaces (user_id, name) values (pg_temp.id('user'), 'Teste RLS');
insert into auth.sessions (id, user_id, created_at) values (pg_temp.id('su'), pg_temp.id('user'), now());
select set_config('request.jwt.claims',
  json_build_object('sub', pg_temp.id('user'), 'role', 'authenticated', 'session_id', pg_temp.id('su'))::text, true) \g /dev/null
grant select on ids to authenticated;

set local role authenticated;
do $$ begin assert (select count(*) from public.workspaces) = 1, 'conta ativa lê'; end $$;
reset role;
update public.app_accounts set status = 'bloqueado' where user_id = pg_temp.id('user');
set local role authenticated;
do $$ begin assert (select count(*) from public.workspaces) = 0, 'bloqueada não lê'; end $$;
reset role;
update public.app_accounts set status = 'ativo' where user_id = pg_temp.id('user');
delete from auth.sessions where user_id = pg_temp.id('user');
set local role authenticated;
do $$ begin assert (select count(*) from public.workspaces) = 0, 'sessão encerrada não lê'; end $$;
reset role;

-- Senha no Vault e comunicados.
do $$
declare
  a uuid := pg_temp.id('admin');
  m uuid;
begin
  perform public.admin_save_smtp(a, '{"host":"h"}', 'segredo-123', false);
  assert (select password from public.admin_get_smtp()) = 'segredo-123';
  perform public.admin_save_smtp(a, '{"host":"i"}', '', false);
  assert (select password from public.admin_get_smtp()) = 'segredo-123', 'em branco mantém';
  assert not exists (select 1 from public.admin_log where coalesce(before::text, '') || coalesce(after::text, '') like '%segredo-123%');
  perform public.admin_save_smtp(a, '{"host":"i"}', null, true);
  assert not (select has_password from public.admin_get_smtp());

  update public.app_accounts set status = 'bloqueado' where user_id = pg_temp.id('user');
  m := public.admin_create_broadcast(a, 's', 't', '<p>t</p>', 'selected', array[a, pg_temp.id('user')]);
  assert (select count(*) from public.broadcast_recipients where message_id = m) = 1, 'bloqueada fica de fora';
end $$;

select 'SQL OK';
rollback;
