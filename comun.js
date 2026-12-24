// Utilidades que usan la página principal y la lista.
import { comparaUbic } from './orden.js';

export const rd = x => Math.round(x * 100) / 100;
export const pl = (n, a, b) => (n === 1 ? a : b);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// En recolección la 48 es la talla genérica (bolsas, perfumes, accesorios): se muestra como PZA
// Talla que trae el código de una etiqueta: ID + talla×2 en 2 dígitos + "$" (131258006$ = talla 3). Vacío si la etiqueta no trae talla.
export const tallaEtiqueta = (c, id) => { const m = String(c || '').startsWith(id) && String(c).slice(id.length).match(/^(\d{2})\$$/); return m ? String(+m[1] / 2) : ''; };
// ¿La talla que pide la lista es la de la etiqueta? Acepta la del sistema o su equivalente (M, CH…). Sin talla en la lista, no hay nada que comparar.
export const mismaTalla = (pide, trae, eq) => { const t = nTa(pide); return !t || t === nTa(trae) || (!!eq && nTa(eq) === nTa(trae)); };
export const tallaVer = t => { const x = String(t ?? '').trim(); return x === '48' ? 'PZA' : x; };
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

// Texto para buscar: sin acentos ni mayúsculas, así «perez» encuentra a Pérez.
export const buscable = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Piezas que pide cada renglón, en orden: se guardan con la lista para poder confirmar su total sin abrirla.
export const cantidades = D => { const q = piezas(D); return (D.r || []).map((_, i) => q(i)); };
export const resumenDe = (cant, S) => resumen({ c: ['piezas'], r: (cant || []).map(q => [q]) }, S);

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
// Marca de un renglón con sus tres estados, los que no tiene van en 0. Sin marca se guarda {} (el renglón vuelve a estar sin marcar).
export const marcaCompleta = m => Object.keys(m || {}).length ? { U: 0, B: 0, N: 0, ...m } : {};
// Piezas trabajadas de un renglón, para la productividad. En Devolución, Bodega ya es pieza procesada. En Boutique y Pedidos (rec) lo
// solicitado a bodega sigue pendiente por surtir: cuenta hasta que se resuelve como Surtido o Negado.
// Lo que hizo cada persona en un día, desde lo ya guardado. listas: [{tipo:'cal'|'bou'|'ped', H:[historial de cada renglón]}],
// ropa: piezas de las sesiones, nombres: {nombre: uid}, de ini a fin (ms). Regresa por persona las piezas de cada proceso y act (tiempo:
// los ratos entre sus marcas de 10 min o menos, una sola vez aunque alterne listas), y sin = piezas de nombres que ya no existen.
export function sumaDia({ listas, ropa, nombres, ini, fin }) {
  const R = {}, T = {}, sin = {}, en = t => t >= ini && t < fin, COL = new Set(Object.values(nombres));
  const de = u => (R[u] = R[u] || { cal: 0, bou: 0, ped: 0, ropa: 0, act: 0 }), hora = (u, t) => (T[u] = T[u] || []).push(t);
  listas.forEach(l => l.H.forEach(h => { let prev = 0;
    (h || []).slice().sort((a, b) => (a.t || 0) - (b.t || 0)).forEach(e => { const v = trabajadas(e.m, l.tipo !== 'cal'), d = v - prev, u = e.s || (e.u && COL.has(e.u) ? e.u : nombres[e.pn]); prev = v;
      if (!en(+e.t || 0)) return;
      if (u) { de(u)[l.tipo] += d; if (!e.s) hora(u, +e.t); } else if (d > 0 && e.pn && nombres[e.pn] !== '') sin[e.pn] = (sin[e.pn] || 0) + d; }); }));
  ropa.forEach(x => { const t = ms(x.t), ok = ms(x.ok); if (en(ok) && x.okPor) { de(x.okPor).ropa++; hora(x.okPor, ok); }
    if (en(t) && x.por) hora(x.por, t); });
  for (const u in T) { const L = T[u].sort((a, b) => a - b); de(u).act = L.reduce((s, t, i) => s + (i && t - L[i - 1] <= PAUSA ? t - L[i - 1] : 0), 0); }
  for (const u in R) { const x = R[u]; ['cal', 'bou', 'ped', 'ropa'].forEach(k => { x[k] = Math.max(0, Math.round(x[k])); }); x.pz = x.cal + x.bou + x.ped + x.ropa; }
  return { R, sin };
}
export const trabajadas = (m, rec) => (+(m || {}).U || 0) + (+(m || {}).N || 0) + (rec ? 0 : +(m || {}).B || 0);

