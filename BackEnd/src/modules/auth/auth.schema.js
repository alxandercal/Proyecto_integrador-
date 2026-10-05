const { HttpError } = require('../../utils/httpError');
const { textoObligatorio, correoValido } = require('../../utils/validar');
const { validarContrasena } = require('../usuarios/usuarios.schema');

function validarRegistro(req, res, next) {
  const { nombre, apellido, email, password } = req.body;
  req.body.nombre = textoObligatorio(nombre, 'El nombre', 60);
  req.body.apellido = textoObligatorio(apellido, 'El apellido', 60);
  if (!correoValido(email)) throw new HttpError(400, 'El correo no es válido');
  req.body.email = email.trim().toLowerCase();
  validarContrasena(password);
  next();
}

module.exports = { validarRegistro };
