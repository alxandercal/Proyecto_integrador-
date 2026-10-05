const { Router } = require('express');
const controller = require('./auditoria.controller');
const { autenticar, requerirRol } = require('../../middleware/auth.middleware');
const { ROLES } = require('../../utils/roles');

const router = Router();

// Solo el SuperAdmin consulta los registros de auditoría
router.get('/', autenticar, requerirRol(ROLES.SUPERADMIN), controller.listar);

module.exports = router;
