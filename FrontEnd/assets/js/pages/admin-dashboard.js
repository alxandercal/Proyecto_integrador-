import { iniciarPagina, h, raw, pintar, $, mensaje, badgeEstado, fechaHora, filaVacia, conCarga, ESTADOS } from '../ui.js';
import { obtenerIndicadores, obtenerPedidos } from '../api.js';

await iniciarPagina({ roles: ['ADMINISTRADOR', 'SUPERADMIN'] });

async function cargar() {
  try {
    const i = await obtenerIndicadores({ desde: $('desde').value, hasta: $('hasta').value });

    $('statTotal').textContent = i.total_pedidos;
    $('statTransito').textContent = i.en_transito;
    $('statEntregados').textContent = i.entregados;
    $('statNoEntregados').textContent = i.no_entregados;
    $('statTiempo').textContent = i.tiempo_promedio_entrega_horas === null ? '—' : `${i.tiempo_promedio_entrega_horas} h`;
    $('statTasa').textContent = `${i.tasa_incidencia_porcentaje}%`;
    $('statAbiertas').textContent = i.incidencias.abiertas;
    $('statResueltas').textContent = i.incidencias.resueltas;

    const maximo = Math.max(1, i.total_pedidos);
    pintar(
      $('barras'),
      Object.entries(i.por_estado).map(
        ([estado, cantidad]) => h`<div class="mb-3">
          <div class="d-flex justify-content-between small mb-1"><span>${ESTADOS[estado].texto}</span><span class="fw-semibold">${cantidad}</span></div>
          <div class="progress" style="height:10px"><div class="progress-bar bg-${raw(ESTADOS[estado].clase)}" style="width:${raw(Math.round((cantidad / maximo) * 100))}%"></div></div>
        </div>`
      )
    );

    const recientes = await obtenerPedidos({ limite: 8, desde: $('desde').value, hasta: $('hasta').value });
    pintar(
      $('tablaRecientes'),
      recientes.length === 0
        ? filaVacia(5, 'Sin pedidos en este periodo.')
        : recientes.map(
            (p) => h`<tr>
              <td class="guia">${p.guia}</td>
              <td>${p.destinatario_nombre}</td>
              <td>${badgeEstado(p.estado)}</td>
              <td>${fechaHora(p.fecha_registro)}</td>
              <td class="text-end"><button class="btn btn-sm btn-outline-primary" data-ver="${p.pedido_id}">Ver</button></td>
            </tr>`
          )
    );
  } catch (error) {
    mensaje('danger', error.message);
  }
}

$('formPeriodo').addEventListener('submit', (evento) => {
  evento.preventDefault();
  conCarga($('botonAplicar'), cargar);
});

$('botonLimpiar').addEventListener('click', () => {
  $('desde').value = '';
  $('hasta').value = '';
  cargar();
});

cargar();
