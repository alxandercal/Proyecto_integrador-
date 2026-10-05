// Pruebas de toda la API. Firebase se simula en memoria, así que no necesitan credenciales
// ni internet. SQLite usa un archivo temporal que se descarta al terminar.
//
// Ejecutar desde la raíz del proyecto:  npm test -w BackEnd
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { once } = require('events');

// ---------- entorno aislado ----------
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'envios-test-'));
process.env.SQLITE_PATH = path.join(carpeta, 'test.db');
process.env.API_PREFIX = '/api';

// ---------- Firebase simulado ----------
const coleccionesFalsas = new Map(); // nombre -> Map(id -> datos)
const cuentasFalsas = new Map();     // uid -> cuenta de Firebase Auth
let contadorUid = 0;

function almacen(nombre) {
  if (!coleccionesFalsas.has(nombre)) coleccionesFalsas.set(nombre, new Map());
  return coleccionesFalsas.get(nombre);
}

class DocumentoFalso {
  constructor(datos, id) { this.datos = datos; this.id = id; }
  async get() {
    const d = this.datos.get(this.id);
    return { id: this.id, exists: d !== undefined, data: () => (d ? { ...d } : undefined) };
  }
  async set(obj, opciones) {
    const previo = opciones && opciones.merge ? this.datos.get(this.id) || {} : {};
    this.datos.set(this.id, { ...previo, ...obj });
  }
  async update(obj) {
    if (!this.datos.has(this.id)) throw new Error('NOT_FOUND');
    this.datos.set(this.id, { ...this.datos.get(this.id), ...obj });
  }
}

class ColeccionFalsa {
  constructor(nombre) { this.datos = almacen(nombre); }
  doc(id) { return new DocumentoFalso(this.datos, id); }
  limit() { return this; }
  async get() {
    return { docs: [...this.datos.entries()].map(([id, d]) => ({ id, data: () => ({ ...d }) })) };
  }
}

const firestoreFalso = {
  collection: (nombre) => new ColeccionFalsa(nombre),
  getAll: (...refs) => Promise.all(refs.map((r) => r.get())),
  settings() {},
};

const authFalso = {
  // El "token" de prueba tiene la forma token-<uid>
  async verifyIdToken(token) {
    if (!token.startsWith('token-')) throw new Error('token inválido');
    const cuenta = cuentasFalsas.get(token.slice(6));
    if (!cuenta) throw new Error('cuenta inexistente');
    return { uid: cuenta.uid, email: cuenta.email };
  },
  async createUser({ email, displayName }) {
    if ([...cuentasFalsas.values()].some((c) => c.email === email)) {
      throw Object.assign(new Error('existe'), { code: 'auth/email-already-exists' });
    }
    const uid = `uid${++contadorUid}`;
    cuentasFalsas.set(uid, { uid, email, displayName, disabled: false });
    return { uid, email };
  },
  async updateUser(uid, cambios) { Object.assign(cuentasFalsas.get(uid), cambios); },
  async deleteUser(uid) { cuentasFalsas.delete(uid); },
  async revokeRefreshTokens() {},
};

// Se reemplaza el módulo de Firebase antes de cargar la aplicación
const rutaFirebase = require.resolve('../src/config/firebase');
require.cache[rutaFirebase] = {
  id: rutaFirebase,
  filename: rutaFirebase,
  loaded: true,
  exports: { firestore: firestoreFalso, auth: authFalso },
};

// ---------- utilidades de prueba ----------
const { hoy } = require('../src/utils/fechas');
let servidor;
let base;

test.before(async () => {
  const app = require('../src/app');
  servidor = app.listen(0);
  await once(servidor, 'listening');
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});

test.after(() => servidor.close());

async function api(metodo, ruta, { token, body } = {}) {
  const respuesta = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const cuerpo = await respuesta.json().catch(() => null);
  return { status: respuesta.status, body: cuerpo };
}

