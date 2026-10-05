const { env } = require('./config/env');
const app = require('./app');

app.listen(env.PORT, () => {
  console.log(`Aplicación lista en http://localhost:${env.PORT}`);
  console.log(`Comprobación del servidor: http://localhost:${env.PORT}${env.API_PREFIX}/health`);
});
