import { iniciarPagina, h, pintar, $, mensaje, badgeIncidencia, fechaHora, filaVacia, conCarga, TIPOS_INCIDENCIA } from '../ui.js';
import { obtenerIncidencias, resolverIncidencia } from '../api.js';

await iniciarPagina({ roles: ['ADMINISTRADOR', 'SUPERADMIN'] });

for (const [valor, texto] of Object.entries(TIPOS_INCIDENCIA)) {
  $('filtroTipo').insertAdjacentHTML('beforeend', h`<option value="${valor}">${texto}</option>`.__html);
}

async function cargar() {
  pintar($('tablaIncidencias'), filaVacia(7, 'Cargando...'));
  try {
    const lista = await obtenerIncidencias({ estado: $('filtroEstado').value, tipo: $('filtroTipo').value });
    $('totalResultados').textContent = `${lista.length} resultado${lista.length === 1 ? '' : 's'}`;
    pintar(
      $('tablaIncidencias'),
      lista.length === 0
        ? filaVacia(7, 'No hay incidencias con esos filtros.')
        : lista.map(
            (i) => h`<tr>
              <td>${i.incidencia_id}</td>
              <td class="guia">${i.guia}</td>
              <td>${TIPOS_INCIDENCIA[i.tipo] ?? i.tipo}</td>
              <td>${i.descripcion}</td>
              <td>${badgeIncidencia(i.estado)}</td>
              <td>${fechaHora(i.fecha_reporte)}</td>
              <td class="text-end text-nowrap">
                <button class="btn btn-sm btn-outline-secondary" data-ver="${i.pedido_id}">Pedido</button>
                ${i.estado === 'ABIERTA' ? h`<button class="btn btn-sm btn-success" data-resolver="${i.incidencia_id}">Resolver</button>` : ''}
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

$('tablaIncidencias').addEventListener('click', async (evento) => {
  const boton = evento.target.closest('[data-resolver]');
  if (!boton) return;
  try {
    await conCarga(boton, () => resolverIncidencia(Number(boton.dataset.resolver)));
    mensaje('success', 'Incidencia marcada como resuelta.');
    await cargar();
  } catch (error) {
    mensaje('danger', error.message);
  }
});

cargar();
