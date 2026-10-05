// Dirección del Back-End. Si cambias el puerto en BackEnd/.env, cámbialo también aquí.
export const API_URL = 'http://localhost:3000/api';

// Carpeta raíz del Front-End, sin importar desde dónde se abra el proyecto
export const RAIZ = new URL('../../', import.meta.url);

// ruta('cliente/login.html') -> dirección completa de esa página
export const ruta = (relativa) => new URL(relativa, RAIZ).href;
