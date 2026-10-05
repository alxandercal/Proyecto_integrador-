import { iniciarPagina, h, pintar, $, mensaje, badgeEstado, fechaHora, fechaCorta, filaVacia, conCarga, ESTADOS } from '../ui.js';
import { obtenerPedidos, actualizarEstadoPedido } from '../api.js';

await iniciarPagina({ roles: ['ADMINISTRADOR', 'SUPERADMIN'] });

for (const [valor, info] of Object.entries(ESTADOS)) {
  $('filtroEstado').insertAdjacentHTML('beforeend', h`<option value="${valor}">${info.texto}</option>`.__html);
}

async function cargar() {
  pintar($('tablaPedidos'), filaVacia(7, 'Cargando...'));
  try {
    const pedidos = await obtenerPedidos({
      q: $('filtroTexto').value.trim(),
      estado: $('filtroEstado').value,
      desde: $('filtroDesde').value,
      hasta: $('filtroHasta').value,
      fecha_reparto: $('filtroReparto').value,
    });
    $('totalResultados').textContent = `${pedidos.length} resultado${pedidos.length === 1 ? '' : 's'}`;
    pintar(
      $('tablaPedidos'),
      pedidos.length === 0
        ? filaVacia(7, 'No se encontraron pedidos con esos filtros.')
        : pedidos.map(
            (p) => h`<tr>
              <td class="guia">${p.guia}</td>
              <td>${p.remitente_nombre}<div class="small text-muted">→ ${p.destinatario_nombre}</div></td>
              <td class="d-none d-lg-table-cell">${p.direccion_envio}</td>
              <td>${badgeEstado(p.estado)}</td>
              <td>${fechaHora(p.fecha_registro)}</td>
              <td>${p.fecha_reparto ? fechaCorta(p.fecha_reparto) : '—'}</td>
              <td class="text-end text-nowrap">
                <button class="btn btn-sm btn-outline-secondary" data-ver="${p.pedido_id}">Ver</button>
                ${p.estado === 'REGISTRADO' ? h`<button class="btn btn-sm btn-info" data-transito="${p.pedido_id}">Pasar a tránsito</button>` : ''}
              </td>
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

$('botonLimpiar').addEventListener('click', () => {
  $('formFiltros').reset();
  cargar();
});

$('tablaPedidos').addEventListener('click', async (evento) => {
  const boton = evento.target.closest('[data-transito]');
  if (!boton) return;
  try {
    await conCarga(boton, () => actualizarEstadoPedido(Number(boton.dataset.transito), 'EN_TRANSITO'));
    mensaje('success', 'El pedido pasó a EN TRÁNSITO. Ya puedes asignarlo a una ruta.');
    await cargar();
  } catch (error) {
    mensaje('danger', error.message);
  }
});

cargar();
