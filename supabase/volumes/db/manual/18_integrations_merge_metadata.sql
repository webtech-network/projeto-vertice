-- Metadata da integração sem corrida (revisão da branch de roles).
--
-- 1. upsert_integration_tokens passa a MESCLAR o metadata (jsonb ||) em vez de
--    substituí-lo: o refresh de token só envia `base_url` e não apaga os papéis.
-- 2. merge_integration_metadata atualiza só algumas chaves, de forma atômica
--    (usada pela revalidação de papéis no guard e em /api/canvas/status).
--
-- Idempotente. Como aplicar em ambientes já provisionados:
--   docker compose exec -T db psql -U supabase_admin -d postgres < volumes/db/manual/18_integrations_merge_metadata.sql

create or replace function public.upsert_integration_tokens(
  p_user_id uuid,
  p_provider text,
  p_access_token text,
  p_refresh_token text default null,
  p_provider_user_id text default null,
  p_display_name text default null,
  p_avatar_url text default null,
  p_access_token_expires_at timestamptz default null,
  p_scopes text default null,
  p_metadata jsonb default '{}'::jsonb
) returns uuid
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_id uuid;
  v_access_vault_id uuid;
  v_refresh_vault_id uuid;
  v_secret_name_prefix text := p_user_id::text || ':' || p_provider;
begin
  select id, access_token_vault_id, refresh_token_vault_id
    into v_id, v_access_vault_id, v_refresh_vault_id
    from public.integrations
    where user_id = p_user_id and provider = p_provider;

  if v_access_vault_id is not null then
    perform vault.update_secret(v_access_vault_id, p_access_token);
  else
    v_access_vault_id := vault.create_secret(p_access_token, v_secret_name_prefix || ':access:' || gen_random_uuid());
  end if;

  if p_refresh_token is not null then
    if v_refresh_vault_id is not null then
      perform vault.update_secret(v_refresh_vault_id, p_refresh_token);
    else
      v_refresh_vault_id := vault.create_secret(p_refresh_token, v_secret_name_prefix || ':refresh:' || gen_random_uuid());
    end if;
  end if;

  insert into public.integrations (
    user_id, provider, provider_user_id, display_name, avatar_url,
    access_token_vault_id, refresh_token_vault_id,
    access_token_expires_at, scopes, metadata, updated_at
  ) values (
    p_user_id, p_provider, p_provider_user_id, p_display_name, p_avatar_url,
    v_access_vault_id, v_refresh_vault_id,
    p_access_token_expires_at, p_scopes, coalesce(p_metadata, '{}'::jsonb), now()
  )
  on conflict (user_id, provider) do update set
    provider_user_id = excluded.provider_user_id,
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    access_token_vault_id = excluded.access_token_vault_id,
    refresh_token_vault_id = coalesce(excluded.refresh_token_vault_id, public.integrations.refresh_token_vault_id),
    access_token_expires_at = excluded.access_token_expires_at,
    scopes = excluded.scopes,
    -- Mescla (jsonb ||) em vez de substituir: refresh de token e revalidação de
    -- papéis gravam chaves diferentes do mesmo metadata e não podem se apagar.
    metadata = coalesce(public.integrations.metadata, '{}'::jsonb) || coalesce(excluded.metadata, '{}'::jsonb),
    updated_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

-- Atualiza só algumas chaves do metadata, de forma atômica (um único UPDATE):
-- evita o ler-modificar-gravar do metadata inteiro entre requisições concorrentes.
create or replace function public.merge_integration_metadata(
  p_user_id uuid,
  p_provider text,
  p_patch jsonb
) returns void
language sql
security definer
set search_path = public
as $$
  update public.integrations
     set metadata = coalesce(metadata, '{}'::jsonb) || coalesce(p_patch, '{}'::jsonb),
         updated_at = now()
   where user_id = p_user_id and provider = p_provider;
$$;

revoke all on function public.upsert_integration_tokens from public, anon, authenticated;
revoke all on function public.merge_integration_metadata from public, anon, authenticated;
grant execute on function public.upsert_integration_tokens to service_role;
grant execute on function public.merge_integration_metadata to service_role;
