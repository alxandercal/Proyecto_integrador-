const { HttpError } = require('../../utils/httpError');
const { esFechaValida } = require('../../utils/fechas');
const { ESTADOS } = require('./pedidos.estados');
const {
  textoObligatorio,
  textoOpcional,
  numeroPositivoOpcional,
} = require('../../utils/validar');

const MAX_PAQUETES = 20;

function validarCrearPedido(req, res, next) {
  const b = req.body || {};

  if (!Array.isArray(b.paquetes) || b.paquetes.length === 0) {
    throw new HttpError(400, 'Debe incluir al menos un paquete con su peso_kg');
  }
  if (b.paquetes.length > MAX_PAQUETES) {
    throw new HttpError(400, `Un pedido puede tener máximo ${MAX_PAQUETES} paquetes`);
  }

  const datos = {
    remitente_nombre: textoObligatorio(b.remitente_nombre, 'El nombre del remitente', 100),
    remitente_telefono: textoOpcional(b.remitente_telefono, 'El teléfono del remitente', 20),
    direccion_origen: textoObligatorio(b.direccion_origen, 'La dirección de origen', 200),
    destinatario_nombre: textoObligatorio(b.destinatario_nombre, 'El nombre del destinatario', 100),
    destinatario_telefono: textoOpcional(b.destinatario_telefono, 'El teléfono del destinatario', 20),
    direccion_envio: textoObligatorio(b.direccion_envio, 'La dirección de envío', 200),
    paquetes: b.paquetes.map((pkg) => {
      if (!pkg || typeof pkg.peso_kg !== 'number' || !Number.isFinite(pkg.peso_kg) || pkg.peso_kg <= 0) {
        throw new HttpError(400, 'Cada paquete debe contener un peso_kg numérico mayor a 0');
      }
      return {
        peso_kg: pkg.peso_kg,
        largo_cm: numeroPositivoOpcional(pkg.largo_cm, 'largo_cm'),
        ancho_cm: numeroPositivoOpcional(pkg.ancho_cm, 'ancho_cm'),
        alto_cm: numeroPositivoOpcional(pkg.alto_cm, 'alto_cm'),
        indicaciones: textoOpcional(pkg.indicaciones, 'Las indicaciones', 300),
      };
    }),
  };

  req.body = datos;
  next();
}

function validarActualizarEstado(req, res, next) {
  const { estado, motivo } = req.body || {};

  if (!estado || !ESTADOS.includes(estado)) {
    throw new HttpError(400, `Estado no válido. Valores permitidos: ${ESTADOS.join(', ')}`);
  }

  // Cuando la entrega falla, el motivo es obligatorio
  req.body.motivo =
    estado === 'NO_ENTREGADO'
      ? textoObligatorio(motivo, 'El motivo de la entrega fallida', 300)
      : textoOpcional(motivo, 'El motivo', 300);

  next();
}

// Filtros de búsqueda para GET /pedidos
function validarFiltrosPedidos(req, res, next) {
  const { estado, q, desde, hasta, fecha_reparto } = req.query;
  const limite = req.query.limite === undefined ? 200 : Number(req.query.limite);

  if (estado !== undefined && !ESTADOS.includes(estado)) {
    throw new HttpError(400, `Estado no válido. Valores permitidos: ${ESTADOS.join(', ')}`);
  }
  for (const [nombre, valor] of [['desde', desde], ['hasta', hasta], ['fecha_reparto', fecha_reparto]]) {
    if (valor !== undefined && !esFechaValida(valor)) {
      throw new HttpError(400, `${nombre} debe tener el formato AAAA-MM-DD`);
    }
  }
  if (!Number.isInteger(limite) || limite < 1 || limite > 500) {
    throw new HttpError(400, 'limite debe ser un entero entre 1 y 500');
  }
  if (q !== undefined && (typeof q !== 'string' || q.length > 100)) {
    throw new HttpError(400, 'q no es válido');
  }

  req.filtros = { estado, q: q?.trim() || undefined, desde, hasta, fecha_reparto, limite };
  next();
}

module.exports = { validarCrearPedido, validarActualizarEstado, validarFiltrosPedidos };
