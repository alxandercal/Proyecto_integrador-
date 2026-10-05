const ESTADOS = ['REGISTRADO', 'EN_TRANSITO', 'EN_RUTA', 'ENTREGADO', 'NO_ENTREGADO'];

// Transiciones permitidas con PATCH /pedidos/:id/estado (según el diagrama de estados).
// EN_TRANSITO -> EN_RUTA no está aquí: ocurre al asignar un repartidor (POST /rutas/asignar).
// Para permitir reintentos de entrega, agrega 'EN_TRANSITO' a la lista de NO_ENTREGADO.
const TRANSICIONES = {
  REGISTRADO: ['EN_TRANSITO'],
  EN_TRANSITO: [],
  EN_RUTA: ['ENTREGADO', 'NO_ENTREGADO'],
  ENTREGADO: [],
  NO_ENTREGADO: [],
};

module.exports = { ESTADOS, TRANSICIONES };
