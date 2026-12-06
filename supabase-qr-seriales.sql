-- ============================================================
-- MotoSafe — Tabla de QR seriales para registro
-- Ejecutar en Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS qr_seriales (
  id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  serial      TEXT        UNIQUE NOT NULL,          -- ej: MSF-2026-001
  estado      TEXT        NOT NULL DEFAULT 'DISPONIBLE'
                          CHECK (estado IN ('DISPONIBLE', 'USADO', 'DESACTIVADO')),
  user_id     UUID        REFERENCES usuarios(id) ON DELETE SET NULL,
  lote        TEXT,                                 -- grupo/lote de producción
  notas       TEXT,
  creado_por  UUID,                                 -- auth_id del admin que lo generó
  usado_at    TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_qr_seriales_serial  ON qr_seriales(serial);
CREATE INDEX IF NOT EXISTS idx_qr_seriales_estado  ON qr_seriales(estado);
CREATE INDEX IF NOT EXISTS idx_qr_seriales_user_id ON qr_seriales(user_id);

-- RLS
ALTER TABLE qr_seriales ENABLE ROW LEVEL SECURITY;

-- Lectura pública para verificar si un serial es válido al registrarse
CREATE POLICY "qr_seriales_select_all"
  ON qr_seriales FOR SELECT USING (true);

-- Solo admins pueden insertar / actualizar / eliminar
CREATE POLICY "qr_seriales_admin"
  ON qr_seriales FOR ALL
  USING (
    EXISTS (SELECT 1 FROM usuarios WHERE auth_id = auth.uid() AND role IN ('admin','superadmin'))
  );

-- Permitir UPDATE desde el frontend al registrarse (para marcar como USADO)
CREATE POLICY "qr_seriales_update_registro"
  ON qr_seriales FOR UPDATE
  WITH CHECK (true);
