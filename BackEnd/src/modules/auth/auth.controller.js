const usuarios = require('../usuarios/usuarios.service');
const { ROLES } = require('../../utils/roles');

class AuthController {
  // Registro público: siempre crea una cuenta de CLIENTE (el rol no se recibe del exterior)
  async registrarUsuario(req, res) {
    const { nombre, apellido, email, password } = req.body;
    const usuario = await usuarios.crear({ nombre, apellido, email, password, rol: ROLES.CLIENTE });
    res.status(201).json({ mensaje: 'Usuario registrado con éxito', uid: usuario.uid });
  }

  // Perfil del usuario autenticado (el Front-End lo usa para saber a qué pantalla enviarlo)
  perfil(req, res) {
    const { uid, email, nombre, apellido, rol } = req.user;
    res.json({ uid, email, nombre, apellido, rol });
  }

  // Baja lógica de la propia cuenta del cliente
  async darDeBaja(req, res) {
    await usuarios.darDeBajaPropia(req.user);
    res.json({ mensaje: 'Tu cuenta fue desactivada. Tus envíos anteriores se conservan en el sistema.' });
  }
}

module.exports = new AuthController();
