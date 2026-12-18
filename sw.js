// Guarda la página en el teléfono para que abra sin señal. Las marcas las guarda Firestore por su cuenta.
const V = 'tc-v161';
const APP = ['./', './index.html', './lista.html', './app.js', './lista.js', './api.js', './api-firebase.js', './api-demo.js',
  './comun.js', './config.js', './avisos.js', './app.css', './modo.js', './i18n.js', './escaner.js', './chat.js', './llamadas.js', './grupal.js', './stickers.js', './ropa.js', './circuito.js', './solbod.js', './ocr.js', './selector.js', './salud.js', './version.js', './figuras.js', './generacion.js', './fuentes.css', './letras.css', './logo.svg', './icono.svg', './badge.svg', './manifest.webmanifest'];

self.addEventListener('install', e => {
  // Cada archivo por separado: si uno falta, los demás sí se guardan (antes fallaba todo).
  e.waitUntil(caches.open(V).then(async c => {
    const add = u => fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + V, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return c.put(u, r); });
    const R = await Promise.allSettled(APP.map(add));
    // Con mala señal algún archivo (por ejemplo la lista) puede quedar sin guardar: se reintenta una vez los que fallaron
    await Promise.allSettled(APP.filter((u, i) => R[i].status === 'rejected').map(add));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async ks => {
    const nueva = await caches.open(V);
    for (const k of ks.filter(k => k !== V && k !== 'tc-libs')) {
      const vieja = await caches.open(k);
      for (const r of await vieja.keys()) if (r.url.startsWith('https://www.gstatic.com/firebasejs/') && !(await nueva.match(r))) { const m = await vieja.match(r); if (m) await nueva.put(r, m); }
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
      // no está guardado: la red; si tarda mucho o no hay, lo que haya (o la página principal)
      return red(e.request, e.request.mode === 'navigate' ? 8000 : 0).then(r => {
        if (r.ok && !u.search) { const x = r.clone(); c.put(e.request, x); }
        return r;
      }).catch(() => c.match(e.request, { ignoreSearch: true }).then(m2 => m2 || c.match('./index.html')).then(m2 => m2 || Response.error()));
    })));
  } else if ((u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) || (u.hostname === 'cdn.jsdelivr.net' && /tesseract/.test(u.pathname))) {
    // librerías de Firebase y el lector de etiquetas: lo guardado primero
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => {
      const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r;
    })));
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
