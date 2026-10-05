import { iniciarPagina, h, pintar, $, conCarga, mensaje } from '../ui.js';
import { crearPedido } from '../api.js';

const perfil = await iniciarPagina({ roles: ['CLIENTE'] });

const MAX_PAQUETES = 20;
const contenedor = $('paquetes');
let contador = 0;

$('remitente_nombre').value = `${perfil.nombre} ${perfil.apellido}`.trim();

function filaPaquete() {
  contador += 1;
  return h`<div class="paquete-fila mb-3" data-paquete>
    <div class="d-flex justify-content-between align-items-center mb-2">
      <strong>Paquete <span data-numero></span></strong>
      <button type="button" class="btn btn-sm btn-outline-danger" data-quitar><i class="bi bi-trash"></i></button>
    </div>
    <div class="row g-2">
      <div class="col-6 col-md-3"><label class="form-label small text-muted">Peso (kg) *</label>
        <input type="number" class="form-control" data-campo="peso_kg" min="0.01" step="0.01" required></div>
      <div class="col-6 col-md-3"><label class="form-label small text-muted">Largo (cm)</label>
        <input type="number" class="form-control" data-campo="largo_cm" min="0.1" step="0.1"></div>
      <div class="col-6 col-md-3"><label class="form-label small text-muted">Ancho (cm)</label>
        <input type="number" class="form-control" data-campo="ancho_cm" min="0.1" step="0.1"></div>
      <div class="col-6 col-md-3"><label class="form-label small text-muted">Alto (cm)</label>
        <input type="number" class="form-control" data-campo="alto_cm" min="0.1" step="0.1"></div>
      <div class="col-12"><label class="form-label small text-muted">Indicaciones</label>
        <input type="text" class="form-control" data-campo="indicaciones" maxlength="300" placeholder="Frágil, entregar en recepción..."></div>
    </div>
  </div>`;
}

function renumerar() {
  const filas = contenedor.querySelectorAll('[data-paquete]');
  filas.forEach((fila, i) => {
    fila.querySelector('[data-numero]').textContent = i + 1;
    fila.querySelector('[data-quitar]').classList.toggle('d-none', filas.length === 1);
  });
  $('botonAgregar').disabled = filas.length >= MAX_PAQUETES;
}

function agregarPaquete() {
  contenedor.insertAdjacentHTML('beforeend', filaPaquete().__html);
  renumerar();
}

contenedor.addEventListener('click', (evento) => {
  const quitar = evento.target.closest('[data-quitar]');
  if (quitar) {
    quitar.closest('[data-paquete]').remove();
    renumerar();
  }
});

$('botonAgregar').addEventListener('click', agregarPaquete);
agregarPaquete();

const numero = (fila, campo) => {
  const valor = fila.querySelector(`[data-campo="${campo}"]`).value;
  return valor === '' ? undefined : Number(valor);
};

$('formEnvio').addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const paquetes = [...contenedor.querySelectorAll('[data-paquete]')].map((fila) => ({
    peso_kg: numero(fila, 'peso_kg'),
    largo_cm: numero(fila, 'largo_cm'),
    ancho_cm: numero(fila, 'ancho_cm'),
    alto_cm: numero(fila, 'alto_cm'),
    indicaciones: fila.querySelector('[data-campo="indicaciones"]').value.trim() || undefined,
  }));

  const datos = {
    remitente_nombre: $('remitente_nombre').value.trim(),
    remitente_telefono: $('remitente_telefono').value.trim() || undefined,
    direccion_origen: $('direccion_origen').value.trim(),
    destinatario_nombre: $('destinatario_nombre').value.trim(),
    destinatario_telefono: $('destinatario_telefono').value.trim() || undefined,
    direccion_envio: $('direccion_envio').value.trim(),
    paquetes,
  };

  try {
    const { data } = await conCarga($('botonEnviar'), () => crearPedido(datos));
    $('formularioEnvio').classList.add('d-none');
    pintar($('resultado'), h`
      <div class="card text-center">
        <div class="card-body p-5">
          <div class="text-success display-4 mb-2"><i class="bi bi-check-circle-fill"></i></div>
          <h4 class="fw-bold">¡Envío solicitado!</h4>
          <p class="text-muted">Este es tu número de guía. Con él puedes rastrear tu paquete.</p>
          <div class="guia-grande my-3" id="guiaGenerada">${data.guia}</div>
          <div class="d-flex flex-wrap justify-content-center gap-2">
            <button class="btn btn-outline-secondary" id="botonCopiar"><i class="bi bi-clipboard me-1"></i>Copiar guía</button>
            <a class="btn btn-primary" href="consultar.html?guia=${encodeURIComponent(data.guia)}">Rastrear envío</a>
            <a class="btn btn-outline-primary" href="nuevo-envio.html">Solicitar otro</a>
          </div>
        </div>
      </div>`);
    $('botonCopiar').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(data.guia);
        mensaje('success', 'Guía copiada al portapapeles.');
      } catch {
        mensaje('warning', 'No se pudo copiar automáticamente. Selecciónala y cópiala.');
      }
    });
  } catch (error) {
    mensaje('danger', error.message);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});
