const { HttpError } = require('../../utils/httpError');
const { hoy, esFechaValida } = require('../../utils/fechas');
const { textoObligatorio, idEntero } = require('../../utils/validar');

const MAX_PEDIDOS_POR_ASIGNACION = 100;

function normalizarFecha(valor) {
  if (valor === undefined || valor === null || valor === '') return hoy();
  if (!esFechaValida(valor)) {
    throw new HttpError(400, 'fecha_reparto debe tener el formato AAAA-MM-DD');
  }
  return valor;
}

// POST /rutas/asignar -> { pedido_ids: [1, 2], repartidor_uid, fecha_reparto }
function validarAsignacion(req, res, next) {
  const { pedido_ids, repartidor_uid, fecha_reparto } = req.body || {};

  if (!Array.isArray(pedido_ids) || pedido_ids.length === 0 || pedido_ids.length > MAX_PEDIDOS_POR_ASIGNACION) {
    throw new HttpError(400, `pedido_ids debe ser una lista de 1 a ${MAX_PEDIDOS_POR_ASIGNACION} pedidos`);
  }

  req.body = {
    pedido_ids: [...new Set(pedido_ids.map((id) => idEntero(id, 'Cada pedido_id')))],
    repartidor_uid: textoObligatorio(repartidor_uid, 'repartidor_uid', 128),
    fecha_reparto: normalizarFecha(fecha_reparto),
  };
  next();
}

// PATCH /pedidos/:id/asignar -> { repartidor_uid, fecha_reparto } (un solo pedido)
function validarAsignarUno(req, res, next) {
  const { repartidor_uid, fecha_reparto } = req.body || {};
  req.body = {
    pedido_ids: [idEntero(req.params.id)],
    repartidor_uid: textoObligatorio(repartidor_uid, 'repartidor_uid', 128),
    fecha_reparto: normalizarFecha(fecha_reparto),
  };
  next();
}

// ?fecha=AAAA-MM-DD (por defecto, hoy)
function validarFechaConsulta(req, res, next) {
  req.fecha = normalizarFecha(req.query.fecha);
  next();
}

module.exports = { validarAsignacion, validarAsignarUno, validarFechaConsulta };
