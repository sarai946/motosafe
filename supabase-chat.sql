-- ============================================================
-- MotoSafe — Sistema de Chat
-- Ejecutar en Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS mensajes_chat (
  id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  canal        TEXT        NOT NULL CHECK (canal IN ('motociclistas', 'ambulancias')),
  autor_id     TEXT        NOT NULL,   -- auth_id del usuario o email de ambulancia
  autor_nombre TEXT        NOT NULL,
  autor_tipo   TEXT        NOT NULL CHECK (autor_tipo IN ('motociclista', 'ambulancia', 'admin')),
  mensaje      TEXT        NOT NULL,
  eliminado    BOOLEAN     DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_canal      ON mensajes_chat(canal);
CREATE INDEX IF NOT EXISTS idx_chat_created    ON mensajes_chat(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_autor      ON mensajes_chat(autor_id);

ALTER TABLE mensajes_chat ENABLE ROW LEVEL SECURITY;

-- Lectura pública por canal
CREATE POLICY "chat_select_all"
  ON mensajes_chat FOR SELECT USING (eliminado = false);

-- Cualquier usuario autenticado puede insertar
CREATE POLICY "chat_insert_all"
  ON mensajes_chat FOR INSERT WITH CHECK (true);

-- Solo admins pueden eliminar
CREATE POLICY "chat_delete_admin"
  ON mensajes_chat FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM usuarios WHERE auth_id = auth.uid() AND role IN ('admin','superadmin'))
  );

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE mensajes_chat;
