const db = require('../../db/sqlite');
const { HttpError } = require('../../utils/httpError');

class PedidosRepository {
  crearPedidoConPaquetes(datosPedido, paquetes, clienteUid) {
    const transaccion = db.transaction(() => {
      // 1. Insertar pedido
      const resPedido = db.prepare(`
        INSERT INTO pedido (
          guia, cliente_uid, remitente_nombre, remitente_telefono,
          direccion_origen, destinatario_nombre, destinatario_telefono, direccion_envio
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        datosPedido.guia,
        clienteUid,
        datosPedido.remitente_nombre,
        datosPedido.remitente_telefono || null,
        datosPedido.direccion_origen,
        datosPedido.destinatario_nombre,
        datosPedido.destinatario_telefono || null,
        datosPedido.direccion_envio
      );

      const pedidoId = Number(resPedido.lastInsertRowid);

      // 2. Insertar paquetes asociados
      const stmtPaquete = db.prepare(`
        INSERT INTO paquete (pedido_id, peso_kg, largo_cm, ancho_cm, alto_cm, indicaciones)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const pkg of paquetes) {
        stmtPaquete.run(
          pedidoId,
          pkg.peso_kg,
          pkg.largo_cm || null,
          pkg.ancho_cm || null,
          pkg.alto_cm || null,
          pkg.indicaciones || null
        );
      }

      // 3. Registrar historial inicial
      db.prepare(`
        INSERT INTO historial_estado (pedido_id, estado, cambiado_por_uid)
        VALUES (?, 'REGISTRADO', ?)
      `).run(pedidoId, clienteUid);

      return { pedido_id: pedidoId, guia: datosPedido.guia };
    });

    return transaccion();
  }

  obtenerPorId(id) {
    return db.prepare('SELECT * FROM pedido WHERE pedido_id = ?').get(id);
  }

  obtenerPorGuia(guia) {
    return db.prepare('SELECT * FROM pedido WHERE guia = ?').get(guia);
  }

  // Versión pública del rastreo: no expone ids de usuarios, nombres ni direcciones
  obtenerRastreoPublico(guia) {
    const pedido = db
      .prepare('SELECT pedido_id, guia, estado, fecha_registro, fecha_entrega FROM pedido WHERE guia = ?')
      .get(guia);
    if (!pedido) return null;

    const historial = db
      .prepare('SELECT estado, fecha FROM historial_estado WHERE pedido_id = ? ORDER BY fecha ASC, historial_id ASC')
      .all(pedido.pedido_id);

    return {
      guia: pedido.guia,
      estado: pedido.estado,
      fecha_registro: pedido.fecha_registro,
      fecha_entrega: pedido.fecha_entrega,
      historial,
    };
  }

  // Pedido completo con sus paquetes e historial (para usuarios autorizados)
  obtenerDetalle(pedido) {
    const paquetes = db.prepare('SELECT * FROM paquete WHERE pedido_id = ?').all(pedido.pedido_id);
    const historial = db
      .prepare('SELECT estado, motivo, cambiado_por_uid, fecha FROM historial_estado WHERE pedido_id = ? ORDER BY fecha ASC, historial_id ASC')
      .all(pedido.pedido_id);
    return { ...pedido, paquetes, historial };
  }

  // Búsqueda con filtros opcionales
  buscar({ cliente_uid, repartidor_uid, estado, q, desde, hasta, fecha_reparto, limite = 200 }) {
    const condiciones = [];
    const params = [];

    if (cliente_uid) { condiciones.push('cliente_uid = ?'); params.push(cliente_uid); }
    if (repartidor_uid) { condiciones.push('repartidor_uid = ?'); params.push(repartidor_uid); }
    if (estado) { condiciones.push('estado = ?'); params.push(estado); }
    if (fecha_reparto) { condiciones.push('fecha_reparto = ?'); params.push(fecha_reparto); }
    if (desde) { condiciones.push('date(fecha_registro) >= date(?)'); params.push(desde); }
    if (hasta) { condiciones.push('date(fecha_registro) <= date(?)'); params.push(hasta); }
    if (q) {
      const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
      condiciones.push(
        "(guia LIKE ? ESCAPE '\\' OR destinatario_nombre LIKE ? ESCAPE '\\' OR remitente_nombre LIKE ? ESCAPE '\\')"
      );
      params.push(like, like, like);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    return db
      .prepare(`SELECT * FROM pedido ${where} ORDER BY fecha_registro DESC, pedido_id DESC LIMIT ?`)
      .all(...params, limite);
  }

  actualizarEstado(pedidoId, estado, motivo, cambiadoPorUid) {
    const transaccion = db.transaction(() => {
      const res = db.prepare(`
        UPDATE pedido
        SET estado = ?,
            fecha_entrega = CASE WHEN ? = 'ENTREGADO' THEN datetime('now') ELSE fecha_entrega END
        WHERE pedido_id = ?
      `).run(estado, estado, pedidoId);

      if (res.changes === 0) throw new HttpError(404, 'El pedido no existe');

      db.prepare(`
        INSERT INTO historial_estado (pedido_id, estado, motivo, cambiado_por_uid)
        VALUES (?, ?, ?, ?)
      `).run(pedidoId, estado, motivo || null, cambiadoPorUid);
    });

    return transaccion();
  }

  // Asigna uno o varios pedidos a un repartidor y los pasa a EN_RUTA. Todo o nada.
  asignarARuta(pedidoIds, repartidorUid, fechaReparto, actorUid) {
    const transaccion = db.transaction(() => {
      const actualizar = db.prepare(`
        UPDATE pedido SET repartidor_uid = ?, fecha_reparto = ?, estado = 'EN_RUTA'
        WHERE pedido_id = ?
      `);
      const historial = db.prepare(`
        INSERT INTO historial_estado (pedido_id, estado, motivo, cambiado_por_uid)
        VALUES (?, 'EN_RUTA', ?, ?)
      `);

      for (const id of pedidoIds) {
        const pedido = this.obtenerPorId(id);
        if (!pedido) throw new HttpError(404, `El pedido ${id} no existe`);

        if (pedido.estado === 'REGISTRADO') {
          throw new HttpError(409, `El pedido ${pedido.guia} aún está REGISTRADO: primero márcalo como EN_TRANSITO`);
        }
        if (pedido.estado !== 'EN_TRANSITO' && pedido.estado !== 'EN_RUTA') {
          throw new HttpError(409, `El pedido ${pedido.guia} está ${pedido.estado} y ya no se puede asignar`);
        }

        actualizar.run(repartidorUid, fechaReparto, id);
        historial.run(id, pedido.estado === 'EN_RUTA' ? 'Reasignación de ruta' : null, actorUid);
      }
    });

    transaccion();
  }
}

module.exports = new PedidosRepository();
