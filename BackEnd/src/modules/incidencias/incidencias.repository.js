const db = require('../../db/sqlite');

class IncidenciasRepository {
  crear(pedidoId, reportadoPorUid, tipo, descripcion) {
    const res = db.prepare(`
      INSERT INTO incidencia (pedido_id, reportado_por_uid, tipo, descripcion)
      VALUES (?, ?, ?, ?)
    `).run(pedidoId, reportadoPorUid, tipo, descripcion);
    return this.obtenerPorId(Number(res.lastInsertRowid));
  }

  obtenerPorId(id) {
    return db.prepare(`
      SELECT i.*, p.guia FROM incidencia i
      JOIN pedido p ON p.pedido_id = i.pedido_id
      WHERE i.incidencia_id = ?
    `).get(id);
  }

  buscar({ cliente_uid, reportado_por_uid, estado, tipo, pedido_id, limite = 200 }) {
    const condiciones = [];
    const params = [];

    if (cliente_uid) { condiciones.push('p.cliente_uid = ?'); params.push(cliente_uid); }
    if (reportado_por_uid) { condiciones.push('i.reportado_por_uid = ?'); params.push(reportado_por_uid); }
    if (estado) { condiciones.push('i.estado = ?'); params.push(estado); }
    if (tipo) { condiciones.push('i.tipo = ?'); params.push(tipo); }
    if (pedido_id) { condiciones.push('i.pedido_id = ?'); params.push(pedido_id); }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    return db.prepare(`
      SELECT i.*, p.guia FROM incidencia i
      JOIN pedido p ON p.pedido_id = i.pedido_id
      ${where}
      ORDER BY i.fecha_reporte DESC, i.incidencia_id DESC
      LIMIT ?
    `).all(...params, limite);
  }

  // Solo resuelve incidencias abiertas; devuelve true si hubo cambio
  resolver(id) {
    const res = db.prepare(`
      UPDATE incidencia SET estado = 'RESUELTA', fecha_resolucion = datetime('now')
      WHERE incidencia_id = ? AND estado = 'ABIERTA'
    `).run(id);
    return res.changes > 0;
  }
}

module.exports = new IncidenciasRepository();
