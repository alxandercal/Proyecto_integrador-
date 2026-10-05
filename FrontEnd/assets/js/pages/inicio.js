import { rastrearPedido } from '../api.js';
import { haySesion } from '../auth.js';
import { h, pintar, $, badgeEstado, fechaHora, lineaDeTiempo } from '../ui.js';

// Si ya hay sesión, el acceso lleva directo al panel (login.html redirige según el rol)
if (haySesion()) {
  $('enlaceLogin').textContent = 'Ir a mi panel';
  $('enlaceRegistro').classList.add('d-none');
}

async function rastrear(guia) {
  pintar($('resultado'), h`<div class="text-center text-muted py-3"><span class="spinner-border spinner-border-sm me-2"></span>Buscando...</div>`);
  try {
    const r = await rastrearPedido(guia);
    pintar($('resultado'), h`
      <div class="card"><div class="card-body p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
          <span class="guia-grande" style="font-size:1.5rem">${r.guia}</span>
          <span class="fs-6">${badgeEstado(r.estado)}</span>
        </div>
        <div class="small text-muted mb-3">Registrado: ${fechaHora(r.fecha_registro)}${r.fecha_entrega ? ` · Entregado: ${fechaHora(r.fecha_entrega)}` : ''}</div>
        ${lineaDeTiempo(r.historial)}
      </div></div>`);
  } catch (error) {
    pintar($('resultado'), h`<div class="alert alert-warning">${error.message}</div>`);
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
