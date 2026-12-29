CREATE TABLE IF NOT EXISTS public.karigar_agendas (
  owner_id text PRIMARY KEY,
  revision integer NOT NULL DEFAULT 1,
  tasks jsonb NOT NULL CHECK (jsonb_typeof(tasks) = 'array')
);
