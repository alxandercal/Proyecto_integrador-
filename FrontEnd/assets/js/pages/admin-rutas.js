import { iniciarPagina, h, pintar, $, mensaje, badgeEstado, filaVacia, conCarga, hoyISO } from '../ui.js';
import { obtenerPedidos, listarRepartidores, asignarPedidos, obtenerRutasDelDia } from '../api.js';

await iniciarPagina({ roles: ['ADMINISTRADOR', 'SUPERADMIN'] });

$('fechaAsignacion').value = hoyISO();
$('fechaConsulta').value = hoyISO();

// ---------- Planear: pedidos en tránsito + repartidor ----------
async function cargarPorAsignar() {
  pintar($('tablaPorAsignar'), filaVacia(5, 'Cargando...'));
  const pedidos = await obtenerPedidos({ estado: 'EN_TRANSITO', limite: 500 });
  $('seleccionarTodos').checked = false;
  pintar(
    $('tablaPorAsignar'),
    pedidos.length === 0
      ? filaVacia(5, 'No hay pedidos EN TRÁNSITO por asignar. Pasa pedidos a tránsito desde la sección Pedidos.')
      : pedidos.map(
          (p) => h`<tr>
            <td><input class="form-check-input" type="checkbox" data-seleccion="${p.pedido_id}"></td>
            <td class="guia">${p.guia}</td>
            <td>${p.destinatario_nombre}</td>
            <td>${p.direccion_envio}</td>
            <td class="text-end"><button class="btn btn-sm btn-outline-secondary" data-ver="${p.pedido_id}">Ver</button></td>
          </tr>`
        )
  );
}

async function cargarRepartidores() {
  const repartidores = await listarRepartidores();
  pintar(
    $('repartidor'),
    repartidores.length === 0
      ? h`<option value="">No hay repartidores activos</option>`
      : [h`<option value="">Selecciona un repartidor</option>`, ...repartidores.map(
          (r) => h`<option value="${r.uid}">${r.nombre} ${r.apellido}</option>`
        )]
  );
}

$('seleccionarTodos').addEventListener('change', (evento) => {
  document.querySelectorAll('[data-seleccion]').forEach((c) => { c.checked = evento.target.checked; });
});

$('formAsignar').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const ids = [...document.querySelectorAll('[data-seleccion]:checked')].map((c) => Number(c.dataset.seleccion));

  if (ids.length === 0) return mensaje('warning', 'Selecciona al menos un pedido de la lista.');
  if (!$('repartidor').value) return mensaje('warning', 'Selecciona un repartidor.');

  try {
    const r = await conCarga($('botonAsignar'), () =>
      asignarPedidos({ pedido_ids: ids, repartidor_uid: $('repartidor').value, fecha_reparto: $('fechaAsignacion').value })
    );
    mensaje('success', `${r.data.asignados} pedido(s) asignados a ${r.data.repartidor} para el ${r.data.fecha_reparto}.`);
    $('fechaConsulta').value = $('fechaAsignacion').value;
    await Promise.all([cargarPorAsignar(), cargarRutas()]);
  } catch (error) {
    mensaje('danger', error.message);
  }
});

// ---------- Rutas del día ----------
async function cargarRutas() {
  pintar($('rutasDelDia'), h`<div class="text-center text-muted py-3"><span class="spinner-border spinner-border-sm me-2"></span>Cargando...</div>`);
  try {
    const { rutas } = await obtenerRutasDelDia($('fechaConsulta').value || hoyISO());
    pintar(
      $('rutasDelDia'),
      rutas.length === 0
        ? h`<div class="card"><div class="card-body text-center text-muted py-4">No hay rutas asignadas para esta fecha.</div></div>`
        : rutas.map(
            (r) => h`<div class="card mb-3">
              <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span><i class="bi bi-person-badge me-2"></i>${r.repartidor_nombre}</span>
                <span>
                  <span class="badge text-bg-secondary">${r.total} paquetes</span>
                  <span class="badge text-bg-primary">${r.pendientes} pendientes</span>
                  <span class="badge text-bg-success">${r.entregados} entregados</span>
                  <span class="badge text-bg-danger">${r.no_entregados} no entregados</span>
                </span>
              </div>
              <div class="table-responsive">
                <table class="table table-hover mb-0">
                  <thead class="table-light"><tr><th>Guía</th><th>Destinatario</th><th>Dirección</th><th>Carga</th><th>Estado</th><th></th></tr></thead>
                  <tbody>${r.pedidos.map(
                    (p) => h`<tr>
                      <td class="guia">${p.guia}</td><td>${p.destinatario_nombre}</td><td>${p.direccion_envio}</td>
                      <td>${p.num_paquetes} · ${p.peso_total_kg} kg</td><td>${badgeEstado(p.estado)}</td>
                      <td class="text-end"><button class="btn btn-sm btn-outline-secondary" data-ver="${p.pedido_id}">Ver</button></td>
                    </tr>`
                  )}</tbody>
                </table>
              </div>
            </div>`
          )
    );
  } catch (error) {
    mensaje('danger', error.message);
  }
}

$('formConsulta').addEventListener('submit', (evento) => {
  evento.preventDefault();
  conCarga($('botonConsultar'), cargarRutas);
});

try {
  await Promise.all([cargarPorAsignar(), cargarRepartidores()]);
} catch (error) {
  mensaje('danger', error.message);
}
cargarRutas();
