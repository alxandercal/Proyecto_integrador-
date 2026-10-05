const path = require('path');
const express = require('express');
const cors = require('cors');
const { env } = require('./config/env');
const { rutaNoEncontrada, manejarErrores } = require('./middleware/error.middleware');

const healthRoutes = require('./modules/health/health.routes');
const authRoutes = require('./modules/auth/auth.routes');
const usuariosRoutes = require('./modules/usuarios/usuarios.routes');
const pedidosRoutes = require('./modules/pedidos/pedidos.routes');
const rutasRoutes = require('./modules/rutas/rutas.routes');
const incidenciasRoutes = require('./modules/incidencias/incidencias.routes');
const indicadoresRoutes = require('./modules/indicadores/indicadores.routes');
const auditoriaRoutes = require('./modules/auditoria/auditoria.routes');

const app = express();

app.use(cors());          // permite que el Front-End llame a esta API
app.use(express.json());  // permite leer el cuerpo de las peticiones en JSON

// Registro de endpoints: cada módulo se monta con su propio prefijo
const base = env.API_PREFIX;
app.use(`${base}/health`, healthRoutes);
app.use(`${base}/auth`, authRoutes);
app.use(`${base}/usuarios`, usuariosRoutes);
app.use(`${base}/pedidos`, pedidosRoutes);
app.use(`${base}/rutas`, rutasRoutes);
app.use(`${base}/incidencias`, incidenciasRoutes);
app.use(`${base}/indicadores`, indicadoresRoutes);
app.use(`${base}/auditoria`, auditoriaRoutes);

// El mismo servidor entrega el Front-End (carpeta FrontEnd), así basta con una sola ejecución
app.use(express.static(path.resolve(__dirname, '../../FrontEnd')));

app.use(rutaNoEncontrada);
app.use(manejarErrores);

module.exports = app;
