-- Garante unicidade de nomes de workspaces ativos por usuário (case-insensitive)
-- Idempotente: segura para executar em bases já inicializadas.

-- Bases antigas podem ter nomes duplicados (a checagem só existia no cliente) e o
-- índice único abortaria. Antes de criá-lo, renomeia os duplicados mais recentes
-- com sufixo " (2)", " (3)"... (mantém o mais antigo com o nome original).
DO $$
DECLARE
  r record;
  candidate text;
  n int;
BEGIN
  FOR r IN
    SELECT id, user_id, name
    FROM (
      SELECT id, user_id, name,
             row_number() OVER (
               PARTITION BY user_id, lower(trim(name))
               ORDER BY created_at, id
             ) AS rn
      FROM public.workspaces
      WHERE deleted_at IS NULL
    ) d
    WHERE d.rn > 1
    ORDER BY d.user_id, d.name
  LOOP
    n := 2;
    LOOP
      candidate := trim(r.name) || ' (' || n || ')';
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.user_id = r.user_id
          AND w.deleted_at IS NULL
          AND lower(trim(w.name)) = lower(candidate)
      );
      n := n + 1;
    END LOOP;
    UPDATE public.workspaces SET name = candidate WHERE id = r.id;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS workspaces_unique_active_name_idx
  ON public.workspaces (user_id, lower(trim(name)))
  WHERE deleted_at IS NULL;
