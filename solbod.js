// Solicitud a bodega al marcar "No encontrado" (Recolección Boutique): si el inventario dice que alguna bodega tiene el ID y la talla,
// se le avisa al colaborador en una ventana, elige la bodega y el encargado recibe el aviso con ID, talla y bodega.
// Lo usan la lista de cada tienda (lista.js) y el Circuito (circuito.js), para que hagan exactamente lo mismo.
import { existenciaDe, esc, tallaVer } from './comun.js';

const ft = v => (/^\d+(\.\d+)?$/.test(String(v).trim()) ? String(parseFloat(v)) : String(v).trim().toUpperCase());

// Bodegas (sin piso de venta) con existencia de esa talla, según el inventario: [[nombre, piezas]]
// `tallas`: la talla del sistema y la de la columna de la lista; se prueba cada una hasta que el inventario la reconozca.
export async function bodegasCon(api, id, ...tallas) {
  try {
    const inv = api.inventario ? await api.inventario() : null; if (!inv) return [];
    const x = existenciaDe(inv.txt, id), C = tallas.map(t => String(t ?? '').trim()), probar = [...new Set(C.filter(Boolean))];
    for (const t of (probar.length ? probar : [''])) {
      const r = x.B.slice(1).map(o => { const y = o.tallas.find(([tt]) => ft(tt) === ft(t)); return [o.nombre, y ? y[1] : (!t && o.tallas.length === 1 ? o.tallas[0][1] : 0)]; }).filter(([, q]) => q > 0);
      if (r.length) return r;
    }
    return [];
  } catch (e) { return []; }
}

const CSS = `.sbv .sbc{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.sbv .sbc button{min-height:40px;padding:0 14px;border-radius:20px;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d);font-size:15px;font-weight:600}.sbv .sbc button[aria-pressed=true]{background:var(--blk,#001b52);border-color:var(--blk,#001b52);color:#fff}.sbv textarea{width:100%;box-sizing:border-box;border-radius:10px;border:1.5px solid var(--bd2,#c9d2e3);padding:8px;font:inherit;margin:0 0 10px}.sbv .sbr{display:flex;gap:8px}.sbv .sbr button{flex:1;min-height:46px;border-radius:12px;font-size:15px;font-weight:700;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d)}.sbv .sbr button.si{background:var(--blk,#001b52);border-color:var(--blk,#001b52);color:#fff}
.sbv{position:fixed;inset:0;z-index:9000;background:rgba(0,10,40,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px}
.sbv>div{width:100%;max-width:460px;background:var(--card,#fff);color:var(--tx,#0b1b3d);border-radius:18px;padding:18px 16px 14px;box-shadow:0 12px 40px rgba(0,0,0,.3)}
.sbv h3{margin:0 0 4px;font-size:19px}.sbv p{margin:0 0 12px;font-size:14.5px;line-height:1.4}.sbv .sbd{font-weight:700;font-size:15px}
.sbv .sbo{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}
.sbv .sbo button{display:flex;justify-content:space-between;align-items:center;min-height:50px;padding:0 14px;border-radius:12px;border:1.5px solid var(--blk,#001b52);background:var(--blk,#001b52);color:#fff;font-size:16px;font-weight:700}
.sbv .sbo button small{font-size:13px;font-weight:600;opacity:.9}
.sbv .sbn{width:100%;min-height:46px;border-radius:12px;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d);font-size:15px;font-weight:600}`;

