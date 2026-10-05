import { obtenerToken, cerrarSesion } from './auth.js';
import { API_URL } from './config.js';

// Arma "?a=1&b=2" ignorando los filtros vacíos
function consulta(filtros = {}) {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== null && valor !== '') params.set(clave, valor);
  }
  const texto = params.toString();
  return texto ? `?${texto}` : '';
}

// Función base para todas las peticiones al Back-End
async function llamar(endpoint, { metodo = 'GET', body, protegida = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  if (protegida) {
    const token = await obtenerToken();
    if (!token) {
      cerrarSesion(); // redirige al login
      throw new Error('Sesión no encontrada o expirada. Inicia sesión de nuevo.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${endpoint}`, {
      method: metodo,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. ¿Está encendido el Back-End?');
  }

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    if (protegida && respuesta.status === 401) cerrarSesion(); // token inválido o vencido
    throw Object.assign(new Error(datos?.error || 'Error al procesar la solicitud'), { status: respuesta.status });
  }

  // Toda respuesta correcta de la API trae JSON; si llegó vacía o cortada, se trata como error
  if (datos === null) throw new Error('El servidor devolvió una respuesta inválida');

  return datos;
}

// ---------- Cuenta ----------
export const registrarCuenta = (datos) => llamar('/auth/registro', { metodo: 'POST', body: datos, protegida: false });
// Devuelve { uid, email, nombre, apellido, rol }
export const obtenerPerfil = () => llamar('/auth/me');
export const darDeBajaCuenta = () => llamar('/auth/baja', { metodo: 'POST' });

// ---------- Pedidos ----------
export const crearPedido = (datosPedido) => llamar('/pedidos', { metodo: 'POST', body: datosPedido });
// filtros opcionales: { estado, q, desde, hasta, fecha_reparto, limite }
export const obtenerPedidos = (filtros) => llamar(`/pedidos${consulta(filtros)}`);
export const obtenerPedido = (pedidoId) => llamar(`/pedidos/${pedidoId}`);
export const actualizarEstadoPedido = (pedidoId, estado, motivo = '') =>
  llamar(`/pedidos/${pedidoId}/estado`, { metodo: 'PATCH', body: { estado, motivo } });
// Ruta pública: no requiere sesión
export const rastrearPedido = (guia) =>
  llamar(`/pedidos/rastreo/${encodeURIComponent(guia)}`, { protegida: false });

// ---------- Rutas ----------
// Administrador: { pedido_ids: [1, 2], repartidor_uid, fecha_reparto }
export const asignarPedidos = (datos) => llamar('/rutas/asignar', { metodo: 'POST', body: datos });
export const obtenerRutasDelDia = (fecha) => llamar(`/rutas${consulta({ fecha })}`);
export const obtenerMiRuta = (fecha) => llamar(`/rutas/mi-ruta${consulta({ fecha })}`);

// ---------- Incidencias ----------
// datos: { pedido_id o guia, tipo, descripcion }
export const crearIncidencia = (datos) => llamar('/incidencias', { metodo: 'POST', body: datos });
export const obtenerIncidencias = (filtros) => llamar(`/incidencias${consulta(filtros)}`);
export const resolverIncidencia = (incidenciaId) =>
  llamar(`/incidencias/${incidenciaId}/resolver`, { metodo: 'PATCH' });

// ---------- Dashboard (administrador) ----------
export const obtenerIndicadores = (filtros) => llamar(`/indicadores${consulta(filtros)}`);

// ---------- Usuarios ----------
export const listarRepartidores = () => llamar('/usuarios/repartidores'); // administrador
export const listarUsuarios = (filtros) => llamar(`/usuarios${consulta(filtros)}`); // SuperAdmin
export const crearUsuario = (datos) => llamar('/usuarios', { metodo: 'POST', body: datos });
export const actualizarUsuario = (uid, cambios) => llamar(`/usuarios/${uid}`, { metodo: 'PATCH', body: cambios });
export const cambiarActivoUsuario = (uid, activo) =>
  llamar(`/usuarios/${uid}/activo`, { metodo: 'PATCH', body: { activo } });

// ---------- Auditoría (SuperAdmin) ----------
export const obtenerAuditoria = (filtros) => llamar(`/auditoria${consulta(filtros)}`);
