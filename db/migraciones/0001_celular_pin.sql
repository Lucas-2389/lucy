-- Migración para una base ya creada: el cliente entra con celular + PIN (antes correo + código).
-- Uso: npx wrangler d1 execute mama-lucy-db --remote --file=db/migraciones/0001_celular_pin.sql
ALTER TABLE usuarios ADD COLUMN celular TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_celular ON usuarios(celular);
DROP TABLE IF EXISTS codigos_acceso;
