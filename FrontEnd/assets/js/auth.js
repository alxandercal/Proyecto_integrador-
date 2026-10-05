import { ruta } from './config.js';

// La clave web de Firebase es pública: identifica el proyecto, no da acceso a los datos.
const API_KEY = 'AIzaSyCSY-ihoPZyTgE1L8-a4K-J9-rkhwkkF88';

const CLAVE_SESION = 'sesion';
const MARGEN_MS = 5 * 60 * 1000; // el token se renueva 5 minutos antes de vencer

const MENSAJES = {
  EMAIL_NOT_FOUND: 'Correo o contraseña incorrectos.',
  INVALID_PASSWORD: 'Correo o contraseña incorrectos.',
  INVALID_LOGIN_CREDENTIALS: 'Correo o contraseña incorrectos.',
  USER_DISABLED: 'Tu cuenta está desactivada. Contacta al administrador.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Demasiados intentos. Inténtalo de nuevo más tarde.',
  INVALID_EMAIL: 'El correo no es válido.',
  MISSING_PASSWORD: 'Escribe tu contraseña.',
  OPERATION_NOT_ALLOWED: 'El inicio de sesión con correo no está habilitado en Firebase.',
};

async function llamarFirebase(url, cuerpo, comoFormulario = false) {
  let respuesta;
  try {
    respuesta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': comoFormulario ? 'application/x-www-form-urlencoded' : 'application/json' },
      body: comoFormulario ? new URLSearchParams(cuerpo) : JSON.stringify(cuerpo),
    });
  } catch {
    throw new Error('No se pudo conectar con Firebase. Revisa tu conexión a internet.');
  }

  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const codigo = String(datos.error?.message || '').split(' : ')[0];
    throw Object.assign(new Error(MENSAJES[codigo] || 'No se pudo completar la operación.'), { codigo });
  }
  return datos;
}

function guardarSesion({ idToken, refreshToken, expiresIn, email, uid }) {
  localStorage.setItem(
    CLAVE_SESION,
    JSON.stringify({ idToken, refreshToken, expiraEn: Date.now() + Number(expiresIn) * 1000, email, uid })
  );
}

function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION));
  } catch {
    return null;
  }
}

export function haySesion() {
  return leerSesion() !== null;
}

// Iniciar sesión directamente con Firebase (el Back-End verifica después el token)
export async function iniciarSesion(email, password) {
  const d = await llamarFirebase(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    { email, password, returnSecureToken: true }
  );
  guardarSesion({ idToken: d.idToken, refreshToken: d.refreshToken, expiresIn: d.expiresIn, email: d.email, uid: d.localId });
}

// Firebase envía el correo para restablecer la contraseña
export async function enviarCorreoRecuperacion(email) {
  try {
    await llamarFirebase(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${API_KEY}`, {
      requestType: 'PASSWORD_RESET',
      email,
    });
  } catch (error) {
    // No se revela si el correo existe o no
    if (error.codigo !== 'EMAIL_NOT_FOUND') throw error;
  }
}

// Devuelve un token vigente; si está por vencer lo renueva con el refreshToken. null si no hay sesión.
export async function obtenerToken() {
  const sesion = leerSesion();
  if (!sesion) return null;
  if (Date.now() < sesion.expiraEn - MARGEN_MS) return sesion.idToken;

  try {
    const d = await llamarFirebase(
      `https://securetoken.googleapis.com/v1/token?key=${API_KEY}`,
      { grant_type: 'refresh_token', refresh_token: sesion.refreshToken },
      true
    );
    guardarSesion({ idToken: d.id_token, refreshToken: d.refresh_token, expiresIn: d.expires_in, email: sesion.email, uid: d.user_id });
    return d.id_token;
  } catch {
    return null;
  }
}

// Borra la sesión guardada sin cambiar de página
export function limpiarSesion() {
  localStorage.removeItem(CLAVE_SESION);
  // Restos de versiones anteriores
  for (const clave of ['token', 'userEmail', 'userUid']) localStorage.removeItem(clave);
}

export function cerrarSesion() {
  limpiarSesion();
  window.location.href = ruta('cliente/login.html');
}
