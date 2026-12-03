// Abre una lista en la app: carga los datos, muestra la lista (misma pantalla que las listas HTML) y guarda las
// marcas en la nube en cuanto se tocan. Sin señal se guardan en el teléfono y se suben solas al volver.
import { api, DEMO } from './api.js';
import { escanear, ICONO_ESCANER } from './escaner.js';
import { resumen, canon, limpio, esc, ms, tiempoDe, existenciaDe } from './comun.js';

const $ = id => document.getElementById(id);
const lid = new URLSearchParams(location.search).get('id');
const inicio = './index.html' + (DEMO ? '?demo=1' : '');
$('aback').href = inicio;

let ME = null, D = null, SY = null, last = {}, listo = false, pend = 0, soloVer = false, estado0 = '', EVM = {}, SOLM = {}, DEFM = {}, META = null;
const st = document.createElement('style');
st.textContent = `.escfab{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:40;display:flex;align-items:center;gap:8px;min-height:54px;padding:0 20px 0 16px;border:0;border-radius:18px;background:var(--blk);color:#fff;font:700 16px var(--txt,system-ui);box-shadow:0 8px 22px rgba(1,27,81,.35)}
.escfab:active{transform:scale(.97)}
.escfab.mini{width:58px;height:58px;min-height:0;padding:0;justify-content:center;border-radius:50%}.escfab.mini span{display:none}
body.ro .bt button,body.ro .dact .big,body.ro .dact .pm button,body.ro td.bx button,body.ro #rs{pointer-events:none;opacity:.45}
.share .term{grid-column:1/-1;min-height:58px;font-size:17px;font-weight:700;background:var(--S);border-color:var(--S);color:#fff}
.share .term:disabled{background:var(--hd);border-color:var(--bd);color:var(--mu);font-weight:600;font-size:15px}
.share .term.ok2{background:var(--blk);border-color:var(--blk)}

.finc .fin1{display:block;width:100%;margin-top:14px;min-height:52px;border-radius:12px;border:0;background:var(--S);color:#fff;font-weight:700;font-size:17px}
.finc .fin2{background:transparent!important;color:var(--ac)!important;border:0!important;box-shadow:none!important;text-decoration:underline;margin-top:6px}
.evid{background:var(--card);border:1.5px solid var(--B);border-radius:14px;overflow:hidden}
.evh{display:flex;align-items:center;gap:8px;padding:9px 12px;background:var(--Bt)}
.evh b{flex:1;font-size:14.5px}.evh small{color:var(--mu);font-size:12px;font-weight:500;display:block}
.evh button,.evb button{border:1.5px solid var(--bd);background:var(--card);color:var(--tx);border-radius:9px;padding:6px 10px;font-weight:700;font-size:13px}
.evi{display:block;width:100%;max-height:60vh;object-fit:contain;background:#000}
.evb{display:flex;gap:8px;padding:8px 12px;flex-wrap:wrap}
.evv{padding:14px 12px;color:var(--mu);font-size:14px}
.evt{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;border-radius:12px;border:1.5px dashed var(--B);background:var(--Bt);color:var(--tx);font-weight:700;font-size:15.5px}
.exb{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:700;font-size:15.5px}
.exv{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}
.exc{width:min(560px,100%);max-height:88vh;overflow:auto;background:var(--card);color:var(--tx);border-radius:20px 20px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.35)}
@media(min-width:700px){.exv{align-items:center}.exc{border-radius:20px}}
.exc h3{margin:0;font-size:21px}.exc .exsub{color:var(--mu);font-size:13.5px;margin:3px 0 12px}
.exr{border:1px solid var(--bd);border-radius:12px;padding:10px 12px;margin-bottom:8px}
.exr.cero{opacity:.55}
.exr .exh{display:flex;align-items:center;gap:8px}.exr .exh b{flex:1;font-size:16px}.exr .exh span{font-weight:800;font-size:18px}
.exr .ext{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.exr .ext i{font-style:normal;font-size:13px;padding:3px 8px;border-radius:8px;background:var(--hd);border:1px solid var(--bd)}
.exr .ext i b{margin-left:4px}
.exc .exx{width:100%;min-height:48px;margin-top:6px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:700;font-size:16px}
.recb{display:flex;flex-direction:column;gap:8px}
.rsol,.rsel,.rdef{border-radius:14px;padding:10px 12px;border:1.5px solid var(--B);background:var(--Bt)}
.rdef{border-color:var(--N);background:var(--Nt)}
.rsol b,.rsel b,.rdef b{font-size:15px}.rsol small,.rsel small,.rdef small{display:block;color:var(--mu);font-size:13px;margin-top:2px}
.rsol button,.rdef button{margin-top:8px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);border-radius:9px;padding:6px 10px;font-weight:700;font-size:13px}
.rdef img{display:block;width:100%;max-height:45vh;object-fit:contain;margin-top:8px;border-radius:10px;background:#000}
.rchips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.rchips button{min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid var(--Bk);background:var(--card);color:var(--tx);font-weight:700;font-size:14.5px}
.rchips button b{margin-left:4px;color:var(--Bk)}.rchips button.z{border-color:var(--bd);color:var(--mu);font-weight:600}
body.rec .bt button{white-space:normal;line-height:1.1;font-size:14px}body.rec .bt button span{white-space:normal}
.rdb{display:flex;align-items:center;justify-content:center;width:100%;min-height:46px;border-radius:12px;border:1.5px dashed var(--N);background:var(--card);color:var(--N);font-weight:700;font-size:15px}
.ronote{max-width:1400px;margin:8px auto 0;padding:10px 14px;border-radius:10px;background:var(--hd);border:1px solid var(--bd);font-size:14px;font-weight:600;color:var(--tx)}`;
document.head.appendChild(st);
const fecha = t => { const d = new Date(t && t.toMillis ? t.toMillis() : t); return isNaN(d) ? '' : d.toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
// Botón Terminar devolución (colaborador, lista activa): solo se puede cuando ya no faltan piezas.
let term = null, confirmar = false;
function botonTerminar() {
  if (!term || !D) return;
  const r = resumen(D, last);
  if (r.pend > 0) { confirmar = false; term.disabled = true; term.classList.remove('ok2'); term.textContent = `Faltan ${r.pend} ${r.pend === 1 ? 'pieza' : 'piezas'} por marcar para terminar`; }
  else { term.disabled = false; term.textContent = confirmar ? 'Toca otra vez para confirmar' : 'Terminar devolución'; term.classList.toggle('ok2', confirmar); }
}
const clon = o => JSON.parse(JSON.stringify(o || {}));

function falla(m) {
  $('carga').hidden = false;
  $('carga').innerHTML = `<b style="color:var(--tx);font-size:18px">No se pudo abrir la lista</b><span>${esc(m)}</span><a href="${inicio}">Regresar</a>`;
}
const TXT = { ok: 'Guardado ✓', sync: 'Guardando…', off: 'Sin señal · guardado en el celular', err: 'No se guardó' };
function estado(s, det) {
  const e = $('sync'); if (!e) return;
  if (s === 'sync' && navigator.onLine === false) s = 'off';
  e.dataset.s = s; e.textContent = TXT[s]; e.title = det || '';
}
function aviso(m) { const a = $('aviso'); a.textContent = m; a.hidden = !m; }

// Tiempo de trabajo (solo lo ve el encargado): t0 = primera pieza marcada, t1 = última, act = tiempo activo
// (suma de los ratos entre marcas de 10 min o menos; las pausas más largas no cuentan).
const PAUSA = 10 * 60000;
let TM = null;
function tic() {
  if (!ME || ME.jefe) return undefined;   // las correcciones del encargado no cuentan
  const now = Date.now();
  if (!TM || !TM.t0) TM = { t0: now, t1: now, act: 0 };
  else { const g = now - (TM.t1 || now); if (g > 0 && g <= PAUSA) TM.act += g; TM.t1 = Math.max(now, TM.t1 || 0); }
  return { ...TM };
}
// Guarda solo los renglones que cambiaron, más el resumen de avance para el tablero.
function guardar(S) {
  const now = limpio(S), cambios = {};
  for (const k of new Set([...Object.keys(now), ...Object.keys(last)])) if (canon(now[k] || {}) !== canon(last[k] || {})) cambios[k] = now[k] || {};
  if (!Object.keys(cambios).length) return;
  last = now; pend++;
  try { if (navigator.vibrate && (!window.tcVibrar || window.tcVibrar())) navigator.vibrate(18); } catch (e) {}   // se siente que quedó marcada
  botonTerminar();
  estado('sync');
  const rs = resumen(D, now);
  if (ME && !ME.jefe && api.actividad) api.actividad(lid, document.title.replace(/ · .*$/, ''), ME.nombre, rs.pend);
  api.marcar(lid, cambios, rs, tic()).catch(e => { estado('err', e.message); aviso('No se guardó la última marca: ' + e.message); });
  api.sincronizado().then(() => { if (--pend <= 0) { pend = 0; estado(navigator.onLine === false ? 'off' : 'ok'); } });
}

addEventListener('offline', () => estado('off'));
addEventListener('online', () => { estado(pend ? 'sync' : 'ok'); if (pend) api.sincronizado().then(() => { pend = 0; estado('ok'); }); });

// ---------- Foto de evidencia de Bodega ----------
const DIAS_EV = 3;
const evDe = i => EVM[i] || EVM[String(i)] || (D && D.ev && (D.ev[i] || D.ev[String(i)])) || null;
const evMin = () => { try { return localStorage.getItem('tc:evmin') === '1'; } catch (e) { return false; } };
let subiendoEv = -1, errEv = '';
function pintaEv() {
  const box = $('blocks'); if (!box || !D || $('v2').hidden || D.modo === 'rec') return;
  const h = location.hash.slice(1), i = /^\d+$/.test(h) ? +h : -1; if (i < 0) return;
  const old = box.querySelector('.evid,.evt'); if (old) old.remove();
  const ev = evDe(i), enBodega = Number((last[i] || last[String(i)] || {}).B) > 0, puede = !soloVer && !(D.ev && D.ev[i]);
  let el = null;
  if (ev && ev.id) {
    el = document.createElement('section'); el.className = 'evid';
    const min = evMin(), hace = ev.t ? Math.max(0, Math.round((Date.now() - ev.t) / 3600000)) : null;
    el.innerHTML = `<div class="evh">📷<b>Foto de evidencia<small>${esc(ev.pn || '')}${hace !== null ? ` · hace ${hace < 1 ? 'menos de 1 h' : hace + ' h'}` : ''} · se borra a los ${DIAS_EV} días</small></b><button type="button" data-ev="min">${min ? 'Mostrar' : 'Minimizar'}</button></div>` +
      (min ? '' : `<img class="evi" alt="Foto de evidencia" src="${esc(api.urlFoto(ev.id))}">`) +
      (puede && !min ? `<div class="evb"><button type="button" data-ev="tomar">Cambiar foto</button><button type="button" data-ev="quitar">Quitar</button></div>` : '');
    const im = el.querySelector('img'); if (im) im.onerror = () => { im.outerHTML = `<div class="evv">La foto de evidencia ya venció (se borran a los ${DIAS_EV} días).</div>`; };
  } else if (enBodega && puede) {
    el = document.createElement('button'); el.type = 'button'; el.className = 'evt'; el.dataset.ev = 'tomar';
    el.textContent = subiendoEv === i ? 'Subiendo foto…' : '📷 Tomar foto de evidencia (opcional)';
    el.disabled = subiendoEv === i;
  }
  if (errEv && el) { const p = document.createElement('div'); p.className = 'evv'; p.style.color = 'var(--N)'; p.textContent = errEv; el.appendChild(p); }
  if (!el) return;
  const hero = box.querySelector('.hero'); if (hero) hero.after(el); else box.prepend(el);
  el.onclick = async e => {
    const b = e.target.closest('[data-ev]'); if (!b) return;
    if (b.dataset.ev === 'min') { try { localStorage.setItem('tc:evmin', evMin() ? '' : '1'); } catch (x) {} pintaEv(); return; }
    if (b.dataset.ev === 'quitar') { try { await api.evidencia(lid, i, null); } catch (x) { aviso(x.message); } return; }
    if (b.dataset.ev === 'tomar') tomarEv(i);
  };
}

// ---------- Recolección Boutique: solicitar en bodega y reportar defecto ----------
const REC = () => D && D.modo === 'rec';
const colIx = n => (D.c || []).findIndex(c => String(c).trim().toLowerCase() === n);
const celda = (i, n) => { const k = colIx(n); return k >= 0 ? String((D.r[i] || [])[k] ?? '').trim() : ''; };
const datoPieza = i => { const id = celda(i, 'id'), q = celda(i, 'piezas');
  return { id, txt: `${D.tienda || celda(i, 'tienda')} · Folio ${celda(i, 'pedido')}\nID ${id} · ${[celda(i, 'marca'), celda(i, 'modelo'), celda(i, 'color')].filter(Boolean).join(' · ')}${celda(i, 'subcategoria') ? ' · ' + celda(i, 'subcategoria') : ''}\nTalla ${celda(i, 'talla')} · ${q} ${q === '1' ? 'pieza' : 'piezas'}` }; };
const hora = t => t ? new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : '';
let recOcup = -1, recErr = '';
async function bodegasCon(i) {   // bodegas (no piso) con existencia de esa talla, según el inventario
  try { const inv = await api.inventario(); if (!inv) return []; const x = existenciaDe(inv.txt, celda(i, 'id')), t = String((D.ta || [])[i] ?? '').trim();
    const ft = v => /^\d+(\.\d+)?$/.test(String(v).trim()) ? String(parseFloat(v)) : String(v).trim();
    return x.B.slice(1).map(o => { const y = o.tallas.find(([tt]) => ft(tt) === ft(t)); return [o.nombre, y ? y[1] : (!t && o.tallas.length === 1 ? o.tallas[0][1] : 0)]; }); } catch (e) { return []; }
}
async function pintaRec() {
  const box = $('blocks'); if (!box || !D || !REC() || $('v2').hidden) return;
  const h = location.hash.slice(1), i = /^\d+$/.test(h) ? +h : -1; if (i < 0) return;
  const el = document.createElement('section'); el.className = 'recb';
  const sol = SOLM[i] || SOLM[String(i)], def = DEFM[i] || DEFM[String(i)], enB = Number((last[i] || last[String(i)] || {}).B) > 0;
  let html = '';
  if (sol) html += `<div class="rsol">📦 <b>Solicitado a ${esc(sol.b)}</b><small>${esc(sol.q || '')} pz · ${esc(sol.pn || '')} · ${hora(sol.t)} — Cuando lo confirmen en persona o lo entregue el área, márcalo como Surtido.</small>${soloVer ? '' : '<button type="button" data-r="cambiar">Cambiar</button>'}</div>`;
  else if (enB && !soloVer) {
    const B = await bodegasCon(i), con = B.filter(([, q]) => q > 0), resto = B.filter(([, q]) => !q);
    html += `<div class="rsel"><b>📦 ¿A qué bodega lo solicitas?</b>${con.length ? '' : '<small>Según el inventario ninguna bodega tiene esta talla; puedes solicitarlo igual.</small>'}
      <div class="rchips">${con.map(([n, q]) => `<button type="button" data-b="${esc(n)}">${esc(n)} <b>${q} pz</b></button>`).join('')}${resto.map(([n]) => `<button type="button" data-b="${esc(n)}" class="z">${esc(n)}</button>`).join('')}</div></div>`;
  }
  if (def) html += `<div class="rdef">⚠ <b>Defecto reportado</b><small>${esc(def.pn || '')} · ${hora(def.t)}${def.nota ? ' · ' + esc(def.nota) : ''}</small>${def.id ? `<img src="${esc(api.urlFoto(def.id))}" alt="Foto del defecto">` : ''}${soloVer ? '' : '<button type="button" data-r="qdef">Quitar</button>'}</div>`;
  else if (!soloVer) html += `<button type="button" class="rdb" data-r="def"${recOcup === i ? ' disabled' : ''}>${recOcup === i ? 'Subiendo foto…' : '⚠ Reportar defecto (con foto)'}</button>`;
  if (recErr) html += `<div class="evv" style="color:var(--N)">${esc(recErr)}</div>`;
  box.querySelectorAll('.recb').forEach(x => x.remove());
  if (!html) return;
  el.innerHTML = html;
  const hero = box.querySelector('.hero'); if (hero) hero.after(el); else box.prepend(el);
  el.onclick = async e => {
    const b = e.target.closest('[data-b],[data-r]'); if (!b) return; recErr = '';
    const dp = datoPieza(i);
    if (b.dataset.b) {
      const q = Number((last[i] || last[String(i)] || {}).B) || 1; b.disabled = true;
      try { await api.extraMarca(lid, i, 'sol', { b: b.dataset.b, q, t: Date.now(), pn: ME ? ME.nombre : '' });
        await api.avisoJefes({ tipo: 'sol', lid, i, titulo: `🏬 Solicitud a ${b.dataset.b}`, cuerpo: `${dp.txt}\nSolicita: ${q} pz · ${ME ? ME.nombre : ''}` }); }
      catch (x) { recErr = x.message; pintaRec(); }
      return;
    }
    if (b.dataset.r === 'cambiar') { try { await api.extraMarca(lid, i, 'sol', null); } catch (x) { recErr = x.message; pintaRec(); } return; }
    if (b.dataset.r === 'qdef') { try { await api.extraMarca(lid, i, 'def', null); } catch (x) { recErr = x.message; pintaRec(); } return; }
    if (b.dataset.r === 'def') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        const nota = (prompt('¿Qué defecto tiene? (opcional)') || '').trim().slice(0, 140);
        recOcup = i; pintaRec();
        try {
          const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
          c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
          const r = await api.subirFoto(await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)), { dias: 30 });
          await api.extraMarca(lid, i, 'def', { id: r.id, t: Date.now(), pn: ME ? ME.nombre : '', nota });
          await api.avisoJefes({ tipo: 'def', lid, i, foto: r.id, titulo: '⚠ Pieza con defecto', cuerpo: `${dp.txt}${nota ? '\nDefecto: ' + nota : ''}\nReporta: ${ME ? ME.nombre : ''}` });
        } catch (x) { recErr = 'No se pudo reportar: ' + x.message; }
        recOcup = -1; pintaRec();
      };
      inp.click();
    }
  };
}
// ---------- Existencia en bodegas (del inventario que sube el jefe) ----------
let INVP = null;
function pintaExi() {
  const box = $('blocks'); if (!box || !D || $('v2').hidden) return;
  const h = location.hash.slice(1), i = /^\d+$/.test(h) ? +h : -1; if (i < 0 || box.querySelector('.exb')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'exb'; b.textContent = '🏬 Existencia en bodegas';
  b.onclick = () => verExi(String((D.r[i] || [])[0] ?? '').trim());
  const ref = box.querySelector('.evid,.evt') || box.querySelector('.hero'); if (ref) ref.after(b); else box.prepend(b);
}
async function verExi(id) {
  const v = document.createElement('div'); v.className = 'exv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Existencia en bodegas');
  v.innerHTML = `<div class="exc"><h3>Existencia en bodegas</h3><p class="exsub">ID ${esc(id)} · cargando…</p><div class="exl"></div><button type="button" class="exx">Cerrar</button></div>`;
  const cerrar = () => { v.remove(); removeEventListener('hashchange', cerrar); };
  v.onclick = e => { if (e.target === v || e.target.closest('.exx')) cerrar(); };
  addEventListener('hashchange', cerrar); document.body.appendChild(v);
  try {
    if (!INVP) INVP = api.inventario();
    const inv = await INVP; if (!v.isConnected) return;
    if (!inv) { v.querySelector('.exsub').textContent = `ID ${id}`; v.querySelector('.exl').innerHTML = '<p>Todavía no se carga el inventario. Pídele a tu jefe que lo suba en "Asignar devolución".</p>'; return; }
    const x = existenciaDe(inv.txt, id), tot = x.B.reduce((a, o) => a + o.total, 0);
    v.querySelector('.exsub').textContent = `ID ${id} · inventario del ${inv.fecha || '—'} · ${tot} ${tot === 1 ? 'pieza' : 'piezas'} en total`;
    v.querySelector('.exl').innerHTML = x.B.map(o => `<div class="exr${o.total ? '' : ' cero'}"><div class="exh"><b>${esc(o.nombre)}</b><span>${o.total ? o.total + ' pz' : '—'}</span></div>${o.tallas.length ? `<div class="ext">${o.tallas.map(([t, q]) => `<i>${esc(t)}<b>×${q}</b></i>`).join('')}</div>` : ''}</div>`).join('')
      + (x.hay ? '' : '<p style="color:var(--mu);font-size:14px">Este ID no tiene existencia en esas bodegas según el inventario.</p>');
  } catch (e) { INVP = null; if (v.isConnected) { v.querySelector('.exsub').textContent = `ID ${id}`; v.querySelector('.exl').innerHTML = `<p>No se pudo leer el inventario: ${esc(e.message)}</p>`; } }
}
// Abre la cámara (la foto no se guarda en la galería del celular), la achica y la sube; dura 3 días.
function tomarEv(i) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (navigator.onLine === false) { errEv = 'Sin internet: conéctate para subir la foto.'; pintaEv(); return; }
    subiendoEv = i; errEv = ''; pintaEv();
    try {
      const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height));
      const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
      c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
      const r = await api.subirFoto(blob, { dias: DIAS_EV });
      await api.evidencia(lid, i, { id: r.id, t: Date.now(), pn: ME ? ME.nombre : '' });
    } catch (e) { errEv = 'No se pudo subir la foto: ' + e.message; }
    subiendoEv = -1; pintaEv();
  };
  inp.click();
}

