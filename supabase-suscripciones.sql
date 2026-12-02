-- ============================================================
-- MotoSafe — Tabla de suscripciones / pagos
-- Ejecutar en Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS suscripciones (
  id            UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID        REFERENCES usuarios(id) ON DELETE CASCADE,
  plan          TEXT        NOT NULL CHECK (plan IN ('PRUEBA', 'DIARIO', 'SEMANAL', 'MENSUAL')),
  precio        INTEGER     DEFAULT 0,          -- precio en COP (0 = periodo gratuito)
  fecha_inicio  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_fin     TIMESTAMPTZ NOT NULL,           -- calculado según el plan
  estado        TEXT        NOT NULL DEFAULT 'PENDIENTE'
                            CHECK (estado IN ('PENDIENTE', 'ACTIVO', 'VENCIDO')),
  comprobante   TEXT,                           -- texto libre o URL de captura del comprobante Nequi
  notas         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices útiles
CREATE INDEX IF NOT EXISTS idx_suscripciones_user_id    ON suscripciones(user_id);
CREATE INDEX IF NOT EXISTS idx_suscripciones_estado      ON suscripciones(estado);
CREATE INDEX IF NOT EXISTS idx_suscripciones_fecha_fin   ON suscripciones(fecha_fin);

-- RLS: cada usuario sólo ve sus propias suscripciones; los admins ven todo
ALTER TABLE suscripciones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuario ve sus suscripciones"
  ON suscripciones FOR SELECT
  USING (
    user_id = (
      SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1
    )
  );

CREATE POLICY "Admin ve todas las suscripciones"
  ON suscripciones FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE auth_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admin gestiona suscripciones"
  ON suscripciones FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM usuarios
      WHERE auth_id = auth.uid() AND role = 'admin'
    )
  );

-- ============================================================
-- Vista de ayuda: suscripciones activas en este momento
-- ============================================================
CREATE OR REPLACE VIEW suscripciones_activas AS
SELECT
  s.*,
  u.email,
  u.nombre_completo
FROM suscripciones s
JOIN usuarios u ON u.id = s.user_id
WHERE s.estado = 'ACTIVO'
  AND s.fecha_fin > NOW();

-- ============================================================
-- Función auxiliar: ¿tiene el usuario una suscripción activa?
-- Uso: SELECT tiene_suscripcion_activa('<user_uuid>');
-- ============================================================
CREATE OR REPLACE FUNCTION tiene_suscripcion_activa(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM suscripciones
    WHERE user_id = p_user_id
      AND estado   = 'ACTIVO'
      AND fecha_fin > NOW()
  );
$$;

-- ============================================================
-- Función auxiliar: registrar primer mes gratis al crear cuenta
-- Llámala desde un trigger o desde tu backend al registrar usuario
-- ============================================================
CREATE OR REPLACE FUNCTION registrar_prueba_gratis(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  -- Solo si no tiene ninguna suscripción previa
  IF NOT EXISTS (SELECT 1 FROM suscripciones WHERE user_id = p_user_id) THEN
    INSERT INTO suscripciones (user_id, plan, precio, fecha_inicio, fecha_fin, estado)
    VALUES (
      p_user_id,
      'PRUEBA',
      0,
      NOW(),
      NOW() + INTERVAL '30 days',
      'ACTIVO'
    );
  END IF;
END;
$$;
