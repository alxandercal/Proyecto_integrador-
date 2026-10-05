const { Router } = require('express');
const controller = require('./usuarios.controller');
const {
  validarCrearUsuario,
  validarActualizarUsuario,
  validarActivo,
  validarFiltrosUsuarios,
} = require('./usuarios.schema');
const { autenticar, requerirRol } = require('../../middleware/auth.middleware');
const { ROLES } = require('../../utils/roles');

const router = Router();

router.use(autenticar);

// El administrador necesita ver los repartidores disponibles para asignar rutas
router.get('/repartidores', requerirRol(ROLES.ADMINISTRADOR), controller.repartidores);

// Gestión completa de cuentas: solo SuperAdmin
router.use(requerirRol(ROLES.SUPERADMIN));
router.get('/', validarFiltrosUsuarios, controller.listar);
router.get('/:uid', controller.obtener);
router.post('/', validarCrearUsuario, controller.crear);
router.patch('/:uid', validarActualizarUsuario, controller.actualizar);
router.patch('/:uid/activo', validarActivo, controller.cambiarActivo);

module.exports = router;