// Ventana: regresa el nombre de la bodega elegida, o null si no la solicita.
export function ventanaBodega({ id, talla, q, tienda, folio, bodegas, cancelar }) {
  return new Promise(ok => {
    if (!document.getElementById('sbv-css')) { const s = document.createElement('style'); s.id = 'sbv-css'; s.textContent = CSS; document.head.appendChild(s); }
    const v = document.createElement('div'); v.className = 'sbv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Hay existencia en bodega');
    const dato = [`ID ${esc(id)}`, talla ? `Talla ${esc(tallaVer(talla))}` : '', `${q} ${q === 1 ? 'pieza' : 'piezas'}`].filter(Boolean).join(' · ');
    v.innerHTML = `<div><h3>Hay existencia en bodega</h3><p><span class="sbd">${dato}</span><br>${esc(tienda || '')}${folio ? ' · Folio ' + esc(folio) : ''}<br>Según el inventario, esta pieza sí está en:</p>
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
export async function solicitar(api, { lid, i, b, q, id, talla, tienda, folio, pn, marca, modelo, color, ref }) {
  await api.extraMarca(lid, i, 'sol', { b, q, t: Date.now(), pn: pn || '' });
  await api.avisoJefes({ tipo: 'sol', lid, i, titulo: `Solicitud a ${b}: ID ${id}${talla ? ' talla ' + tallaVer(talla) : ''}`,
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
// f = { id, talla, q, prod, b (bodega), tienda, folio ('Folio 123'), quien }
const saludo = h => (h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches');
export function textoSolicitud(f, hora = new Date().getHours()) {
  const a = !f.b ? 'a bodega' : /^bodega\b/i.test(f.b) ? 'a ' + f.b : 'a bodega ' + f.b;
  const tienda = String(f.tienda || '').toLowerCase().replace(/(^|[\s.(-])(\p{L})/gu, (_, x, y) => x + y.toUpperCase());
  return `${saludo(hora)}, me apoyan con esta solicitud ${a}, por favor.\n${[`ID ${f.id}`, f.talla ? `Talla ${f.talla}` : '', `${f.q} ${f.q === 1 ? 'pieza' : 'piezas'}`].filter(Boolean).join(' · ')}\n${[tienda, f.folio].filter(Boolean).join(' · ')}`.trim();
}
export async function imagenSolicitud(f) {
  const FT = '"TC Titulo",system-ui,sans-serif', FL = '"TC Texto",Roboto,system-ui,sans-serif', W = 1080, H = 750, P = 48;
  try { await Promise.all([document.fonts.load('800 60px "TC Titulo"'), document.fonts.load('600 40px "TC Texto"'), document.fonts.load('800 40px "TC Texto"')]); } catch (e) {}
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const caja = (X, Y, w, h, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); };
  // Cada texto se encoge hasta caber; si ni así cabe, se corta con puntos
  const txt = (t, X, Y, w, px, col, peso = 700, fam = FL) => { t = String(t || ''); x.fillStyle = col; let n = px; do { x.font = `${peso} ${n}px ${fam}`; } while (x.measureText(t).width > w && (n -= 2) > px * 0.55);
    if (x.measureText(t).width > w) { while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); t += '…'; } x.fillText(t, X, Y); };
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fdf0cf'; x.fillRect(0, 0, W, 250);
  txt('SOLICITUD A BODEGA', P, 84, W - 2 * P, 36, '#7a5200', 800);
  txt(String(f.b || 'Sin bodega asignada').toUpperCase(), P, 192, W - 2 * P, 100, '#0b1b3d', 800, FT);
  const dato = (X, w, l, v, osc) => { caja(X, 290, w, 170, 24, osc ? '#001b52' : '#e8eaf0'); txt(l, X + 28, 344, w - 56, 32, osc ? '#c9d4ee' : '#55607a', 600); txt(v, X + 28, 424, w - 56, 66, osc ? '#fff' : '#0b1b3d', 800, FT); };
  const an = W - 2 * P, G = 20;
  if (f.talla) { dato(P, 480, 'ID', f.id, true); dato(P + 480 + G, 262, 'Talla', f.talla); dato(P + 742 + 2 * G, an - 742 - 2 * G, 'Pzas', f.q); }
  else { dato(P, 700, 'ID', f.id, true); dato(P + 700 + G, an - 700 - G, 'Pzas', f.q); }
  let y = 546; if (f.prod) { txt(f.prod, P, y, an, 44, '#0b1b3d', 600); y += 88; }
  txt([f.tienda, f.folio].filter(Boolean).join(' · '), P, y, an, 52, '#0b1b3d', 800); y += 72;
  if (f.quien) txt('Pide: ' + f.quien, P, y, an, 38, '#55607a', 600);
  return new Promise((ok, mal) => c.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo hacer la imagen.'))), 'image/png'));
}
// Regresa 'menu' (se abrió el menú de compartir), 'copiada' (computadora: imagen copiada y WhatsApp abierto), 'descargada' o '' si se canceló.
export async function compartirSolicitud(f) {
  const text = textoSolicitud(f), nombre = `solicitud-${String(f.id).replace(/[^\w-]+/g, '') || 'bodega'}.png`, img = imagenSolicitud(f);
  if (window.tcNativa) { if (!window.tcCompartir) throw new Error('Actualiza la app para compartir.'); return (await window.tcCompartir(await img, nombre, text)) ? 'menu' : ''; }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare) {
    const file = new File([await img], nombre, { type: 'image/png' });
    if (navigator.canShare({ files: [file], text })) { try { await navigator.share({ files: [file], text }); return 'menu'; } catch (e) { if (e.name === 'AbortError') return ''; throw e; } }
  }
  // Computadora: se copia la imagen (se pega en el chat) y WhatsApp abre con el mensaje escrito
  let copiada = false;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': img })]); copiada = true; } catch (e) { await window.tcGuardar(await img, nombre); }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  return copiada ? 'copiada' : 'descargada';
}
