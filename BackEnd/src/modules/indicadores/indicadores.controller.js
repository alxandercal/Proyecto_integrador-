const service = require('./indicadores.service');
const { HttpError } = require('../../utils/httpError');
const { esFechaValida } = require('../../utils/fechas');

class IndicadoresController {
  obtener(req, res) {
    const { desde, hasta } = req.query;
    for (const [nombre, valor] of [['desde', desde], ['hasta', hasta]]) {
      if (valor !== undefined && !esFechaValida(valor)) {
        throw new HttpError(400, `${nombre} debe tener el formato AAAA-MM-DD`);
      }
    }
    res.json(service.obtener({ desde, hasta }));
  }
}

module.exports = new IndicadoresController();
