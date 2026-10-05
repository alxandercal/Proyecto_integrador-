const { HttpError } = require('../../utils/httpError');
const { LISTA_ROLES } = require('../../utils/roles');
const { textoObligatorio, correoValido } = require('../../utils/validar');

function validarContrasena(password) {
  if (typeof password !== 'string' || password.length < 6) {
    throw new HttpError(400, 'La contraseña debe tener al menos 6 caracteres');
  }
}

function validarCrearUsuario(req, res, next) {
  const { nombre, apellido, email, password, rol } = req.body;
  req.body.nombre = textoObligatorio(nombre, 'El nombre', 60);
  req.body.apellido = textoObligatorio(apellido, 'El apellido', 60);
  if (!correoValido(email)) throw new HttpError(400, 'El correo no es válido');
  req.body.email = email.trim().toLowerCase();
  validarContrasena(password);
  if (!LISTA_ROLES.includes(rol)) {
    throw new HttpError(400, `Rol no válido. Valores permitidos: ${LISTA_ROLES.join(', ')}`);
  }
  next();
}

function validarActualizarUsuario(req, res, next) {
  const { nombre, apellido, rol } = req.body;
  if (nombre === undefined && apellido === undefined && rol === undefined) {
    throw new HttpError(400, 'Indica al menos un campo a actualizar: nombre, apellido o rol');
  }
  if (nombre !== undefined) req.body.nombre = textoObligatorio(nombre, 'El nombre', 60);
  if (apellido !== undefined) req.body.apellido = textoObligatorio(apellido, 'El apellido', 60);
  if (rol !== undefined && !LISTA_ROLES.includes(rol)) {
    throw new HttpError(400, `Rol no válido. Valores permitidos: ${LISTA_ROLES.join(', ')}`);
  }
  next();
}

function validarActivo(req, res, next) {
  if (typeof req.body.activo !== 'boolean') {
    throw new HttpError(400, 'activo debe ser true o false');
  }
  next();
}

function validarFiltrosUsuarios(req, res, next) {
  const { rol, activo } = req.query;
  if (rol !== undefined && !LISTA_ROLES.includes(rol)) {
    throw new HttpError(400, `Rol no válido. Valores permitidos: ${LISTA_ROLES.join(', ')}`);
  }
  if (activo !== undefined && activo !== 'true' && activo !== 'false') {
    throw new HttpError(400, 'activo debe ser true o false');
  }
  next();
}

module.exports = {
  validarContrasena,
  validarCrearUsuario,
  validarActualizarUsuario,
  validarActivo,
  validarFiltrosUsuarios,
};
