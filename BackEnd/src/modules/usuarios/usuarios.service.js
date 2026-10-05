const { auth, firestore } = require('../../config/firebase');
const { HttpError } = require('../../utils/httpError');
const { ROLES } = require('../../utils/roles');
const auditoria = require('../auditoria/auditoria.repository');

const COLECCION = 'usuarios';

// Datos que se devuelven al Front-End (nunca contraseñas ni datos internos de Firebase)
function perfilPublico(uid, datos) {
  return {
    uid,
    nombre: datos.nombre,
    apellido: datos.apellido,
    email: datos.email,
    rol: datos.rol || ROLES.CLIENTE,
    activo: datos.activo !== false,
    creadoEn: datos.creadoEn || null,
  };
}

class UsuariosService {
  // Crea la cuenta en Firebase Authentication y su perfil (con rol) en Firestore
  async crear({ nombre, apellido, email, password, rol }, actor) {
    let registro;
    try {
      registro = await auth.createUser({ email, password, displayName: `${nombre} ${apellido}` });
    } catch (error) {
      if (error.code === 'auth/email-already-exists') throw new HttpError(409, 'Ya existe una cuenta con ese correo');
      if (error.code === 'auth/invalid-email') throw new HttpError(400, 'El correo no es válido');
      if (error.code === 'auth/invalid-password') throw new HttpError(400, 'La contraseña no es válida (mínimo 6 caracteres)');
      throw error;
    }

    const perfil = {
      uid: registro.uid,
      nombre,
      apellido,
      email,
      rol,
      activo: true,
      creadoEn: new Date().toISOString(),
    };

    try {
      await firestore.collection(COLECCION).doc(registro.uid).set(perfil);
    } catch (error) {
      // Si falla el perfil, se deshace la cuenta para no dejar usuarios a medias
      await auth.deleteUser(registro.uid).catch(() => {});
      throw error;
    }

    auditoria.registrar(actor || { uid: registro.uid, rol }, 'CREAR_USUARIO', 'usuario', registro.uid, { rol, email });
    return perfilPublico(registro.uid, perfil);
  }

  async listar({ rol, activo } = {}) {
    const snapshot = await firestore.collection(COLECCION).get();
    let lista = snapshot.docs.map((doc) => perfilPublico(doc.id, doc.data()));
    if (rol) lista = lista.filter((u) => u.rol === rol);
    if (activo !== undefined) lista = lista.filter((u) => u.activo === activo);
    return lista.sort((a, b) => `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`));
  }

  async obtener(uid) {
    const doc = await firestore.collection(COLECCION).doc(uid).get();
    if (!doc.exists) throw new HttpError(404, 'Usuario no encontrado');
    return perfilPublico(doc.id, doc.data());
  }

  async actualizar(uid, cambios, actor) {
    const actual = await this.obtener(uid);

    if (cambios.rol !== undefined && cambios.rol !== actual.rol && uid === actor.uid) {
      throw new HttpError(400, 'No puedes cambiar tu propio rol');
    }

    const datos = {};
    if (cambios.nombre !== undefined) datos.nombre = cambios.nombre;
    if (cambios.apellido !== undefined) datos.apellido = cambios.apellido;
    if (cambios.rol !== undefined) datos.rol = cambios.rol;

    await firestore.collection(COLECCION).doc(uid).update(datos);
    if (datos.nombre !== undefined || datos.apellido !== undefined) {
      const nombre = datos.nombre ?? actual.nombre;
      const apellido = datos.apellido ?? actual.apellido;
      await auth.updateUser(uid, { displayName: `${nombre} ${apellido}` });
    }

    auditoria.registrar(actor, 'ACTUALIZAR_USUARIO', 'usuario', uid, datos);
    return this.obtener(uid);
  }

  // Baja o reactivación lógica: no se borra nada, solo se bloquea el acceso
  async fijarActivo(uid, activo) {
    await firestore.collection(COLECCION).doc(uid).update({
      activo,
      desactivadoEn: activo ? null : new Date().toISOString(),
    });
    await auth.updateUser(uid, { disabled: !activo });
    if (!activo) await auth.revokeRefreshTokens(uid);
  }

  async cambiarActivo(uid, activo, actor) {
    if (uid === actor.uid && !activo) {
      throw new HttpError(400, 'No puedes desactivar tu propia cuenta');
    }
    await this.obtener(uid); // 404 si no existe
    await this.fijarActivo(uid, activo);
    auditoria.registrar(actor, activo ? 'ACTIVAR_USUARIO' : 'DESACTIVAR_USUARIO', 'usuario', uid, null);
    return this.obtener(uid);
  }

  // El cliente solicita la baja lógica de su propia cuenta
  async darDeBajaPropia(usuario) {
    if (usuario.rol === ROLES.SUPERADMIN) {
      throw new HttpError(400, 'El SuperAdmin no puede darse de baja a sí mismo');
    }
    await this.fijarActivo(usuario.uid, false);
    auditoria.registrar(usuario, 'BAJA_PROPIA', 'usuario', usuario.uid, null);
  }

  async listarRepartidoresActivos() {
    const lista = await this.listar({ rol: ROLES.REPARTIDOR, activo: true });
    return lista.map(({ uid, nombre, apellido }) => ({ uid, nombre, apellido }));
  }

  // Valida que el uid pertenezca a un repartidor existente y activo
  async validarRepartidorActivo(uid) {
    const doc = await firestore.collection(COLECCION).doc(uid).get();
    const datos = doc.exists ? doc.data() : null;
    if (!datos || datos.rol !== ROLES.REPARTIDOR || datos.activo === false) {
      throw new HttpError(400, 'El repartidor indicado no existe o no está activo');
    }
    return perfilPublico(doc.id, datos);
  }

  // Devuelve { uid: "Nombre Apellido" } para mostrar nombres en lugar de ids
  async obtenerNombres(uids) {
    const unicos = [...new Set(uids.filter(Boolean))];
    if (unicos.length === 0) return {};
    const docs = await firestore.getAll(...unicos.map((uid) => firestore.collection(COLECCION).doc(uid)));
    const nombres = {};
    for (const doc of docs) {
      nombres[doc.id] = doc.exists ? `${doc.data().nombre} ${doc.data().apellido}` : 'Usuario desconocido';
    }
    return nombres;
  }
}

module.exports = new UsuariosService();
