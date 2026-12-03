// Utilidades que usan la página principal y la lista.

export const rd = x => Math.round(x * 100) / 100;
export const pl = (n, a, b) => (n === 1 ? a : b);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nf = n => Number(n || 0).toLocaleString('es-MX');

// Piezas de cada renglón: igual que la lista (columna PIEZAS; si no hay, 1).
export function piezas(D) {
  const nm = s => String(s ?? '').trim().toLowerCase();
  const q = (D.c || []).findIndex(c => nm(c) === 'piezas');
  return i => (q >= 0 ? parseFloat(D.r[i][q]) || 0 : 1);
}

// Resumen de avance de una lista. S = marcas {renglón: {U: pz, B: pz, N: pz}}
export function resumen(D, S) {
  const qty = piezas(D);
  let tot = 0, U = 0, B = 0, N = 0, idsPend = 0, pend = 0;
  (D.r || []).forEach((_, i) => {
    const q = qty(i), m = (S && S[i]) || {};
    const u = m.U || 0, b = m.B || 0, n = m.N || 0;
    tot += q; U += u; B += b; N += n;
    const r = Math.max(0, rd(q - u - b - n));
    pend += r; if (r > 0) idsPend++;
  });
  return { tot: rd(tot), U: rd(U), B: rd(B), N: rd(N), pend: rd(pend), ids: (D.r || []).length, idsPend };
}

// JSON con llaves ordenadas (para comparar marcas sin importar el orden)
export function canon(o) {
  if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
  if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
  return JSON.stringify(o);
}
export const limpio = S => {
  const o = {};
  for (const k in S || {}) { const m = {}; for (const t in S[k] || {}) if (S[k][t] > 0) m[t] = S[k][t]; if (Object.keys(m).length) o[k] = m; }
  return o;
};

// Datos de una lista HTML generada por Devoluciones TC (bloque <script id="d">)
export function leerListaHTML(text) {
  const m = String(text).match(/<script type="application\/json" id="d">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Este archivo no es una lista de Devoluciones TC.');
  const D = JSON.parse(m[1]);
  if (!D || !Array.isArray(D.r) || !Array.isArray(D.c)) throw new Error('La lista no trae renglones.');
  return D;
}
export function validarLista(D) {
  if (!D || !Array.isArray(D.r) || !Array.isArray(D.c) || !D.r.length) throw new Error('La lista llegó vacía.');
  return D;
}

// Tiempo relativo en español
export function hace(ms) {
  if (!ms) return '';
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 50) return 'hace un momento';
  const m = Math.round(s / 60); if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `hace ${h} ${pl(h, 'hora', 'horas')}`;
  const d = Math.round(h / 24); return `hace ${d} ${pl(d, 'día', 'días')}`;
}
export function fechaCorta(v) {
  const d = v ? new Date(v) : null; if (!d || isNaN(d)) return '';
  const p2 = n => String(n).padStart(2, '0');
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export const ms = t => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : 0);

// Partes de texto de hasta n caracteres (Firestore guarda hasta 1 MB por documento).
export function partir(txt, n) {
  const out = [];
  for (let p = 0; p < txt.length; p += n) out.push(txt.slice(p, p + n));
  return out.length ? out : [''];
}
// Fotos {id: base64} en grupos de hasta max caracteres: [[{i, b}, ...], ...]
export function gruposFotos(im, max) {
  const g = []; let cur = [], sz = 0;
  for (const [i, b] of Object.entries(im || {})) {
    if (!b) continue;
    if (cur.length && sz + b.length > max) { g.push(cur); cur = []; sz = 0; }
    cur.push({ i, b }); sz += b.length + i.length + 8;
  }
  if (cur.length) g.push(cur);
  return g;
}

// Mensajes de error de Firebase en español
export function errTxt(e) {
  const c = String((e && e.code) || '');
  const M = {
    'auth/invalid-credential': 'Usuario o contraseña incorrectos.',
    'auth/wrong-password': 'Usuario o contraseña incorrectos.',
    'auth/user-not-found': 'Usuario o contraseña incorrectos.',
    'auth/invalid-email': 'Ese nombre de usuario no es válido. Usa letras, números o punto, sin espacios.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
    'auth/network-request-failed': 'No hay internet. Para entrar necesitas señal; después la lista funciona sin ella.',
    'auth/email-already-in-use': 'Ese usuario ya existe. Elige otro nombre de usuario.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/requires-recent-login': 'Por seguridad, sal y vuelve a entrar, y repite el cambio.',
    'auth/user-disabled': 'Este usuario está desactivado.',
    'permission-denied': 'No tienes permiso para esto. Si crees que es un error, avisa al encargado.',
    'unavailable': 'No hay conexión con el servidor. Revisa el internet.',
  };
  return M[c] || (e && e.message) || 'Algo salió mal.';
}

