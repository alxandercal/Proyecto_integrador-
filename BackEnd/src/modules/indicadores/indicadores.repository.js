const db = require('../../db/sqlite');

const ESTADOS = ['REGISTRADO', 'EN_TRANSITO', 'EN_RUTA', 'ENTREGADO', 'NO_ENTREGADO'];

class IndicadoresRepository {
  resumen({ desde, hasta } = {}) {
    const condiciones = [];
    const params = [];
    if (desde) { condiciones.push('date(p.fecha_registro) >= date(?)'); params.push(desde); }
    if (hasta) { condiciones.push('date(p.fecha_registro) <= date(?)'); params.push(hasta); }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const andFiltro = condiciones.length ? `AND ${condiciones.join(' AND ')}` : '';

    const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0]));
    for (const fila of db.prepare(`SELECT p.estado, COUNT(*) AS total FROM pedido p ${where} GROUP BY p.estado`).all(...params)) {
      porEstado[fila.estado] = fila.total;
    }

    // Horas entre el registro y la entrega, solo de pedidos entregados
    const { horas } = db.prepare(`
      SELECT AVG((julianday(p.fecha_entrega) - julianday(p.fecha_registro)) * 24) AS horas
      FROM pedido p
      WHERE p.estado = 'ENTREGADO' AND p.fecha_entrega IS NOT NULL ${andFiltro}
    `).get(...params);

    const incidencias = db.prepare(`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(CASE WHEN i.estado = 'ABIERTA' THEN 1 ELSE 0 END), 0) AS abiertas,
             COUNT(DISTINCT i.pedido_id) AS pedidos_con_incidencia
      FROM incidencia i
      JOIN pedido p ON p.pedido_id = i.pedido_id
      ${where}
    `).get(...params);

    return { porEstado, horas, incidencias };
  }
}

module.exports = new IndicadoresRepository();
