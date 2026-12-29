CREATE TABLE IF NOT EXISTS public.karigar_templates (
  owner_id uuid REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  template text NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  entries jsonb NOT NULL CHECK (jsonb_typeof(entries)='array'),
  PRIMARY KEY(owner_id,template)
)
