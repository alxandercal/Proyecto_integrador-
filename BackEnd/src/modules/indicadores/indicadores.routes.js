const { Router } = require('express');
const controller = require('./indicadores.controller');
const { autenticar, requerirRol } = require('../../middleware/auth.middleware');
const { ROLES } = require('../../utils/roles');

const router = Router();

// Dashboard del administrador
router.get('/', autenticar, requerirRol(ROLES.ADMINISTRADOR), controller.obtener);

module.exports = router;
