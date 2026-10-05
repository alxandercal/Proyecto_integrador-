const { Router } = require('express');
const controller = require('./auth.controller');
const { validarRegistro } = require('./auth.schema');
const { autenticar, requerirRol } = require('../../middleware/auth.middleware');
const { ROLES } = require('../../utils/roles');

const router = Router();

// El inicio de sesión lo hace el Front-End directamente con Firebase (ver FrontEnd/assets/js/auth.js)
router.post('/registro', validarRegistro, controller.registrarUsuario);
router.get('/me', autenticar, controller.perfil);
router.post('/baja', autenticar, requerirRol(ROLES.CLIENTE), controller.darDeBaja);

module.exports = router;
