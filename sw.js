// Guarda la página en el teléfono para que abra sin señal. Las marcas las guarda Firestore por su cuenta.
const V = 'tc-v186';
const APP = ['./', './index.html', './lista.html', './app.js', './lista.js', './api.js', './api-firebase.js', './api-demo.js',
  './comun.js', './config.js', './avisos.js', './app.css', './modo.js', './i18n.js', './escaner.js', './chat.js', './llamadas.js', './grupal.js', './stickers.js', './ropa.js', './circuito.js', './solbod.js', './ocr.js', './etiqueta.js', './selector.js', './salud.js', './version.js', './figuras.js', './generacion.js', './orden.js', './fuentes.css', './letras.css', './logo.svg', './icono.svg', './badge.svg', './manifest.webmanifest'];

// Baja un archivo; si pasan 15 s sin recibir nada (datos móviles "a medias": ni falla ni contesta) se corta para reintentar.
async function bajar(url, tipo) {
  const ac = new AbortController(); let t = 0;
  const vivo = () => { clearTimeout(t); t = setTimeout(() => ac.abort(), 15000); };
  vivo();
  try {
    const r = await fetch(url, { cache: 'no-cache', signal: ac.signal });
    if (!r.ok) throw new Error(r.status);
    const P = [];
    if (r.body) { const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; P.push(value); vivo(); } } else P.push(await r.arrayBuffer());
    return new Response(new Blob(P), { status: 200, headers: { 'Content-Type': tipo || r.headers.get('Content-Type') || '' } });
  } finally { clearTimeout(t); }
}
// Hay redes de datos (Telcel) desde las que GitHub Pages no abre. Si no contesta, los mismos archivos se piden a jsDelivr, que los toma
// del repositorio público con la etiqueta de esa versión (version-185…; la pone .github/workflows/espejo.yml). Mientras falle, va primero.
const ESPEJO = 'https://cdn.jsdelivr.net/gh/tiendas-comunidad/devoluciones-tc@';
let SINGH = 0;
async function bajarDe(v, u, extra) {
  const propio = () => bajar(u + extra), html = u === './' || u.endsWith('.html');
  const espejo = () => bajar(ESPEJO + 'version-' + v.slice(4) + '/' + (u.slice(2) || 'index.html'), html ? 'text/html; charset=utf-8' : '');   // allá el html llega como texto
  if (Date.now() - SINGH < 6e5) return espejo().catch(propio);
  return propio().catch(() => espejo().then(r => { SINGH = Date.now(); return r; }));
}
const contar = async (v, n, de, fin) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ tcBaja: v, n, de, fin: !!fin }); };
const numV = k => +((/^tc-v(\d+)$/.exec(k) || [])[1] || 0);
// Un archivo se baja una sola vez aunque lo pidan a la vez la instalación, la descarga adelantada y la página.
const turno = (k, f) => self.navigator.locks ? self.navigator.locks.request('tc:' + k, f) : f();
const traer = (v, u, exige) => turno(v + u, async () => {
  const c = await caches.open(v), ya = await c.match(u); if (ya) return ya;
  for (let i = 0; ; i++) {
    try {
      const r = await bajarDe(v, u, '?v=' + v + (i ? '&i=' + Date.now() : ''));
      if (exige && u === './version.js' && !(await r.clone().text()).includes('APPV = ' + v.slice(4) + ';')) throw new Error('version vieja');
      await c.put(u, r.clone()); return r;
    } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 1000 * (i + 1))); }
  }
});
// Guarda todos los archivos de una versión. Lo ya bajado se conserva: el siguiente intento sigue donde se quedó.
async function llenar(v, lista) {
  const c = await caches.open(v), cola = [];
  for (const u of lista) if (!(await c.match(u))) cola.push(u);
  let n = lista.length - cola.length, borrada = false;
  const uno = async u => {
    await traer(v, u, true); contar(v, ++n, lista.length).catch(() => {});
    if (!(await caches.has(v))) { borrada = true; cola.length = 0; }   // las versiones anteriores a la 170 borran todo lo guardado
  };
  // De 4 en 4: todos a la vez se quitan la señal entre ellos y ninguno termina
  await Promise.all([1, 2, 3, 4].map(async () => { while (cola.length) await uno(cola.shift()).catch(() => {}); }));
  const g = borrada ? null : await caches.open(v); let mal = 0;
  if (g) for (const u of lista) if (!(await g.match(u))) mal++;
  if (!g || mal) { await contar(v, n, lista.length, true).catch(() => {}); throw new Error('Faltan archivos'); }
}
// La versión nueva solo entra cuando están guardados TODOS sus archivos; si la señal no alcanza, la anterior sigue completa.
// Si en el teléfono no hay ninguna versión anterior que cuidar, entra de una vez y los archivos se van guardando al usarse.
const hayAnterior = async () => (await caches.keys()).some(k => numV(k) && k !== V);
async function instalar() {
  if (await hayAnterior()) try { await llenar(V, APP); } catch (e) { if (await hayAnterior()) throw e; }
  await self.skipWaiting();
}
// ACTUALIZAR SIN DEPENDER DEL NAVEGADOR: con datos móviles "a medias" la revisión de sw.js que hace el navegador se queda
// colgada, no se puede cancelar y detiene cualquier otra instalación. Por eso el service worker que ya está activo baja la versión
// nueva por su cuenta (con límites de espera) y anota en 'tc-vig' cuál se entrega. Su propio código se renueva cuando el navegador pueda.
let VIG = '', ADEL = null;
async function vigente() {
  if (VIG) return VIG;
  let k = V;
  try { const m = await (await caches.open('tc-vig')).match('./vig'), t = m ? await m.text() : ''; if (numV(t) > numV(V) && await caches.has(t)) k = t; } catch (e) {}
  return VIG = k;
}
// Borra las versiones anteriores a v; las librerías de Firebase y el lector ya guardados se conservan (no se descargan otra vez).
async function limpiar(v) {
  const nueva = await caches.open(v), libs = await caches.open('tc-libs');
  for (const k of (await caches.keys()).filter(k => k !== v && k !== 'tc-libs' && k !== 'tc-vig' && !(numV(k) > numV(v)))) {
    const vieja = await caches.open(k);
    for (const r of await vieja.keys()) {
      const a = r.url.startsWith('https://www.gstatic.com/firebasejs/') ? nueva : LECTOR.test(r.url) ? libs : null;
      if (a && !(await a.match(r))) { const m = await vieja.match(r); if (m && (m.ok || m.type === 'opaque')) await a.put(r, m); }
    }
    await caches.delete(k);
  }
}
// Lee del sw.js publicado el número (const V) y la lista de archivos (const APP): no cambiar la forma de esas dos líneas.
function adelantar(min) {
  return ADEL || (ADEL = (async () => {
    const k = await vigente(); if (numV(k) >= min) return k;
    const t = await (await bajarDe('tc-v' + min, './sw.js', '?t=' + Date.now())).text(), v = (/^const V = '(tc-v\d+)';/m.exec(t) || [])[1] || '';
    const lista = ((/^const APP = \[([^\]]*)\]/m.exec(t) || [])[1] || '').split(',').map(x => x.trim().slice(1, -1)).filter(x => x.startsWith('./'));
    if (numV(v) < min || lista.length < 20) throw new Error('Todavía no está publicada');
    await llenar(v, lista);
    if (numV(v) > numV(V)) await (await caches.open('tc-vig')).put('./vig', new Response(v));
    VIG = v; await limpiar(v); return v;
  })().finally(() => { ADEL = null; }));
}
// El lector de etiquetas (unos 6 MB) se guarda aparte: una versión nueva no lo borra ni lo vuelve a bajar.
const LECTOR = /^https:\/\/cdn\.jsdelivr\.net\/.*tesseract/;
self.addEventListener('install', e => e.waitUntil(instalar()));
self.addEventListener('activate', e => { VIG = ''; e.waitUntil(vigente().then(limpiar).then(() => self.clients.claim())); });
// Con datos móviles la red suele ser lenta o "a medias": la petición ni falla ni contesta, y la app se quedaba pensando.
// Por eso los archivos de la app salen del teléfono al instante (cada versión los guarda completos al instalarse) y
// la versión nueva se descarga sola en segundo plano; la app avisa cuando está lista.
const red = (req, ms) => new Promise((ok, no) => {
  const t = ms ? setTimeout(() => no(new Error('lento')), ms) : 0;
  fetch(req, { cache: 'no-cache' }).then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); no(e); });
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin && u.pathname.includes('/libs/')) {
    // Librerías grandes (Excel, escáner): se guardan la primera vez que se usan, en un caché aparte que no se borra con cada versión
    e.respondWith(caches.open('tc-libs').then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (u.origin === location.origin) {
    if (u.search.startsWith('?t=')) return;   // preguntas de versión: siempre a la red y con el límite de espera de quien pregunta
    if (e.request.mode === 'navigate') e.waitUntil(completar());
    e.respondWith(vigente().then(k => caches.open(k).then(c => c.match(e.request, { ignoreSearch: true }).then(m => {
      if (m) return m;
      const a = './' + u.pathname.slice(new URL('./', location.href).pathname.length);
      if (k === V && e.request.mode !== 'navigate' && APP.includes(a)) return traer(V, a).then(r => r.clone(), () => Response.error());
      // no está guardado: la red. La página principal solo suple a otra página; un archivo que falta se pide otra vez y,
      // si tampoco llega, falla de verdad (entregar index.html en su lugar dejaba la app en blanco sin decir por qué)
      const nav = e.request.mode === 'navigate', pide = () => red(e.request, nav ? 8000 : 0).then(r => {
        if (r.ok && !u.search) { const x = r.clone(); c.put(e.request, x); }
        return r;
      });
      return pide().catch(() => nav ? c.match('./index.html').then(p => p || Response.error())
        : new Promise(ok => setTimeout(ok, 1500)).then(pide).catch(() => Response.error()));
    }))));
  } else if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    // librerías de Firebase: lo guardado primero
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => {
      if (r.ok) { const c = r.clone(); vigente().then(k => caches.open(k)).then(x => x.put(e.request, c)); } return r;
    })));
  } else if (LECTOR.test(u.href)) {
    // se pide con permiso de lectura (cors) para saber si llegó bien: un error guardado aquí ya no se borraría solo
    e.respondWith(caches.open('tc-libs').then(c => c.match(e.request).then(m => m || fetch(u.href, { mode: 'cors', credentials: 'omit' }).then(r => {
      if (r.ok) c.put(e.request, r.clone()); return r;
    }))));
  }
});
// Si entró sin tener todo guardado, termina de guardarlo cuando la página ya abrió (para que después abra sin señal).
let COMPL = null;
const completar = () => COMPL || (COMPL = (async () => { if (await vigente() !== V) return; await new Promise(r => setTimeout(r, 8000)); await llenar(V, APP); })().catch(() => { COMPL = null; }));
self.addEventListener('message', e => {
  const d = e.data, di = m => e.source && e.source.postMessage(m);
  if (d === 'version') e.waitUntil(vigente().then(v => di({ v })));
  else if (d && d.tcBajar) e.waitUntil(adelantar(+d.tcBajar).then(v => di({ tcLista: numV(v) }), () => di({ tcFalla: +d.tcBajar })));
});

// Al tocar un aviso (lista nueva, lista sin avance) se abre o se trae al frente la app.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) { c.navigate && c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});

// Aviso que llega del servicio de avisos (aunque la app esté cerrada).
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Tiendas Comunidad', { body: d.body || '', icon: 'icono.svg', badge: 'badge.svg', tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || './' } }));
});
