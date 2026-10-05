const repository = require('./incidencias.repository');
const pedidosRepository = require('../pedidos/pedidos.repository');
const auditoria = require('../auditoria/auditoria.repository');
const { HttpError } = require('../../utils/httpError');
const { ROLES } = require('../../utils/roles');

const esAdmin = (usuario) => usuario.rol === ROLES.ADMINISTRADOR || usuario.rol === ROLES.SUPERADMIN;

class IncidenciasService {
  crear(usuario, { pedido_id, guia, tipo, descripcion }) {
    const pedido = pedido_id !== undefined
      ? pedidosRepository.obtenerPorId(pedido_id)
      : pedidosRepository.obtenerPorGuia(guia);

    // El cliente solo reporta sobre sus envíos y el repartidor sobre los que tiene asignados
    const puedeReportar =
      pedido &&
      (esAdmin(usuario) ||
        (usuario.rol === ROLES.CLIENTE && pedido.cliente_uid === usuario.uid) ||
        (usuario.rol === ROLES.REPARTIDOR && pedido.repartidor_uid === usuario.uid));

    if (!puedeReportar) throw new HttpError(404, 'Pedido no encontrado');

    const incidencia = repository.crear(pedido.pedido_id, usuario.uid, tipo, descripcion);
    auditoria.registrar(usuario, 'CREAR_INCIDENCIA', 'incidencia', incidencia.incidencia_id, { tipo, pedido_id: pedido.pedido_id });
    return incidencia;
  }

  listar(usuario, filtros) {
    const f = { ...filtros };
    if (usuario.rol === ROLES.CLIENTE) {
      f.cliente_uid = usuario.uid;           // incidencias de sus envíos
    } else if (usuario.rol === ROLES.REPARTIDOR) {
      f.reportado_por_uid = usuario.uid;     // las que él reportó
    } else if (!esAdmin(usuario)) {
      throw new HttpError(403, 'Acceso denegado: permisos insuficientes');
    }
    return repository.buscar(f);
  }

  resolver(id, actor) {
    const incidencia = repository.obtenerPorId(id);
    if (!incidencia) throw new HttpError(404, 'Incidencia no encontrada');
    if (incidencia.estado === 'RESUELTA') throw new HttpError(409, 'La incidencia ya está resuelta');

    repository.resolver(id);
    auditoria.registrar(actor, 'RESOLVER_INCIDENCIA', 'incidencia', id, null);
    return repository.obtenerPorId(id);
  }
}

module.exports = new IncidenciasService();
