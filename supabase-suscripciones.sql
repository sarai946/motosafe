-- ============================================================
-- MotoSafe — Tabla de suscripciones / pagos
-- Ejecutar en Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS suscripciones (
  id            UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID        REFERENCES usuarios(id) ON DELETE CASCADE,
  plan          TEXT        NOT NULL CHECK (plan IN ('PRUEBA', 'DIARIO', 'SEMANAL', 'MENSUAL')),
  precio        INTEGER     DEFAULT 0,
  fecha_inicio  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_fin     TIMESTAMPTZ NOT NULL,
  estado        TEXT        NOT NULL DEFAULT 'PENDIENTE'
                            CHECK (estado IN ('PENDIENTE', 'ACTIVO', 'VENCIDO')),
  comprobante   TEXT,
  notas         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_suscripciones_user_id  ON suscripciones(user_id);
CREATE INDEX IF NOT EXISTS idx_suscripciones_estado    ON suscripciones(estado);
CREATE INDEX IF NOT EXISTS idx_suscripciones_fecha_fin ON suscripciones(fecha_fin);

-- ============================================================
-- RLS: cada usuario sólo ve/inserta sus propias suscripciones
-- ============================================================
ALTER TABLE suscripciones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuario ve sus suscripciones"
  ON suscripciones FOR SELECT
  USING (
    user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1)
  );

CREATE POLICY "Usuario inserta sus suscripciones"
  ON suscripciones FOR INSERT
  WITH CHECK (
    user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1)
  );

CREATE POLICY "Admin gestiona suscripciones"
  ON suscripciones FOR ALL
  USING (
    EXISTS (SELECT 1 FROM usuarios WHERE auth_id = auth.uid() AND role = 'admin')
  );

-- ============================================================
-- Función: marcar como VENCIDAS las suscripciones caducadas
-- Se puede llamar con un cron job en Supabase (pg_cron)
-- o ejecutar manualmente cuando sea necesario
-- ============================================================
CREATE OR REPLACE FUNCTION marcar_suscripciones_vencidas()
RETURNS INTEGER
LANGUAGE plpgsql AS $$
DECLARE
  filas_afectadas INTEGER;
BEGIN
  UPDATE suscripciones
  SET estado = 'VENCIDO'
  WHERE estado = 'ACTIVO'
    AND fecha_fin < NOW();

  GET DIAGNOSTICS filas_afectadas = ROW_COUNT;
  RETURN filas_afectadas;
END;
$$;

-- ============================================================
-- Trigger: marcar vencida automáticamente cuando se consulta
-- (alternativa sin cron: se ejecuta en cada INSERT/UPDATE)
-- ============================================================
CREATE OR REPLACE FUNCTION _auto_vencer_suscripciones()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE suscripciones
  SET estado = 'VENCIDO'
  WHERE estado = 'ACTIVO'
    AND fecha_fin < NOW()
    AND user_id = NEW.user_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_vencer ON suscripciones;
CREATE TRIGGER trg_auto_vencer
  AFTER INSERT OR UPDATE ON suscripciones
  FOR EACH ROW EXECUTE FUNCTION _auto_vencer_suscripciones();

-- ============================================================
-- Vista: suscripciones activas en este momento
-- ============================================================
CREATE OR REPLACE VIEW suscripciones_activas AS
SELECT
  s.*,
  u.email,
  u.nombre_completo,
  EXTRACT(DAY FROM (s.fecha_fin - NOW()))::INTEGER AS dias_restantes
FROM suscripciones s
JOIN usuarios u ON u.id = s.user_id
WHERE s.estado = 'ACTIVO'
  AND s.fecha_fin > NOW();

-- ============================================================
-- Función: ¿tiene suscripción activa?
-- SELECT tiene_suscripcion_activa('<user_uuid_interno>');
-- ============================================================
CREATE OR REPLACE FUNCTION tiene_suscripcion_activa(p_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM suscripciones
    WHERE user_id  = p_user_id
      AND estado   = 'ACTIVO'
      AND fecha_fin > NOW()
  );
$$;

-- ============================================================
-- Función: registrar el primer mes gratis al crear cuenta
-- Llámala desde un trigger en la tabla usuarios o desde
-- el backend justo después de registrar al usuario:
--   SELECT registrar_prueba_gratis('<user_uuid_interno>');
-- ============================================================
CREATE OR REPLACE FUNCTION registrar_prueba_gratis(p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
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

-- ============================================================
-- Trigger automático: dar mes gratis al insertar nuevo usuario
-- ============================================================
CREATE OR REPLACE FUNCTION _trigger_prueba_gratis()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM registrar_prueba_gratis(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prueba_gratis ON usuarios;
CREATE TRIGGER trg_prueba_gratis
  AFTER INSERT ON usuarios
  FOR EACH ROW EXECUTE FUNCTION _trigger_prueba_gratis();