// Crea una cuenta en Auth y su perfil en Firestore
function sembrar(rol, nombre, apellido) {
  const uid = `uid${++contadorUid}`;
  const email = `${nombre.toLowerCase()}@prueba.com`;
  cuentasFalsas.set(uid, { uid, email, disabled: false });
  almacen('usuarios').set(uid, { uid, nombre, apellido, email, rol, activo: true });
  return { uid, token: `token-${uid}` };
}

const pedidoValido = (extra = {}) => ({
  remitente_nombre: 'Ana Pérez',
  direccion_origen: 'Calle Origen 1, León',
  destinatario_nombre: 'Luis Gómez',
  destinatario_telefono: '4771234567',
  direccion_envio: 'Av. Destino 99, Irapuato',
  paquetes: [{ peso_kg: 2.5, largo_cm: 30, ancho_cm: 20, alto_cm: 10 }],
  ...extra,
});

// Usuarios de prueba compartidos por todas las pruebas
const admin = sembrar('ADMINISTRADOR', 'Alicia', 'Admin');
const superadmin = sembrar('SUPERADMIN', 'Sergio', 'Super');
const rep1 = sembrar('REPARTIDOR', 'Rita', 'Repartidor');
const rep2 = sembrar('REPARTIDOR', 'Raul', 'Repartidor');
const cli1 = sembrar('CLIENTE', 'Carla', 'Cliente');
const cli2 = sembrar('CLIENTE', 'Camilo', 'Cliente');

const ctx = {}; // datos que se comparten entre pruebas (ids de pedidos, etc.)

