const service = require('./incidencias.service');
const { idEntero } = require('../../utils/validar');

class IncidenciasController {
  crear(req, res) {
    const incidencia = service.crear(req.user, req.body);
    res.status(201).json({ mensaje: 'Incidencia registrada correctamente', data: incidencia });
  }

  listar(req, res) {
    res.json(service.listar(req.user, req.filtros));
  }

  resolver(req, res) {
    const incidencia = service.resolver(idEntero(req.params.id), req.user);
    res.json({ mensaje: 'Incidencia marcada como resuelta', data: incidencia });
  }
}

module.exports = new IncidenciasController();
