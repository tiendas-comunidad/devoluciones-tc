// Solicitud a bodega al marcar "No encontrado" (Recolección Boutique): si el inventario dice que alguna bodega tiene el ID y la talla,
// se le avisa al colaborador en una ventana, elige la bodega y el encargado recibe el aviso con ID, talla y bodega.
// Lo usan la lista de cada tienda (lista.js) y el Circuito (circuito.js), para que hagan exactamente lo mismo.
import { existenciaDe, esc, tallaVer } from './comun.js';

const ft = v => (/^\d+(\.\d+)?$/.test(String(v).trim()) ? String(parseFloat(v)) : String(v).trim().toUpperCase());

// Bodegas (sin piso de venta) con existencia de esa talla, según el inventario: [[nombre, piezas]]
// `tallas`: la talla del sistema y la de la columna de la lista; se prueba cada una hasta que el inventario la reconozca.
export function bodegasEn(txt, id, ...tallas) {
  const x = existenciaDe(txt, id), C = tallas.map(t => String(t ?? '').trim()), probar = [...new Set(C.filter(Boolean))];
  for (const t of (probar.length ? probar : [''])) {
    const r = x.B.slice(1).map(o => { const y = o.tallas.find(([tt]) => ft(tt) === ft(t)); return [o.nombre, y ? y[1] : (!t && o.tallas.length === 1 ? o.tallas[0][1] : 0)]; }).filter(([, q]) => q > 0);
    if (r.length) return r;
  }
  return [];
}
export async function bodegasCon(api, id, ...tallas) {
  try { const inv = api.inventario ? await api.inventario() : null; return inv ? bodegasEn(inv.txt, id, ...tallas) : []; } catch (e) { return []; }
}

const CSS = `.sbv .sbc{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.sbv .sbc button{min-height:40px;padding:0 14px;border-radius:20px;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d);font-size:15px;font-weight:600}.sbv .sbc button[aria-pressed=true]{background:var(--blk,#001b52);border-color:var(--blk,#001b52);color:#fff}.sbv textarea{width:100%;box-sizing:border-box;border-radius:10px;border:1.5px solid var(--bd2,#c9d2e3);padding:8px;font:inherit;margin:0 0 10px}.sbv .sbr{display:flex;gap:8px}.sbv .sbr button{flex:1;min-height:46px;border-radius:12px;font-size:15px;font-weight:700;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d)}.sbv .sbr button.si{background:var(--blk,#001b52);border-color:var(--blk,#001b52);color:#fff}
.sbv{position:fixed;inset:0;z-index:9000;background:rgba(0,10,40,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px}
.sbv>div{width:100%;max-width:460px;background:var(--card,#fff);color:var(--tx,#0b1b3d);border-radius:18px;padding:18px 16px 14px;box-shadow:0 12px 40px rgba(0,0,0,.3)}
.sbv h3{margin:0 0 4px;font-size:19px}.sbv p{margin:0 0 12px;font-size:14.5px;line-height:1.4}.sbv .sbd{font-weight:700;font-size:15px}
.sbv .sbo{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}
.sbv .sbo button{display:flex;justify-content:space-between;align-items:center;min-height:50px;padding:0 14px;border-radius:12px;border:1.5px solid var(--blk,#001b52);background:var(--blk,#001b52);color:#fff;font-size:16px;font-weight:700}.sbv .sbo .sbt{justify-content:center}.sbv .sbi{background:#fdf0cf;color:#6b4700;border-radius:12px;padding:10px 12px;font-size:14px;font-weight:600;line-height:1.3}
.sbv .sbo button small{font-size:13px;font-weight:600;opacity:.9}
.sbv .sbn{width:100%;min-height:46px;border-radius:12px;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d);font-size:15px;font-weight:600}`;

// Fecha del inventario para las ventanas: del = ' del 21 dic'; dias = cuántos días tiene (0 = de hoy). Sin una fecha que se entienda, no se dice nada.
export async function fechaInv(api) { try { const inv = api.inventario ? await api.inventario() : null; return (inv && inv.fecha) || ''; } catch (e) { return ''; } }
export function edadInv(fecha, hoy = new Date()) {
  const s = String(fecha || '').trim(), a = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/), b = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/), p = a ? [+a[1], +a[2], +a[3]] : b ? [+b[3], +b[2], +b[1]] : null;
  if (!p || p[1] > 12 || p[2] > 31) return { del: '', dias: 0 };
  const d = new Date(p[0], p[1] - 1, p[2]), h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return { del: ` del ${p[2]} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][p[1] - 1]}`, dias: Math.max(0, Math.round((h - d) / 864e5)) };
}
const avisoInv = dias => (dias > 0 ? `<p class="sbi">Inventario de ${dias === 1 ? 'ayer' : `hace ${dias} días`}: la existencia pudo cambiar.</p>` : '');