// =====================================================================
test('health responde 200 cuando las dos bases funcionan', async () => {
  const r = await api('GET', '/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { servidor: 'ok', sqlite: 'ok', firestore: 'ok' });
});

test('rutas inexistentes y JSON mal formado responden con error JSON', async () => {
  const r = await api('GET', '/no-existe');
  assert.equal(r.status, 404);
  assert.equal(r.body.error, 'Ruta no encontrada');

  const mal = await fetch(`${base}/auth/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{esto no es json',
  });
  assert.equal(mal.status, 400);
});

// =====================================================================
test('registro público: valida datos y siempre crea un CLIENTE', async () => {
  const valido = { nombre: 'Nuevo', apellido: 'Usuario', email: 'Nuevo@Prueba.com', password: 'secreto123' };

  for (const [cambio, esperado] of [
    [{ nombre: '' }, 'nombre'],
    [{ apellido: undefined }, 'apellido'],
    [{ email: 'no-es-correo' }, 'correo'],
    [{ password: '123' }, 'contraseña'],
  ]) {
    const r = await api('POST', '/auth/registro', { body: { ...valido, ...cambio } });
    assert.equal(r.status, 400, `debía rechazar ${esperado}`);
  }

  // Aunque el cuerpo traiga un rol, se ignora
  const ok = await api('POST', '/auth/registro', { body: { ...valido, rol: 'SUPERADMIN' } });
  assert.equal(ok.status, 201);
  assert.ok(ok.body.uid);

  const perfil = almacen('usuarios').get(ok.body.uid);
  assert.equal(perfil.rol, 'CLIENTE');
  assert.equal(perfil.activo, true);
  assert.equal(perfil.email, 'nuevo@prueba.com'); // el correo se guarda en minúsculas

  const repetido = await api('POST', '/auth/registro', { body: valido });
  assert.equal(repetido.status, 409);
});

test('autenticación: token ausente, inválido y cuenta sin perfil', async () => {
  assert.equal((await api('GET', '/auth/me')).status, 401);
  assert.equal((await api('GET', '/auth/me', { token: 'token-falso' })).status, 401);

  // Cuenta creada directamente en Firebase, sin pasar por /auth/registro
  cuentasFalsas.set('huerfana', { uid: 'huerfana', email: 'h@h.com', disabled: false });
  const sinPerfil = await api('GET', '/auth/me', { token: 'token-huerfana' });
  assert.equal(sinPerfil.status, 403);

  const me = await api('GET', '/auth/me', { token: cli1.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.rol, 'CLIENTE');
  assert.equal(me.body.uid, cli1.uid);
});

// =====================================================================
test('crear pedido: solo clientes, con datos válidos', async () => {
  assert.equal((await api('POST', '/pedidos', { body: pedidoValido() })).status, 401);
  assert.equal((await api('POST', '/pedidos', { token: admin.token, body: pedidoValido() })).status, 403);
  assert.equal((await api('POST', '/pedidos', { token: rep1.token, body: pedidoValido() })).status, 403);

  const sinPaquetes = await api('POST', '/pedidos', { token: cli1.token, body: pedidoValido({ paquetes: [] }) });
  assert.equal(sinPaquetes.status, 400);

  const pesoMalo = await api('POST', '/pedidos', { token: cli1.token, body: pedidoValido({ paquetes: [{ peso_kg: -1 }] }) });
  assert.equal(pesoMalo.status, 400);

  const sinDestino = await api('POST', '/pedidos', { token: cli1.token, body: pedidoValido({ direccion_envio: '  ' }) });
  assert.equal(sinDestino.status, 400);

  const a = await api('POST', '/pedidos', { token: cli1.token, body: pedidoValido() });
  assert.equal(a.status, 201);
  assert.match(a.body.data.guia, /^ENV-[A-Z0-9]{6}$/);
  ctx.A = a.body.data;

  ctx.B = (await api('POST', '/pedidos', { token: cli1.token, body: pedidoValido({ destinatario_nombre: 'Marta Ruiz' }) })).body.data;
  ctx.C = (await api('POST', '/pedidos', { token: cli2.token, body: pedidoValido() })).body.data;
  assert.notEqual(ctx.A.guia, ctx.B.guia);
});

test('rastreo público: funciona sin sesión y no expone datos internos', async () => {
  const r = await api('GET', `/pedidos/rastreo/${ctx.A.guia}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.estado, 'REGISTRADO');
  assert.equal(r.body.historial.length, 1);

  const texto = JSON.stringify(r.body);
  for (const secreto of ['cliente_uid', 'repartidor_uid', 'remitente', 'destinatario', 'direccion', cli1.uid]) {
    assert.ok(!texto.includes(secreto), `no debe exponer ${secreto}`);
  }

  assert.equal((await api('GET', '/pedidos/rastreo/ENV-NOEXIS')).status, 404);
});

test('listado y búsqueda: cada rol ve solo lo suyo', async () => {
  const c1 = await api('GET', '/pedidos', { token: cli1.token });
  assert.equal(c1.body.length, 2);
  const c2 = await api('GET', '/pedidos', { token: cli2.token });
  assert.equal(c2.body.length, 1);
  assert.equal((await api('GET', '/pedidos', { token: rep1.token })).body.length, 0);

  const todos = await api('GET', '/pedidos', { token: admin.token });
  assert.equal(todos.body.length, 3);

  assert.equal((await api('GET', '/pedidos?estado=REGISTRADO', { token: admin.token })).body.length, 3);
  assert.equal((await api('GET', `/pedidos?q=${ctx.A.guia}`, { token: admin.token })).body.length, 1);
  assert.equal((await api('GET', '/pedidos?q=Marta', { token: admin.token })).body.length, 1);
  assert.equal((await api('GET', `/pedidos?desde=${hoy()}&hasta=${hoy()}`, { token: admin.token })).body.length, 3);
  assert.equal((await api('GET', '/pedidos?desde=2999-01-01', { token: admin.token })).body.length, 0);
  assert.equal((await api('GET', '/pedidos?q=%25', { token: admin.token })).body.length, 0); // % no actúa como comodín

  assert.equal((await api('GET', '/pedidos?estado=NOPE', { token: admin.token })).status, 400);
  assert.equal((await api('GET', '/pedidos?desde=ayer', { token: admin.token })).status, 400);
  assert.equal((await api('GET', '/pedidos?limite=0', { token: admin.token })).status, 400);
});

test('detalle de pedido: solo el dueño o el administrador', async () => {
  const dueno = await api('GET', `/pedidos/${ctx.A.pedido_id}`, { token: cli1.token });
  assert.equal(dueno.status, 200);
  assert.equal(dueno.body.paquetes.length, 1);
  assert.equal(dueno.body.historial.length, 1);

  assert.equal((await api('GET', `/pedidos/${ctx.A.pedido_id}`, { token: cli2.token })).status, 404);
  assert.equal((await api('GET', `/pedidos/${ctx.A.pedido_id}`, { token: rep1.token })).status, 404);
  assert.equal((await api('GET', `/pedidos/${ctx.A.pedido_id}`, { token: admin.token })).status, 200);
  assert.equal((await api('GET', '/pedidos/abc', { token: admin.token })).status, 400);
});

// =====================================================================
test('flujo de estados: reglas de transición y permisos', async () => {
  const { A, B, C } = ctx;
  const estado = (id, token, body) => api('PATCH', `/pedidos/${id}/estado`, { token, body });

  // Un repartidor no puede tocar un pedido que no tiene asignado
  assert.equal((await estado(A.pedido_id, rep1.token, { estado: 'EN_TRANSITO' })).status, 403);
  // Un cliente no puede cambiar estados
  assert.equal((await estado(A.pedido_id, cli1.token, { estado: 'EN_TRANSITO' })).status, 403);
  // No se puede saltar de REGISTRADO a ENTREGADO
  assert.equal((await estado(A.pedido_id, admin.token, { estado: 'ENTREGADO' })).status, 409);
  // Estado inventado
  assert.equal((await estado(A.pedido_id, admin.token, { estado: 'VOLANDO' })).status, 400);
  // Pedido inexistente
  assert.equal((await estado(9999, admin.token, { estado: 'EN_TRANSITO' })).status, 404);

  // No se puede asignar un pedido que sigue REGISTRADO
  const prematuro = await api('POST', '/rutas/asignar', {
    token: admin.token,
    body: { pedido_ids: [A.pedido_id], repartidor_uid: rep1.uid },
  });
  assert.equal(prematuro.status, 409);

  assert.equal((await estado(A.pedido_id, admin.token, { estado: 'EN_TRANSITO' })).status, 200);
  assert.equal((await estado(B.pedido_id, admin.token, { estado: 'EN_TRANSITO' })).status, 200);

  // EN_RUTA solo se logra asignando un repartidor
  const directo = await estado(A.pedido_id, admin.token, { estado: 'EN_RUTA' });
  assert.equal(directo.status, 409);
  assert.match(directo.body.error, /asígnalo/);

  // Asignación individual de un pedido que sigue REGISTRADO
  const individual = await api('PATCH', `/pedidos/${C.pedido_id}/asignar`, {
    token: admin.token,
    body: { repartidor_uid: rep1.uid },
  });
  assert.equal(individual.status, 409);
});

test('asignación de rutas: validaciones y atomicidad', async () => {
  const { A, B } = ctx;
  const asignar = (token, body) => api('POST', '/rutas/asignar', { token, body });

  assert.equal((await asignar(cli1.token, { pedido_ids: [A.pedido_id], repartidor_uid: rep1.uid })).status, 403);
  assert.equal((await asignar(rep1.token, { pedido_ids: [A.pedido_id], repartidor_uid: rep1.uid })).status, 403);
  assert.equal((await asignar(admin.token, { pedido_ids: [], repartidor_uid: rep1.uid })).status, 400);
  assert.equal((await asignar(admin.token, { pedido_ids: ['x'], repartidor_uid: rep1.uid })).status, 400);
  assert.equal((await asignar(admin.token, { pedido_ids: [A.pedido_id] })).status, 400);
  assert.equal((await asignar(admin.token, { pedido_ids: [A.pedido_id], repartidor_uid: rep1.uid, fecha_reparto: '2026-02-31' })).status, 400);

  // El repartidor debe existir, ser REPARTIDOR y estar activo
  assert.equal((await asignar(admin.token, { pedido_ids: [A.pedido_id], repartidor_uid: 'no-existe' })).status, 400);
  assert.equal((await asignar(admin.token, { pedido_ids: [A.pedido_id], repartidor_uid: cli1.uid })).status, 400);

  const ok = await asignar(admin.token, { pedido_ids: [A.pedido_id, B.pedido_id], repartidor_uid: rep1.uid });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.asignados, 2);
  assert.equal(ok.body.data.repartidor, 'Rita Repartidor');
  assert.equal(ok.body.data.fecha_reparto, hoy());

  // Todo o nada: si uno de los pedidos falla, ninguno cambia
  const parcial = await asignar(admin.token, { pedido_ids: [A.pedido_id, 9999], repartidor_uid: rep2.uid });
  assert.equal(parcial.status, 404);
  const sigue = await api('GET', `/pedidos/${A.pedido_id}`, { token: admin.token });
  assert.equal(sigue.body.repartidor_uid, rep1.uid);
  assert.equal(sigue.body.estado, 'EN_RUTA');
});

