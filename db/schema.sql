-- Mama Lucy · esquema de D1
-- Montos en céntimos (enteros) para evitar errores de redondeo: S/ 18.00 = 1800.

DROP TABLE IF EXISTS visitas;
DROP TABLE IF EXISTS items;
DROP TABLE IF EXISTS comandas;
DROP TABLE IF EXISTS comensales;
DROP TABLE IF EXISTS atenciones;
DROP TABLE IF EXISTS mesas;
DROP TABLE IF EXISTS platos;
DROP TABLE IF EXISTS categorias;
DROP TABLE IF EXISTS codigos_acceso;
DROP TABLE IF EXISTS usuarios;

-- Clientes y personal. Rol: cliente | mozo | cocinero | admin
CREATE TABLE usuarios (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre       TEXT NOT NULL,
  email        TEXT UNIQUE,              -- clientes (inicio de sesión con código)
  usuario      TEXT UNIQUE,              -- personal (inicio de sesión con PIN)
  pin_hash     TEXT,                     -- SHA-256 del PIN del personal
  rol          TEXT NOT NULL CHECK (rol IN ('cliente','mozo','cocinero','admin')),
  qr_token     TEXT UNIQUE,              -- lo que contiene el QR del cliente
  activo       INTEGER NOT NULL DEFAULT 1,
  creado_en    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Códigos de un solo uso para el inicio de sesión del cliente (RF-10)
CREATE TABLE codigos_acceso (
  email      TEXT PRIMARY KEY,
  codigo     TEXT NOT NULL,
  intentos   INTEGER NOT NULL DEFAULT 0,
  expira_en  TEXT NOT NULL
);

-- Carta (RF-01)
CREATE TABLE categorias (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre  TEXT NOT NULL,
  orden   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE platos (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_id  INTEGER NOT NULL REFERENCES categorias(id),
  nombre        TEXT NOT NULL,
  descripcion   TEXT NOT NULL DEFAULT '',
  precio        INTEGER NOT NULL CHECK (precio >= 0),   -- céntimos
  disponible    INTEGER NOT NULL DEFAULT 1,
  destacado     INTEGER NOT NULL DEFAULT 0,              -- menú del día
  foto_key      TEXT,                                    -- clave en R2
  orden         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE mesas (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  numero  INTEGER NOT NULL UNIQUE,
  zona    TEXT NOT NULL DEFAULT 'Salón principal'
);

-- Atención por mesa (RF-02). Estado: abierta | cobrada | cancelada
CREATE TABLE atenciones (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  mesa_id     INTEGER NOT NULL REFERENCES mesas(id),
  mozo_id     INTEGER NOT NULL REFERENCES usuarios(id),
  estado      TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta','cobrada','cancelada')),
  abierta_en  TEXT NOT NULL DEFAULT (datetime('now')),
  cerrada_en  TEXT
);
-- Solo una atención abierta por mesa
CREATE UNIQUE INDEX ux_atencion_abierta ON atenciones(mesa_id) WHERE estado = 'abierta';

-- Comensales de una atención; cliente_id se llena al validar su QR (RF-06)
CREATE TABLE comensales (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  atencion_id  INTEGER NOT NULL REFERENCES atenciones(id),
  numero       INTEGER NOT NULL,
  nombre       TEXT,
  cliente_id   INTEGER REFERENCES usuarios(id)
);

-- Comanda enviada a cocina (RF-03/04/05). pendiente → preparacion → lista → entregada
CREATE TABLE comandas (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  atencion_id    INTEGER NOT NULL REFERENCES atenciones(id),
  estado         TEXT NOT NULL DEFAULT 'pendiente'
                 CHECK (estado IN ('pendiente','preparacion','lista','entregada','cancelada')),
  enviada_en     TEXT NOT NULL DEFAULT (datetime('now')),
  actualizada_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Platos pedidos, asignados a un comensal (consumo individual)
-- comanda_id NULL = todavía no enviado a cocina
CREATE TABLE items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  atencion_id   INTEGER NOT NULL REFERENCES atenciones(id),
  comensal_id   INTEGER NOT NULL REFERENCES comensales(id),
  plato_id      INTEGER NOT NULL REFERENCES platos(id),
  cantidad      INTEGER NOT NULL CHECK (cantidad > 0),
  precio        INTEGER NOT NULL,          -- precio unitario al momento del pedido
  observacion   TEXT NOT NULL DEFAULT '',
  comanda_id    INTEGER REFERENCES comandas(id)
);

-- Visitas de fidelización (RF-07/08)
-- estado: pendiente (QR escaneado) → validada (confirmada) | cancelada
-- Una visita por cliente por día: índice único (cliente_id, fecha)
CREATE TABLE visitas (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id     INTEGER NOT NULL REFERENCES usuarios(id),
  atencion_id    INTEGER NOT NULL REFERENCES atenciones(id),
  comensal_id    INTEGER NOT NULL REFERENCES comensales(id),
  fecha          TEXT NOT NULL,                       -- YYYY-MM-DD (hora de Lima)
  estado         TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','validada','cancelada')),
  consumo        INTEGER NOT NULL DEFAULT 0,          -- consumo individual del titular (céntimos)
  descuento      INTEGER NOT NULL DEFAULT 0,          -- descuento aplicado (céntimos)
  canje          INTEGER NOT NULL DEFAULT 0,          -- 1 = en esta visita se usó el 20 %
  escaneada_por  INTEGER REFERENCES usuarios(id),
  escaneada_en   TEXT NOT NULL DEFAULT (datetime('now')),
  validada_por   INTEGER REFERENCES usuarios(id),
  validada_en    TEXT
);
CREATE UNIQUE INDEX ux_visita_dia ON visitas(cliente_id, fecha) WHERE estado <> 'cancelada';
CREATE INDEX ix_visitas_cliente ON visitas(cliente_id, estado);
CREATE INDEX ix_items_atencion ON items(atencion_id);
CREATE INDEX ix_comandas_estado ON comandas(estado);
