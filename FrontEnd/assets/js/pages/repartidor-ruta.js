import { iniciarPagina, h, pintar, $, mensaje, badgeEstado, filaVacia, hoyISO, conCarga } from '../ui.js';
import { obtenerMiRuta } from '../api.js';

await iniciarPagina({ roles: ['REPARTIDOR'] });

$('fecha').value = hoyISO();

async function cargar() {
  pintar($('tablaRuta'), filaVacia(7, 'Cargando...'));
  try {
    const ruta = await obtenerMiRuta($('fecha').value || hoyISO());
    const pedidos = ruta.pedidos;

    $('statTotal').textContent = pedidos.length;
    $('statPendientes').textContent = pedidos.filter((p) => p.estado === 'EN_RUTA').length;
    $('statEntregados').textContent = pedidos.filter((p) => p.estado === 'ENTREGADO').length;
    $('statNoEntregados').textContent = pedidos.filter((p) => p.estado === 'NO_ENTREGADO').length;

    pintar(
      $('tablaRuta'),
      pedidos.length === 0
        ? filaVacia(7, 'No tienes paquetes asignados para esta fecha.')
        : pedidos.map(
            (p, i) => h`<tr>
              <td>${i + 1}</td>
              <td class="guia">${p.guia}</td>
              <td>${p.destinatario_nombre}${p.destinatario_telefono ? h`<br><a class="small" href="tel:${p.destinatario_telefono}">${p.destinatario_telefono}</a>` : ''}</td>
              <td>${p.direccion_envio}</td>
              <td>${p.num_paquetes} · ${p.peso_total_kg} kg</td>
              <td>${badgeEstado(p.estado)}</td>
              <td class="text-end text-nowrap">
                <button class="btn btn-sm btn-outline-secondary" data-ver="${p.pedido_id}">Ver</button>
                ${p.estado === 'EN_RUTA' ? h`<a class="btn btn-sm btn-primary" href="confirmacion.html?id=${p.pedido_id}">Registrar entrega</a>` : ''}
              </td>
            </tr>`
          )
    );
  } catch (error) {
    mensaje('danger', error.message);
  }
}

$('formFecha').addEventListener('submit', (evento) => {
  evento.preventDefault();
  conCarga($('botonActualizar'), cargar);
});

cargar();
