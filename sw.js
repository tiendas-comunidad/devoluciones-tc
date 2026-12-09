// Guarda la página en el teléfono para que abra sin señal. Las marcas las guarda Firestore por su cuenta.
const V = 'tc-v77';
const APP = ['./', './index.html', './lista.html', './app.js', './lista.js', './api.js', './api-firebase.js', './api-demo.js',
  './comun.js', './config.js', './avisos.js', './app.css', './modo.js', './i18n.js', './escaner.js', './chat.js', './llamadas.js', './grupal.js', './stickers.js', './generacion.js', './fuentes.css', './letras.css', './logo.svg', './icono.svg', './badge.svg', './manifest.webmanifest'];

self.addEventListener('install', e => {
  // Cada archivo por separado: si uno falta, los demás sí se guardan (antes fallaba todo).
  e.waitUntil(caches.open(V).then(c => Promise.allSettled(APP.map(u => c.add(new Request(u, { cache: 'no-cache' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) {
    // primero la red (para tener siempre la última versión); sin señal, lo guardado
    // cache:'no-cache' pregunta al servidor si hay versión nueva (sin esto el navegador usa hasta 10 min lo viejo)
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
  } else if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    // librerías de Firebase: lo guardado primero
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => {
      const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r;
    })));
  }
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
