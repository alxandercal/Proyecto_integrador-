const { Router } = require('express');
const controller = require('./rutas.controller');
const { validarAsignacion, validarFechaConsulta } = require('./rutas.schema');
const { autenticar, requerirRol } = require('../../middleware/auth.middleware');
const { ROLES } = require('../../utils/roles');

const router = Router();

router.use(autenticar);

router.post('/asignar', requerirRol(ROLES.ADMINISTRADOR), validarAsignacion, controller.asignar);
router.get('/mi-ruta', requerirRol(ROLES.REPARTIDOR), validarFechaConsulta, controller.miRuta);
router.get('/', requerirRol(ROLES.ADMINISTRADOR), validarFechaConsulta, controller.rutasDelDia);

module.exports = router;
