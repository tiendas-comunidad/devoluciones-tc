// Dirección del servicio de avisos (Cloudflare Worker "devoluciones-avisos", código en worker/worker.js del proyecto).
// Manda avisos al celular aunque la app esté cerrada. Vacío = sin avisos externos.
export const PUSH = 'https://devoluciones-avisos.aduanitatiendascomunidad.workers.dev';
