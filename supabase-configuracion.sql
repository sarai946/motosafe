-- Tabla de configuración general de MotoSafe
CREATE TABLE IF NOT EXISTS configuracion (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clave      TEXT UNIQUE NOT NULL,
  valor      TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE configuracion ENABLE ROW LEVEL SECURITY;

-- Lectura pública (la app necesita leer la config del SOS)
CREATE POLICY "config_select_all" ON configuracion FOR SELECT USING (true);

-- Solo admins pueden escribir
CREATE POLICY "config_write_admin"
  ON configuracion FOR ALL
  USING (EXISTS (SELECT 1 FROM usuarios WHERE auth_id = auth.uid() AND role IN ('admin','superadmin')));

-- Insertar config por defecto del SOS
INSERT INTO configuracion (clave, valor) VALUES (
  'sos_botones',
  '{"ambulancia":{"activo":true,"label":"Ambulancia","color":"bg-red-600","link":"/perfil/demo"},"reten":{"activo":true,"label":"Retén","color":"bg-yellow-600"},"retenes":{"activo":true,"label":"Retenes","color":"bg-blue-700"},"apoyo":{"activo":true,"label":"Apoyo Motero","color":"bg-green-700"}}'
) ON CONFLICT (clave) DO NOTHING;
