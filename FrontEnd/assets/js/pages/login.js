import { iniciarSesion, enviarCorreoRecuperacion, haySesion, limpiarSesion } from '../auth.js';
import { obtenerPerfil } from '../api.js';
import { INICIO } from '../ui.js';
import { ruta } from '../config.js';

const mensajeEl = document.getElementById('mensaje');
const boton = document.getElementById('botonEntrar');

function avisar(tipo, texto) {
  mensajeEl.className = `small mb-3 text-center text-${tipo}`;
  mensajeEl.textContent = texto;
}

// Envía al usuario a la pantalla que le corresponde según su rol
async function irAlInicio() {
  const perfil = await obtenerPerfil();
  window.location.href = ruta(INICIO[perfil.rol]);
}

// Si ya hay una sesión válida, no hace falta volver a escribir las credenciales
if (haySesion()) {
  irAlInicio().catch(() => {});
}

document.getElementById('formLogin').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  boton.disabled = true;
  avisar('muted', 'Iniciando sesión...');

  try {
    await iniciarSesion(
      document.getElementById('email').value.trim(),
      document.getElementById('password').value
    );
    await irAlInicio();
  } catch (error) {
    // Cuenta sin perfil en el sistema o desactivada: no se conserva la sesión de Firebase
    if (error.status === 403) limpiarSesion();
    avisar('danger', error.message);
    boton.disabled = false;
  }
});

document.getElementById('olvide').addEventListener('click', async (evento) => {
  evento.preventDefault();
  const email = document.getElementById('email').value.trim();
  if (!email) {
    avisar('danger', 'Escribe tu correo electrónico y vuelve a pulsar el enlace.');
    return;
  }
  try {
    await enviarCorreoRecuperacion(email);
    avisar('success', 'Si el correo está registrado, recibirás un mensaje para restablecer tu contraseña.');
  } catch (error) {
    avisar('danger', error.message);
  }
});
