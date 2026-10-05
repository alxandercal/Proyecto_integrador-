const crypto = require('crypto');
const repository = require('./pedidos.repository');
const auditoria = require('../auditoria/auditoria.repository');
const { HttpError } = require('../../utils/httpError');
const { ROLES } = require('../../utils/roles');
const { TRANSICIONES } = require('./pedidos.estados');

const CARACTERES_GUIA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

const esAdmin = (usuario) => usuario.rol === ROLES.ADMINISTRADOR || usuario.rol === ROLES.SUPERADMIN;

class PedidosService {
  generarGuia() {
    let codigo = 'ENV-';
    for (let i = 0; i < 6; i++) {
      codigo += CARACTERES_GUIA[crypto.randomInt(CARACTERES_GUIA.length)];
    }
    return codigo;
  }

  crearPedido(clienteUid, datosPedido) {
    // La guía es única en la base de datos; si por casualidad se repite, se genera otra
    for (let intento = 0; intento < 5; intento++) {
      try {
        const resultado = repository.crearPedidoConPaquetes(
          { ...datosPedido, guia: this.generarGuia() },
          datosPedido.paquetes,
          clienteUid
        );
        auditoria.registrar({ uid: clienteUid, rol: ROLES.CLIENTE }, 'CREAR_PEDIDO', 'pedido', resultado.pedido_id, { guia: resultado.guia });
        return resultado;
      } catch (error) {
        if (error.code !== 'SQLITE_CONSTRAINT_UNIQUE') throw error;
      }
    }
    throw new HttpError(500, 'No se pudo generar una guía única, intenta de nuevo');
  }

  rastrear(guia) {
    const resultado = repository.obtenerRastreoPublico(guia);
    if (!resultado) {
      throw new HttpError(404, 'No se encontró ningún pedido con la guía proporcionada');
    }
    return resultado;
  }

  // Cada rol ve solo lo que le corresponde
  listar(usuario, filtros) {
    const f = { ...filtros };
    if (usuario.rol === ROLES.CLIENTE) {
      f.cliente_uid = usuario.uid;
    } else if (usuario.rol === ROLES.REPARTIDOR) {
      f.repartidor_uid = usuario.uid;
    } else if (!esAdmin(usuario)) {
      throw new HttpError(403, 'Acceso denegado: permisos insuficientes');
    }
    return repository.buscar(f);
  }

  detalle(id, usuario) {
    const pedido = repository.obtenerPorId(id);
    const tieneAcceso =
      pedido &&
      (esAdmin(usuario) ||
        (usuario.rol === ROLES.CLIENTE && pedido.cliente_uid === usuario.uid) ||
        (usuario.rol === ROLES.REPARTIDOR && pedido.repartidor_uid === usuario.uid));

    // Se responde 404 también cuando no hay permiso, para no revelar qué pedidos existen
    if (!tieneAcceso) throw new HttpError(404, 'Pedido no encontrado');
    return repository.obtenerDetalle(pedido);
  }

  actualizarEstado(id, estado, motivo, usuario) {
    const pedido = repository.obtenerPorId(id);
    if (!pedido) throw new HttpError(404, 'Pedido no encontrado');

    if (usuario.rol === ROLES.REPARTIDOR && pedido.repartidor_uid !== usuario.uid) {
      throw new HttpError(403, 'Este pedido no está asignado a ti');
    }

    if (!TRANSICIONES[pedido.estado].includes(estado)) {
      const mensaje =
        estado === 'EN_RUTA'
          ? 'Para pasar un pedido a EN_RUTA asígnalo a un repartidor'
          : `No se puede cambiar un pedido de ${pedido.estado} a ${estado}`;
      throw new HttpError(409, mensaje);
    }

    repository.actualizarEstado(id, estado, motivo, usuario.uid);
    auditoria.registrar(usuario, 'CAMBIAR_ESTADO', 'pedido', id, { de: pedido.estado, a: estado, motivo });
  }
}

module.exports = new PedidosService();