test('rutas: cada repartidor ve su ruta y el administrador ve todas', async () => {
  const r1 = await api('GET', '/rutas/mi-ruta', { token: rep1.token });
  assert.equal(r1.status, 200);
  assert.equal(r1.body.total, 2);
  assert.equal(r1.body.pedidos[0].num_paquetes, 1);
  assert.equal(r1.body.pedidos[0].peso_total_kg, 2.5);

  assert.equal((await api('GET', '/rutas/mi-ruta', { token: rep2.token })).body.total, 0);
  assert.equal((await api('GET', '/rutas/mi-ruta', { token: cli1.token })).status, 403);
  assert.equal((await api('GET', '/rutas/mi-ruta?fecha=ayer', { token: rep1.token })).status, 400);

  const del = await api('GET', '/rutas', { token: admin.token });
  assert.equal(del.status, 200);
  assert.equal(del.body.rutas.length, 1);
  assert.equal(del.body.rutas[0].repartidor_nombre, 'Rita Repartidor');
  assert.equal(del.body.rutas[0].total, 2);
  assert.equal(del.body.rutas[0].pendientes, 2);

  assert.equal((await api('GET', '/rutas', { token: rep1.token })).status, 403);
});

test('entregas: el repartidor registra el resultado con las reglas correctas', async () => {
  const { A, B } = ctx;
  const estado = (id, token, body) => api('PATCH', `/pedidos/${id}/estado`, { token, body });

  // Otro repartidor no puede registrar la entrega
  assert.equal((await estado(A.pedido_id, rep2.token, { estado: 'ENTREGADO' })).status, 403);

  // Si la entrega falla, el motivo es obligatorio
  assert.equal((await estado(A.pedido_id, rep1.token, { estado: 'NO_ENTREGADO' })).status, 400);
  assert.equal((await estado(A.pedido_id, rep1.token, { estado: 'NO_ENTREGADO', motivo: '  ' })).status, 400);
  assert.equal((await estado(A.pedido_id, rep1.token, { estado: 'NO_ENTREGADO', motivo: 'Destinatario ausente' })).status, 200);

  // NO_ENTREGADO es final según el diagrama de estados
  assert.equal((await estado(A.pedido_id, rep1.token, { estado: 'ENTREGADO' })).status, 409);

  assert.equal((await estado(B.pedido_id, rep1.token, { estado: 'ENTREGADO' })).status, 200);
  assert.equal((await estado(B.pedido_id, rep1.token, { estado: 'NO_ENTREGADO', motivo: 'x' })).status, 409);

  // Historial completo, con el motivo de la entrega fallida
  const detalleA = (await api('GET', `/pedidos/${A.pedido_id}`, { token: cli1.token })).body;
  assert.deepEqual(detalleA.historial.map((h) => h.estado), ['REGISTRADO', 'EN_TRANSITO', 'EN_RUTA', 'NO_ENTREGADO']);
  assert.equal(detalleA.historial[3].motivo, 'Destinatario ausente');
  assert.equal(detalleA.fecha_entrega, null);

  const detalleB = (await api('GET', `/pedidos/${B.pedido_id}`, { token: cli1.token })).body;
  assert.ok(detalleB.fecha_entrega);

  const publico = await api('GET', `/pedidos/rastreo/${B.guia}`);
  assert.equal(publico.body.estado, 'ENTREGADO');
});

