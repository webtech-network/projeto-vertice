-- Garante unicidade de nomes de workspaces ativos por usuário (case-insensitive)
-- Idempotente: segura para executar em bases já inicializadas.

CREATE UNIQUE INDEX IF NOT EXISTS workspaces_unique_active_name_idx
  ON public.workspaces (user_id, lower(trim(name)))
  WHERE deleted_at IS NULL;
