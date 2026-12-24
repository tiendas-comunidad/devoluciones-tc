// Salud de la app: versión obligatoria, registro de errores y aviso de "sin señal".
import { APPV } from './version.js';

let api = null, yo = () => null;
const enviados = new Map();
let total = 0;
const RUIDO = /ResizeObserver loop|Script error\.?$|AbortError|The user aborted|Load failed|NotAllowedError|play\(\) request/i;

// Errores: cada uno llega al jefe con usuario, pantalla, versión y celular. Sin repetir el mismo y con límite por sesión.
export function reportar(msg, extra) {
  try {
    msg = String(msg || '').slice(0, 300); if (!msg || RUIDO.test(msg) || !api || !api.registrarError || !yo()) return;
    const k = msg.slice(0, 120), n = (enviados.get(k) || 0) + 1; enviados.set(k, n);
    if (n > 1 || total >= 8) return; total++;
    const ua = navigator.userAgent, cel = (ua.match(/\(([^)]+)\)/) || [, ''])[1].split(';').slice(0, 3).join(';').slice(0, 80);
    api.registrarError({ msg, pant: (location.hash || '#').slice(0, 40), ver: APPV, cel, apk: !!window.tcNativa, ...(extra || {}) });
  } catch (e) {}
}

// Última vez que la persona tocó o escribió algo (para no recargar en medio de un proceso)
let ULTACC = 0; ['pointerdown', 'keydown', 'input'].forEach(t => addEventListener(t, () => { ULTACC = Date.now(); }, { capture: true, passive: true }));
export const ocupado = (ms = 45000) => { const a = document.activeElement; return !!document.querySelector('dialog[open],#lemb') || !!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.value) || Date.now() - ULTACC < ms; };
const espera = ms => new Promise(r => setTimeout(r, ms));
// Recargar puede no llegar a ocurrir (señal a medias): a los 30 s se quita el aviso y se sigue con la versión que ya está.
const TOPE = 30000;
// Con datos móviles una petición puede quedarse colgada: se corta a los 12 s. Si GitHub no contesta (pasa con Telcel) se pregunta en el
// otro servidor, el mismo de sw.js (ESPEJO).
const ESPEJO = 'https://cdn.jsdelivr.net/gh/tiendas-comunidad/devoluciones-tc@main/version.json';
async function publicada() {
  for (let i = 0; i < 4; i++) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
    try { const r = await fetch((i % 2 ? ESPEJO : './version.json') + '?t=' + Date.now(), { cache: 'no-store', signal: ac.signal }); if (r.ok) return await r.json(); } catch (e) {} finally { clearTimeout(t); }
    if (i % 2) await espera(1500);
  }
  return null;
}
export const subirPend = async ms => { try { if (api && api.sincronizado) await Promise.race([api.sincronizado(), espera(ms)]); } catch (e) {} };
let MINV = APPV, BAJA = null, LISTA = 0, avance = null, SENAS = 0;
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
  const d = e.data; if (!d || !d.tcBaja || d.fin) return;
  SENAS = Date.now(); if (avance) avance(Math.round(d.n * 100 / d.de));
});
// Espera a que el service worker nuevo termine de bajar todo: true si quedó activo, false si la señal no alcanzó.
const esperarSW = w => new Promise(ok => {
  const ver = () => { if (w.state === 'activated') ok(true); else if (w.state === 'redundant') ok(false); };
  w.addEventListener('statechange', ver); ver();
});
// Le pide al service worker activo que baje la versión n. Falla si contesta que no pudo o si pasa 45 s sin avanzar.
const pedirBaja = n => new Promise((ok, no) => {
  const sw = navigator.serviceWorker, c = sw.controller; if (!c) { no(); return; }
  const fin = f => { clearInterval(t); sw.removeEventListener('message', oye); f(); };
  const oye = e => { const d = e.data || {}; if (d.tcLista >= n) fin(ok); else if (d.tcFalla === n) fin(no); };
  SENAS = Date.now(); const t = setInterval(() => { if (Date.now() - SENAS > 45000) fin(no); }, 3000);
  sw.addEventListener('message', oye); c.postMessage({ tcBajar: n });
});
// Baja la versión nueva en segundo plano, sin borrar la que se está usando y sin tapar la pantalla. Si la señal se corta,
// lo ya bajado se conserva y se vuelve a intentar. No usa la instalación del navegador (se queda colgada con datos móviles);
// solo si la página todavía no tiene service worker activo se registra como antes.
function bajarVersion() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(true);
  if (LISTA >= MINV) return Promise.resolve(true);
  return BAJA || (BAJA = (async () => {
    for (let i = 0; i < 20; i++) {
      const n = MINV;
      try {
        if (navigator.serviceWorker.controller) { await pedirBaja(n); LISTA = n; return true; }
        const r = await Promise.race([navigator.serviceWorker.register('./sw.js?v=' + n), espera(20000)]);
        const w = r && (r.installing || r.waiting);
        if (w ? await esperarSW(w) : r && r.active && r.active.scriptURL.endsWith('?v=' + n)) { LISTA = n; return true; }
      } catch (e) {}
      await espera(Math.min(60000, 5000 * (i + 1)));
    }
    return false;
  })().finally(() => { BAJA = null; }));
}
let FZ = 0, FORZ = false;
async function forzarActualizacion() {
  if (FORZ) return; FORZ = true;
  try {
    if (!(await bajarVersion())) return;
    while (ocupado() && FZ++ < 40) await espera(15000);   // espera hasta 10 min a que dejen de trabajar
    // tope de recargas por si algo sale mal; se libera a los 10 minutos
    const k = 'tc:forz'; let [n, t] = [0, 0];
    try { [n, t] = (sessionStorage.getItem(k) || '0:0').split(':').map(Number); if (!(Date.now() - t < 6e5)) n = 0; if (n >= 2) return; sessionStorage.setItem(k, (n + 1) + ':' + Date.now()); } catch (e) {}
    const o = document.createElement('div'); o.className = 'forzar';
    o.innerHTML = '<div><span class="spin"></span><b>Actualizando la app…</b><small>Tarda unos segundos.</small></div>';
    document.body.appendChild(o); setTimeout(() => o.remove(), TOPE);
    await subirPend(10000); location.reload();
  } finally { FORZ = false; }
}
// Botón visible cuando hay versión nueva: enseña cuánto lleva la descarga y no depende de que dejes de usar la app.
function botonNueva() {
  if (document.querySelector('.nver')) return;
  const t = document.createElement('button'); t.type = 'button'; t.className = 'nver'; t.innerHTML = '<b>Hay una versión nueva</b><span>Actualizar</span>';
  t.onclick = async () => {
    t.disabled = true; const pinta = x => { t.innerHTML = `<b>${x}</b><span>un momento</span>`; };
    pinta('Actualizando…'); avance = p => pinta(`Descargando ${p}%`);
    const ok = await bajarVersion(); avance = null;
    const otra = () => { t.disabled = false; t.innerHTML = '<b>La señal no alcanzó</b><span>Reintentar</span>'; };
    if (ok) { pinta('Actualizando…'); setTimeout(otra, TOPE); await subirPend(6000); location.reload(); return; }
    otra();
  };
  document.body.appendChild(t);
}
let REV = false;
async function revisarVersion() {
  if (REV) return; REV = true;
  try {
    const j = await publicada();
    if (!j) { setTimeout(revisarVersion, 60000); return; }   // sin respuesta: se vuelve a preguntar al minuto
    MINV = Math.max(MINV, +j.min || 0, +j.v || 0);
    if (+j.min > APPV) { botonNueva(); forzarActualizacion(); return; }
    try { sessionStorage.removeItem('tc:forz'); } catch (e) {}
    if (MINV > APPV) bajarVersion().then(ok => { if (ok) dispatchEvent(new Event('tc:nueva')); });   // no obligatoria: app.js la pone cuando no estorba
  } catch (e) {} finally { REV = false; }
}

