-- Migração mínima para papéis granulares por curso (ADR-0028)
-- Idempotente: segura para executar em bases já inicializadas.

ALTER TABLE public.ui_preferences
  ADD COLUMN IF NOT EXISTS active_role_by_course jsonb NOT NULL DEFAULT '{}'::jsonb;

-- A coluna nasce na 15_ui_preferences_active_view_mode.sql (ou no init/04_schema.sql);
-- garantimos aqui para que esta migração funcione em qualquer ordem de aplicação.
ALTER TABLE public.ui_preferences
  ADD COLUMN IF NOT EXISTS active_view_mode text;

ALTER TABLE public.ui_preferences
  DROP CONSTRAINT IF EXISTS ui_preferences_active_view_mode_check;

ALTER TABLE public.ui_preferences
  ADD CONSTRAINT ui_preferences_active_view_mode_check
  CHECK (active_view_mode IN ('teacher', 'ta', 'student', 'designer', 'observer'));

-- Iteração 2 (opcional): cache relacional por curso para usuários com grande volume de cursos
CREATE TABLE IF NOT EXISTS public.user_course_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  canvas_course_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('student', 'teacher', 'ta', 'designer', 'observer')),
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, canvas_course_id, role)
);

ALTER TABLE public.user_course_roles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_course_roles'
      AND policyname = 'user_course_roles_select_own'
  ) THEN
    CREATE POLICY "user_course_roles_select_own"
      ON public.user_course_roles FOR SELECT
      USING (auth.uid() = user_id);
  END IF;
END $$;