// =====================================================================
test('incidencias: quién puede reportar, ver y resolver', async () => {
  const { A } = ctx;
  const crear = (token, body) => api('POST', '/incidencias', { token, body });

  assert.equal((await crear(undefined, { guia: A.guia, tipo: 'RETRASO', descripcion: 'x' })).status, 401);
  assert.equal((await crear(cli1.token, { guia: A.guia, tipo: 'INVENTADO', descripcion: 'x' })).status, 400);
  assert.equal((await crear(cli1.token, { guia: A.guia, tipo: 'RETRASO' })).status, 400);
  assert.equal((await crear(cli1.token, { tipo: 'RETRASO', descripcion: 'x' })).status, 400);

  // Solo el dueño del pedido o el repartidor asignado pueden reportar
  assert.equal((await crear(cli2.token, { guia: A.guia, tipo: 'RETRASO', descripcion: 'x' })).status, 404);
  assert.equal((await crear(rep2.token, { guia: A.guia, tipo: 'RETRASO', descripcion: 'x' })).status, 404);

  const delCliente = await crear(cli1.token, { guia: A.guia, tipo: 'RETRASO', descripcion: 'El paquete tarda demasiado' });
  assert.equal(delCliente.status, 201);
  assert.equal(delCliente.body.data.estado, 'ABIERTA');
  assert.equal(delCliente.body.data.guia, A.guia);
  ctx.incidencia1 = delCliente.body.data;

  const delRepartidor = await crear(rep1.token, { pedido_id: A.pedido_id, tipo: 'DIRECCION_ERRONEA', descripcion: 'La dirección no existe' });
  assert.equal(delRepartidor.status, 201);

  // Visibilidad por rol
  assert.equal((await api('GET', '/incidencias', { token: cli1.token })).body.length, 2);
  assert.equal((await api('GET', '/incidencias', { token: rep1.token })).body.length, 1);
  assert.equal((await api('GET', '/incidencias', { token: cli2.token })).body.length, 0);
  assert.equal((await api('GET', '/incidencias', { token: admin.token })).body.length, 2);
  assert.equal((await api('GET', '/incidencias?tipo=RETRASO', { token: admin.token })).body.length, 1);
  assert.equal((await api('GET', '/incidencias?estado=XX', { token: admin.token })).status, 400);

  // Resolución: solo el administrador, y una sola vez
  const id = ctx.incidencia1.incidencia_id;
  assert.equal((await api('PATCH', `/incidencias/${id}/resolver`, { token: rep1.token })).status, 403);
  const resuelta = await api('PATCH', `/incidencias/${id}/resolver`, { token: admin.token });
  assert.equal(resuelta.status, 200);
  assert.equal(resuelta.body.data.estado, 'RESUELTA');
  assert.ok(resuelta.body.data.fecha_resolucion);
  assert.equal((await api('PATCH', `/incidencias/${id}/resolver`, { token: admin.token })).status, 409);
  assert.equal((await api('PATCH', '/incidencias/9999/resolver', { token: admin.token })).status, 404);

  assert.equal((await api('GET', '/incidencias?estado=ABIERTA', { token: admin.token })).body.length, 1);
});

