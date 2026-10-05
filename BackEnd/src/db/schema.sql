-- =====================================================================
-- Esquema SQLite del sistema de envíos
-- Los usuarios y sus roles NO están aquí: viven en Firestore.
-- Por eso las columnas *_uid guardan el id del documento de Firestore
-- como texto (SQLite no puede validarlo con una llave foránea).
-- =====================================================================

-- ---------------------------------------------------------------------
-- PEDIDO: un envío completo, de un remitente a un destinatario
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedido (
  pedido_id             INTEGER PRIMARY KEY AUTOINCREMENT,
  guia                  TEXT    NOT NULL UNIQUE,
  cliente_uid           TEXT    NOT NULL,   -- quién solicitó el envío (Firestore)
  repartidor_uid        TEXT,               -- NULL hasta que el admin lo asigna

  remitente_nombre      TEXT    NOT NULL,
  remitente_telefono    TEXT,
  direccion_origen      TEXT    NOT NULL,
  destinatario_nombre   TEXT    NOT NULL,
  destinatario_telefono TEXT,
  direccion_envio       TEXT    NOT NULL,   -- dirección de entrega

  estado TEXT NOT NULL DEFAULT 'REGISTRADO'
    CHECK (estado IN ('REGISTRADO','EN_TRANSITO','EN_RUTA','ENTREGADO','NO_ENTREGADO')),

  fecha_registro        TEXT    NOT NULL DEFAULT (datetime('now')),
  fecha_reparto         TEXT,               -- día en que va en la ruta del repartidor
  fecha_entrega         TEXT                -- NULL hasta que se entrega
);

-- ---------------------------------------------------------------------
-- PAQUETE: las piezas físicas de un pedido (un pedido puede tener varias)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS paquete (
  paquete_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id    INTEGER NOT NULL,
  peso_kg      REAL    NOT NULL CHECK (peso_kg > 0),
  largo_cm     REAL,
  ancho_cm     REAL,
  alto_cm      REAL,
  indicaciones TEXT,
  FOREIGN KEY (pedido_id) REFERENCES pedido(pedido_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- HISTORIAL_ESTADO: cada cambio de estado de un pedido (para el rastreo)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS historial_estado (
  historial_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id        INTEGER NOT NULL,
  estado           TEXT    NOT NULL
    CHECK (estado IN ('REGISTRADO','EN_TRANSITO','EN_RUTA','ENTREGADO','NO_ENTREGADO')),
  motivo           TEXT,                    -- se usa cuando la entrega falla
  cambiado_por_uid TEXT    NOT NULL,        -- quién hizo el cambio (Firestore)
  fecha            TEXT    NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pedido_id) REFERENCES pedido(pedido_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- INCIDENCIA: problemas reportados sobre un pedido
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS incidencia (
  incidencia_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id         INTEGER NOT NULL,
  reportado_por_uid TEXT    NOT NULL,       -- cliente o repartidor (Firestore)
  tipo              TEXT    NOT NULL
    CHECK (tipo IN ('PAQUETE_DANADO','RETRASO','DIRECCION_ERRONEA','OTRO')),
  descripcion       TEXT    NOT NULL,
  estado            TEXT    NOT NULL DEFAULT 'ABIERTA'
    CHECK (estado IN ('ABIERTA','RESUELTA')),
  fecha_reporte     TEXT    NOT NULL DEFAULT (datetime('now')),
  fecha_resolucion  TEXT,
  FOREIGN KEY (pedido_id) REFERENCES pedido(pedido_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- ÍNDICES: aceleran las búsquedas más comunes
-- (la columna "guia" ya tiene índice por ser UNIQUE)
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_pedido_cliente    ON pedido(cliente_uid);
CREATE INDEX IF NOT EXISTS idx_pedido_repartidor ON pedido(repartidor_uid, fecha_reparto);
CREATE INDEX IF NOT EXISTS idx_pedido_estado     ON pedido(estado);
CREATE INDEX IF NOT EXISTS idx_paquete_pedido    ON paquete(pedido_id);
CREATE INDEX IF NOT EXISTS idx_historial_pedido  ON historial_estado(pedido_id);
CREATE INDEX IF NOT EXISTS idx_incidencia_pedido ON incidencia(pedido_id);

-- ---------------------------------------------------------------------
-- AUDITORIA: registro de acciones importantes (lo consulta el SuperAdmin)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auditoria (
  auditoria_id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_uid    TEXT NOT NULL,
  actor_rol    TEXT,
  accion       TEXT NOT NULL,
  entidad      TEXT NOT NULL,
  entidad_id   TEXT,
  detalle      TEXT,
  fecha        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(fecha);
