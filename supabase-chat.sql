-- ============================================================
-- MotoSafe — Sistema de Chat con Audio
-- Ejecutar en Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS mensajes_chat (
  id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  canal        TEXT        NOT NULL CHECK (canal IN ('motociclistas', 'ambulancias')),
  autor_id     TEXT        NOT NULL,
  autor_nombre TEXT        NOT NULL,
  autor_tipo   TEXT        NOT NULL CHECK (autor_tipo IN ('motociclista', 'ambulancia', 'admin')),
  mensaje      TEXT        NOT NULL DEFAULT '',
  tipo_mensaje TEXT        NOT NULL DEFAULT 'texto' CHECK (tipo_mensaje IN ('texto', 'audio')),
  audio_url    TEXT,
  eliminado    BOOLEAN     DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_canal   ON mensajes_chat(canal);
CREATE INDEX IF NOT EXISTS idx_chat_created ON mensajes_chat(created_at DESC);

ALTER TABLE mensajes_chat ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chat_select_all"    ON mensajes_chat;
DROP POLICY IF EXISTS "chat_insert_all"    ON mensajes_chat;
DROP POLICY IF EXISTS "chat_delete_admin"  ON mensajes_chat;

CREATE POLICY "chat_select_all"
  ON mensajes_chat FOR SELECT USING (eliminado = false);

CREATE POLICY "chat_insert_all"
  ON mensajes_chat FOR INSERT WITH CHECK (true);

CREATE POLICY "chat_delete_admin"
  ON mensajes_chat FOR UPDATE
  USING (true);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE mensajes_chat;

-- ── Bucket para audios del chat ──────────────────────────────
-- Crear en Supabase → Storage → New Bucket → "chat-audios" → Public