test('indicadores del dashboard', async () => {
  assert.equal((await api('GET', '/indicadores', { token: cli1.token })).status, 403);
  assert.equal((await api('GET', '/indicadores', { token: rep1.token })).status, 403);
  assert.equal((await api('GET', '/indicadores?desde=hoy', { token: admin.token })).status, 400);

  const r = await api('GET', '/indicadores', { token: admin.token });
  assert.equal(r.status, 200);
  assert.equal(r.body.total_pedidos, 3);
  assert.equal(r.body.entregados, 1);
  assert.equal(r.body.no_entregados, 1);
  assert.equal(r.body.en_transito, 0);
  assert.equal(r.body.por_estado.REGISTRADO, 1);
  assert.equal(typeof r.body.tiempo_promedio_entrega_horas, 'number');
  assert.deepEqual(r.body.incidencias, { total: 2, abiertas: 1, resueltas: 1, pedidos_con_incidencia: 1 });
  assert.equal(r.body.tasa_incidencia_porcentaje, 33.33);

  const vacio = await api('GET', '/indicadores?desde=2999-01-01', { token: admin.token });
  assert.equal(vacio.body.total_pedidos, 0);
  assert.equal(vacio.body.tasa_incidencia_porcentaje, 0);
  assert.equal(vacio.body.tiempo_promedio_entrega_horas, null);

  // El SuperAdmin tiene acceso a todos los módulos
  assert.equal((await api('GET', '/indicadores', { token: superadmin.token })).status, 200);
  assert.equal((await api('GET', '/rutas', { token: superadmin.token })).status, 200);
});

