import { iniciarPagina, h, pintar, $, mensaje, filaVacia, conCarga, badgeEstado, fechaCorta, lineaDeTiempo } from '../ui.js';
import { obtenerPedidos, obtenerPedido, actualizarEstadoPedido } from '../api.js';

await iniciarPagina({ roles: ['REPARTIDOR'] });

const id = new URLSearchParams(window.location.search).get('id');

// ---------- Sin pedido elegido: lista de entregas pendientes ----------
async function mostrarPendientes() {
  $('vistaPendientes').classList.remove('d-none');
  pintar($('tablaPendientes'), filaVacia(5, 'Cargando...'));
  try {
    const pedidos = await obtenerPedidos({ estado: 'EN_RUTA', limite: 500 });
    pintar(
      $('tablaPendientes'),
      pedidos.length === 0
        ? filaVacia(5, 'No tienes entregas pendientes. ¡Buen trabajo!')
        : pedidos.map(
            (p) => h`<tr>
              <td class="guia">${p.guia}</td>
              <td>${p.destinatario_nombre}</td>
              <td>${p.direccion_envio}</td>
              <td>${fechaCorta(p.fecha_reparto)}</td>
              <td class="text-end"><a class="btn btn-sm btn-primary" href="confirmacion.html?id=${p.pedido_id}">Registrar entrega</a></td>
            </tr>`
          )
    );
  } catch (error) {
    mensaje('danger', error.message);
  }
}

// ---------- Con pedido elegido: confirmar entrega ----------
async function mostrarPedido(pedidoId) {
  $('vistaPedido').classList.remove('d-none');
  try {
    const p = await obtenerPedido(pedidoId);
    pintar($('datosPedido'), h`
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <span class="guia-grande" style="font-size:1.5rem">${p.guia}</span>
        <span class="fs-6">${badgeEstado(p.estado)}</span>
      </div>
      <dl class="detalle mb-0">
        <dt>Destinatario</dt>
        <dd>${p.destinatario_nombre}${p.destinatario_telefono ? ` · ${p.destinatario_telefono}` : ''}</dd>
        <dt>Dirección de entrega</dt>
        <dd>${p.direccion_envio}</dd>
        <dt>Paquetes</dt>
        <dd>${p.paquetes.map((k) => `${k.peso_kg} kg${k.indicaciones ? ` (${k.indicaciones})` : ''}`).join(' · ')}</dd>
      </dl>`);
    pintar($('historialPedido'), lineaDeTiempo(p.historial));

    if (p.estado !== 'EN_RUTA') {
      $('acciones').classList.remove('d-none');
      pintar($('acciones'), h`<div class="alert alert-info mb-0">Este pedido está en estado <strong>${p.estado}</strong> y ya no admite cambios.</div>`);
      return;
    }

    $('acciones').classList.remove('d-none');
    $('botonEntregado').addEventListener('click', () => registrar(p.pedido_id, 'ENTREGADO', ''));
    $('formNoEntregado').addEventListener('submit', (evento) => {
      evento.preventDefault();
      const motivo = $('motivo').value;
      const detalle = $('detalleMotivo').value.trim();
      registrar(p.pedido_id, 'NO_ENTREGADO', detalle ? `${motivo}: ${detalle}` : motivo);
    });
  } catch (error) {
    pintar($('datosPedido'), h`<div class="alert alert-danger mb-0">${error.message}</div>`);
  }
}

async function registrar(pedidoId, estado, motivo) {
  const boton = estado === 'ENTREGADO' ? $('botonEntregado') : $('botonNoEntregado');
  try {
    await conCarga(boton, () => actualizarEstadoPedido(pedidoId, estado, motivo));
    mensaje('success', estado === 'ENTREGADO' ? 'Entrega registrada correctamente.' : 'Se registró que la entrega no pudo realizarse.');
    $('acciones').classList.add('d-none');
    setTimeout(() => { window.location.href = 'ruta.html'; }, 1500);
  } catch (error) {
    mensaje('danger', error.message);
  }
}

if (id) mostrarPedido(id);
else mostrarPendientes();