// Encargado: ninguna otra bodega tiene la talla. Regresa true si de todos modos la solicita.
export function ventanaSinExistencia({ id, talla, q, tienda, folio, fecha }) {
  return new Promise(ok => {
    if (!document.getElementById('sbv-css')) { const s = document.createElement('style'); s.id = 'sbv-css'; s.textContent = CSS; document.head.appendChild(s); }
    const v = document.createElement('div'), t = 'Ninguna otra bodega tiene esta talla', e = edadInv(fecha); v.className = 'sbv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', t);
    v.innerHTML = `<div><h3>${t}</h3><p><span class="sbd">${[`ID ${esc(id)}`, talla ? `Talla ${esc(tallaVer(talla))}` : '', `${q} ${q === 1 ? 'pieza' : 'piezas'}`].filter(Boolean).join(' · ')}</span><br>${esc(tienda || '')}${folio ? ' · Folio ' + esc(folio) : ''}<br>Según el inventario${e.del}, no hay existencia fuera de piso de venta.</p>${avisoInv(e.dias)}
      <div class="sbo"><button type="button" class="sbt" data-k="1">Solicitar de todos modos</button></div><button type="button" class="sbn" data-k="0">Cancelar</button></div>`;
    const fin = x => { v.remove(); removeEventListener('hashchange', no); ok(x); }, no = () => fin(false);
    v.onclick = ev => { if (ev.target === v) return; const b = ev.target.closest('[data-k]'); if (b) fin(b.dataset.k === '1'); };
    addEventListener('hashchange', no); document.body.appendChild(v);
  });
}

// Ventana: regresa el nombre de la bodega elegida, o null si no la solicita.
export function ventanaBodega({ id, talla, q, tienda, folio, bodegas, cancelar, fecha }) {
  return new Promise(ok => {
    if (!document.getElementById('sbv-css')) { const s = document.createElement('style'); s.id = 'sbv-css'; s.textContent = CSS; document.head.appendChild(s); }
    const v = document.createElement('div'); v.className = 'sbv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Hay existencia en bodega');
    const dato = [`ID ${esc(id)}`, talla ? `Talla ${esc(tallaVer(talla))}` : '', `${q} ${q === 1 ? 'pieza' : 'piezas'}`].filter(Boolean).join(' · ');
    v.innerHTML = `<div><h3>Hay existencia en bodega</h3><p><span class="sbd">${dato}</span><br>${esc(tienda || '')}${folio ? ' · Folio ' + esc(folio) : ''}<br>Según el inventario${edadInv(fecha).del}, esta pieza sí está en:</p>${avisoInv(edadInv(fecha).dias)}
      <div class="sbo">${bodegas.map(([n, c]) => `<button type="button" data-b="${esc(n)}"><span>Solicitar a ${esc(n)}</span><small>${c} pz</small></button>`).join('')}</div>
      <button type="button" class="sbn" data-b="">${cancelar ? esc(cancelar) : 'No solicitar, dejar como no encontrado'}</button></div>`;
    const fin = x => { v.remove(); removeEventListener('hashchange', no); ok(x); }, no = () => fin(null);
    v.onclick = e => { if (e.target === v) return; const b = e.target.closest('[data-b]'); if (b) fin(b.dataset.b || null); };
    addEventListener('hashchange', no); document.body.appendChild(v);
    try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
  });
}

// Guarda la solicitud en la pieza y avisa al encargado (ID, talla, bodega, tienda, folio y quién la pide).
// Cuerpo común de los avisos (solicitud y defecto): mismas líneas y mismo orden; app.js las lee para armar la ficha.
export function cuerpoAviso({ id, talla, q, marca, modelo, color, bodega, defecto, tienda, folio, ref, nombre, quien }) {
  const L = [`ID ${id || '—'} · Talla ${tallaVer(talla) || '—'}${q ? ' · ' + q + (Number(q) === 1 ? ' pieza' : ' piezas') : ''}`];
  if (marca) L.push('Marca: ' + marca); if (modelo) L.push('Modelo: ' + modelo); if (color) L.push('Color: ' + color);
  if (bodega) L.push('Bodega: ' + bodega); if (defecto) L.push('Defecto: ' + defecto);
  const t = [tienda, folio ? (ref || 'Folio') + ' ' + folio : ''].filter(Boolean).join(' · '); if (t) L.push(t);
  L.push((quien || 'Solicita') + ': ' + (nombre || '')); return L.join('\n');
}
// Regresa la promesa del servidor: sin señal se queda esperando (ya guardado en el celular) y se rechaza si no se aceptó.
export function solicitar(api, { lid, i, b, q, id, talla, tienda, folio, pn, marca, modelo, color, ref }) {
  return api.extraConAviso(lid, i, 'sol', { b, q, t: Date.now(), pn: pn || '' }, { tipo: 'sol', lid, i, titulo: `Solicitud a ${b}: ID ${id}${talla ? ' talla ' + tallaVer(talla) : ''}`,
    cuerpo: cuerpoAviso({ id, talla, q, marca, modelo, color, bodega: b, tienda, folio, ref, nombre: pn }) });
}