// =====================================================================
test('usuarios: el administrador solo ve repartidores; el SuperAdmin gestiona cuentas', async () => {
  assert.equal((await api('GET', '/usuarios', { token: admin.token })).status, 403);
  assert.equal((await api('GET', '/usuarios', { token: cli1.token })).status, 403);

  const repartidores = await api('GET', '/usuarios/repartidores', { token: admin.token });
  assert.equal(repartidores.status, 200);
  assert.equal(repartidores.body.length, 2);
  assert.deepEqual(Object.keys(repartidores.body[0]).sort(), ['apellido', 'nombre', 'uid']);

  const todos = await api('GET', '/usuarios', { token: superadmin.token });
  assert.equal(todos.status, 200);
  assert.ok(todos.body.length >= 7);
  assert.ok(!JSON.stringify(todos.body).includes('password'));
  assert.equal((await api('GET', '/usuarios?rol=REPARTIDOR', { token: superadmin.token })).body.length, 2);
  assert.equal((await api('GET', '/usuarios?rol=XX', { token: superadmin.token })).status, 400);
  assert.equal((await api('GET', '/usuarios/no-existe', { token: superadmin.token })).status, 404);
  assert.equal((await api('GET', `/usuarios/${rep1.uid}`, { token: superadmin.token })).body.nombre, 'Rita');

  // Crear
  const nuevo = { nombre: 'Pablo', apellido: 'Paquetes', email: 'pablo@prueba.com', password: 'clave123', rol: 'REPARTIDOR' };
  assert.equal((await api('POST', '/usuarios', { token: admin.token, body: nuevo })).status, 403);
  assert.equal((await api('POST', '/usuarios', { token: superadmin.token, body: { ...nuevo, rol: 'JEFE' } })).status, 400);
  assert.equal((await api('POST', '/usuarios', { token: superadmin.token, body: { ...nuevo, password: '1' } })).status, 400);

  const creado = await api('POST', '/usuarios', { token: superadmin.token, body: nuevo });
  assert.equal(creado.status, 201);
  assert.equal(creado.body.data.rol, 'REPARTIDOR');
  ctx.nuevoUid = creado.body.data.uid;
  assert.equal((await api('POST', '/usuarios', { token: superadmin.token, body: nuevo })).status, 409);

  // La cuenta nueva ya puede usar el sistema con su rol
  const me = await api('GET', '/auth/me', { token: `token-${ctx.nuevoUid}` });
  assert.equal(me.body.rol, 'REPARTIDOR');

  // Actualizar
  const upd = `/usuarios/${ctx.nuevoUid}`;
  assert.equal((await api('PATCH', upd, { token: superadmin.token, body: {} })).status, 400);
  assert.equal((await api('PATCH', upd, { token: superadmin.token, body: { rol: 'JEFE' } })).status, 400);
  const cambiado = await api('PATCH', upd, { token: superadmin.token, body: { rol: 'ADMINISTRADOR', nombre: 'Pablo Luis' } });
  assert.equal(cambiado.status, 200);
  assert.equal(cambiado.body.data.rol, 'ADMINISTRADOR');
  assert.equal(cambiado.body.data.nombre, 'Pablo Luis');
  assert.equal((await api('PATCH', `/usuarios/${superadmin.uid}`, { token: superadmin.token, body: { rol: 'CLIENTE' } })).status, 400);
});

