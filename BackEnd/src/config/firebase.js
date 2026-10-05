// Conexión a Firebase con el SDK de administrador (solo se usa desde el servidor)
const fs = require('fs');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { env } = require('./env');

function leerCredenciales() {
  // 1) Variables del .env
  if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
    return {
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: env.FIREBASE_PRIVATE_KEY,
    };
  }
  // 2) Archivo serviceAccountKey.json en BackEnd/
  if (fs.existsSync(env.FIREBASE_KEY_PATH)) {
    return JSON.parse(fs.readFileSync(env.FIREBASE_KEY_PATH, 'utf8'));
  }
  throw new Error(
    'Faltan las credenciales de Firebase: define FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL y ' +
      'FIREBASE_PRIVATE_KEY en BackEnd/.env, o coloca serviceAccountKey.json en BackEnd/'
  );
}

if (!getApps().length) {
  initializeApp({ credential: cert(leerCredenciales()) });
}

const firestore = getFirestore();
// Ignora campos undefined al guardar en vez de lanzar error
firestore.settings({ ignoreUndefinedProperties: true });

const auth = getAuth();

module.exports = { firestore, auth };
