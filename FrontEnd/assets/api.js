import { obtenerToken, cerrarSesion } from './auth.js';

const API_URL = 'http://localhost:3000/api';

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
    const token = obtenerToken();
    if (!token) {
      cerrarSesion(); // redirige al login
      throw new Error('Sesión no encontrada o expirada. Por favor inicia sesión.');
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
    throw new Error('No se pudo conectar con el servidor');
  }

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    // 401 = token vencido (los de Firebase duran 1 hora): se pide iniciar sesión de nuevo
    if (protegida && respuesta.status === 401) cerrarSesion();
    throw new Error(datos?.error || 'Error al procesar la solicitud');
  }

  return datos;
}

// ---------- Cuenta ----------
// Devuelve { uid, email, nombre, apellido, rol }: sirve para enviar al usuario a la pantalla de su rol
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
// Administrador: asigna varios pedidos { pedido_ids: [1, 2], repartidor_uid, fecha_reparto }
export const asignarPedidos = (datos) => llamar('/rutas/asignar', { metodo: 'POST', body: datos });

export const asignarRepartidor = (pedidoId, repartidorUid, fechaReparto) =>
  llamar(`/pedidos/${pedidoId}/asignar`, {
    metodo: 'PATCH',
    body: { repartidor_uid: repartidorUid, fecha_reparto: fechaReparto },
  });

export const obtenerRutasDelDia = (fecha) => llamar(`/rutas${consulta({ fecha })}`);   // administrador
export const obtenerMiRuta = (fecha) => llamar(`/rutas/mi-ruta${consulta({ fecha })}`); // repartidor

// ---------- Incidencias ----------
// datos: { pedido_id o guia, tipo, descripcion }
// tipos: PAQUETE_DANADO, RETRASO, DIRECCION_ERRONEA, OTRO
export const crearIncidencia = (datos) => llamar('/incidencias', { metodo: 'POST', body: datos });
export const obtenerIncidencias = (filtros) => llamar(`/incidencias${consulta(filtros)}`);
export const resolverIncidencia = (incidenciaId) =>
  llamar(`/incidencias/${incidenciaId}/resolver`, { metodo: 'PATCH' });

// ---------- Dashboard (administrador) ----------
export const obtenerIndicadores = (filtros) => llamar(`/indicadores${consulta(filtros)}`);

// ---------- Usuarios ----------
export const listarRepartidores = () => llamar('/usuarios/repartidores'); // administrador

// SuperAdmin
export const listarUsuarios = (filtros) => llamar(`/usuarios${consulta(filtros)}`);
export const obtenerUsuario = (uid) => llamar(`/usuarios/${uid}`);
export const crearUsuario = (datos) => llamar('/usuarios', { metodo: 'POST', body: datos });
export const actualizarUsuario = (uid, cambios) => llamar(`/usuarios/${uid}`, { metodo: 'PATCH', body: cambios });
export const cambiarActivoUsuario = (uid, activo) =>
  llamar(`/usuarios/${uid}/activo`, { metodo: 'PATCH', body: { activo } });

// ---------- Auditoría (SuperAdmin) ----------
export const obtenerAuditoria = (filtros) => llamar(`/auditoria${consulta(filtros)}`);