// Piezas escritas en un archivo: {q} si es un entero de 0 en adelante; {mal: 'negativas'|'texto'|'decimales'} si no se puede usar tal cual.
export function leePiezas(v) {
  const t = String(v ?? '').trim().replace(/\s*(pzs?|pzas?|piezas?)\.?$/i, ''); if (!t || /^[-–]$/.test(t)) return { q: 0 };
  const n = t.replace(/^\((.*)\)$/, '-$1').replace(/^[−–]/, '-').replace(/,(?=\d{3}(\D|$))/g, '');
  if (!/^[+-]?\d*\.?\d+$|^[+-]?\d+\.$/.test(n)) return { q: 0, mal: 'texto' };
  const q = +n; return q < 0 ? { q: 0, mal: 'negativas' } : Number.isInteger(q) ? { q } : { q: 0, mal: 'decimales' };
}
// Clave de un envío, hecha con su contenido: el mismo envío siempre da la misma, así un reintento no crea otra lista.
export async function claveEnvio(partes) {
  const t = JSON.stringify(partes);
  try { return 'e' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''); }
  catch (e) { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 33 ^ c * 7) >>> 0; } return 'e' + a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0') + t.length.toString(16); }
}
// Datos de una lista HTML generada por Devoluciones TC (bloque <script id="d">)
export function leerListaHTML(text) {
  const m = String(text).match(/<script type="application\/json" id="d">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Este archivo no es una lista de devolución.');
  const D = JSON.parse(m[1]);
  if (!D || !Array.isArray(D.r) || !Array.isArray(D.c)) throw new Error('La lista no trae renglones.');
  return D;
}
export function validarLista(D) {
  if (!D || !Array.isArray(D.r) || !Array.isArray(D.c) || !D.r.length) throw new Error('La lista llegó vacía.');
  const q = D.c.findIndex(c => String(c ?? '').trim().toLowerCase() === 'piezas'), mal = q < 0 ? [] : D.r.filter(r => leePiezas(r[q]).mal);
  if (mal.length) throw new Error(`Hay ${mal.length} ${mal.length === 1 ? 'renglón' : 'renglones'} con piezas negativas, con decimales o en texto (ID ${mal.slice(0, 3).map(r => r[0]).join(', ')}${mal.length > 3 ? '…' : ''}). Corrígelo y vuelve a subir la lista.`);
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
  // por ruta: pasillo (en orden de naves), cara, tramo y nivel (no por lista de origen)
  if (conL && D.r.length > 1) {
    const loc = i => (D.l[i] && D.l[i][0]) || ['', '', '', ''];
    const o = D.r.map((_, i) => i).sort((a, b) => { const x = loc(a), y = loc(b); return !x[0] - !y[0] || comparaUbic(x, y) || a - b; });
    for (const k of ['r', 'f', 's', 'u', 'l', 'cv']) if (Array.isArray(D[k])) D[k] = o.map(i => D[k][i]);
    if (D.ev) { const e = {}; o.forEach((i, n) => { if (D.ev[i]) e[n] = D.ev[i]; }); D.ev = e; }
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

// Tiempo activo de la persona en el día: cada rato entre dos marcas suyas cuenta una sola vez, aunque alterne listas, tiendas o ropa.
// Las pausas de más de 10 minutos no cuentan. Regresa los milisegundos desde su marca anterior (de cualquier lista) y apunta la de ahora.
export const PAUSA = 10 * 60000;
// Espera de la lista: si antes de esta marca ya no quedaba nada por buscar (solo faltaba bodega) y pasaron más de 10 minutos, ese rato no es tiempo del folio.
// Va dentro de res (esp, en ms) porque es lo que el colaborador puede escribir en la lista; solo se guarda si hay.
export const sumaEspera = (esp, t1, pendAntes, ahora) => (+esp || 0) + (t1 && pendAntes === 0 && ahora - t1 > PAUSA ? ahora - t1 : 0);
export const conEspera = (res, esp) => (+esp > 0 ? { ...res, esp: +esp } : res);
export function ratoActivo(uid, ahora = Date.now()) {
  const k = 'tc:marca:' + uid; let antes = 0;
  try { antes = +localStorage.getItem(k) || 0; localStorage.setItem(k, String(ahora)); } catch (e) {}
  const g = ahora - antes; return antes && g > 0 && g <= PAUSA ? g : 0;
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

// ---- Inventario de la tienda (existencia por bodega) ----
// Solo estas bodegas se guardan y se muestran (en este orden).
export const BODEGAS_INV = [['PISO DE VENTA', 'Piso de venta'], ['INVENTARIO EN RIESGO', 'Inventario en riesgo'], ['BODEGA TAPANCO', 'Tapanco'], ['BODEGA ROPA', 'Bodega ropa'], ['RECEPCION', 'Recepción']];
// Lee el archivo del sistema (texto con tabuladores: bo_cve_n, id_art, …, talla_1…35, ta_1…35, bodega_desc, fec_sust…)
// y lo deja compacto: un renglón por ID → "id|b:talla=cant,talla=cant|b:…" (b = número de bodega de BODEGAS_INV).
// Talla equivalente (eq): la del sistema (ta) es la del código (03 = 06$); la eq es la que entiende la gente (CH, M, G, 7/8…).
const nTa = v => { const x = String(v ?? '').trim().toUpperCase(); return /^\d+(\.\d+)?$/.test(x) ? String(parseFloat(x)) : x; };
export function leerInventario(texto) {
  const L = String(texto).split(/\r?\n/), H = (L[0] || '').split('\t').map(x => x.trim()), ix = k => H.indexOf(k);
  const iId = ix('id_art'), iBo = ix('bodega_desc'), iF = ix('fec_sust');
  if (iId < 0 || iBo < 0) throw new Error('Ese archivo no es el inventario: le faltan las columnas id_art y bodega_desc.');
  const T = [], Q = [];
  for (let k = 1; k <= 35; k++) { T.push([ix('ta_' + k), ix('eq_' + k)]); Q.push(ix('talla_' + k)); }
  const nom = BODEGAS_INV.map(b => b[0]), M = new Map(); let fecha = '', filas = 0;
  for (let n = 1; n < L.length; n++) {
    const a = L[n].split('\t'); if (a.length < 3) continue;
    const id = String(a[iId] || '').trim(); if (!/^\d+$/.test(id)) continue;
    filas++; if (!fecha && iF >= 0) fecha = String(a[iF] || '').trim().slice(0, 16);
    const b = nom.indexOf(String(a[iBo] || '').trim().toUpperCase()); if (b < 0) continue;
    const e = M.get(id) || {}; const t = e[b] || (e[b] = {});
    Q.forEach((qi, k) => { const q = Math.round(+(a[qi] || 0)); if (!q) return; const lim = v => String(v || '').trim().replace(/[|:,=~]/g, ' '), ta = lim(a[T[k][0]] || a[T[k][1]]) || '?', eq = lim(a[T[k][1]]);
      const key = eq && nTa(eq) !== nTa(ta) ? ta + '~' + eq : ta; t[key] = (t[key] || 0) + q; });
    M.set(id, e);
  }
  if (filas < 100) throw new Error('El archivo trae muy pocos renglones; revisa que sea el inventario completo.');
  const lineas = [];
  for (const [id, e] of M) { const p = Object.keys(e).sort().map(b => b + ':' + Object.entries(e[b]).map(([t, q]) => t + '=' + q).join(',')).filter(x => !x.endsWith(':')); if (p.length) lineas.push(id + '|' + p.join('|')); }
  return { fecha, txt: lineas.join('\n'), n: lineas.length, filas };
}
// Busca un ID en el texto compacto: [{b, nombre, total, tallas:[[talla, cant]]}] (una entrada por bodega de BODEGAS_INV).
export function existenciaDe(txt, id) {
  id = String(id || '').trim(); const p = '\n' + txt, k = p.indexOf('\n' + id + '|');
  const out = BODEGAS_INV.map(([, n], b) => ({ b, nombre: n, total: 0, tallas: [] }));
  if (!id || k < 0) return { hay: false, B: out };
  const fin = p.indexOf('\n', k + 1), lin = p.slice(k + 1, fin < 0 ? undefined : fin);
  lin.split('|').slice(1).forEach(x => { const [b, r] = [x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1)]; const o = out[+b]; if (!o) return;
    r.split(',').filter(Boolean).forEach(z => { const i = z.lastIndexOf('='), q = +z.slice(i + 1), [ta, eq] = z.slice(0, i).split('~'); o.tallas.push([ta, q, eq || ta]); o.total += q; }); });
  const num = t => (/^\d+(\.\d+)?$/.test(t) ? +t : NaN);
  out.forEach(o => { if (o.tallas.every(([t]) => !isNaN(num(t)))) o.tallas.sort((a, b) => num(a[0]) - num(b[0])); });
  return { hay: out.some(o => o.total > 0), B: out };
}

// Equivalencias acumuladas { id: { ta: eq } }: se juntan en cada inventario y nunca se borran (aunque el ID salga del inventario)
export function eqDeTxt(txt) { const M = {}; String(txt || '').split('\n').forEach(l => { const p = l.split('|'), id = p[0]; if (!id) return;
  p.slice(1).forEach(x => x.slice(x.indexOf(':') + 1).split(',').forEach(z => { const k = z.slice(0, z.lastIndexOf('=')), [ta, eq] = k.split('~'); if (ta && eq) (M[id] = M[id] || {})[nTa(ta)] = eq; })); }); return M; }
export function mezclaEq(viejo, nuevo) { const M = { ...(viejo || {}) }; for (const id in nuevo) M[id] = { ...(M[id] || {}), ...nuevo[id] }; return M; }
// Pares [talla del sistema, eq] de un ID: inventario actual + equivalencias guardadas
export function tallasDe(txt, id, EQ) { const M = new Map(); Object.entries((EQ && EQ[id]) || {}).forEach(([t, e]) => M.set(t, e));
  if (txt && id) existenciaDe(txt, id).B.forEach(o => o.tallas.forEach(y => M.set(nTa(y[0]), y[2] || y[0]))); return [...M]; }
// Talla eq de un ID + talla del sistema (vacío si no se conoce o es igual)
export function tallaEq(txt, id, ta, EQ) { const k = nTa(ta), y = tallasDe(txt, id, EQ).find(([t]) => t === k); return y && nTa(y[1]) !== k ? y[1] : ''; }
// Talla del sistema de un ID + talla eq (M, CH…): null si no se conoce o si es ambigua
export function tallaDeEq(txt, id, eq, EQ) { const k = nTa(eq), S = new Set(tallasDe(txt, id, EQ).filter(([, e]) => nTa(e) === k).map(([t]) => t)); return S.size === 1 ? [...S][0] : null; }
// Comprimir texto (gzip) a base64 y al revés (para guardar bases grandes en la nube).
export async function gzB64(s) {
  const u = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(b);
}
export async function unGzB64(t) {
  const b = Uint8Array.from(atob(t), c => c.charCodeAt(0));
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
// Guardado de una pantalla (lista o Circuito): cuenta los cambios que faltan por subir y conserva los que el servidor rechazó hasta que queden.
// sube(claves, promesa, otra): si se rechaza, otra(claves que siguen mal) los vuelve a mandar. previos: los que ya esperaban al abrir la pantalla.
export function guardado(pinta) {
  const mal = new Map(); let n = 0, previos = 0;
  return {
    pinta: () => pinta(),
    sube(claves, p, otra) {
      n++; pinta();
      return p.then(() => { n--; claves.forEach(k => mal.delete(k)); pinta(); }, e => { n--; const x = { m: e.message, otra }; claves.forEach(k => mal.set(k, x)); pinta(); });
    },
    previos(k, p) { if (!k) return; previos += k; pinta(); p.then(() => { previos -= k; pinta(); }); },
    get falta() { return n + previos; }, get mal() { return [...mal.keys()]; },
    get s() { return mal.size ? 'err' : navigator.onLine === false ? 'off' : n + previos ? 'sync' : 'ok'; },
    get txt() { const f = n + previos; return { ok: 'Guardado ✓', sync: f > 1 ? `Guardando ${f}…` : 'Guardando…', off: f ? `Sin señal · ${f} por subir` : 'Sin señal · guardado en el celular', err: `Sin guardar: ${mal.size}` }[this.s]; },
    olvida(f) { [...mal.keys()].filter(f).forEach(k => mal.delete(k)); },
    // Barra roja: se queda hasta que se resuelva. nombre(clave) = cómo se llama la pieza
    barra(nombre) { if (!mal.size) return ''; const N = [...new Set([...mal.keys()].map(nombre))];
      return `<span>No se guardó ${esc(N.slice(0, 3).join(', '))}${N.length > 3 ? ` y ${N.length - 3} más` : ''}. ${esc([...mal.values()][0].m)}</span><button type="button" data-otra>Volver a intentar</button>`; },
    otraVez() { const L = new Map(); mal.forEach((x, k) => L.set(x, [...(L.get(x) || []), k])); mal.clear(); pinta(); L.forEach((ks, x) => x.otra(ks)); }
  };
}
// Guardado local de bases ya descargadas (IndexedDB), para no bajarlas cada vez.
function idbB() { return new Promise((res, rej) => { const r = indexedDB.open('tc-bases', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
export async function cacheGet(k) { try { const d = await idbB(); return await new Promise(res => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); } catch (e) { return null; } }
export async function cachePut(k, v) { try { const d = await idbB(); await new Promise(res => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; }); } catch (e) {} }