api.onAuth(async me => {
  if (!me) { location.replace('./index.html?next=' + encodeURIComponent('lista.html?id=' + (lid || '')) + (DEMO ? '&demo=1' : '')); return; }
  if (ME) return;
  ME = me;
  document.body.classList.toggle('jefe', !!me.jefe);
  $('abl').textContent = me.jefe ? 'Gestión' : 'Mis listas';
  if (!lid) { falla('Falta el número de la lista.'); return; }
  // Marcas y datos se piden al mismo tiempo; la lista se muestra cuando llegan los dos.
  let M0 = null, avisar = null, T0 = [];
  const primeras = new Promise(r => { avisar = r; });
  let meta = null;
  api.watchMarcas(lid, (M, info) => {
    const M2 = limpio(M);
    if (info && info.ev && canon(info.ev) !== canon(EVM)) { EVM = info.ev; if (listo) pintaEv(); }
    if (info && (canon(info.sol || {}) !== canon(SOLM) || canon(info.def || {}) !== canon(DEFM))) { SOLM = info.sol || {}; DEFM = info.def || {}; if (listo) pintaRec(); }
    if (!listo) { M0 = M2; T0 = (info && info.tiempos) || []; avisar(); return; }
    // cambios que vienen de otro teléfono o del tablero
    if (canon(M2) !== canon(last)) { last = M2; if (SY.remoto) SY.remoto(clon(M2)); botonTerminar(); }
  }, err => { if (!listo) falla(err); else aviso(err); });
  try {
    const r = await api.cargarLista(lid);
    D = r.D; meta = r.meta;
    $('d').textContent = JSON.stringify(D);
    $('aw').textContent = me.jefe ? `Asignada a ${meta.asignadoNombre || '—'}` : '';
    document.title = (meta.mov || meta.titulo || 'Lista') + ' · Tiendas Comunidad'; META = meta;
  } catch (e) { falla(e.message); return; }
  await primeras;
  listo = true; last = M0;
  estado0 = meta.estado || 'activa';
  // listas empezadas antes de medir el tiempo: se calcula con la hora de las marcas que ya tienen
  TM = meta.t0 ? { t0: ms(meta.t0), t1: ms(meta.t1) || ms(meta.t0), act: meta.act || 0 } : tiempoDe(T0);
  soloVer = estado0 !== 'activa';
  SY = { S: clon(M0), save: soloVer ? () => {} : guardar, remoto: null };
  if (soloVer) {
    document.body.classList.add('ro');
    const n = document.createElement('div'); n.className = 'ronote';
    n.textContent = 'Lista finalizada' + (meta.terminadaPor ? ` por ${meta.terminadaPor}` : '') +
      (meta.terminada ? ` el ${fecha(meta.terminada)}` : '') + ' · Solo para consulta: ya no se pueden cambiar las marcas.';
    document.querySelector('.ctl').after(n);
  } else if (!me.jefe) {
    $('cp').hidden = true;
    term = document.createElement('button'); term.type = 'button'; term.className = 'term'; term.id = 'term';
    document.querySelector('.share').prepend(term);
    const terminarYa = async () => {
      const r = resumen(D, last); if (r.pend > 0) return;
      term.disabled = true; term.textContent = 'Terminando…'; estado0 = 'finalizada';
      try { await api.terminarLista(lid, r, meta.tipo); if (api.finPush) api.finPush(lid); location.replace(inicio + '#finalizadas'); }
      catch (e) { estado0 = 'activa'; confirmar = false; botonTerminar(); aviso('No se pudo terminar: ' + e.message); }
    };
    term.onclick = () => {
      if (resumen(D, last).pend > 0) return;
      if (!confirmar) { confirmar = true; botonTerminar(); setTimeout(() => { confirmar = false; botonTerminar(); }, 5000); return; }
      terminarYa();
    };
    // La ventana "¡Lista completa!" de la lista ofrece terminar ahí mismo.
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
      if (!n.classList || !n.classList.contains('fin') || soloVer) return;
      const b = n.querySelector('button'); if (!b) return;
      b.textContent = 'Revisar antes de terminar'; b.classList.add('fin2');
      const t = document.createElement('button'); t.type = 'button'; t.className = 'fin1'; t.textContent = 'Terminar devolución';
      b.before(t); t.onclick = () => terminarYa(); setTimeout(() => t.focus(), 50);
    }))).observe(document.body, { childList: true });
  }
  document.body.classList.toggle('rec', D.modo === 'rec');
  window.__IMGS = {};
  try { window.__runLista(SY); } catch (e) { falla('Error al mostrar la lista: ' + e.message); return; }
  // Foto de evidencia (opcional) al marcar Bodega: se ve dentro del ID y pasa a la lista consolidada de bodegas.
  const esEv = n => n.nodeType === 1 && (n.classList.contains('evid') || n.classList.contains('evt') || n.classList.contains('exb') || n.classList.contains('recb'));
  new MutationObserver(ms => { if (ms.every(m => [...m.addedNodes, ...m.removedNodes].every(esEv))) return; pintaEv(); pintaExi(); pintaRec(); }).observe($('blocks'), { childList: true });
  addEventListener('hashchange', () => setTimeout(() => { pintaEv(); pintaExi(); pintaRec(); }, 0));
  pintaExi(); pintaRec();
  // Botón de escanear: lee el código de barras y busca esa pieza en la lista.
  const buscarEn = txt => { const q = $('q'); if (!q) return; q.value = txt; q.dispatchEvent(new Event('input')); window.scrollTo({ top: Math.max(0, q.getBoundingClientRect().top + scrollY - 70), behavior: 'smooth' }); };
  const ids = (D.r || []).map(r => String(r[0] ?? '').trim());
  const fab = document.createElement('button'); fab.type = 'button'; fab.className = 'escfab'; fab.innerHTML = ICONO_ESCANER + '<span>Escanear</span>'; fab.setAttribute('aria-label', 'Escanear código de barras');
  document.body.appendChild(fab);
  // En la pantalla de una pieza, el botón sube arriba de Bodega / Ubicado / No ubicado para no taparlos.
  const posFab = () => { const b = [...document.querySelectorAll('.dact')].find(x => !x.closest('[hidden]') && x.getClientRects().length); const h = b ? b.getBoundingClientRect().height : 0;
    fab.classList.toggle('mini', !!b); fab.style.bottom = b ? `${Math.round(h + 12)}px` : ''; };
  addEventListener('hashchange', () => setTimeout(posFab, 30)); addEventListener('resize', posFab); setTimeout(posFab, 50);
  fab.onclick = async () => {
    const c = await escanear('Apunta al código de barras de la pieza'); if (!c) return;
    // el código puede traer el ID tal cual o con más números alrededor
    const exacto = ids.find(x => x === c), dentro = ids.filter(x => x.length >= 4 && c.includes(x)).sort((a, b) => b.length - a.length)[0];
    const parcial = ids.find(x => x.includes(c));
    const q = exacto || dentro || (parcial ? c : '');
    if (q) { buscarEn(q); aviso(''); } else aviso(`El código ${c} no está en esta lista.`);
  };
  // ?q=ID: abre la lista ya buscando ese ID (desde "Buscar ID")
  const qp = new URLSearchParams(location.search).get('q'); if (qp) buscarEn(qp);
  // ?f=U|B|N: abre la lista mostrando solo las piezas marcadas así (desde las cifras del panel)
  const fl = new URLSearchParams(location.search).get('f');
  if (fl && /^[UBN]$/.test(fl)) { const t = document.querySelector(`#chips [data-f="${fl}"]`); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); }
  $('carga').hidden = true;
  estado(navigator.onLine === false ? 'off' : 'ok');
  botonTerminar();
  // Las fotos llegan después, sin detener la lista.
  if (meta.nfotos || meta.nf) api.cargarFotos(lid, meta.nf).then(im => Object.assign(window.__IMGS, im)).catch(() => {});

  api.watchLista(lid, m => {
    if (m && m.t0 && ms(m.t1) > ((TM && TM.t1) || 0)) TM = { t0: Math.min(ms(m.t0), (TM && TM.t0) || Infinity), t1: ms(m.t1), act: Math.max(m.act || 0, (TM && TM.act) || 0) };   // marcó desde otro teléfono
    if (!m) aviso('Esta lista se borró.');
    else if (estado0 && (m.estado || 'activa') !== estado0 && m.estado !== 'archivada') location.reload();
    else if (!me.jefe && (m.asignado !== me.uid || m.estado === 'archivada')) aviso('El encargado quitó esta lista de tu celular. Lo que marcaste ya está guardado.');
    else aviso('');
  }, () => { if (!me.jefe) aviso('Esta lista ya no está asignada a ti. Lo que marcaste ya está guardado.'); });
});
