// Lectura del texto de la etiqueta de ropa (cuando el código de barras no trae el ID).
// Usa Tesseract (se descarga la primera vez, ~6 MB, y queda guardado). Funciona igual en el navegador y en el APK.
// La etiqueta trae "ID: 1183645" y la talla en la columna MEX (la de USA no se usa).
const CDN = 'https://cdn.jsdelivr.net/npm/';
const RUTAS = {
  lib: CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js',
  worker: CDN + 'tesseract.js@5.1.1/dist/worker.min.js',
  core: CDN + 'tesseract.js-core@5.1.1',
  lang: CDN + '@tesseract.js-data/eng/4.0.0_best_int',
};
let W = null, CARGA = null;

function script(src) {
  return new Promise((ok, no) => { if (window.Tesseract) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('No se pudo descargar el lector de etiquetas. Revisa el internet.')); document.head.appendChild(s); });
}
// Se prepara una sola vez (y se puede adelantar al abrir la cámara)
export function prepararLector() {
  if (W) return Promise.resolve(W);
  if (!CARGA) CARGA = (async () => {
    await script(RUTAS.lib);
    W = await window.Tesseract.createWorker('eng', 1, { workerPath: RUTAS.worker, corePath: RUTAS.core, langPath: RUTAS.lang, gzip: true });
    return W;
  })().catch(e => { CARGA = null; throw e; });
  return CARGA;
}

// Imagen en grises con más contraste (el marcatexto amarillo y la pluma se aclaran); ancho mínimo para leer bien
function preparar(src, rect, pad = 0, minW = 2400) {
  const sw = rect ? rect.w : src.width, sh = rect ? rect.h : src.height;
  const k = Math.max(1, Math.min(3, minW / sw));
  const c = document.createElement('canvas'); c.width = Math.round(sw * k) + pad * 2; c.height = Math.round(sh * k) + pad * 2;
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(src, rect ? rect.x : 0, rect ? rect.y : 0, sw, sh, pad, pad, Math.round(sw * k), Math.round(sh * k));
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, H = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) | 0; p[i] = g; H[g]++; }
  // autocontraste: recorta el 2% más oscuro y más claro
  const tot = p.length / 4; let a = 0, lo = 0, hi = 255; for (let v = 0; v < 256; v++) { a += H[v]; if (a > tot * 0.02) { lo = v; break; } }
  a = 0; for (let v = 255; v >= 0; v--) { a += H[v]; if (a > tot * 0.02) { hi = v; break; } }
  const r = Math.max(1, hi - lo);
  for (let i = 0; i < p.length; i += 4) { const g = Math.max(0, Math.min(255, ((p[i] - lo) * 255 / r) | 0)); p[i] = p[i + 1] = p[i + 2] = g; }
  x.putImageData(d, 0, 0); return { c, k };
}

