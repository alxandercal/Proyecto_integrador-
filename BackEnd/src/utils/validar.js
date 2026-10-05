const { HttpError } = require('./httpError');

// Devuelve el texto sin espacios sobrantes o lanza un error 400
function textoObligatorio(valor, campo, max = 100) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new HttpError(400, `${campo} es obligatorio`);
  }
  const limpio = valor.trim();
  if (limpio.length > max) {
    throw new HttpError(400, `${campo} no puede tener más de ${max} caracteres`);
  }
  return limpio;
}

// Igual que el anterior, pero permite que el campo venga vacío (devuelve null)
function textoOpcional(valor, campo, max = 100) {
  if (valor === undefined || valor === null || valor === '') return null;
  return textoObligatorio(valor, campo, max);
}

function correoValido(valor) {
  return typeof valor === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim());
}

// Número positivo opcional (para dimensiones). Devuelve null si no viene.
function numeroPositivoOpcional(valor, campo) {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) {
    throw new HttpError(400, `${campo} debe ser un número mayor a 0`);
  }
  return valor;
}

// Convierte un valor a entero positivo (ids que llegan en la URL o el cuerpo)
function idEntero(valor, campo = 'El id') {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < 1) {
    throw new HttpError(400, `${campo} no es válido`);
  }
  return numero;
}

module.exports = { textoObligatorio, textoOpcional, correoValido, numeroPositivoOpcional, idEntero };
