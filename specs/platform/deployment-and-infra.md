---
title: Deploy e infraestrutura
status: implemented
domain: devops
updated: 2026-11-26
---

# Deploy e infraestrutura

> Como o Vértice roda em produção: Supabase **self-hosted** (Docker), o app Next.js em
> container, variáveis de ambiente e o que é público vs. segredo.

## Supabase self-hosted (Docker)

- `supabase/docker-compose.yml` sobe a stack local (Postgres + GoTrue/Auth + Realtime +
  Kong/API). Migração p/ self-hosted com Realtime: [ADR-0008](../decisions/0008-postgres-realtime-migracao.md).
- O GoTrue define `GOTRUE_DB_MAX_POOL_SIZE` e `GOTRUE_DB_MAX_IDLE_POOL_SIZE` (nos dois composes): sem
  conexão ociosa guardada, cada checagem de sessão abre outra e a troca de página fica lenta.
  `GOTRUE_DB_CONN_MAX_IDLE_TIME` (1 min) limita os erros logo após reiniciar o banco.
- Schema/RLS versionados em SQL idempotente em `supabase/volumes/db/init/` (`01_roles` →
  `05_rls`) e `manual/` (`06`+ — publicações Realtime, chaves de IA, ui_preferences,
  ai_integrations, engagement, custom_prompts). **Nunca** editar o banco pela UI sem
  portar o SQL pra cá.
- Segredos do Supabase (service_role) em `supabase/.env` (não commitado);
  `supabase/.env.example` documenta as chaves.

## App (Next.js) em container

- `Dockerfile` (build multi-stage do Next). `docker-compose.yml` (dev/local) e
  `docker-compose.dokploy.yml` (produção, Dokploy). `npm run build` → `npm start`
  (porta 80, `-H 0.0.0.0`).
- `.env`/`.env.example`: `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  (públicos) e `SUPABASE_INTERNAL_URL` + `SUPABASE_SERVICE_ROLE_KEY` (servidor). Origem
  pública derivada de `APP_URL`/`CANVAS_OAUTH_REDIRECT_URI` (ver
  [routing-and-shell.md](routing-and-shell.md) sobre `getAppBaseUrl()`).
- `APP_PORT`/`SESSION_SECRET` (CLI). OAuth: `*_OAUTH_CLIENT_ID`/`_SECRET`/`_REDIRECT_URI`/
  `_SCOPES` p/ Canvas, GitHub e Google. Modelos de IA (`OPENAI_MODEL`, `GEMINI_MODEL`,
  `CLAUDE_MODEL`) e `NEXT_PUBLIC_PASSKEYS_ENABLED`.

- `ADMIN_EMAIL`: primeiro administrador. A migração `manual/19_administration.sql` roda **antes**
  do deploy. O envio de e-mail exige saída nas portas SMTP (587/465).

## Healthcheck e análise

- `/api/health` (healthcheck). Google Analytics configurado no `layout` para o domínio do
  Vértice (ver commit `1ed4db1`).

## Invariantes e gotchas

- Segredos (`SUPABASE_SERVICE_ROLE_KEY`, `*_CLIENT_SECRET`, `SESSION_SECRET`,
  `CANVAS_API_TOKEN`) **nunca** em `NEXT_PUBLIC_*` nem commitados.
- **Várias stacks no mesmo servidor Dokploy**: a `dokploy-network` é compartilhada e nomes
  genéricos (`kong`, `app`, `auth`, `rest`) colidem entre stacks. Em
  `docker-compose.dokploy.yml` os serviços com domínio são `vertice-app` e `vertice-kong`, todos
  entram na rede própria `internal`, o app chama `SUPABASE_INTERNAL_URL=http://vertice-kong-internal:8000`
  e os upstreams do `kong.yml` usam nomes `vertice-supabase-*`. Ver
  [ADR-0025](../decisions/0025-nomes-exclusivos-no-dokploy.md).
- URL pública ≠ interna do Supabase (Docker) — por isso `getSupabaseServerUrl()` e
  `getSupabaseStorageKey()` separam interno de público.
- Realtime exige publicação explícita (`06/07_realtime_publication*.sql`); **não**
  publicar `integrations`/`ai_integrations`.

## Dependências

- [data-storage.md](data-storage.md) · [routing-and-shell.md](routing-and-shell.md) ·
  [ADR-0008](../decisions/0008-postgres-realtime-migracao.md) ·
  [ADR-0025](../decisions/0025-nomes-exclusivos-no-dokploy.md)
