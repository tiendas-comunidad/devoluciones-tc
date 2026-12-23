// Preferencias de pantalla de este aparato. Se carga en <head> de index.html y lista.html antes de pintar.
// - Modo claro (sol) / oscuro (luna) / automático: cambia las reglas "prefers-color-scheme: dark" de las hojas de estilo
//   (claro = nunca se usan, oscuro = siempre, automático = como estaban).
// - Color de la app: nombre de la paleta o un color libre (#rrggbb). Se calculan tonos con buen contraste.
// - Tamaño de letra (normal / g / mg) y vista compacta de las listas.
(function () {
  // Una lista abierta encima de la app usa el puente nativo de la app: Android solo atiende a la página principal
  var EN_APP = false; try { EN_APP = window.parent !== window && window.parent.location.origin === location.origin; if (EN_APP && window.parent.Capacitor) window.Capacitor = window.parent.Capacitor; } catch (e) {}
  var orig = new WeakMap(), de = document.documentElement;
  var ls = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  var ss = function (k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} };
  var modo = ls('tc:modo');

  // ---- colores ----
  var PALETA = { azul: '', marino: '', cielo: '#1E88E5', indigo: '#3949AB', morado: '#5B2BAE', lavanda: '#8E6CC9', rosa: '#B42A6E',
    cereza: '#C2185B', coral: '#E0573F', ambar: '#D99600', menta: '#1FA187', turquesa: '#0E7480', bosque: '#2E7D32', grafito: '#2E3A4B', cafe: '#6B4226' };
  function rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function hex(c) { return '#' + c.map(function (x) { return ('0' + Math.round(Math.max(0, Math.min(255, x))).toString(16)).slice(-2); }).join(''); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function lum(h) { return rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
    .reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function con(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function hasta(c, hacia, fondo, min) { for (var k = 0; k < 30 && con(c, fondo) < min; k++) c = mix(c, hacia, 0.08); return c; }
  function tonos(c) {
    var blk = hasta(c, '#000000', '#ffffff', 4.8), ink = hasta(mix(blk, '#000000', 0.3), '#000000', '#E8ECF2', 8);
    var dk = hasta(mix(c, '#000000', 0.25), '#000000', '#ffffff', 4.8), dink = mix(c, '#ffffff', 0.8), dac = hasta(mix(c, '#ffffff', 0.4), '#ffffff', '#171C26', 5);
    return ':root[data-tc]{--ink:' + ink + ';--blk:' + blk + ';--ac:' + blk + ';--pen:' + blk + '}' +
      '@media (prefers-color-scheme: dark){:root[data-tc]{--ink:' + dink + ';--blk:' + dk + ';--ac:' + dac + ';--pen:' + dac + '}}';
  }
  var BASE = 'html[data-letra="g"]{zoom:1.12}html[data-letra="mg"]{zoom:1.25}' +
    'html[data-vista="compacta"] .cd{margin-bottom:5px}html[data-vista="compacta"] .lc small,html[data-vista="compacta"] .r3{display:none}' +
    'html[data-vista="compacta"] .lc b{font-size:19px}html[data-vista="compacta"] .cm{padding:4px 10px 5px}html[data-vista="compacta"] .id{font-size:20px}' +
    'html[data-vista="compacta"] .r2{font-size:13px}html[data-vista="compacta"] .bt button{min-height:38px;font-size:13.5px}';
  var st = document.createElement('style'); st.id = 'tc-pref'; (document.head || de).appendChild(st);
  function colorDe(t) { return /^#[0-9a-f]{6}$/i.test(t) ? t : (PALETA[t] || ''); }
  function ponTema(t) {
    var c = colorDe(t);
    if (c) { de.dataset.tc = '1'; de.dataset.tema = t; } else { delete de.dataset.tc; delete de.dataset.tema; }
    st.textContent = BASE + (c ? tonos(c) : '');
    var m = document.querySelector('meta[name=theme-color]');
    if (m && m.content !== '#ffffff') m.content = c ? hasta(c, '#000000', '#ffffff', 4.8) : '#011B51';
    barras();
  }
  // App de Android: las barras del sistema (arriba y abajo) toman el color de lo que hay en pantalla
  // Con color-mix() el navegador responde "color(srgb 1 1 1 / 0.92)", de 0 a 1 en vez de 0 a 255: sin convertirlo, el blanco se leía como negro
  function aHex(s) { s = String(s); var x = s.match(/\d+(\.\d+)?(e-?\d+)?/g); if (x && /^color\(srgb /.test(s)) x = x.map(function (n, i) { return i < 3 ? +n * 255 : n; }); if (!x || x.length < 3 || (x.length > 3 && +x[3] === 0)) return ''; return '#' + x.slice(0, 3).map(function (n) { return ('0' + Math.round(+n).toString(16)).slice(-2); }).join(''); }
  function fondoEn(y) {
    var el = document.elementFromPoint(innerWidth / 2, y);
    if (el && el.tagName === 'IFRAME') try { el = el.contentDocument.elementFromPoint(innerWidth / 2, y - el.getBoundingClientRect().top) || el; } catch (e) {}
    while (el) { var h = aHex(getComputedStyle(el).backgroundColor); if (h) return h; el = el.parentElement; }
    return aHex(getComputedStyle(document.body).backgroundColor) || '#ffffff';
  }
  var esClaro = function (h) { var n = parseInt(h.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };
  var tB = 0;
  function barras() {
    if (EN_APP) { try { if (window.parent.tcBarras) window.parent.tcBarras(); } catch (e) {} return; }   // la lista abierta encima: la app de abajo ve toda la pantalla
    clearTimeout(tB); tB = setTimeout(function () {
      var P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Tc; if (!window.tcNativa || !P || !P.barras || !document.body) return;
      var abajo = fondoEn(innerHeight - 2), arriba = fondoEn(2);
      P.barras({ nav: abajo, estado: arriba, navClara: esClaro(abajo), estClara: esClaro(arriba) }).catch(function () {});
    }, 120);
  }
  window.tcBarras = barras;
  addEventListener('hashchange', function () { setTimeout(barras, 350); });
  addEventListener('load', function () { setTimeout(barras, 600); });

  // ---- claro / oscuro ----
  function recorrer(reglas) {
    for (var i = 0; i < reglas.length; i++) {
      var r = reglas[i];
      if (r.media && r.cssRules) {
        if (!orig.has(r)) { if (!/prefers-color-scheme\s*:\s*dark/.test(r.media.mediaText)) { recorrer(r.cssRules); continue; } orig.set(r, r.media.mediaText); }
        r.media.mediaText = modo === 'oscuro' ? 'all' : modo === 'claro' ? 'not all' : orig.get(r);
      }
    }
  }
  function aplicar() {
    for (var i = 0; i < document.styleSheets.length; i++) { try { recorrer(document.styleSheets[i].cssRules); } catch (e) {} }
    de.style.colorScheme = modo === 'oscuro' ? 'dark' : modo === 'claro' ? 'light' : '';
    if (modo) de.dataset.modo = modo; else delete de.dataset.modo;
    barras();
  }
  function pref(attr, v) { if (v) de.dataset[attr] = v; else delete de.dataset[attr]; }

  window.tcPaleta = PALETA;
  window.tcTema = function (t) { if (t === undefined) return ls('tc:tema'); t = colorDe(t) ? t : ''; ss('tc:tema', t); ponTema(t); aplicar(); return t; };
  window.tcModo = function (m) {
    if (m === undefined) return modo;
    modo = m === 'claro' || m === 'oscuro' ? m : ''; ss('tc:modo', modo); aplicar(); return modo;
  };
  window.tcOscuro = function () { return modo ? modo === 'oscuro' : matchMedia('(prefers-color-scheme: dark)').matches; };
  window.tcLetra = function (v) { if (v === undefined) return ls('tc:letra'); v = v === 'g' || v === 'mg' ? v : ''; ss('tc:letra', v); pref('letra', v); return v; };
  window.tcVista = function (v) { if (v === undefined) return ls('tc:vista'); v = v === 'compacta' ? v : ''; ss('tc:vista', v); pref('vista', v); return v; };
  window.tcVibrar = function (v) { if (v === undefined) return ls('tc:vibrar') !== 'no'; ss('tc:vibrar', v ? '' : 'no'); return !!v; };

  ponTema(ls('tc:tema')); pref('letra', ls('tc:letra')); pref('vista', ls('tc:vista'));
  aplicar();
  document.addEventListener('DOMContentLoaded', aplicar);
  addEventListener('load', aplicar);
  var lk = document.querySelectorAll('link[rel=stylesheet]');
  for (var j = 0; j < lk.length; j++) lk[j].addEventListener('load', aplicar);
})();

// Sin zoom: la app se acomoda sola al tamaño de cada pantalla.
// - El celular no hace zoom al pellizcar ni al tocar dos veces.
// - En iPhone, los cuadros de texto llevan letra de 16 px o más para que no se acerque solo al escribir.
(function () {
  try {
    const st = document.createElement('style');
    st.textContent = 'html{touch-action:manipulation;-webkit-text-size-adjust:100%;text-size-adjust:100%}'
      + '@media (pointer:coarse){input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),select,textarea{font-size:max(16px,1em)}}';
    document.head.appendChild(st);
    const no = e => { if (e.cancelable) e.preventDefault(); };
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(k => document.addEventListener(k, no, { passive: false }));   // pellizcar en iPhone
    document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) no(e); }, { passive: false });     // pellizcar en Android
    document.addEventListener('wheel', e => { if (e.ctrlKey) no(e); }, { passive: false });                               // pellizcar en el touchpad
    // el doble toque ya no acerca por touch-action:manipulation (y así no se pierden toques rápidos en + y −)
  } catch (e) {}
})();

// Las fotos sí se acercan con dos dedos (la pantalla no se mueve). En el visor la foto se queda acercada y se arrastra con un dedo;
// dentro de una lista o un aviso regresa sola a su tamaño al soltarla, para no descuadrar nada.
(function () {
  const FOTO = '.gsl img,.imgw img,img.evi,.rdef img,.avc a img', S = new WeakMap(); let g = null;
  const pon = (im, s) => { if (s.k <= 1.02) { S.delete(im); im.style.transform = im.style.position = im.style.zIndex = ''; return; }
    const mx = im.offsetWidth * (s.k - 1) / 2, my = im.offsetHeight * (s.k - 1) / 2; s.x = Math.min(mx, Math.max(-mx, s.x)); s.y = Math.min(my, Math.max(-my, s.y));
    S.set(im, s); im.style.position = 'relative'; im.style.zIndex = 5; im.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px) scale(' + s.k + ')'; };
  window.tcSinZoom = im => pon(im, { k: 1, x: 0, y: 0 });
  const med = t => ({ d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
  document.addEventListener('touchstart', e => {
    const im = e.target.closest && e.target.closest(FOTO); if (!im || im.closest('.gz')) { g = null; return; }
    const s = S.get(im) || { k: 1, x: 0, y: 0 };
    if (e.touches.length === 2) { const m = med(e.touches); g = { im: im, k: s.k, x: s.x, y: s.y, m: m, dos: true }; }
    else if (e.touches.length === 1 && s.k > 1) g = { im: im, k: s.k, x: s.x, y: s.y, m: { x: e.touches[0].clientX, y: e.touches[0].clientY } };
    else g = null;
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', e => {
    if (!g || (g.dos && e.touches.length < 2)) return; if (e.cancelable) e.preventDefault(); e.stopPropagation();
    if (g.dos) { const m = med(e.touches), k = Math.min(4, Math.max(1, g.k * m.d / (g.m.d || 1))); pon(g.im, { k: k, x: g.x * k / g.k + m.x - g.m.x, y: g.y * k / g.k + m.y - g.m.y }); }
    else pon(g.im, { k: g.k, x: g.x + e.touches[0].clientX - g.m.x, y: g.y + e.touches[0].clientY - g.m.y });
  }, { passive: false, capture: true });
  const fin = e => { if (!g) return; const im = g.im; if (e.touches && e.touches.length) return; g = null; e.stopPropagation(); if (!im.closest('.gsl')) pon(im, { k: 1, x: 0, y: 0 }); };
  document.addEventListener('touchend', fin, { capture: true }); document.addEventListener('touchcancel', fin, { capture: true });
})();

// Guardar un archivo (Excel, lista, foto). En el navegador se descarga normal; dentro de la app de Android
// (donde las descargas del navegador no funcionan) se guarda y se abre el menú para mandarlo o guardarlo.
window.tcNativa = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
window.tcGuardar = async function (blob, nombre, texto) {
  const P = window.Capacitor && window.Capacitor.Plugins;
  if (window.tcNativa && P && P.Filesystem && P.Share) {
    try {
      const uris = []; let limpio = '';
      for (const [bl, no] of Array.isArray(blob) ? blob : [[blob, nombre]]) {
        const b64 = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = mal; r.readAsDataURL(bl); });
        limpio = String(no || 'archivo').replace(/[\\/:*?"<>|]+/g, '-');
        uris.push((await P.Filesystem.writeFile({ path: limpio, data: b64, directory: 'CACHE' })).uri);
      }
      await P.Share.share({ title: limpio || 'Solicitudes', ...(uris.length ? { files: uris } : {}), ...(texto ? { text: texto } : {}), dialogTitle: texto ? 'Compartir' : 'Guardar o mandar' });
      return true;
    } catch (e) { if (!/cancel/i.test(String(e && e.message))) { console.warn('tcGuardar', e); if (texto) throw e; } return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 30000);
  return true;
};

// Compartir imágenes [[blob, nombre], …] con su mensaje, o solo el mensaje si no hay imágenes (app de Android): el mismo menú, con el texto ya escrito.
window.tcCompartir = (imgs, texto) => window.tcGuardar(imgs, '', texto);

// Cámara para fotos de evidencia: en la app de Android usa la cámara del celular directo (la foto no se guarda en la galería).
window.tcAbrirCamara = async function (inp) {
  const P = window.Capacitor && window.Capacitor.Plugins;
  if (!(window.tcNativa && P && P.Camera)) { inp.click(); return; }
  try {
    const f = await P.Camera.getPhoto({ source: 'CAMERA', resultType: 'base64', quality: 85, saveToGallery: false, correctOrientation: true, width: 2000 });
    const bin = atob(f.base64String), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const file = new File([u8], 'evidencia.' + (f.format || 'jpg'), { type: 'image/' + (f.format === 'png' ? 'png' : 'jpeg') });
    Object.defineProperty(inp, 'files', { value: [file], configurable: true });
    if (inp.onchange) inp.onchange();
  } catch (e) { if (!/cancel/i.test(String(e && e.message))) inp.click(); }
};