// Botón de Perfil: compara con la última publicada (aunque no sea obligatoria) y, si hay una nueva, la instala.
export async function buscarActualizacion(alAvanzar) {
  const n = +(await publicada() || {}).v || 0;
  if (!n) return 'sinred';
  if (n <= APPV) return 'igual';
  MINV = n; avance = alAvanzar || null;
  const ok = await bajarVersion(); avance = null;
  if (!ok) return 'sinred';
  await subirPend(6000); location.reload(); await espera(TOPE); return 'sinred';
}

// Sin señal: barrita arriba; al volver, "Subiendo cambios…" hasta que Firestore confirma, y luego "Todo guardado".
function senal() {
  let b = document.querySelector('.senal');
  if (!b) { b = document.createElement('div'); b.className = 'senal'; b.setAttribute('role', 'status'); b.hidden = true; document.body.appendChild(b); }
  const pinta = async () => {
    if (navigator.onLine === false) {
      let n = 0; try { n = api.pendientesLocales ? await api.pendientesLocales() : 0; } catch (e) {}
      b.className = 'senal off'; b.innerHTML = `<b>Sin señal</b><span>${n ? `${n} por subir · ` : ''}tus cambios se guardan y se suben solos</span>`; b.hidden = false; return;
    }
    if (b.hidden) return;
    b.className = 'senal sube'; b.innerHTML = '<span class="spin"></span><b>Subiendo cambios…</b>';
    try { if (api.sincronizado) await Promise.race([api.sincronizado(), new Promise(r => setTimeout(r, 20000))]); } catch (e) {}
    b.className = 'senal ok'; b.innerHTML = '<b>✓ Todo guardado</b>';
    setTimeout(() => { if (navigator.onLine !== false) b.hidden = true; }, 2200);
  };
  // Con señal pero con cambios que el servidor no recibe (datos móviles): avisa y cuando suben dice "Todo guardado".
  addEventListener('tc:vig', () => {
    const e = window.__vigEst; if (!e || navigator.onLine === false) return;
    if (e.pend) { b.className = 'senal sube'; b.innerHTML = '<span class="spin"></span><b>Subiendo cambios…</b><span>no cierres la app</span>'; b.hidden = false; b.dataset.v = '1'; }
    else if (b.dataset.v) { delete b.dataset.v; b.className = 'senal ok'; b.innerHTML = '<b>✓ Todo guardado</b>'; setTimeout(() => { if (!(window.__vigEst || {}).pend && navigator.onLine !== false) b.hidden = true; }, 2200); }
  });
  addEventListener('offline', pinta); addEventListener('online', pinta);
  setInterval(() => { if (navigator.onLine === false) pinta(); }, 15000);
  pinta();
}

