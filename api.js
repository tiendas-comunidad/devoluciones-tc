// Elige la conexión: Firebase (real) o modo de prueba (datos de ejemplo guardados en este navegador).
import { FIREBASE } from './config.js';

const q = new URLSearchParams(location.search);
try {
  if (q.get('demo') === '0') sessionStorage.removeItem('tc:demo');
  else if (q.has('demo')) sessionStorage.setItem('tc:demo', '1');
} catch (e) {}
let flag = false;
try { flag = sessionStorage.getItem('tc:demo') === '1'; } catch (e) {}

export const DEMO = !FIREBASE.apiKey || flag;
export const api = DEMO ? await import('./api-demo.js') : await import('./api-firebase.js');
