import { iniciarPagina, h, pintar, $, conCarga, mensaje, badgeEstado, fechaHora, filaVacia, lineaDeTiempo, ESTADOS } from '../ui.js';
import { obtenerPedidos, rastrearPedido } from '../api.js';

await iniciarPagina({ roles: ['CLIENTE'] });

// ---------- Rastreo por guía ----------
async function rastrear(guia) {
  pintar($('resultadoRastreo'), h`<div class="text-center text-muted py-3"><span class="spinner-border spinner-border-sm me-2"></span>Buscando...</div>`);
  try {
    const r = await rastrearPedido(guia);
    pintar($('resultadoRastreo'), h`
      <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <span class="guia-grande" style="font-size:1.4rem">${r.guia}</span>
        <span class="fs-6">${badgeEstado(r.estado)}</span>
      </div>
      <div class="small text-muted mb-3">Registrado: ${fechaHora(r.fecha_registro)}${r.fecha_entrega ? ` · Entregado: ${fechaHora(r.fecha_entrega)}` : ''}</div>
      ${lineaDeTiempo(r.historial)}`);
  } catch (error) {
    pintar($('resultadoRastreo'), h`<div class="alert alert-warning mb-0">${error.message}</div>`);
  }
}

$('formRastreo').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const guia = $('guia').value.trim().toUpperCase();
  if (guia) rastrear(guia);
});

const guiaInicial = new URLSearchParams(window.location.search).get('guia');
if (guiaInicial) {
  $('guia').value = guiaInicial;
  rastrear(guiaInicial);
}

// ---------- Mis envíos ----------
for (const [valor, info] of Object.entries(ESTADOS)) {
  $('filtroEstado').insertAdjacentHTML('beforeend', h`<option value="${valor}">${info.texto}</option>`.__html);
}

async function cargarEnvios() {
  pintar($('tablaEnvios'), filaVacia(6, 'Cargando...'));
  try {
    const pedidos = await obtenerPedidos({
      q: $('filtroTexto').value.trim(),
      estado: $('filtroEstado').value,
      desde: $('filtroDesde').value,
      hasta: $('filtroHasta').value,
    });
    pintar(
      $('tablaEnvios'),
      pedidos.length === 0
        ? filaVacia(6, 'No se encontraron envíos con esos filtros.')
        : pedidos.map(
            (p) => h`<tr>
              <td class="guia">${p.guia}</td>
              <td>${p.destinatario_nombre}</td>
              <td class="d-none d-md-table-cell">${p.direccion_envio}</td>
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

$('formFiltros').addEventListener('submit', (evento) => {
  evento.preventDefault();
  conCarga($('botonFiltrar'), cargarEnvios);
});

cargarEnvios();
