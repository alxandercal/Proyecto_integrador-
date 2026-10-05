# API del sistema de envíos

Base: `http://localhost:3000/api` (el prefijo se define en `API_PREFIX` del `.env`).
Todas las rutas, salvo las marcadas como públicas, requieren el encabezado `Authorization: Bearer <idToken>`
con el token que entrega Firebase al iniciar sesión (lo guarda `FrontEnd/assets/js/auth.js`).

Los errores siempre responden `{ "error": "mensaje" }` con su código HTTP (400 datos inválidos, 401 sin sesión o
token vencido, 403 sin permiso o cuenta desactivada, 404 no encontrado, 409 acción no permitida en el estado actual).

## Roles
`CLIENTE`, `REPARTIDOR`, `ADMINISTRADOR`, `SUPERADMIN`. El SuperAdmin puede entrar a todos los módulos.

## Estados del pedido
`REGISTRADO → EN_TRANSITO → EN_RUTA → ENTREGADO | NO_ENTREGADO`

| Cambio | Cómo se hace | Quién |
|---|---|---|
| REGISTRADO → EN_TRANSITO | `PATCH /pedidos/:id/estado` | Administrador |
| EN_TRANSITO → EN_RUTA | `POST /rutas/asignar` (asigna repartidor) | Administrador |
| EN_RUTA → ENTREGADO / NO_ENTREGADO | `PATCH /pedidos/:id/estado` (NO_ENTREGADO exige `motivo`) | Repartidor asignado o Administrador |

Las reglas de transición están en `BackEnd/src/modules/pedidos/pedidos.estados.js`.

## Endpoints

### Auth
| Método y ruta | Rol | Descripción |
|---|---|---|
| `POST /auth/registro` | Público | Crea una cuenta de cliente. Cuerpo: `nombre, apellido, email, password` (mín. 6 caracteres) |
| `GET /auth/me` | Autenticado | Perfil y rol del usuario |
| `POST /auth/baja` | Cliente | Baja lógica de la propia cuenta (se conservan sus envíos) |

El inicio de sesión se hace desde el Front-End directamente con Firebase (`iniciarSesion` en `auth.js`).

### Pedidos
| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /pedidos/rastreo/:guia` | Público | Estado e historial (sin datos personales) |
| `POST /pedidos` | Cliente | Crea un pedido. Cuerpo: `remitente_nombre, remitente_telefono?, direccion_origen, destinatario_nombre, destinatario_telefono?, direccion_envio, paquetes[{peso_kg, largo_cm?, ancho_cm?, alto_cm?, indicaciones?}]`. Responde la guía |
| `GET /pedidos` | Todos | Cada rol ve lo suyo. Filtros: `estado, q, desde, hasta, fecha_reparto, limite` |
| `GET /pedidos/:id` | Dueño, repartidor asignado, administrador | Detalle con paquetes e historial |
| `PATCH /pedidos/:id/estado` | Repartidor, Administrador | Cuerpo: `estado, motivo?` |
| `PATCH /pedidos/:id/asignar` | Administrador | Asigna un pedido. Cuerpo: `repartidor_uid, fecha_reparto?` |

### Rutas
| Método y ruta | Rol | Descripción |
|---|---|---|
| `POST /rutas/asignar` | Administrador | Cuerpo: `pedido_ids[], repartidor_uid, fecha_reparto?` (por defecto hoy). Todo o nada |
| `GET /rutas?fecha=` | Administrador | Rutas del día agrupadas por repartidor |
| `GET /rutas/mi-ruta?fecha=` | Repartidor | Paquetes de su ruta del día |

### Incidencias
| Método y ruta | Rol | Descripción |
|---|---|---|
| `POST /incidencias` | Cliente, Repartidor, Administrador | Cuerpo: `pedido_id` o `guia`, `tipo`, `descripcion`. Tipos: `PAQUETE_DANADO, RETRASO, DIRECCION_ERRONEA, OTRO` |
| `GET /incidencias` | Cliente, Repartidor, Administrador | Filtros: `estado, tipo, pedido_id, limite` |
| `PATCH /incidencias/:id/resolver` | Administrador | Marca la incidencia como resuelta |

### Indicadores
| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /indicadores?desde=&hasta=` | Administrador | Totales por estado, en tránsito, entregados, no entregados, tiempo promedio de entrega (horas), incidencias y tasa de incidencia |

### Usuarios
| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /usuarios/repartidores` | Administrador | Repartidores activos (para asignar rutas) |
| `GET /usuarios?rol=&activo=` | SuperAdmin | Lista de cuentas |
| `GET /usuarios/:uid` | SuperAdmin | Una cuenta |
| `POST /usuarios` | SuperAdmin | Crea una cuenta con cualquier rol |
| `PATCH /usuarios/:uid` | SuperAdmin | Actualiza `nombre, apellido, rol` |
| `PATCH /usuarios/:uid/activo` | SuperAdmin | Cuerpo `{ "activo": true/false }`: desactiva o reactiva (baja lógica) |

### Auditoría
| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /auditoria?entidad=&accion=&actor_uid=&limite=` | SuperAdmin | Registro de acciones importantes |

### Health
`GET /health` (público): comprueba el servidor, SQLite y Firestore.

## Páginas del Front-End
El servidor también entrega la carpeta `FrontEnd`, así que la aplicación completa se abre en `http://localhost:3000`.

| Rol | Páginas |
|---|---|
| Público | `index.html` (rastreo por guía), `cliente/login.html`, `cliente/signIn.html` |
| Cliente | `cliente/dashboard.html` (historial y pendientes), `nuevo-envio.html`, `consultar.html`, `incidencias.html` |
| Repartidor | `repartidor/ruta.html`, `confirmacion.html`, `incidencias.html` |
| Administrador | `admin/dashboard.html`, `pedidos.html`, `rutas.html`, `incidencias.html` |
| SuperAdmin | `superadmin/usuarios.html`, `auditoria.html` y todas las páginas del administrador |

El login es único: según el rol de la cuenta, el sistema envía a cada usuario a su pantalla de inicio.
Si cambias el puerto del Back-End, actualiza también `FrontEnd/assets/js/config.js`.

## Puesta en marcha
1. En la consola de Firebase: **Build → Authentication → Sign-in method → Email/Password** debe estar habilitado.
2. `npm install` en la raíz del proyecto.
3. `BackEnd/.env` con las credenciales de Firebase (ver `BackEnd/.env.example`).
4. Crear el primer SuperAdmin:
   `npm run crear-superadmin -w BackEnd -- correo@ejemplo.com "Contraseña" "Nombre" "Apellido"`
   (si el correo ya existe en Firebase, se promueve esa cuenta).
5. `npm run dev` y abrir `http://localhost:3000`. Comprobación del servidor: `http://localhost:3000/api/health`.
6. Pruebas automáticas del Back-End (no necesitan Firebase ni internet): `npm test -w BackEnd`.

## Flujo de una prueba completa
1. Un cliente se registra (`signIn.html`), inicia sesión y solicita un envío: recibe su guía.
2. El administrador abre **Pedidos** y pasa el pedido a tránsito; luego en **Rutas** lo asigna a un repartidor.
   (Las cuentas de administrador y repartidor las crea el SuperAdmin en **Usuarios**.)
3. El repartidor ve el paquete en **Mi ruta** y registra la entrega (o la entrega fallida con motivo).
4. El cliente consulta el estado e historial con su guía; cualquiera puede rastrearla en `index.html`.
5. Cliente o repartidor reportan incidencias; el administrador las resuelve y consulta el dashboard.