// Qué defecto tiene la pieza: opciones rápidas + texto libre (opcional). Regresa el texto o null si cancela.
export function pedirDefecto() {
  return new Promise(ok => {
    if (!document.getElementById('sbv-css')) { const st = document.createElement('style'); st.id = 'sbv-css'; st.textContent = CSS; document.head.appendChild(st); }
    let sel = ''; const v = document.createElement('div'); v.className = 'sbv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
    v.innerHTML = `<div><h3>¿Qué defecto tiene?</h3><p>Elige uno o escribe (opcional).</p><div class="sbc">${['Roto', 'Manchado', 'Sin par', 'Descosido', 'Despegado', 'Otro'].map(x => `<button type="button" data-d="${x}" aria-pressed="false">${x}</button>`).join('')}</div><textarea rows="2" maxlength="140" placeholder="Detalle (opcional)"></textarea><div class="sbr"><button type="button" data-k="0">Cancelar</button><button type="button" class="si" data-k="1">Reportar</button></div></div>`;
    const fin = x => { v.remove(); removeEventListener('hashchange', no); ok(x); }, no = () => fin(null);
    v.onclick = e => { if (e.target === v) return;
      const d = e.target.closest('[data-d]'); if (d) { sel = sel === d.dataset.d ? '' : d.dataset.d; v.querySelectorAll('[data-d]').forEach(x => x.setAttribute('aria-pressed', x.dataset.d === sel)); return; }
      const k = e.target.closest('[data-k]'); if (k) fin(k.dataset.k === '1' ? [sel, v.querySelector('textarea').value.trim()].filter(Boolean).join(': ').slice(0, 140) : null); };
    addEventListener('hashchange', no); document.body.appendChild(v);
  });
}

// Ventana al tocar Negar: regresa 'nf' (no encontrado), 'ex0' (existencia 0), 'def' (defecto) o null si se cancela.
export function ventanaNegar() {
  return new Promise(ok => {
    if (!document.getElementById('sbv-css')) { const st = document.createElement('style'); st.id = 'sbv-css'; st.textContent = CSS; document.head.appendChild(st); }
    if (!document.getElementById('sbn-css')) { const st = document.createElement('style'); st.id = 'sbn-css'; st.textContent = '.sbv .sbm{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}.sbv .sbm button{display:flex;align-items:center;gap:12px;min-height:52px;padding:0 14px;border-radius:12px;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d);font-size:16px;font-weight:700;text-align:left}.sbv .sbm svg{flex:none;color:var(--N,#c0392b)}'; document.head.appendChild(st); }
    const sv = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const M = [['nf', 'No encontrado', '<circle cx="10" cy="10" r="6.5"/><path d="m20 20-5.2-5.2M7.5 7.5l5 5M12.5 7.5l-5 5"/>'], ['ex0', 'Error de inventario', '<circle cx="12" cy="12" r="9"/><path d="M12 8.2c-1.6 0-2.4 1.5-2.4 3.8s.8 3.8 2.4 3.8 2.4-1.5 2.4-3.8-.8-3.8-2.4-3.8z"/>'], ['def', 'Defecto', '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.4v.1"/>']];
    const v = document.createElement('div'); v.className = 'sbv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Motivo para negar');
    v.innerHTML = `<div><h3>¿Por qué lo niegas?</h3><p>Elige el motivo.</p><div class="sbm">${M.map(([k, t, d]) => `<button type="button" data-m="${k}">${sv(d)}<span>${t}</span></button>`).join('')}</div><button type="button" class="sbn" data-m="">Cancelar</button></div>`;
    const fin = x => { v.remove(); removeEventListener('hashchange', no); ok(x); }, no = () => fin(null);
    v.onclick = e => { if (e.target === v) return fin(null); const b = e.target.closest('[data-m]'); if (b) fin(b.dataset.m || null); };
    addEventListener('hashchange', no); document.body.appendChild(v);
  });
}

