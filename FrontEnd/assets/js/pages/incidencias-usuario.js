import { iniciarPagina, h, pintar, $, conCarga, mensaje, badgeEstado, badgeIncidencia, fechaHora, filaVacia, TIPOS_INCIDENCIA } from '../ui.js';
import { obtenerPedidos, obtenerIncidencias, crearIncidencia } from '../api.js';

// El rol permitido depende de la carpeta desde la que se abre la página
const rol = window.location.pathname.includes('/repartidor/') ? 'REPARTIDOR' : 'CLIENTE';
await iniciarPagina({ roles: [rol] });

for (const [valor, texto] of Object.entries(TIPOS_INCIDENCIA)) {
  $('tipo').insertAdjacentHTML('beforeend', h`<option value="${valor}">${texto}</option>`.__html);
}

async function cargarPedidos() {
  const pedidos = await obtenerPedidos({ limite: 500 });
  pintar(
    $('pedido'),
    pedidos.length === 0
      ? h`<option value="">No tienes envíos para reportar</option>`
      : [h`<option value="">Selecciona un envío</option>`, ...pedidos.map(
          (p) => h`<option value="${p.pedido_id}">${p.guia} · ${p.destinatario_nombre}</option>`
        )]
  );
}

async function cargarIncidencias() {
  pintar($('tablaIncidencias'), filaVacia(6, 'Cargando...'));
  const lista = await obtenerIncidencias();
  pintar(
    $('tablaIncidencias'),
    lista.length === 0
      ? filaVacia(6, 'No hay incidencias registradas.')
      : lista.map(
          (i) => h`<tr>
            <td class="guia">${i.guia}</td>
            <td>${TIPOS_INCIDENCIA[i.tipo] ?? i.tipo}</td>
            <td>${i.descripcion}</td>
            <td>${badgeIncidencia(i.estado)}</td>
            <td>${fechaHora(i.fecha_reporte)}</td>
            <td>${i.fecha_resolucion ? fechaHora(i.fecha_resolucion) : '—'}</td>
          </tr>`
        )
  );
}

$('formIncidencia').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const pedidoId = $('pedido').value;
  if (!pedidoId) {
    mensaje('warning', 'Selecciona el envío al que se refiere la incidencia.');
    return;
  }
  try {
    await conCarga($('botonReportar'), () =>
      crearIncidencia({
        pedido_id: Number(pedidoId),
        tipo: $('tipo').value,
        descripcion: $('descripcion').value.trim(),
      })
    );
    mensaje('success', 'Incidencia registrada. El equipo de la empresa la revisará.');
    $('formIncidencia').reset();
    await cargarIncidencias();
  } catch (error) {
    mensaje('danger', error.message);
  }
});

try {
  await Promise.all([cargarPedidos(), cargarIncidencias()]);
} catch (error) {
  mensaje('danger', error.message);
}
