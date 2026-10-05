const db = require('../../db/sqlite');
const { firestore } = require('../../config/firebase');

const TIMEOUT_MS = 5000;

// Evita que la respuesta se quede esperando si una base de datos no contesta
function conTiempoLimite(promesa) {
  return Promise.race([
    promesa,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('tiempo de espera agotado')), TIMEOUT_MS)
    ),
  ]);
}

async function revisarSqlite() {
  db.prepare('SELECT COUNT(*) AS total FROM pedido').get();
}

async function revisarFirestore() {
  await conTiempoLimite(firestore.collection('usuarios').limit(1).get());
}

// GET /health: confirma que el servidor y las dos bases de datos responden
async function getHealth(req, res) {
  const estado = { servidor: 'ok' };

  for (const [nombre, revisar] of [['sqlite', revisarSqlite], ['firestore', revisarFirestore]]) {
    try {
      await revisar();
      estado[nombre] = 'ok';
    } catch (e) {
      estado[nombre] = 'error: ' + e.message;
    }
  }

  const todoBien = estado.sqlite === 'ok' && estado.firestore === 'ok';
  res.status(todoBien ? 200 : 503).json(estado);
}

module.exports = { getHealth };
