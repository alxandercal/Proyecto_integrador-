const service = require('./rutas.service');

class RutasController {
  async asignar(req, res) {
    const resultado = await service.asignar(req.body, req.user);
    res.json({ mensaje: 'Paquetes asignados correctamente', data: resultado });
  }

  async rutasDelDia(req, res) {
    res.json(await service.rutasDelDia(req.fecha));
  }

  miRuta(req, res) {
    res.json(service.miRuta(req.user.uid, req.fecha));
  }
}

module.exports = new RutasController();