test('desactivar y reactivar cuentas (baja lógica)', async () => {
  const ruta = `/usuarios/${ctx.nuevoUid}/activo`;
  const token = `token-${ctx.nuevoUid}`;

  assert.equal((await api('PATCH', ruta, { token: admin.token, body: { activo: false } })).status, 403);
  assert.equal((await api('PATCH', ruta, { token: superadmin.token, body: { activo: 'no' } })).status, 400);
  assert.equal((await api('PATCH', `/usuarios/${superadmin.uid}/activo`, { token: superadmin.token, body: { activo: false } })).status, 400);

  const off = await api('PATCH', ruta, { token: superadmin.token, body: { activo: false } });
  assert.equal(off.status, 200);
  assert.equal(off.body.data.activo, false);
  assert.equal(cuentasFalsas.get(ctx.nuevoUid).disabled, true);

  // Con el token aún vigente, el acceso se bloquea de inmediato
  const bloqueado = await api('GET', '/auth/me', { token });
  assert.equal(bloqueado.status, 403);
  assert.match(bloqueado.body.error, /desactivada/);

  // Un repartidor desactivado ya no se puede asignar a rutas ni aparece en la lista
  const asignarInactivo = await api('POST', '/rutas/asignar', {
    token: admin.token,
    body: { pedido_ids: [ctx.C.pedido_id], repartidor_uid: ctx.nuevoUid },
  });
  assert.equal(asignarInactivo.status, 400);

  const on = await api('PATCH', ruta, { token: superadmin.token, body: { activo: true } });
  assert.equal(on.body.data.activo, true);
  assert.equal(cuentasFalsas.get(ctx.nuevoUid).disabled, false);
  assert.equal((await api('GET', '/auth/me', { token })).status, 200);
});

test('baja de cuenta solicitada por el cliente: conserva sus envíos', async () => {
  assert.equal((await api('POST', '/auth/baja', { token: admin.token })).status, 403);
  assert.equal((await api('POST', '/auth/baja', { token: superadmin.token })).status, 400);

  const r = await api('POST', '/auth/baja', { token: cli2.token });
  assert.equal(r.status, 200);

  assert.equal(almacen('usuarios').get(cli2.uid).activo, false);
  assert.equal(cuentasFalsas.get(cli2.uid).disabled, true);
  assert.equal((await api('GET', '/pedidos', { token: cli2.token })).status, 403);

  // Sus registros de envío siguen en la base de datos
  const todos = await api('GET', '/pedidos', { token: admin.token });
  assert.equal(todos.body.length, 3);
  assert.ok(todos.body.some((p) => p.cliente_uid === cli2.uid));
});

test('auditoría: solo el SuperAdmin y con las acciones registradas', async () => {
  assert.equal((await api('GET', '/auditoria', { token: admin.token })).status, 403);
  assert.equal((await api('GET', '/auditoria?limite=0', { token: superadmin.token })).status, 400);

  const r = await api('GET', '/auditoria', { token: superadmin.token });
  assert.equal(r.status, 200);
  const acciones = new Set(r.body.map((a) => a.accion));
  for (const esperada of [
    'CREAR_PEDIDO', 'CAMBIAR_ESTADO', 'ASIGNAR_RUTA', 'CREAR_INCIDENCIA', 'RESOLVER_INCIDENCIA',
    'CREAR_USUARIO', 'ACTUALIZAR_USUARIO', 'DESACTIVAR_USUARIO', 'ACTIVAR_USUARIO', 'BAJA_PROPIA',
  ]) {
    assert.ok(acciones.has(esperada), `falta la acción ${esperada}`);
  }

  assert.equal((await api('GET', '/auditoria?accion=CREAR_PEDIDO', { token: superadmin.token })).body.length, 3);
  const deCliente = await api('GET', `/auditoria?actor_uid=${cli1.uid}`, { token: superadmin.token });
  assert.ok(deCliente.body.length > 0 && deCliente.body.every((a) => a.actor_uid === cli1.uid));
});
