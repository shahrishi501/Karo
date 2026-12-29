CREATE TABLE IF NOT EXISTS public.karigar_preferences (
  owner_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  auto_memory boolean NOT NULL DEFAULT true
)