export function iniciarSalud(o) {
  api = o.api; yo = o.yo;
  addEventListener('error', e => reportar(e.message || (e.error && e.error.message), { donde: (e.filename || '').split('/').pop() + ':' + (e.lineno || '') }));
  addEventListener('unhandledrejection', e => { const r = e.reason; reportar((r && (r.message || r)) || 'Promesa rechazada'); });
  revisarVersion();
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revisarVersion(); });
  addEventListener('online', revisarVersion);
  setInterval(revisarVersion, 30 * 60e3);
  if (o.senal !== false) senal();
}
// Al entrar: el celular dice qué versión tiene (el jefe ve quién va atrasado)
export function avisarVersion() {
  try { if (!api || !api.dispositivo || !yo()) return;
    // Un registro por tipo de aparato (celular / compu): así el celular y la compu de la misma persona no se pisan.
    const ua = navigator.userAgent || '', ud = navigator.userAgentData;
    const cel = !!window.tcNativa || !!(ud && ud.mobile) || /Android|iPhone|iPad|Mobi/i.test(ua) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
    const tipo = cel ? 'cel' : 'pc', e = window.__vigEst || {};
    // Se repite cada 3 horas (antes una vez al día) para que el jefe vea datos frescos.
    const k = 'tc:verrep2', v = APPV + ':' + yo().uid + ':' + tipo + ':' + Math.floor(Date.now() / 108e5);
    if (localStorage.getItem(k) === v) return; localStorage.setItem(k, v);
    const x = { ver: APPV, apk: !!window.tcNativa, cel: ua.replace(/^[^(]*\(/, '').split(')')[0].split(';').slice(0, 3).join(';').slice(0, 80) };
    x.eq = { [tipo]: { ver: APPV, apk: !!window.tcNativa, ua: x.cel, rec: e.nrec || 0, ok: e.ok || 0, t: Date.now() } };
    api.dispositivo(x); } catch (e) {}
}
export { APPV };
