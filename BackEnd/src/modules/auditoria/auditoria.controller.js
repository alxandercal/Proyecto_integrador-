const repository = require('./auditoria.repository');
const { HttpError } = require('../../utils/httpError');

class AuditoriaController {
  listar(req, res) {
    const { entidad, accion, actor_uid } = req.query;
    const limite = req.query.limite === undefined ? 100 : Number(req.query.limite);
    if (!Number.isInteger(limite) || limite < 1 || limite > 500) {
      throw new HttpError(400, 'limite debe ser un entero entre 1 y 500');
    }
    res.json(repository.listar({ entidad, accion, actor_uid, limite }));
  }
}

module.exports = new AuditoriaController();
