// Lee y valida las variables de entorno. Es el único archivo que toca process.env.
const path = require('path');
const dotenv = require('dotenv');

// Carga BackEnd/.env sin importar desde qué carpeta se ejecute el servidor
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const raiz = path.resolve(__dirname, '../../'); // carpeta BackEnd

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('El puerto debe ser válido');
}

const llave = process.env.FIREBASE_PRIVATE_KEY;

const env = Object.freeze({
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: port,
  API_PREFIX: process.env.API_PREFIX || '/api',

  // Ruta absoluta del archivo SQLite
  SQLITE_PATH: path.resolve(raiz, process.env.SQLITE_PATH || 'data/envios.db'),

  // Credenciales de Firebase: se usan las variables del .env y, si faltan, el archivo JSON
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
  // En el .env los saltos de línea de la llave vienen como \n escritos; aquí se restauran
  FIREBASE_PRIVATE_KEY: llave ? llave.replace(/\\n/g, '\n') : undefined,
  FIREBASE_KEY_PATH: path.resolve(raiz, process.env.FIREBASE_KEY_PATH || 'serviceAccountKey.json'),
});

module.exports = { env };