// ---- Bodegas pendientes ----
// Junta las piezas marcadas como Bodega de varias listas terminadas en una lista nueva (mismo formato que las listas de
// Devoluciones TC). fuentes: [{meta, D, M, im}] con M = marcas {renglón: {U,B,N}}. Cada renglón lleva una columna ORIGEN
// (lista · persona) y PIEZAS = piezas en bodega.
export function consolidar(fuentes, nombre) {
  const nm = s => String(s ?? '').trim().toLowerCase();
  const cols = [];
  const add = c => { if (!cols.some(x => nm(x) === nm(c))) cols.push(c); };
  fuentes.forEach(f => (f.D.c || []).forEach(c => { if (nm(c) !== 'piezas' && nm(c) !== 'origen') add(c); }));
  if (!cols.length) cols.push('ID');
  cols.push('ORIGEN', 'PIEZAS');
  const conL = fuentes.every(f => Array.isArray(f.D.l) && f.D.l.length === (f.D.r || []).length);
  const conCv = fuentes.every(f => Array.isArray(f.D.cv) && f.D.cv.length === (f.D.r || []).length);
  const D = { t: 'BODEGAS PENDIENTES', key: nombre, b: nombre, c: cols, r: [], f: [], s: [], u: [], im: {}, d: new Date().toISOString() };
  if (conL) D.l = [];
  if (conCv) { D.cv = []; const f0 = fuentes.find(f => f.D.cvf); if (f0) D.cvf = f0.D.cvf; }
  let piezas = 0;
  const usadas = [];
  for (const f of fuentes) {
    const src = f.D, M = f.M || {}, im = f.im || {}, EV = f.EV || {};
    const ix = c => (src.c || []).findIndex(x => nm(x) === nm(c));
    const origen = `${f.meta.mov || f.meta.titulo || 'Lista'} · ${f.meta.asignadoNombre || ''}`.replace(/ · $/, '');
    let n = 0;
    (src.r || []).forEach((row, i) => {
      const b = Number((M[i] || M[String(i)] || {}).B) || 0;
      if (b <= 0) return;
      n++; piezas += b;
      D.r.push(cols.map(c => (nm(c) === 'origen' ? origen : nm(c) === 'piezas' ? String(Math.round(b * 100) / 100) : (ix(c) >= 0 ? String(row[ix(c)] ?? '') : ''))));
      D.f.push(src.f ? src.f[i] : 1); D.s.push(src.s ? src.s[i] || '' : ''); D.u.push(src.u ? src.u[i] || '' : '');
      const ev = EV[i] || EV[String(i)] || (src.ev && src.ev[i]); if (ev) { D.ev = D.ev || {}; D.ev[D.r.length - 1] = ev; }
      if (conL) D.l.push(src.l[i] || []);
      if (conCv) D.cv.push(src.cv[i] || '');
      const id = String(row[0] ?? '');
      const claves = [id, id.length > 4 && /[a-z]/i.test(id.slice(-2)) ? id.slice(0, -2) : '', ...String(src.s ? src.s[i] || '' : '').split(',')];
      claves.forEach(k => { k = String(k).trim(); if (k && im[k]) D.im[k] = im[k]; });
    });
    usadas.push({ id: f.meta.id, n });
  }
  return { D, piezas: Math.round(piezas * 100) / 100, ids: D.r.length, usadas };
}
// Nombre del día: BODEGAS PENDIENTES dd/mm/aaaa (y #2, #3… si ya hay otras ese día)
export function nombreBodegas(n, fecha = new Date()) {
  const p2 = x => String(x).padStart(2, '0');
  return `BODEGAS PENDIENTES ${p2(fecha.getDate())}/${p2(fecha.getMonth() + 1)}/${fecha.getFullYear()}` + (n > 1 ? ` #${n}` : '');
}
export const diaClave = (fecha = new Date()) => fecha.getFullYear() + '-' + String(fecha.getMonth() + 1).padStart(2, '0') + '-' + String(fecha.getDate()).padStart(2, '0');

// Tiempo de trabajo a partir de las horas de las marcas: t0 primera, t1 última, act = ratos entre marcas de 10 min o menos.
export function tiempoDe(T, pausa = 10 * 60000) {
  const t = [...T].filter(Boolean).sort((a, b) => a - b); if (!t.length) return null;
  let act = 0; for (let k = 1; k < t.length; k++) { const g = t[k] - t[k - 1]; if (g <= pausa) act += g; }
  return { t0: t[0], t1: t[t.length - 1], act };
}

// ---- Personalización: color y foto de perfil ----
export const TEMAS = [['azul', 'Azul marino', '#011B51'], ['cielo', 'Azul cielo', '#1E88E5'], ['indigo', 'Índigo', '#3949AB'],
  ['morado', 'Morado', '#5B2BAE'], ['lavanda', 'Lavanda', '#8E6CC9'], ['rosa', 'Rosa', '#B42A6E'], ['cereza', 'Cereza', '#C2185B'],
  ['coral', 'Coral', '#E0573F'], ['ambar', 'Ámbar', '#D99600'], ['menta', 'Menta', '#1FA187'], ['turquesa', 'Turquesa', '#0E7480'],
  ['bosque', 'Verde bosque', '#2E7D32'], ['grafito', 'Grafito', '#2E3A4B'], ['cafe', 'Café', '#6B4226']];
// t = nombre de la paleta o color libre '#rrggbb'. modo.js calcula los tonos.
export function aplicarTema(t) { if (window.tcTema) window.tcTema(t || ''); }
// Foto cuadrada y chica (JPEG ~20 KB) para guardarla en el perfil.
export async function fotoChica(file, lado = 240) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la foto.')); i.src = URL.createObjectURL(file); }); }
  const w = img.width, h = img.height, s = Math.min(w, h);
  const cv = document.createElement('canvas'); cv.width = cv.height = lado;
  cv.getContext('2d').drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, lado, lado);
  let q = 0.82, url = cv.toDataURL('image/jpeg', q);
  while (url.length > 90000 && q > 0.4) { q -= 0.12; url = cv.toDataURL('image/jpeg', q); }
  return url;
}
export function avatar(p, z = 32) {
  const n = String((p && p.nombre) || '?').trim().split(/\s+/), ini = ((n[0] || '')[0] || '?') + ((n[1] || '')[0] || '');
  return p && p.foto ? `<img class="av" src="${esc(p.foto)}" alt="" width="${z}" height="${z}" style="width:${z}px;height:${z}px">`
    : `<span class="av ini" style="width:${z}px;height:${z}px;font-size:${Math.round(z * 0.4)}px" aria-hidden="true">${esc(ini.toUpperCase())}</span>`;
}
