// Error con código HTTP. Se lanza desde cualquier capa y el middleware de errores lo convierte en respuesta.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { HttpError };
