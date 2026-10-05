import { obtenerPerfil, obtenerPedido, darDeBajaCuenta } from './api.js';
import { haySesion, cerrarSesion } from './auth.js';
import { ruta } from './config.js';

// =====================================================================
// HTML seguro: h`...` escapa todo lo que se interpola (evita inyección de HTML/JS).
// Para insertar HTML ya construido por h`` basta con interpolarlo; para texto fijo y confiable usa raw().
// =====================================================================
export const raw = (texto) => ({ __html: String(texto) });

function escapar(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function convertir(valor) {
  if (Array.isArray(valor)) return valor.map(convertir).join('');
  if (valor && typeof valor === 'object' && '__html' in valor) return valor.__html;
  return escapar(valor);
}

export function h(cadenas, ...valores) {
  let salida = cadenas[0];
  valores.forEach((valor, i) => {
    salida += convertir(valor) + cadenas[i + 1];
  });
  return { __html: salida };
}

export function pintar(elemento, contenido) {
  elemento.innerHTML = convertir(contenido);
}

export const $ = (id) => document.getElementById(id);

// =====================================================================
// Textos y colores
// =====================================================================
export const ESTADOS = {
  REGISTRADO: { texto: 'Registrado', clase: 'secondary', icono: 'bi-clipboard-check' },
  EN_TRANSITO: { texto: 'En tránsito', clase: 'info', icono: 'bi-truck' },
  EN_RUTA: { texto: 'En ruta', clase: 'primary', icono: 'bi-geo-alt' },
  ENTREGADO: { texto: 'Entregado', clase: 'success', icono: 'bi-check-circle' },
  NO_ENTREGADO: { texto: 'No entregado', clase: 'danger', icono: 'bi-x-circle' },
};

export const TIPOS_INCIDENCIA = {
  PAQUETE_DANADO: 'Paquete dañado',
  RETRASO: 'Retraso',
  DIRECCION_ERRONEA: 'Dirección errónea',
  OTRO: 'Otro',
};

export const ROLES_TEXTO = {
  CLIENTE: 'Cliente',
  REPARTIDOR: 'Repartidor',
  ADMINISTRADOR: 'Administrador',
  SUPERADMIN: 'SuperAdmin',
};

export const badgeEstado = (estado) =>
  h`<span class="badge text-bg-${raw(ESTADOS[estado]?.clase ?? 'secondary')}">${ESTADOS[estado]?.texto ?? estado}</span>`;

export const badgeIncidencia = (estado) =>
  estado === 'RESUELTA'
    ? h`<span class="badge text-bg-success">Resuelta</span>`
    : h`<span class="badge text-bg-warning">Abierta</span>`;

// =====================================================================
// Fechas. SQLite guarda "AAAA-MM-DD HH:MM:SS" en hora UTC.
// =====================================================================
export function fechaHora(texto) {
  if (!texto) return '—';
  const conZona = /[zZ]$|[+-]\d\d:?\d\d$/.test(texto) ? texto : `${texto.replace(' ', 'T')}Z`;
  const fecha = new Date(conZona);
  if (Number.isNaN(fecha.getTime())) return texto;
  return fecha.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
}

export function fechaCorta(texto) {
  if (!texto) return '—';
  const [anio, mes, dia] = texto.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

export function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// =====================================================================
// Mensajes y botones
// =====================================================================
export function mensaje(tipo, texto) {
  const contenedor = $('mensajes');
  if (!contenedor) return;
  const aviso = document.createElement('div');
  aviso.className = `alert alert-${tipo} alert-dismissible fade show shadow-sm`;
  aviso.setAttribute('role', 'alert');
  aviso.textContent = texto;
  aviso.insertAdjacentHTML('beforeend', '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Cerrar"></button>');
  contenedor.prepend(aviso);
  if (tipo !== 'danger') setTimeout(() => aviso.remove(), 6000);
}

// Desactiva el botón y muestra un indicador mientras se ejecuta la acción
export async function conCarga(boton, accion) {
  const original = boton.innerHTML;
  boton.disabled = true;
  boton.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Procesando...';
  try {
    return await accion();
  } finally {
    boton.disabled = false;
    boton.innerHTML = original;
  }
}

export const cargando = () => h`<div class="text-center text-muted py-4"><span class="spinner-border spinner-border-sm me-2"></span>Cargando...</div>`;

export const filaVacia = (columnas, texto) =>
  h`<tr><td colspan="${columnas}" class="text-center text-muted py-4">${texto}</td></tr>`;

// =====================================================================
// Línea de tiempo del historial de estados
// =====================================================================
export function lineaDeTiempo(historial) {
  return h`<ul class="timeline">${historial.map(
    (evento) => h`<li>
      <span class="punto bg-${raw(ESTADOS[evento.estado]?.clase ?? 'secondary')}"></span>
      <div class="fw-semibold">${ESTADOS[evento.estado]?.texto ?? evento.estado}</div>
      <div class="small text-muted">${fechaHora(evento.fecha)}</div>
      ${evento.motivo ? h`<div class="small">Motivo: ${evento.motivo}</div>` : ''}
    </li>`
  )}</ul>`;
}

// =====================================================================
// Navegación por rol
// =====================================================================
export const INICIO = {
  CLIENTE: 'cliente/dashboard.html',
  REPARTIDOR: 'repartidor/ruta.html',
  ADMINISTRADOR: 'admin/dashboard.html',
  SUPERADMIN: 'superadmin/usuarios.html',
};

const MENU_ADMIN = [
  ['Dashboard', 'admin/dashboard.html', 'bi-speedometer2'],
  ['Pedidos', 'admin/pedidos.html', 'bi-box-seam'],
  ['Rutas', 'admin/rutas.html', 'bi-signpost-split'],
  ['Incidencias', 'admin/incidencias.html', 'bi-exclamation-triangle'],
];

const MENUS = {
  CLIENTE: [
    ['Inicio', 'cliente/dashboard.html', 'bi-house'],
    ['Nuevo envío', 'cliente/nuevo-envio.html', 'bi-plus-circle'],
    ['Consultar envíos', 'cliente/consultar.html', 'bi-search'],
    ['Incidencias', 'cliente/incidencias.html', 'bi-exclamation-triangle'],
  ],
  REPARTIDOR: [
    ['Mi ruta', 'repartidor/ruta.html', 'bi-map'],
    ['Confirmar entrega', 'repartidor/confirmacion.html', 'bi-check2-square'],
    ['Incidencias', 'repartidor/incidencias.html', 'bi-exclamation-triangle'],
  ],
  ADMINISTRADOR: MENU_ADMIN,
  SUPERADMIN: [
    ...MENU_ADMIN,
    ['Usuarios', 'superadmin/usuarios.html', 'bi-people'],
    ['Auditoría', 'superadmin/auditoria.html', 'bi-journal-text'],
  ],
};

function dibujarNavbar(perfil) {
  const actual = window.location.pathname;
  const enlaces = MENUS[perfil.rol].map(([texto, destino, icono]) => {
    const activo = actual.endsWith(`/${destino}`);
    return h`<li class="nav-item"><a class="nav-link${raw(activo ? ' activo' : '')}" href="${ruta(destino)}"><i class="bi ${raw(icono)} me-1"></i>${texto}</a></li>`;
  });

  pintar($('navbar'), h`
    <nav class="navbar navbar-expand-lg bg-white">
      <div class="container">
        <a class="navbar-brand fw-bold text-primary" href="${ruta(INICIO[perfil.rol])}"><i class="bi bi-truck me-2"></i>Envíos</a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#menuPrincipal" aria-label="Menú">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="menuPrincipal">
          <ul class="navbar-nav me-auto">${enlaces}</ul>
          <div class="dropdown">
            <button class="btn btn-light dropdown-toggle" type="button" data-bs-toggle="dropdown" id="botonUsuario">
              <i class="bi bi-person-circle me-1"></i>${perfil.nombre}
              <span class="badge text-bg-light border ms-1">${ROLES_TEXTO[perfil.rol]}</span>
            </button>
            <ul class="dropdown-menu dropdown-menu-end">
              <li><span class="dropdown-item-text small text-muted">${perfil.email}</span></li>
              <li><hr class="dropdown-divider"></li>
              ${perfil.rol === 'CLIENTE' ? h`<li><button class="dropdown-item text-danger" id="botonBaja"><i class="bi bi-person-x me-2"></i>Solicitar baja de cuenta</button></li>` : ''}
              <li><button class="dropdown-item" id="botonSalir"><i class="bi bi-box-arrow-right me-2"></i>Cerrar sesión</button></li>
            </ul>
          </div>
        </div>
      </div>
    </nav>`);

  $('botonSalir').addEventListener('click', cerrarSesion);

  const botonBaja = $('botonBaja');
  if (botonBaja) {
    botonBaja.addEventListener('click', async () => {
      const seguro = window.confirm(
        'Tu cuenta se desactivará y ya no podrás iniciar sesión. Tus envíos anteriores se conservan en el sistema. ¿Deseas continuar?'
      );
      if (!seguro) return;
      try {
        await darDeBajaCuenta();
        window.alert('Tu cuenta fue desactivada.');
        cerrarSesion();
      } catch (error) {
        mensaje('danger', error.message);
      }
    });
  }
}

// Detiene la ejecución de la página mientras el navegador redirige
const detener = () => new Promise(() => {});

// Valida la sesión y el rol, dibuja la barra de navegación y devuelve el perfil del usuario
export async function iniciarPagina({ roles }) {
  if (!haySesion()) {
    cerrarSesion();
    return detener();
  }

  let perfil;
  try {
    perfil = await obtenerPerfil();
  } catch (error) {
    if (error.status === 401) return detener(); // api.js ya cerró la sesión y redirige al login
    if (error.status === 403) {
      // Cuenta desactivada o sin perfil: se informa y se cierra la sesión
      window.alert(error.message);
      cerrarSesion();
      return detener();
    }
    // Fallo de red o del servidor: se avisa sin cerrar la sesión (basta con recargar)
    mensaje('danger', error.message);
    return detener();
  }

  if (!roles.includes(perfil.rol)) {
    window.location.replace(ruta(INICIO[perfil.rol]));
    return detener();
  }

  dibujarNavbar(perfil);

  // Cualquier botón con data-ver="<id>" abre el detalle del pedido
  document.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-ver]');
    if (boton) abrirDetallePedido(Number(boton.dataset.ver));
  });

  return perfil;
}

