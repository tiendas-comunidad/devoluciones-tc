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
