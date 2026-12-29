CREATE TABLE IF NOT EXISTS public.karigar_chats (
  owner_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  thread_id uuid NOT NULL,
  turn_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  question text NOT NULL,
  answer jsonb NOT NULL
)