// =====================================================================
// Ventana con el detalle de un pedido
// =====================================================================
const MODAL_DETALLE = `
<div class="modal fade" id="modalDetalle" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-lg modal-dialog-scrollable">
    <div class="modal-content" style="border-radius:16px">
      <div class="modal-header">
        <h5 class="modal-title">Detalle del pedido</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
      </div>
      <div class="modal-body"></div>
    </div>
  </div>
</div>`;

function vistaDetalle(p) {
  return h`
    <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
      <span class="guia-grande" style="font-size:1.5rem">${p.guia}</span>
      <span class="fs-6">${badgeEstado(p.estado)}</span>
    </div>
    <div class="row g-4">
      <div class="col-md-7">
        <dl class="detalle mb-0">
          <dt>Remitente</dt>
          <dd>${p.remitente_nombre}${p.remitente_telefono ? ` · ${p.remitente_telefono}` : ''}<br><span class="text-muted">${p.direccion_origen}</span></dd>
          <dt>Destinatario</dt>
          <dd>${p.destinatario_nombre}${p.destinatario_telefono ? ` · ${p.destinatario_telefono}` : ''}<br><span class="text-muted">${p.direccion_envio}</span></dd>
          <dt>Registrado</dt>
          <dd>${fechaHora(p.fecha_registro)}</dd>
          <dt>Fecha de reparto</dt>
          <dd>${p.fecha_reparto ? fechaCorta(p.fecha_reparto) : 'Sin asignar'}</dd>
          <dt>Entregado</dt>
          <dd>${fechaHora(p.fecha_entrega)}</dd>
          <dt>Paquetes (${p.paquetes.length})</dt>
          <dd>
            <ul class="list-unstyled mb-0 small">${p.paquetes.map(
              (k) => h`<li><i class="bi bi-box me-1"></i>${k.peso_kg} kg${k.largo_cm ? ` · ${k.largo_cm}×${k.ancho_cm ?? '?'}×${k.alto_cm ?? '?'} cm` : ''}${k.indicaciones ? ` · ${k.indicaciones}` : ''}</li>`
            )}</ul>
          </dd>
        </dl>
      </div>
      <div class="col-md-5">
        <div class="fw-semibold mb-3">Historial</div>
        ${lineaDeTiempo(p.historial)}
      </div>
    </div>`;
}

export async function abrirDetallePedido(id) {
  let modalEl = $('modalDetalle');
  if (!modalEl) {
    document.body.insertAdjacentHTML('beforeend', MODAL_DETALLE);
    modalEl = $('modalDetalle');
  }
  const cuerpo = modalEl.querySelector('.modal-body');
  pintar(cuerpo, cargando());
  window.bootstrap.Modal.getOrCreateInstance(modalEl).show();

  try {
    pintar(cuerpo, vistaDetalle(await obtenerPedido(id)));
  } catch (error) {
    pintar(cuerpo, h`<div class="alert alert-danger mb-0">${error.message}</div>`);
  }
}
