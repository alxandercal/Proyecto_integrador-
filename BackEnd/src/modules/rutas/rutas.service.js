const repository = require('./rutas.repository');
const pedidosRepository = require('../pedidos/pedidos.repository');
const usuarios = require('../usuarios/usuarios.service');
const auditoria = require('../auditoria/auditoria.repository');

class RutasService {
  // El administrador asigna paquetes a la ruta de un repartidor
  async asignar({ pedido_ids, repartidor_uid, fecha_reparto }, actor) {
    const repartidor = await usuarios.validarRepartidorActivo(repartidor_uid);
    pedidosRepository.asignarARuta(pedido_ids, repartidor_uid, fecha_reparto, actor.uid);

    auditoria.registrar(actor, 'ASIGNAR_RUTA', 'pedido', pedido_ids.join(','), { repartidor_uid, fecha_reparto });

    return {
      asignados: pedido_ids.length,
      repartidor: `${repartidor.nombre} ${repartidor.apellido}`,
      fecha_reparto,
    };
  }

  // Vista del administrador: todas las rutas de un día agrupadas por repartidor
  async rutasDelDia(fecha) {
    const filas = repository.pedidosPorFecha(fecha);
    const nombres = await usuarios.obtenerNombres(filas.map((f) => f.repartidor_uid));

    const porRepartidor = new Map();
    for (const fila of filas) {
      if (!porRepartidor.has(fila.repartidor_uid)) {
        porRepartidor.set(fila.repartidor_uid, {
          repartidor_uid: fila.repartidor_uid,
          repartidor_nombre: nombres[fila.repartidor_uid],
          total: 0,
          entregados: 0,
          no_entregados: 0,
          pendientes: 0,
          pedidos: [],
        });
      }
      const ruta = porRepartidor.get(fila.repartidor_uid);
      ruta.total += 1;
      if (fila.estado === 'ENTREGADO') ruta.entregados += 1;
      else if (fila.estado === 'NO_ENTREGADO') ruta.no_entregados += 1;
      else ruta.pendientes += 1;
      ruta.pedidos.push(fila);
    }

    return { fecha, rutas: [...porRepartidor.values()] };
  }

  // Vista del repartidor: su lista de paquetes del día
  miRuta(repartidorUid, fecha) {
    const pedidos = repository.pedidosDeRepartidor(repartidorUid, fecha);
    return { fecha, total: pedidos.length, pedidos };
  }
}

module.exports = new RutasService();
