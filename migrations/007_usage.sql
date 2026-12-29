CREATE TABLE IF NOT EXISTS public.karigar_quota (
  scope text PRIMARY KEY,
  bucket bigint NOT NULL,
  calls integer NOT NULL
)
