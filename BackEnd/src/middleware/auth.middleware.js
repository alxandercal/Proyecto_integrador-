const { auth, firestore } = require('../config/firebase');
const { HttpError } = require('../utils/httpError');
const { ROLES } = require('../utils/roles');

// Verifica el token de Firebase y carga el perfil del usuario desde Firestore
async function autenticar(req, res, next) {
  const encabezado = req.headers.authorization || '';
  if (!encabezado.startsWith('Bearer ')) {
    throw new HttpError(401, 'Token de autenticación no proporcionado');
  }

  let decodificado;
  try {
    decodificado = await auth.verifyIdToken(encabezado.slice(7));
  } catch {
    throw new HttpError(401, 'Token inválido o expirado');
  }

  const doc = await firestore.collection('usuarios').doc(decodificado.uid).get();
  // Una cuenta creada directamente en Firebase (sin pasar por /auth/registro) no tiene perfil
  if (!doc.exists) {
    throw new HttpError(403, 'La cuenta no está registrada en el sistema');
  }

  const perfil = doc.data();
  if (perfil.activo === false) {
    throw new HttpError(403, 'La cuenta está desactivada');
  }

  req.user = {
    uid: decodificado.uid,
    email: decodificado.email || perfil.email,
    nombre: perfil.nombre,
    apellido: perfil.apellido,
    rol: perfil.rol || ROLES.CLIENTE, // cuentas antiguas sin rol se tratan como cliente
  };
  next();
}

// Permite el paso solo a los roles indicados. El SuperAdmin tiene acceso a todo.
function requerirRol(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user) throw new HttpError(401, 'No autenticado');
    if (req.user.rol === ROLES.SUPERADMIN || rolesPermitidos.includes(req.user.rol)) {
      return next();
    }
    throw new HttpError(403, 'Acceso denegado: permisos insuficientes');
  };
}

module.exports = { autenticar, requerirRol };
