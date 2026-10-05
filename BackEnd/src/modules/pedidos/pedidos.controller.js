const service = require('./pedidos.service');
const rutasService = require('../rutas/rutas.service');
const { idEntero } = require('../../utils/validar');

class PedidosController {
  crear(req, res) {
    const resultado = service.crearPedido(req.user.uid, req.body);
    res.status(201).json({ mensaje: 'Pedido creado exitosamente', data: resultado });
  }

  // Consulta pública por número de guía
  rastrear(req, res) {
    res.json(service.rastrear(req.params.guia));
  }

  listar(req, res) {
    res.json(service.listar(req.user, req.filtros));
  }

  detalle(req, res) {
    res.json(service.detalle(idEntero(req.params.id), req.user));
  }

  actualizarEstado(req, res) {
    const { estado, motivo } = req.body;
    service.actualizarEstado(idEntero(req.params.id), estado, motivo, req.user);
    res.json({ mensaje: `Estado del pedido actualizado a ${estado}` });
  }

  // Asignación de un solo pedido (para varios usa POST /rutas/asignar)
  async asignarRepartidor(req, res) {
    await rutasService.asignar(req.body, req.user);
    res.json({ mensaje: 'Repartidor asignado correctamente al pedido' });
  }
}

module.exports = new PedidosController();
