CREATE INDEX IF NOT EXISTS karigar_chats_history ON karigar_chats(owner_id, thread_id, created_at DESC)
