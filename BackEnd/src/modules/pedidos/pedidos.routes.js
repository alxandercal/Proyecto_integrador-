const { Router } = require('express');
const controller = require('./pedidos.controller');
const { validarCrearPedido, validarActualizarEstado, validarFiltrosPedidos } = require('./pedidos.schema');
const { validarAsignarUno } = require('../rutas/rutas.schema');
const { autenticar, requerirRol } = require('../../middleware/auth.middleware');
const { ROLES } = require('../../utils/roles');

const router = Router();

// Consulta pública de rastreo de envío (no requiere sesión)
router.get('/rastreo/:guia', controller.rastrear);

// Rutas protegidas
router.use(autenticar);

router.post('/', requerirRol(ROLES.CLIENTE), validarCrearPedido, controller.crear);
router.get('/', validarFiltrosPedidos, controller.listar);
router.get('/:id', controller.detalle);
router.patch('/:id/estado', requerirRol(ROLES.REPARTIDOR, ROLES.ADMINISTRADOR), validarActualizarEstado, controller.actualizarEstado);
router.patch('/:id/asignar', requerirRol(ROLES.ADMINISTRADOR), validarAsignarUno, controller.asignarRepartidor);

module.exports = router;