// Foto + motivo del defecto (el mismo flujo del Circuito, para usarlo también desde la lista).
export function defectoFoto(api, { lid, i, id, ta, tienda, folio, pn, marca, modelo, color, ref }, toast) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const nota = await pedirDefecto(); if (nota === null) return;
    try {
      toast('Subiendo foto…');
      const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
      c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
      const r = await api.reportarDefecto(lid, i, blob, { pn, nota, titulo: 'Pieza con defecto', cuerpo: cuerpoAviso({ id, talla: ta, marca, modelo, color, defecto: nota, tienda, folio, ref, nombre: pn, quien: 'Reporta' }) });
      toast(r && r.enCola ? 'Sin señal: el defecto quedó guardado y se manda solo' : 'Defecto reportado');
    } catch (e) { toast('No se pudo reportar: ' + e.message); }
  };
  window.tcAbrirCamara ? window.tcAbrirCamara(inp) : inp.click();
}

// ---------- Compartir una solicitud (jefe): imagen con la bodega en grande + mensaje ya escrito ----------
// f = { id, talla, q, prod, b (bodega) }. Sin tienda, folio ni colaborador: a la bodega no le hacen falta
const saludo = h => (h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches');
// 23.0 se comparte como 23 (23.5 y las de letra quedan igual); la 48 y PZA son genéricas: solo va la cantidad de piezas
export const tallaCompartir = t => { const x = String(t ?? '').trim().replace(/^(\d+)[.,]0+$/, '$1'); return x === '48' || /^(pza?s?|piezas?)\.?$/i.test(x) ? '' : x; };
const tallaPzas = (f, sep) => [tallaCompartir(f.talla) ? `Talla ${tallaCompartir(f.talla)}` : '', `${f.q} ${f.q === 1 ? 'pieza' : 'piezas'}`].filter(Boolean).join(sep);
const conBodega = (b, pre) => (!b ? pre : /^bodega\b/i.test(b) ? b : `${pre} ${b}`); // sin repetir «Bodega»
// El mensaje va corto porque los datos están en la imagen; con datos = true los repite (computadora: la imagen se pega aparte)
export function textoSolicitud(f, datos, hora = new Date().getHours()) {
  const a = datos ? ' a ' + conBodega(f.b, 'bodega') : '';
  return `${saludo(hora)}, me apoyan con esta solicitud${a}, por favor.` + (datos ? `\nID ${f.id} · ${tallaPzas(f, ' · ')}` : '');
}
const FT = '"TC Titulo",system-ui,sans-serif', FL = '"TC Texto",Roboto,system-ui,sans-serif';
async function lienzo(W, H) {
  try { await Promise.all([document.fonts.load('800 60px "TC Titulo"'), document.fonts.load('600 40px "TC Texto"'), document.fonts.load('800 40px "TC Texto"')]); } catch (e) {}
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  // Cada texto se encoge hasta caber; si ni así cabe, se corta con puntos
  const txt = (t, X, Y, w, px, col, peso = 700, fam = FL) => { t = String(t || ''); x.fillStyle = col; let n = px; do { x.font = `${peso} ${n}px ${fam}`; } while (x.measureText(t).width > w && (n -= 2) > px * 0.35);
    if (x.measureText(t).width > w) { while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); t += '…'; } x.fillText(t, X, Y); };
  const caja = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
  caja(0, 0, W, H, '#fff');
  const bodega = (b, Y, h, px) => { caja(0, Y, W, h, '#fdf0cf'); x.textBaseline = 'middle'; x.letterSpacing = '3px'; txt(conBodega(b, 'Bodega').toUpperCase(), 48, Y + h * 0.52, W - 96, px, '#8a5a00', 700); x.letterSpacing = '0px'; x.textBaseline = 'alphabetic'; };
  return { txt, caja, bodega, png: () => new Promise((ok, mal) => c.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo hacer la imagen.'))), 'image/png')) };
}
export async function imagenSolicitud(f) {
  const W = 1080, P = 48, { txt, bodega, png } = await lienzo(W, f.prod ? 690 : 610);
  const an = W - 2 * P;
  bodega(f.b, 0, 190, 112);
  txt('ID', P, 280, an, 44, '#55607a', 600);
  txt(f.id, P, 440, an, 180, '#001b52', 800, FT);
  txt(tallaPzas(f, '  ·  '), P, 546, an, 72, '#0b1b3d', 800);
  if (f.prod) txt(f.prod, P, 632, an, 48, '#0b1b3d', 600);
  return png();
}
// Varias solicitudes: agrupadas por bodega. Cada imagen lleva 9 como máximo, porque WhatsApp achica las muy largas y ya no se leerían.
export const porBodega = L => { const G = new Map(); L.forEach(f => { const k = f.b || ''; G.set(k, [...(G.get(k) || []), f]); }); return [...G]; };
// Una imagen por bodega; de más de 9 solicitudes, en varias, para que WhatsApp no la achique.
const hojasDe = L => porBodega(L).flatMap(([, F]) => { const H = []; for (let k = 0; k < F.length; k += 9) H.push(F.slice(k, k + 9)); return H; });
export async function imagenesSolicitudes(L) {
  return Promise.all(hojasDe(L).map(async H => {
    const G = porBodega(H), W = 1080, P = 48, HB = 124, HF = 168, { txt, caja, bodega, png } = await lienzo(W, G.length * HB + H.length * HF);
    let y = 0;
    for (const [b, F] of G) { bodega(b, y, HB, 72); y += HB;
      F.forEach((f, n) => { if (n) caja(P, y, W - 2 * P, 2, '#d5dbe6'); txt(f.id, P, y + 88, 440, 82, '#001b52', 800, FT); txt(tallaPzas(f, '  ·  '), P + 470, y + 84, W - 2 * P - 470, 50, '#0b1b3d', 800); txt(f.prod, P, y + 138, W - 2 * P, 36, '#3c4760', 600); y += HF; }); }
    return png();
  }));
}
export function textoSolicitudes(L, datos, hora = new Date().getHours()) {
  return `${saludo(hora)}, me apoyan con estas solicitudes, por favor.` + (datos ? porBodega(L).map(([b, F]) => `\n\n*${conBodega(b, 'Bodega')}*` + F.map(f => `\nID ${f.id} · ${tallaPzas(f, ' · ')}`).join('')).join('') : '');
}
// forma: 'img' (una imagen por bodega) o 'txt' (solo el mensaje escrito).
// Regresa 'menu' (se eligió a dónde mandarla), 'texto' (computadora: WhatsApp abierto con el mensaje), 'copiada' (computadora: imagen copiada y WhatsApp abierto), 'descargada' o '' si se canceló.
// Ni el celular ni la computadora avisan si el mensaje de verdad se mandó.
export function compartirSolicitudes(L, forma = 'img') {
  if (forma === 'txt') return comparteTexto(L.length === 1 ? textoSolicitud(L[0], true) : textoSolicitudes(L, true));
  if (L.length === 1) return comparte(imagenSolicitud(L[0]).then(x => [x]), `solicitud-${String(L[0].id).replace(/[^\w-]+/g, '') || 'bodega'}`, textoSolicitud(L[0], false), textoSolicitud(L[0], true), 1);
  return comparte(imagenesSolicitudes(L), 'solicitudes-bodega', textoSolicitudes(L, false), textoSolicitudes(L, true), hojasDe(L).length);
}
async function comparteTexto(text) {
  if (window.tcNativa) { if (!window.tcCompartir) throw new Error('Actualiza la app para compartir.'); return (await window.tcCompartir([], text)) ? 'menu' : ''; }
  if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ text }); return 'menu'; } catch (e) { if (e.name === 'AbortError') return ''; throw e; } }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); return 'texto';
}
async function comparte(imgs, base, text, textoPC, n) {
  const nom = k => `${base}${n > 1 ? '-' + (k + 1) : ''}.png`;
  if (window.tcNativa) { if (!window.tcCompartir) throw new Error('Actualiza la app para compartir.'); return (await window.tcCompartir((await imgs).map((b, k) => [b, nom(k)]), text)) ? 'menu' : ''; }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare) {
    const files = (await imgs).map((b, k) => new File([b], nom(k), { type: 'image/png' }));
    if (navigator.canShare({ files, text })) { try { await navigator.share({ files, text }); return 'menu'; } catch (e) { if (e.name === 'AbortError') return ''; throw e; } }
  }
  // Computadora: se copia la imagen (se pega en el chat) y WhatsApp abre con el mensaje escrito. Si son varias se descargan, porque solo se puede copiar una.
  let copiada = false;
  if (n === 1) try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': imgs.then(x => x[0]) })]); copiada = true; } catch (e) {}
  if (!copiada) for (const [k, b] of (await imgs).entries()) await window.tcGuardar(b, nom(k));
  window.open('https://wa.me/?text=' + encodeURIComponent(textoPC), '_blank', 'noopener');
  return copiada ? 'copiada' : 'descargada';
}
