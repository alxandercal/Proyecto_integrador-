const db = require('../../db/sqlite');

// Datos de entrega de cada pedido, con el total de paquetes y su peso
const BASE = `
  SELECT p.pedido_id, p.guia, p.estado, p.destinatario_nombre, p.destinatario_telefono,
         p.direccion_envio, p.repartidor_uid, p.fecha_reparto,
         (SELECT COUNT(*) FROM paquete k WHERE k.pedido_id = p.pedido_id) AS num_paquetes,
         (SELECT COALESCE(SUM(k.peso_kg), 0) FROM paquete k WHERE k.pedido_id = p.pedido_id) AS peso_total_kg
  FROM pedido p
`;

class RutasRepository {
  pedidosPorFecha(fecha) {
    return db
      .prepare(`${BASE} WHERE p.fecha_reparto = ? AND p.repartidor_uid IS NOT NULL ORDER BY p.repartidor_uid, p.pedido_id`)
      .all(fecha);
  }

  pedidosDeRepartidor(repartidorUid, fecha) {
    return db
      .prepare(`${BASE} WHERE p.repartidor_uid = ? AND p.fecha_reparto = ? ORDER BY p.pedido_id`)
      .all(repartidorUid, fecha);
  }
}

module.exports = new RutasRepository();
