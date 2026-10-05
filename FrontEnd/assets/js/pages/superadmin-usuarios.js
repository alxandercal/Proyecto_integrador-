import { iniciarPagina, h, pintar, $, mensaje, fechaCorta, filaVacia, conCarga, ROLES_TEXTO } from '../ui.js';
import { listarUsuarios, crearUsuario, actualizarUsuario, cambiarActivoUsuario } from '../api.js';

const perfil = await iniciarPagina({ roles: ['SUPERADMIN'] });

let usuarios = [];
let editando = null; // uid del usuario que se edita (null = crear)

for (const [valor, texto] of Object.entries(ROLES_TEXTO)) {
  const opcion = h`<option value="${valor}">${texto}</option>`.__html;
  $('filtroRol').insertAdjacentHTML('beforeend', opcion);
  $('uRol').insertAdjacentHTML('beforeend', opcion);
}

const modalEl = $('modalUsuario');
const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);

async function cargar() {
  pintar($('tablaUsuarios'), filaVacia(6, 'Cargando...'));
  try {
    usuarios = await listarUsuarios({ rol: $('filtroRol').value, activo: $('filtroActivo').value });
    $('totalResultados').textContent = `${usuarios.length} usuario${usuarios.length === 1 ? '' : 's'}`;
    pintar(
      $('tablaUsuarios'),
      usuarios.length === 0
        ? filaVacia(6, 'No hay usuarios con esos filtros.')
        : usuarios.map((u) => {
            const esYo = u.uid === perfil.uid;
            return h`<tr>
              <td>${u.nombre} ${u.apellido}${esYo ? h` <span class="badge text-bg-light border">tú</span>` : ''}</td>
              <td>${u.email}</td>
              <td><span class="badge text-bg-dark">${ROLES_TEXTO[u.rol] ?? u.rol}</span></td>
              <td>${u.activo ? h`<span class="badge text-bg-success">Activo</span>` : h`<span class="badge text-bg-secondary">Inactivo</span>`}</td>
              <td>${fechaCorta(u.creadoEn)}</td>
              <td class="text-end text-nowrap">
                <button class="btn btn-sm btn-outline-primary" data-editar="${u.uid}">Editar</button>
                ${esYo ? '' : u.activo
                  ? h`<button class="btn btn-sm btn-outline-danger" data-activo="${u.uid}" data-valor="false">Desactivar</button>`
                  : h`<button class="btn btn-sm btn-outline-success" data-activo="${u.uid}" data-valor="true">Activar</button>`}
              </td>
            </tr>`;
          })
    );
  } catch (error) {
    mensaje('danger', error.message);
  }
}

function abrirFormulario(usuario) {
  editando = usuario ? usuario.uid : null;
  $('formUsuario').reset();
  $('tituloModal').textContent = usuario ? 'Editar usuario' : 'Nuevo usuario';
  $('camposCuenta').classList.toggle('d-none', Boolean(usuario)); // correo y contraseña solo al crear
  $('uEmail').required = !usuario;
  $('uPassword').required = !usuario;
  $('avisoRol').classList.toggle('d-none', !(usuario && usuario.uid === perfil.uid));

  if (usuario) {
    $('uNombre').value = usuario.nombre;
    $('uApellido').value = usuario.apellido;
    $('uRol').value = usuario.rol;
    $('uRol').disabled = usuario.uid === perfil.uid;
  } else {
    $('uRol').value = 'CLIENTE';
    $('uRol').disabled = false;
  }
  modal.show();
}

$('botonNuevo').addEventListener('click', () => abrirFormulario(null));

$('formUsuario').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  try {
    await conCarga($('botonGuardar'), async () => {
      if (editando) {
        const cambios = { nombre: $('uNombre').value.trim(), apellido: $('uApellido').value.trim() };
        if (!$('uRol').disabled) cambios.rol = $('uRol').value;
        await actualizarUsuario(editando, cambios);
      } else {
        await crearUsuario({
          nombre: $('uNombre').value.trim(),
          apellido: $('uApellido').value.trim(),
          email: $('uEmail').value.trim(),
          password: $('uPassword').value,
          rol: $('uRol').value,
        });
      }
    });
    modal.hide();
    mensaje('success', editando ? 'Usuario actualizado.' : 'Usuario creado correctamente.');
    await cargar();
  } catch (error) {
    mensaje('danger', error.message);
  }
});

$('tablaUsuarios').addEventListener('click', async (evento) => {
  const editar = evento.target.closest('[data-editar]');
  if (editar) return abrirFormulario(usuarios.find((u) => u.uid === editar.dataset.editar));

  const alternar = evento.target.closest('[data-activo]');
  if (!alternar) return;
  const activar = alternar.dataset.valor === 'true';
  if (!activar && !window.confirm('El usuario ya no podrá iniciar sesión, pero sus registros se conservan. ¿Desactivar la cuenta?')) return;

  try {
    await conCarga(alternar, () => cambiarActivoUsuario(alternar.dataset.activo, activar));
    mensaje('success', activar ? 'Cuenta activada.' : 'Cuenta desactivada.');
    await cargar();
  } catch (error) {
    mensaje('danger', error.message);
  }
});

$('formFiltros').addEventListener('submit', (evento) => {
  evento.preventDefault();
  conCarga($('botonFiltrar'), cargar);
});

cargar();
