-- ============================================================
-- MotoSafe — Sistema de Ambulancias tipo Didi
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- ── Tabla de conductores/centrales de ambulancia ─────────────
CREATE TABLE IF NOT EXISTS conductores_ambulancia (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_id          UUID UNIQUE,                    -- Supabase Auth UID
  nombres          TEXT NOT NULL,
  apellidos        TEXT NOT NULL,
  celular          TEXT NOT NULL,
  email            TEXT,
  empresa          TEXT NOT NULL,
  nit              TEXT,
  numero_hab       TEXT,                           -- número de habilitación
  placa_ambulancia TEXT NOT NULL,
  tipo_ambulancia  TEXT DEFAULT 'BASICA'
                   CHECK (tipo_ambulancia IN ('BASICA','MEDICALIZADA','NEONATAL','BARIATRICA')),
  ciudad           TEXT,
  departamento     TEXT,
  lat              DOUBLE PRECISION,              -- ubicación actual del conductor
  lng              DOUBLE PRECISION,
  estado           TEXT DEFAULT 'INACTIVO'
                   CHECK (estado IN ('ACTIVO','INACTIVO','BLOQUEADO','OCUPADO')),
  verificado       BOOLEAN DEFAULT false,
  disponible       BOOLEAN DEFAULT true,
  calificacion     DECIMAL(3,2) DEFAULT 5.0,
  total_servicios  INTEGER DEFAULT 0,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ── Tabla de solicitudes de ambulancia ───────────────────────
CREATE TABLE IF NOT EXISTS solicitudes_ambulancia (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Datos del accidentado
  accidentado_user_id   TEXT,
  accidentado_nombres   TEXT,
  accidentado_apellidos TEXT,
  accidentado_placa     TEXT,
  accidentado_sangre    TEXT,
  accidentado_eps       TEXT,
  accidentado_alergias  TEXT,
  -- Ubicación del accidente
  lat                   DOUBLE PRECISION,
  lng                   DOUBLE PRECISION,
  direccion             TEXT,
  maps_url              TEXT,
  foto_url              TEXT,
  -- Estado del flujo
  estado                TEXT DEFAULT 'PENDIENTE'
                        CHECK (estado IN ('PENDIENTE','ACEPTADA','EN_CAMINO','COMPLETADA','CANCELADA')),
  -- Conductor asignado
  conductor_id          UUID REFERENCES conductores_ambulancia(id) ON DELETE SET NULL,
  aceptada_at           TIMESTAMPTZ,
  completada_at         TIMESTAMPTZ,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado     ON solicitudes_ambulancia(estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_created    ON solicitudes_ambulancia(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conductores_estado     ON conductores_ambulancia(estado);
CREATE INDEX IF NOT EXISTS idx_conductores_ciudad     ON conductores_ambulancia(ciudad);

-- RLS
ALTER TABLE conductores_ambulancia  ENABLE ROW LEVEL SECURITY;
ALTER TABLE solicitudes_ambulancia  ENABLE ROW LEVEL SECURITY;

-- Conductores: lectura pública, escritura propia
DROP POLICY IF EXISTS "conductores_select_all"   ON conductores_ambulancia;
DROP POLICY IF EXISTS "conductores_insert_all"   ON conductores_ambulancia;
DROP POLICY IF EXISTS "conductores_update_own"   ON conductores_ambulancia;

CREATE POLICY "conductores_select_all"
  ON conductores_ambulancia FOR SELECT USING (true);

CREATE POLICY "conductores_insert_all"
  ON conductores_ambulancia FOR INSERT WITH CHECK (true);

CREATE POLICY "conductores_update_own"
  ON conductores_ambulancia FOR UPDATE
  USING (auth_id = auth.uid() OR
    EXISTS (SELECT 1 FROM usuarios WHERE auth_id = auth.uid() AND role IN ('admin','superadmin')));

-- Solicitudes: lectura y escritura abierta (es emergencia)
DROP POLICY IF EXISTS "solicitudes_lectura"      ON solicitudes_ambulancia;
DROP POLICY IF EXISTS "solicitudes_insertar"     ON solicitudes_ambulancia;
DROP POLICY IF EXISTS "solicitudes_actualizar"   ON solicitudes_ambulancia;

CREATE POLICY "solicitudes_lectura"
  ON solicitudes_ambulancia FOR SELECT USING (true);

CREATE POLICY "solicitudes_insertar"
  ON solicitudes_ambulancia FOR INSERT WITH CHECK (true);

CREATE POLICY "solicitudes_actualizar"
  ON solicitudes_ambulancia FOR UPDATE USING (true);

-- Realtime para notificaciones en tiempo real
ALTER PUBLICATION supabase_realtime ADD TABLE solicitudes_ambulancia;
ALTER PUBLICATION supabase_realtime ADD TABLE conductores_ambulancia;
