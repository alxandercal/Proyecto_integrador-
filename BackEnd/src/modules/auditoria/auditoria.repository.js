const db = require('../../db/sqlite');

class AuditoriaRepository {
  // Nunca debe romper la operación principal: si falla, solo se avisa en consola
  registrar(actor, accion, entidad, entidadId, detalle) {
    try {
      db.prepare(`
        INSERT INTO auditoria (actor_uid, actor_rol, accion, entidad, entidad_id, detalle)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        actor.uid,
        actor.rol || null,
        accion,
        entidad,
        entidadId == null ? null : String(entidadId),
        detalle == null ? null : typeof detalle === 'string' ? detalle : JSON.stringify(detalle)
      );
    } catch (error) {
      console.error('No se pudo registrar la auditoría:', error.message);
    }
  }

  listar({ entidad, accion, actor_uid, limite }) {
    const condiciones = [];
    const params = [];
    if (entidad) { condiciones.push('entidad = ?'); params.push(entidad); }
    if (accion) { condiciones.push('accion = ?'); params.push(accion); }
    if (actor_uid) { condiciones.push('actor_uid = ?'); params.push(actor_uid); }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    return db
      .prepare(`SELECT * FROM auditoria ${where} ORDER BY auditoria_id DESC LIMIT ?`)
      .all(...params, limite);
  }
}

module.exports = new AuditoriaRepository();
