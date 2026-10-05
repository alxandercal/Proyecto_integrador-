const { Router } = require('express');
const controller = require('./incidencias.controller');
const { validarCrearIncidencia, validarFiltrosIncidencias } = require('./incidencias.schema');
const { autenticar, requerirRol } = require('../../middleware/auth.middleware');
const { ROLES } = require('../../utils/roles');

const router = Router();

router.use(autenticar);

const quienesReportan = requerirRol(ROLES.CLIENTE, ROLES.REPARTIDOR, ROLES.ADMINISTRADOR);

router.post('/', quienesReportan, validarCrearIncidencia, controller.crear);
router.get('/', quienesReportan, validarFiltrosIncidencias, controller.listar);
router.patch('/:id/resolver', requerirRol(ROLES.ADMINISTRADOR), controller.resolver);

module.exports = router;
