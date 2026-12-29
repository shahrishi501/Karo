CREATE TABLE IF NOT EXISTS public.karigar_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  kind text NOT NULL CHECK (kind IN ('link','text','pdf')),
  value text NOT NULL CHECK (char_length(value) BETWEEN 1 AND 4000),
  document bytea,
  extracted text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'pdf') = (document IS NOT NULL)),
  CHECK (octet_length(document) <= 2097152)
);
