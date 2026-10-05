const { HttpError } = require('../../utils/httpError');
const { textoObligatorio, idEntero } = require('../../utils/validar');

const TIPOS = ['PAQUETE_DANADO', 'RETRASO', 'DIRECCION_ERRONEA', 'OTRO'];
const ESTADOS_INCIDENCIA = ['ABIERTA', 'RESUELTA'];

// Se identifica el pedido con pedido_id o con la guía
function validarCrearIncidencia(req, res, next) {
  const { pedido_id, guia, tipo, descripcion } = req.body || {};

  if (pedido_id === undefined && !guia) {
    throw new HttpError(400, 'Indica el pedido con pedido_id o guia');
  }
  if (!TIPOS.includes(tipo)) {
    throw new HttpError(400, `Tipo de incidencia no válido. Valores permitidos: ${TIPOS.join(', ')}`);
  }

  req.body = {
    pedido_id: pedido_id !== undefined ? idEntero(pedido_id, 'pedido_id') : undefined,
    guia: guia !== undefined ? textoObligatorio(guia, 'La guía', 30) : undefined,
    tipo,
    descripcion: textoObligatorio(descripcion, 'La descripción', 500),
  };
  next();
}

function validarFiltrosIncidencias(req, res, next) {
  const { estado, tipo, pedido_id } = req.query;
  const limite = req.query.limite === undefined ? 200 : Number(req.query.limite);

  if (estado !== undefined && !ESTADOS_INCIDENCIA.includes(estado)) {
    throw new HttpError(400, `Estado no válido. Valores permitidos: ${ESTADOS_INCIDENCIA.join(', ')}`);
  }
  if (tipo !== undefined && !TIPOS.includes(tipo)) {
    throw new HttpError(400, `Tipo no válido. Valores permitidos: ${TIPOS.join(', ')}`);
  }
  if (!Number.isInteger(limite) || limite < 1 || limite > 500) {
    throw new HttpError(400, 'limite debe ser un entero entre 1 y 500');
  }

  req.filtros = {
    estado,
    tipo,
    pedido_id: pedido_id !== undefined ? idEntero(pedido_id, 'pedido_id') : undefined,
    limite,
  };
  next();
}

module.exports = { TIPOS, validarCrearIncidencia, validarFiltrosIncidencias };
