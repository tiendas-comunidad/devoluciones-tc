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
const ocupado = () => { const a = document.activeElement; return !!document.querySelector('dialog[open]') || !!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.value) || Date.now() - ULTACC < 45000; };
let FZ = 0;
async function forzarActualizacion() {
  if (ocupado() && FZ++ < 40) { setTimeout(forzarActualizacion, 15000); return; }   // espera hasta 10 min a que dejen de trabajar
  try { if (api && api.sincronizado) await Promise.race([api.sincronizado(), new Promise(r => setTimeout(r, 10000))]); } catch (e) {}
  try { if (+sessionStorage.getItem('tc:forz') >= 2) return; sessionStorage.setItem('tc:forz', String(+sessionStorage.getItem('tc:forz') + 1)); } catch (e) {}
  const o = document.createElement('div'); o.className = 'forzar';
  o.innerHTML = '<div><span class="spin"></span><b>Actualizando la app…</b><small>Hay una versión nueva obligatoria. Tarda unos segundos.</small></div>';
  document.body.appendChild(o);
  const limpiar = async () => {
    await reinstalar();
  };
  if (!('serviceWorker' in navigator)) { location.reload(); return; }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
  navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
  setTimeout(limpiar, 7000);
}
// Borra lo guardado y registra el service worker con una dirección única de esta versión: con datos móviles la red a veces
// entrega un sw.js viejo guardado; con otra dirección no hay copia vieja y baja la versión nueva completa antes de recargar.
let MINV = APPV;
async function reinstalar() {
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
  try {
    const r = await navigator.serviceWorker.register('./sw.js?v=' + MINV);
    await Promise.race([new Promise(ok => { const w = r.installing || r.waiting || r.active; if (!w || w.state === 'activated') return ok(); w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); }); }), new Promise(ok => setTimeout(ok, 25000))]);
  } catch (e) {}
  location.reload();
}
// Baja de GitHub una copia fresca de cada archivo (sin usar la copia guardada del navegador) antes de recargar.
async function frescos() {
  try {
    const t = await (await fetch('./sw.js', { cache: 'reload' })).text();
    const L = ['./', ...(t.match(/'\.\/[^']+'/g) || []).map(x => x.slice(1, -1))];
    await Promise.race([Promise.allSettled(L.map(u => fetch(u, { cache: 'reload' }))), new Promise(r => setTimeout(r, 8000))]);
  } catch (e) {}
}
// Botón siempre visible cuando hay versión nueva: no depende de esperar a que dejes de usar la app.
function botonNueva() {
  if (document.querySelector('.nver')) return;
  const t = document.createElement('button'); t.type = 'button'; t.className = 'nver'; t.innerHTML = '<b>Hay una versión nueva</b><span>Actualizar</span>';
  t.onclick = async () => {
    t.innerHTML = '<b>Actualizando…</b><span>un momento</span>'; t.disabled = true;
    try { if (api && api.sincronizado) await Promise.race([api.sincronizado(), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
    await reinstalar();
  };
  document.body.appendChild(t);
}
async function revisarVersion() {
  try {
    const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const j = await r.json();
    if (j && +j.min > APPV) { MINV = +j.min; botonNueva(); forzarActualizacion(); } else try { sessionStorage.removeItem('tc:forz'); } catch (e) {}
  } catch (e) {}
}

// Botón de Perfil: compara con la última publicada (aunque no sea obligatoria) y, si hay una nueva, la instala.
export async function buscarActualizacion() {
  let n = 0;
  try { const r = await fetch('./sw.js?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) n = +((await r.text()).match(/const V = 'tc-v(\d+)'/) || [])[1] || 0; } catch (e) {}
  if (!n) return 'sinred';
  if (n <= APPV) return 'igual';
  MINV = n;
  try { if (api && api.sincronizado) await Promise.race([api.sincronizado(), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
  await reinstalar(); return 'nueva';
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
