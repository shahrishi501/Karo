CREATE UNIQUE INDEX IF NOT EXISTS karigar_memory_owner_label ON public.karigar_memory(owner_id,lower(label));