// La foto girada esos grados, sobre blanco
function girar(src, g) {
  if (!g) return src; const a = g * Math.PI / 180, s = Math.abs(Math.sin(a)), k = Math.abs(Math.cos(a)), c = document.createElement('canvas');
  c.width = Math.round(src.width * k + src.height * s); c.height = Math.round(src.width * s + src.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.rotate(a); x.drawImage(src, -src.width / 2, -src.height / 2); return c;
}
// Lee la etiqueta aunque esté girada: la endereza según el código de barras (ang, si se conoce) y, si no sale el ID, prueba los otros tres lados.
// sigue(): false = ya no hace falta (se escribió a mano o se omitió). varias: se ven IDs de más de una prenda y no se sabe cuál es.
export async function leerEtiqueta(foto, op = {}) {
  const a = Number.isFinite(op.ang) ? op.ang : 0, G = [-a, 180 - a, 90 - a, 270 - a]; let mejor = null;
  for (const g of G) {
    if (op.sigue && !op.sigue()) break;
    const r = await leerUna(girar(foto, g), op); if (r.id || r.varias) return r; mejor = mejor || r;
  }
  return mejor || { id: '', talla: '', texto: '' };
}
// Lee una foto. existe(id) dice si un ID está en la base o el inventario; tallas(id) da las tallas válidas [[sistema, eq], …]
// Devuelve { id, talla, texto }: id o talla pueden venir vacíos si no se pudieron leer con seguridad.
async function leerUna(foto, { existe, tallas, cb, ids } = {}) {
  const w = await prepararLector();
  const { c: img } = preparar(foto, null);
  await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3' });
  const r = await w.recognize(img);
  const texto = r.data.text || '', words = r.data.words || [];
  // ID: "ID: 1183645" (la I a veces sale como 1, l o |); si no, un número de 5-8 dígitos que exista
  let id = '';
  const vistos = existe ? [...new Set([...texto.replace(/[Oo]/g, '0').matchAll(/(?:^|[^A-Z0-9])[I1l|][D0]\s*[:.;,]?\s*(\d{5,8})(?!\d)/g)].map(y => y[1]).filter(existe))] : [];
  if (vistos.length > 1) return { id: '', talla: '', texto, varias: true };
  const m = texto.replace(/[Oo]/g, '0').match(/(?:^|[^A-Z0-9])[I1l|][D0]\s*[:.;,]?\s*(\d{5,8})(?!\d)/);
  if (m && (!existe || existe(m[1]))) id = m[1];
  // lo que viene después de "D:" aunque la I no se haya leído o un número salga cortado ("D: \ 183645")
  const tras = (texto.match(/D\s*[:.;,]\s*([\d\s\\|/]{5,12})/) || [])[1];
  const leido = tras ? tras.replace(/\D/g, '').slice(0, 8) : '';
  if (!id && leido && existe && existe(leido)) id = leido;
  if (!id) {
    const cands = [...new Set((texto.match(/\d{5,8}/g) || []).filter(n => !(cb && cb.includes(n))))];
    const ok = existe ? cands.filter(existe) : [];
    if (ok.length === 1) id = ok[0];
  }
  // a un dígito de distancia de un ID que existe (le falta, le sobra o tiene uno distinto): solo si hay uno
  if (!id && leido.length >= 5 && ids) {
    const cerca = []; for (const x of ids()) { if (casi(leido, x)) { cerca.push(x); if (cerca.length > 1) break; } }
    if (cerca.length === 1) id = cerca[0];
  }
  // Talla: lo que está debajo de "MEX", leído aparte (es un solo número o letra)
  let talla = '';
  const mex = words.find(x => /M[EF]X/i.test(x.text));
  if (mex) {
    const b = mex.bbox, h = b.y1 - b.y0, wd = b.x1 - b.x0;
    const rect = { x: Math.max(0, b.x0 - wd * 0.15), y: b.y1 + h * 0.15, w: wd * 1.3, h: h * 2.4 };
    rect.w = Math.min(rect.w, img.width - rect.x); rect.h = Math.min(rect.h, img.height - rect.y);
    if (rect.w > 4 && rect.h > 4) {
      const { c: tc } = preparar(img, rect, 40, 200);
      const val = new Set((id && tallas ? tallas(id) : []).flatMap(([t, e]) => [norm(t), norm(e)]).filter(Boolean));
      await w.setParameters({ tessedit_char_whitelist: '0123456789.XCHMGLS', tessedit_pageseg_mode: '6' });
      const lecturas = [];
      for (const psm of ['6', '8', '13']) { await w.setParameters({ tessedit_pageseg_mode: psm }); const t = norm((await w.recognize(tc)).data.text); if (t) lecturas.push(t); }
      // vale la primera lectura que sea talla de ese ID; si no hay tallas para comparar, la del modo 6
      talla = lecturas.find(t => val.has(t)) || (val.size ? '' : lecturas[0] || '');
    }
  }
  await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3' });
  return { id, talla, texto };
}
// ¿a lo más una diferencia (un dígito de más, de menos o cambiado)?
function casi(a, b) {
  if (a === b) return true; const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } }
  return d + (la - i) + (lb - j) <= 1;
}
const norm = v => { const x = String(v ?? '').trim().toUpperCase().replace(/\s+/g, ''); return /^\d+(\.\d+)?$/.test(x) ? String(parseFloat(x)) : x; };
