-- Preferências de Mensagens salvas na conta (specs/capabilities/messages-inbox-tools.md e
-- messages-ai-assist.md): { "dismissedAwaiting": { "<conversationId>": "<last_message_at>" },
--   "templates": [{ "id", "name", "body" }] }.
alter table public.ui_preferences
  add column if not exists message_preferences jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
