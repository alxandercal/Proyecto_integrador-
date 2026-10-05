// Conexión a SQLite. La base de datos es un archivo; no hay servidor.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { env } = require('../config/env');

fs.mkdirSync(path.dirname(env.SQLITE_PATH), { recursive: true });

const db = new Database(env.SQLITE_PATH);

// En SQLite las llaves foráneas vienen apagadas: hay que activarlas en cada conexión
db.pragma('foreign_keys = ON');

// Crea las tablas si todavía no existen (las que ya existen no se modifican)
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

module.exports = db;
