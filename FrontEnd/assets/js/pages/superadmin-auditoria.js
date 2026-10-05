import { iniciarPagina, h, pintar, $, mensaje, fechaHora, filaVacia, conCarga } from '../ui.js';
import { obtenerAuditoria } from '../api.js';

await iniciarPagina({ roles: ['SUPERADMIN'] });

const ACCIONES = [
  'CREAR_PEDIDO', 'CAMBIAR_ESTADO', 'ASIGNAR_RUTA', 'CREAR_INCIDENCIA', 'RESOLVER_INCIDENCIA',
  'CREAR_USUARIO', 'ACTUALIZAR_USUARIO', 'ACTIVAR_USUARIO', 'DESACTIVAR_USUARIO', 'BAJA_PROPIA',
];
for (const accion of ACCIONES) {
  $('filtroAccion').insertAdjacentHTML('beforeend', h`<option value="${accion}">${accion}</option>`.__html);
}

function detalle(texto) {
  if (!texto) return '—';
  try {
    return Object.entries(JSON.parse(texto)).map(([k, v]) => `${k}: ${v ?? '—'}`).join(' · ');
  } catch {
    return texto;
  }
}

async function cargar() {
  pintar($('tablaAuditoria'), filaVacia(6, 'Cargando...'));
  try {
    const registros = await obtenerAuditoria({
      entidad: $('filtroEntidad').value,
      accion: $('filtroAccion').value,
      limite: $('filtroLimite').value,
    });
    $('totalResultados').textContent = `${registros.length} registro${registros.length === 1 ? '' : 's'}`;
    pintar(
      $('tablaAuditoria'),
      registros.length === 0
        ? filaVacia(6, 'No hay registros con esos filtros.')
        : registros.map(
            (r) => h`<tr>
              <td class="text-nowrap">${fechaHora(r.fecha)}</td>
              <td><span class="badge text-bg-light border">${r.actor_rol ?? '—'}</span><div class="small text-muted">${r.actor_uid}</div></td>
              <td class="fw-semibold">${r.accion}</td>
              <td>${r.entidad}${r.entidad_id ? ` #${r.entidad_id}` : ''}</td>
              <td class="small">${detalle(r.detalle)}</td>
            </tr>`
          )
    );
  } catch (error) {
    mensaje('danger', error.message);
  }
}

$('formFiltros').addEventListener('submit', (evento) => {
  evento.preventDefault();
  conCarga($('botonFiltrar'), cargar);
});

cargar();
