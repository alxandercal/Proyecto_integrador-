import { registrarCuenta } from './api.js';
import { ruta } from './config.js';

const formulario = document.getElementById('formRegistro');
const mensajeEl = document.getElementById('mensaje');
const boton = document.getElementById('botonRegistrar');

function avisar(tipo, texto) {
  mensajeEl.className = `small mb-3 text-center text-${tipo}`;
  mensajeEl.textContent = texto;
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const nombre = document.getElementById('firstName').value.trim();
  const apellido = document.getElementById('lastName').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const confirmacion = document.getElementById('confirmPassword').value;

  if (password !== confirmacion) {
    avisar('danger', 'Las contraseñas no coinciden.');
    return;
  }
  if (password.length < 6) {
    avisar('danger', 'La contraseña debe tener al menos 6 caracteres.');
    return;
  }

  boton.disabled = true;
  avisar('muted', 'Registrando usuario...');

  try {
    await registrarCuenta({ nombre, apellido, email, password });
    formulario.reset();
    avisar('success', '¡Cuenta creada correctamente! Te llevamos a iniciar sesión...');
    setTimeout(() => { window.location.href = ruta('cliente/login.html'); }, 1800);
  } catch (error) {
    avisar('danger', error.message);
    boton.disabled = false;
  }
});
