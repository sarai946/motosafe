-- ============================================================
-- MotoSafe — Fix RLS para registro de usuarios
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- ── TABLA: usuarios ─────────────────────────────────────────
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "usuarios_insert"        ON usuarios;
DROP POLICY IF EXISTS "usuarios_select_own"    ON usuarios;
DROP POLICY IF EXISTS "usuarios_update_own"    ON usuarios;
DROP POLICY IF EXISTS "usuarios_select_admin"  ON usuarios;
DROP POLICY IF EXISTS "usuarios_update_admin"  ON usuarios;

CREATE POLICY "usuarios_insert"
  ON usuarios FOR INSERT WITH CHECK (true);

CREATE POLICY "usuarios_select_own"
  ON usuarios FOR SELECT
  USING (auth_id = auth.uid());

CREATE POLICY "usuarios_update_own"
  ON usuarios FOR UPDATE
  USING (auth_id = auth.uid());

CREATE POLICY "usuarios_select_admin"
  ON usuarios FOR SELECT
  USING (EXISTS (SELECT 1 FROM usuarios u WHERE u.auth_id = auth.uid() AND u.role = 'admin'));

-- ── TABLA: perfiles ─────────────────────────────────────────
ALTER TABLE perfiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "perfiles_insert"          ON perfiles;
DROP POLICY IF EXISTS "perfiles_select_own"      ON perfiles;
DROP POLICY IF EXISTS "perfiles_update_own"      ON perfiles;
DROP POLICY IF EXISTS "perfiles_select_publico"  ON perfiles;

CREATE POLICY "perfiles_insert"
  ON perfiles FOR INSERT WITH CHECK (true);

CREATE POLICY "perfiles_select_publico"
  ON perfiles FOR SELECT USING (true);

CREATE POLICY "perfiles_update_own"
  ON perfiles FOR UPDATE
  USING (user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1));

-- ── TABLA: motocicletas ──────────────────────────────────────
ALTER TABLE motocicletas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "motocicletas_insert"     ON motocicletas;
DROP POLICY IF EXISTS "motocicletas_select_own" ON motocicletas;
DROP POLICY IF EXISTS "motocicletas_update_own" ON motocicletas;

CREATE POLICY "motocicletas_insert"
  ON motocicletas FOR INSERT WITH CHECK (true);

CREATE POLICY "motocicletas_select_own"
  ON motocicletas FOR SELECT
  USING (user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1));

CREATE POLICY "motocicletas_update_own"
  ON motocicletas FOR UPDATE
  USING (user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1));

-- ── TABLA: contactos_emergencia ─────────────────────────────
ALTER TABLE contactos_emergencia ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contactos_insert"     ON contactos_emergencia;
DROP POLICY IF EXISTS "contactos_select_own" ON contactos_emergencia;
DROP POLICY IF EXISTS "contactos_update_own" ON contactos_emergencia;
DROP POLICY IF EXISTS "contactos_delete_own" ON contactos_emergencia;

CREATE POLICY "contactos_insert"
  ON contactos_emergencia FOR INSERT WITH CHECK (true);

CREATE POLICY "contactos_select_own"
  ON contactos_emergencia FOR SELECT
  USING (user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1));

CREATE POLICY "contactos_update_own"
  ON contactos_emergencia FOR UPDATE
  USING (user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1));

CREATE POLICY "contactos_delete_own"
  ON contactos_emergencia FOR DELETE
  USING (user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1));

-- ── TABLA: info_medica ───────────────────────────────────────
ALTER TABLE info_medica ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "info_medica_insert"          ON info_medica;
DROP POLICY IF EXISTS "info_medica_select_publico"  ON info_medica;
DROP POLICY IF EXISTS "info_medica_update_own"      ON info_medica;

CREATE POLICY "info_medica_insert"
  ON info_medica FOR INSERT WITH CHECK (true);

CREATE POLICY "info_medica_select_publico"
  ON info_medica FOR SELECT USING (true);

CREATE POLICY "info_medica_update_own"
  ON info_medica FOR UPDATE
  USING (user_id = (SELECT id FROM usuarios WHERE auth_id = auth.uid() LIMIT 1));
