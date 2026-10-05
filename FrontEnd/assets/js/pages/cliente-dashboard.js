import { iniciarPagina, h, pintar, $, badgeEstado, fechaHora, filaVacia, mensaje } from '../ui.js';
import { obtenerPedidos } from '../api.js';

const perfil = await iniciarPagina({ roles: ['CLIENTE'] });
$('saludo').textContent = `Hola, ${perfil.nombre}`;

const PENDIENTES = ['REGISTRADO', 'EN_TRANSITO', 'EN_RUTA'];

const filas = (pedidos, textoVacio) =>
  pedidos.length === 0
    ? filaVacia(6, textoVacio)
    : pedidos.map(
        (p) => h`<tr>
          <td class="guia">${p.guia}</td>
          <td>${p.destinatario_nombre}</td>
          <td class="d-none d-md-table-cell">${p.direccion_envio}</td>
          <td>${badgeEstado(p.estado)}</td>
          <td>${fechaHora(p.fecha_registro)}</td>
          <td class="text-end"><button class="btn btn-sm btn-outline-primary" data-ver="${p.pedido_id}">Ver</button></td>
        </tr>`
      );

try {
  const pedidos = await obtenerPedidos({ limite: 500 });
  const pendientes = pedidos.filter((p) => PENDIENTES.includes(p.estado));
  const historial = pedidos.filter((p) => !PENDIENTES.includes(p.estado));

  $('statTotal').textContent = pedidos.length;
  $('statPendientes').textContent = pendientes.length;
  $('statEntregados').textContent = pedidos.filter((p) => p.estado === 'ENTREGADO').length;
  $('statNoEntregados').textContent = pedidos.filter((p) => p.estado === 'NO_ENTREGADO').length;

  pintar($('tablaPendientes'), filas(pendientes, 'No tienes pedidos pendientes.'));
  pintar($('tablaHistorial'), filas(historial, 'Aún no tienes envíos finalizados.'));
} catch (error) {
  mensaje('danger', error.message);
}
