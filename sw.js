// Guarda la página en el teléfono para que abra sin señal. Las marcas las guarda Firestore por su cuenta.
const V = 'tc-v182';
const APP = ['./', './index.html', './lista.html', './app.js', './lista.js', './api.js', './api-firebase.js', './api-demo.js',
  './comun.js', './config.js', './avisos.js', './app.css', './modo.js', './i18n.js', './escaner.js', './chat.js', './llamadas.js', './grupal.js', './stickers.js', './ropa.js', './circuito.js', './solbod.js', './ocr.js', './etiqueta.js', './selector.js', './salud.js', './version.js', './figuras.js', './generacion.js', './orden.js', './fuentes.css', './letras.css', './logo.svg', './icono.svg', './badge.svg', './manifest.webmanifest'];

// Baja un archivo; si pasan 15 s sin recibir nada (datos móviles "a medias": ni falla ni contesta) se corta para reintentar.
async function bajar(url) {
  const ac = new AbortController(); let t = 0;
  const vivo = () => { clearTimeout(t); t = setTimeout(() => ac.abort(), 15000); };
  vivo();
  try {
    const r = await fetch(url, { cache: 'no-cache', signal: ac.signal });
    if (!r.ok) throw new Error(r.status);
    const P = [];
    if (r.body) { const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; P.push(value); vivo(); } } else P.push(await r.arrayBuffer());
    return new Response(new Blob(P), { status: 200, headers: { 'Content-Type': r.headers.get('Content-Type') || '' } });
  } finally { clearTimeout(t); }
}
const contar = async (n, fin) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ tcBaja: V, n, de: APP.length, fin: !!fin }); };
// La versión nueva solo entra cuando están guardados TODOS sus archivos. Si la señal no alcanza, la instalación falla, la
// versión anterior sigue completa y lo ya bajado se conserva: el siguiente intento sigue donde se quedó.
async function instalar() {
  const c = await caches.open(V), falta = [];
  for (const u of APP) if (!(await c.match(u))) falta.push(u);
  let n = APP.length - falta.length;
  const uno = async u => {
    for (let i = 0; ; i++) {
      try {
        const r = await bajar(u + '?v=' + V + (i ? '&i=' + Date.now() : ''));
        if (u === './version.js' && !(await r.clone().text()).includes('APPV = ' + V.slice(4) + ';')) throw new Error('version vieja');
        await c.put(u, r); contar(++n).catch(() => {}); return;
      } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 1000 * (i + 1))); }
    }
  };
  // De 4 en 4: todos a la vez se quitan la señal entre ellos y ninguno termina
  const cola = falta.slice(); let mal = 0;
  await Promise.all([1, 2, 3, 4].map(async () => { while (cola.length) await uno(cola.shift()).catch(() => { mal++; }); }));
  const g = await caches.open(V);
  for (const u of APP) if (!(await g.match(u))) mal++;
  if (mal) { await contar(n, true).catch(() => {}); throw new Error('Faltan archivos'); }
  await self.skipWaiting();
}
// El lector de etiquetas (unos 6 MB) se guarda aparte: una versión nueva no lo borra ni lo vuelve a bajar.
const LECTOR = /^https:\/\/cdn\.jsdelivr\.net\/.*tesseract/;
self.addEventListener('install', e => e.waitUntil(instalar()));
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async ks => {
    const nueva = await caches.open(V), libs = await caches.open('tc-libs');
    for (const k of ks.filter(k => k !== V && k !== 'tc-libs')) {
      const vieja = await caches.open(k);
      for (const r of await vieja.keys()) {
        const a = r.url.startsWith('https://www.gstatic.com/firebasejs/') ? nueva : LECTOR.test(r.url) ? libs : null;
        if (a && !(await a.match(r))) { const m = await vieja.match(r); if (m && (m.ok || m.type === 'opaque')) await a.put(r, m); }
      }
      await caches.delete(k);
    }
  }).then(() => self.clients.claim()));
});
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
    e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true }).then(m => {
      if (m) return m;
      // no está guardado: la red. La página principal solo suple a otra página; un archivo que falta se pide otra vez y,
      // si tampoco llega, falla de verdad (entregar index.html en su lugar dejaba la app en blanco sin decir por qué)
      const nav = e.request.mode === 'navigate', pide = () => red(e.request, nav ? 8000 : 0).then(r => {
        if (r.ok && !u.search) { const x = r.clone(); c.put(e.request, x); }
        return r;
      });
      return pide().catch(() => nav ? c.match('./index.html').then(p => p || Response.error())
        : new Promise(ok => setTimeout(ok, 1500)).then(pide).catch(() => Response.error()));
    })));
  } else if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    // librerías de Firebase: lo guardado primero
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r;
    })));
  } else if (LECTOR.test(u.href)) {
    // se pide con permiso de lectura (cors) para saber si llegó bien: un error guardado aquí ya no se borraría solo
    e.respondWith(caches.open('tc-libs').then(c => c.match(e.request).then(m => m || fetch(u.href, { mode: 'cors', credentials: 'omit' }).then(r => {
      if (r.ok) c.put(e.request, r.clone()); return r;
    }))));
  }
});
// Al cambiar de versión, las librerías de Firebase ya guardadas pasan a la versión nueva (no se descargan otra vez).
self.addEventListener('message', e => { if (e.data === 'version') e.source && e.source.postMessage({ v: V }); });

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
