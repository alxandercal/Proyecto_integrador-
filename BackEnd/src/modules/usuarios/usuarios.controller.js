const service = require('./usuarios.service');

class UsuariosController {
  async listar(req, res) {
    const { rol, activo } = req.query;
    const filtroActivo = activo === undefined ? undefined : activo === 'true';
    res.json(await service.listar({ rol, activo: filtroActivo }));
  }

  async obtener(req, res) {
    res.json(await service.obtener(req.params.uid));
  }

  async crear(req, res) {
    const usuario = await service.crear(req.body, req.user);
    res.status(201).json({ mensaje: 'Usuario creado correctamente', data: usuario });
  }

  async actualizar(req, res) {
    const usuario = await service.actualizar(req.params.uid, req.body, req.user);
    res.json({ mensaje: 'Usuario actualizado correctamente', data: usuario });
  }

  async cambiarActivo(req, res) {
    const usuario = await service.cambiarActivo(req.params.uid, req.body.activo, req.user);
    res.json({
      mensaje: usuario.activo ? 'Usuario activado correctamente' : 'Usuario desactivado correctamente',
      data: usuario,
    });
  }

  // Lista de repartidores activos para que el administrador asigne rutas
  async repartidores(req, res) {
    res.json(await service.listarRepartidoresActivos());
  }
}

module.exports = new UsuariosController();
