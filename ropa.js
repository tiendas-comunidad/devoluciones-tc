// Devolución de ropa: se escanea en la computadora (escáner inalámbrico) y llega en vivo al celular.
// Código de cada prenda: ID + talla×2 (2 dígitos) + "$"  →  131258006$ = ID 1312580, talla 03.
// Cada tanda se acomoda por ruta (pasillo, cara, tramo, nivel) con la misma base de ubicaciones que el calzado.
import { fig } from './figuras.js';
import { esc, tallaEq, tallaDeEq, tallasDe, existenciaDe, buscable, ratoActivo, PAUSA } from './comun.js';
import { sonido, escanear as camara, ICONO_ESCANER } from './escaner.js';
import { crearMotor, mapaUBP, mapaNaves, cargarXLSX } from './generacion.js';
import { prepararLector, leerEtiqueta } from './ocr.js';

const RX = /^(\d{5,8})(\d{2})\$$/;
// Talla de código: número del sistema con 2 dígitos (3 → 03, 3.5 → 3.5)
const taCod = v => { const n = parseFloat(v); return Number.isInteger(n) ? String(n).padStart(2, '0') : n.toFixed(1); };
const ORDS = [['rec', 'Más reciente primero', 'La última que escaneaste va arriba'], ['esc', 'Por escaneo', 'En el orden en que las escaneaste'], ['ubi', 'Por ubicación', 'Agrupadas por pasillo']];
const ES_BARRAS = c => /^\d{8,14}\$?$/.test(c);   // código de barras de la etiqueta (ej. 2939724423207): no trae el ID
const coll = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
const LSEC = /^(PASILLO PRINCIPAL|OFERTA CALZADO|OUTLET)$/i;
const lrank = p => !p ? 3 : /^\d+$/.test(p) ? 0 : (LSEC.test(p) ? 2 : 1);
const norm = v => String(v ?? '').trim().toLowerCase();
const lsG = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const lsS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const ms = t => (t && t.toMillis ? t.toMillis() : +t || 0);
const hora = t => t ? new Date(ms(t)).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : '';
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function leerCodigo(c) {
  c = String(c || '').trim().replace(/\s+/g, '');
  const m = c.match(RX); if (!m) return null;
  const n = +m[2], ta = n % 2 ? (n / 2).toFixed(1) : String(n / 2).padStart(2, '0');
  return { c, id: m[1], tc: m[2], ta };
}
const locsDe = x => { if (Array.isArray(x.l)) return x.l; try { return JSON.parse(x.l || '[]') || []; } catch (e) { return []; } };
const pasLabel = p => !p ? 'Sin ubicación' : /^\d+$/.test(p) ? 'Pasillo ' + p : p;
const ordenLoc = (a, b) => { const x = a[0] || [], y = b[0] || [];
  return lrank(x[0]) - lrank(y[0]) || [0, 1, 2, 3].reduce((c, j) => c || coll.compare(String(x[j] || ''), String(y[j] || '')), 0); };

// cx: { api, $, toast, yo(), confirmar(tit, txt, si, dan), avatar(u, z) }
export function crearRopa(cx) {
  const { api, $, toast } = cx;
  const TACTIL = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();   // en el celular no se abre el teclado solo
  let PEND0 = -1, HOJA_VISTA = '', SES = null, ERR = '', SID = '', ESC = null, stopS = null, stopE = null, IDX = null, IDXF = '', MODO = '', TV = 0, UNO = null, VISTO = new Set();
  const BORRADAS = new Set();
  let FLT = 'all', PSEL = null, ROBS = null, ORDD = false;
  let QS = '', NUEVA = false, MIOS = [], ESCANER = 0, buf = [], ultK = 0, ULT = null, flashT = 0;
  const yo = () => cx.yo();
  const ses = () => (SES || []).find(s => s.id === SID) || null;

  // ---------- índice de ubicaciones de ropa ----------
  async function cargarIndice() {
    try {
      if (yo().jefe && !api.demo) await revisarIndice();
      const o = await api.leerBase('ropa');
      IDX = new Map(Object.entries((o && o.M) || {})); IDXF = (o && o.f) || '';
    } catch (e) { IDX = new Map(); }
    pintar();
  }
  // El jefe lo arma desde el DOMMY y las ubicaciones del portal (solo las prendas de ropa) cuando esas bases cambian.
  async function revisarIndice(forzar) {
    const [a, b, c] = await Promise.all(['dommy', 'ubp', 'ropa'].map(n => api.infoBase(n).catch(() => null)));
    if (!a) return;
    if (!forzar && c && (+c.v || 0) >= Math.max(+a.v || 0, b ? +b.v || 0 : 0)) return;
    toast('Actualizando las ubicaciones de ropa…');
    const [dbp, ub] = await Promise.all([api.leerBase('dommy'), api.leerBase('ubp').catch(() => null)]);
    if (!dbp) return;
    const DB = { ...dbp, rows: dbp.rows.map(r => { const o = {}; dbp.headers.forEach((h, i) => { o[h] = r[i] ?? ''; }); return o; }) };
    const motor = crearMotor(DB, mapaUBP(ub), mapaNaves(ub)), h = n => DB.headers.find(x => norm(x) === n);
    const hDiv = h('division'), hMP = h('marca price') || h('marca'), hMo = h('modelo'), hCo = h('color'), M = {};
    let n = 0;
    for (const r of DB.rows) {
      if (hDiv && norm(r[hDiv]) !== 'ropa') continue;
      const id = String(r[DB.idCol] ?? '').trim(); if (!id || M[id]) continue;
      M[id] = [motor.resolveLoc(r) || [], [r[hMP], r[hMo], r[hCo]].map(v => String(v || '').trim()).filter(Boolean).join(' · ')]; n++;
    }
    await api.guardarBase('ropa', { f: new Date().toLocaleDateString('es-MX'), M }, { n });
    toast(`Ubicaciones de ropa listas: ${n.toLocaleString('es-MX')} IDs.`);
  }

  // ---------- montar / salir ----------
  // Inventario (para la talla eq): se lee una vez
  // Inventario + equivalencias guardadas (EQ): la talla eq no se pierde aunque el ID salga del inventario
  let INV = null, EQ = {}; const cargaInv = async () => { if (INV === null) { INV = ''; try { const [x, q] = await Promise.all([api.inventario ? api.inventario() : null, api.tallasEq ? api.tallasEq() : {}]); INV = (x && x.txt) || ''; EQ = q || {}; } catch (e) { INV = ''; } if (INV || Object.keys(EQ).length) { pintar(); if (ULT && $('rult')) pintaUlt(false); } } return INV; };
  const tl = (id, ta) => { const e = tallaEq(INV, id, ta, EQ); return e ? `${e} · ${ta}` : String(ta ?? ''); };
  function montar(main) {
    MODO = yo().jefe ? 'cel' : lsG('tc:ropa:modo', innerWidth >= 900 ? 'pc' : 'cel');
    main.innerHTML = `<section class="wrap ropa" id="ropa">${yo().jefe ? '' : '<h1 class="rdh1">Devolución</h1><div class="gtabs mtabs rdevt" role="tablist" aria-label="Devolución"><button type="button" role="tab" data-dv="cal" aria-selected="false">' + fig('calzado') + ' Calzado</button><button type="button" role="tab" aria-selected="true">' + fig('ropa') + ' Ropa</button></div>'}<div class="rhd"><div><button class="lk rback" type="button" id="rback" hidden>‹ Todas las sesiones</button><a class="lk rback" href="#" id="rges" hidden>‹ Monitor</a>${yo().jefe ? '<h1>Devolución de ropa</h1>' : ''}<p class="sub" id="rsub"></p></div>
      <div class="gtabs rmod" role="tablist" aria-label="Pantalla"${yo().jefe ? ' hidden' : ''}><button type="button" role="tab" data-rm="pc">Escanear</button><button type="button" role="tab" data-rm="cel">Acomodar</button></div></div>
      <div id="rbody"></div></section>`;
    const dv = main.querySelector('[data-dv]'); if (dv) dv.onclick = () => { location.hash = ''; };
    main.querySelector('.rmod').onclick = e => { const b = e.target.closest('[data-rm]'); if (!b) return; MODO = b.dataset.rm; lsS('tc:ropa:modo', MODO); $('rbody').innerHTML = ''; $('rbody').dataset.m = ''; $('rbody').dataset.h = ''; pintar(); };
    $('rback').onclick = () => { abrirSes(''); };
    stopS = api.watchRopa((v, e) => { if (v) { SES = v; ERR = ''; elegir(); } else ERR = e || ''; pintar(); });
    document.addEventListener('keydown', teclas, true);
    if (!IDX) cargarIndice();
    try { if (sessionStorage.getItem('tc:ropa:nueva') === '1') NUEVA = true; } catch (e) {}   // tocó Iniciar y la app se recargó
    INV = null; cargaInv();   // cada vez que se entra se revisa si hay inventario nuevo
    pintar();
  }
  function salir() {
    if (stopS) stopS(); if (stopE) stopE(); stopS = stopE = null; SID = ''; ESC = null; SES = null; if (UNO && UNO.at && window.tcAtras) window.tcAtras.quitar(UNO.at, true); UNO = null; NUEVA = false; try { sessionStorage.removeItem('tc:ropa:nueva'); } catch (e) {}
    document.removeEventListener('keydown', teclas, true);
    const u = document.querySelector('.runo'); if (u) u.remove();
  }
  // Ícono de Ubicar: la camisa colgada (el mismo de "Ubicar una por una")
  const ICU = '<svg class="ic icu u2hg" width="28" height="28" viewBox="0 0 48 44" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="u2rl" d="M2 3h44"/><g class="u2pc"><path d="M24 14v-3a3 3 0 1 0-3-3"/><path d="M15 17l-8 4 3.5 5.5 4-2V37h19V24.5l4 2L41 21l-8-4c-1.2 2.6-3.2 3.8-6.9 3.8S16.2 19.6 15 17z"/></g></svg>';
  // Tiempo activo de la sesión (igual que en las listas de calzado): suma el lapso entre acciones si no pasó más de 10 min
  let LT = 0, LTS = '';
  // y ese mismo rato suma al tiempo del día de la persona, una sola vez aunque también traiga listas.
  function tic() {
    const n = Date.now(), dia = yo().jefe ? 0 : ratoActivo(yo().uid, n), ses = LTS === SID && LT && n > LT && n - LT <= PAUSA ? n - LT : 0;
    if ((ses || dia) && api.ropaTiempo) api.ropaTiempo(SID, ses, dia); LT = n; LTS = SID;
  }
  // Sesión que se ve: la activa más reciente (mía); el jefe elige cuál.
  function elegir() {
    const pedida = location.hash.startsWith('#ropa=') ? decodeURIComponent(location.hash.split('=')[1] || '') : '';
    if (pedida && pedida !== SID && SES.some(s => s.id === pedida)) { history.replaceState(null, '', location.pathname + location.search + '#ropa'); return abrirSes(pedida); }
    if (SID && SES.some(s => s.id === SID)) return;
    if (!SID && SES.some(s => s.de === yo().uid && s.pend)) return;   // una sesión nueva todavía va al servidor
    const mias = SES.filter(s => s.de === yo().uid && s.estado === 'activa' && !s.pend);
    const s = mias[0];   // solo una sesión activa: al terminar o cancelar, Escanear y Acomodar quedan en blanco (son la misma sesión)
    abrirSes(s ? s.id : '');
  }
  // Las prendas de la sesión. Si la sesión se acaba de crear y el servidor aún no la tiene, la primera lectura
  // puede fallar por permisos: se reintenta solo unos segundos antes de mostrar el error.
  function escuchar(id, n) {
    if (stopE) stopE();
    stopE = api.watchRopaEsc(id, (v, e) => {
      if (SID !== id) return;
      if (v) { ESC = v; ERR = ''; n = 0; pintar(); return; }
      if (n < 6) { if (stopE) stopE(); stopE = null; setTimeout(() => { if (SID === id) escuchar(id, n + 1); }, 400 + n * 500); return; }
      ERR = e || ''; pintar();
    });
  }
  function abrirSes(id) {
    if (id !== SID) { FLT = 'all'; PSEL = null; }
    if (stopE) stopE(); stopE = null; SID = id; ESC = null; TV = 0; PEND0 = -1; AVISO = ''; VISTO = new Set(); MIOS = [];
    if (id) escuchar(id, 0);
    const b = $('rbody'); if (b) { b.innerHTML = ''; b.dataset.m = ''; b.dataset.h = ''; } pintar();
  }

  // ---------- escáner: es un teclado que escribe muy rápido y termina en $ ----------
  function teclas(e) {
    if (!document.getElementById('ropa')) return;
    const t = e.target, enCampo = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !enCampo) { e.preventDefault(); deshacer(); return; }
    if (enCampo || e.ctrlKey || e.metaKey || e.altKey) return;
    const now = performance.now();
    if (now - ultK > 250) buf = [];
    ultK = now;
    if (e.key === 'Enter') { if (buf.length) { e.preventDefault(); fin(); } return; }
    if (e.key.length !== 1) return;
    buf.push([e.key, now]);
    if (e.key === '$') { e.preventDefault(); fin(); }
  }
  function fin() {
    const s = buf.map(x => x[0]).join(''), dt = buf.length > 1 ? (buf[buf.length - 1][1] - buf[0][1]) / (buf.length - 1) : 99;
    buf = [];
    if (s.length >= 6 && dt < 45 && !ESCANER) { ESCANER = 1; pintaEstado(); }
    if (MODO === 'cel' && !(yo().jefe && !SID)) { enCel(s); return; }
    escanear(s);
  }
  async function escanear(raw) {
    raw = String(raw || '').trim().replace(/\s+/g, '');
    let x = leerCodigo(raw);
    // Código de barras de la etiqueta: se busca en los códigos que la app ya aprendió; si es nuevo, se pregunta una vez.
    if (!x && ES_BARRAS(raw)) {
      const cb = raw.replace(/\$$/, ''); let m = CODS.get(cb);
      if (m === undefined && api.codigo) { try { m = await api.codigo(cb); } catch (e) { m = null; } CODS.set(cb, m); }
      if (m && m.id) x = { c: cb, id: m.id, ta: m.ta };
      else { sonido('nuevo'); aprender(cb); return; }
    }
    if (!x) { sonido('no'); flash({ tipo: 'no', titulo: 'Código no válido', sub: raw ? `Leí «${raw}». Debe ser ID + talla + $, como 131258006$.` : '' }); return; }
    if (enInicio()) { sonido('no'); toast('Primero toca Iniciar devolución.'); return; }
    if (yo().jefe && !SID) { flash({ tipo: 'no', titulo: 'Elige una sesión', sub: 'El escaneo lo hace el colaborador desde su usuario.' }); sonido('no'); return; }
    if (!SID || (ses() && ses().estado !== 'activa')) { const id = await api.ropaNueva(); NUEVA = false; abrirSes(id); await new Promise(r => setTimeout(r, 60)); }
    const s = ses(), tanda = 1, info = IDX && IDX.get(x.id), L = info ? info[0] : [], d = info ? info[1] : '';
    const rep = (ESC || []).filter(y => !y.ok && y.id === x.id && y.ta === x.ta).length;
    tic(); const eid = api.ropaEscanear(SID, { ...x, tanda, l: L, d });
    MIOS.push(eid);
    const sinU = !info || !L.length || !(L[0] || [])[0], tipo = sinU || rep ? 'ya' : 'ok';
    sonido(tipo === 'ok' ? 'ok' : 'ya');
    flash({ tipo, id: x.id, ta: x.ta, L, d, rep: rep + 1, titulo: sinU ? 'Sin ubicación en la base' + (rep ? ` · ×${rep + 1}` : '') : rep ? `Repetida ×${rep + 1}` : '' });
  }
  async function deshacer() {
    if (!SID || !ESC) return;
    let eid = MIOS.pop(); while (eid && !ESC.some(y => y.eid === eid)) eid = MIOS.pop();
    const y = eid ? ESC.find(z => z.eid === eid) : ESC[ESC.length - 1]; if (!y) return;
    sonido('des'); flash({ tipo: 'des', titulo: 'Se quitó la última', id: y.id, ta: y.ta, L: locsDe(y), d: y.d });   // antes de borrar: así con 0 piezas sigue en esta pantalla
    await api.ropaDeshacer(SID, y.eid, !!y.ok).catch(e => toast(e.message));
  }
  // ---------- Escanear con la cámara del celular (agrega prendas; la cámara sigue abierta) ----------
  async function camaraEscanear() {
    prepararLector().catch(() => {});   // se adelanta la descarga del lector de etiquetas
    const c = await camara('Apunta al código de la prenda', { web: true, seguido: esSegD, onSeguido: camCodigo, alternar: alternarD, segTxt: 'La cámara sigue abierta y agrega cada prenda',
      cuentaTxt: n => `${n} ${n === 1 ? 'prenda agregada' : 'prendas agregadas'} · sigue escaneando` });
    if (c) camUno(c);   // sin escaneo seguido: un código y se cierra la cámara
  }
  const SEGD = 'tc:ropa:segdev', esSegD = () => lsG(SEGD, '1') !== '0', alternarD = () => { const v = !esSegD(); lsS(SEGD, v ? '1' : '0'); return v; };
  async function camUno(raw) {
    const r = await camCodigo(raw, null);
    if (r && r.tipo === 'ok') toast(r.txt); else if (r && r.txt) toast(r.txt);
  }
  function camCodigo(raw, H) {
    raw = String(raw || '').trim().replace(/\s+/g, '');
    const x = leerCodigo(raw);
    if (x) { escanear(raw); return { tipo: 'ok', txt: `${x.id} · Talla ${tl(x.id, x.ta)}` }; }
    if (!ES_BARRAS(raw)) { sonido('no'); return { tipo: 'no', txt: `«${raw}» no es un código de prenda` }; }
    const cb = raw.replace(/\$$/, '');
    return (async () => {
      let m = CODS.get(cb);
      if (m === undefined && api.codigo) { try { m = await api.codigo(cb); } catch (e) { m = null; } CODS.set(cb, m); }
      if (m && m.id) { await escanear(cb); return { tipo: 'ok', txt: `${m.id} · Talla ${tl(m.id, m.ta)}` }; }
      if (!H) { sonido('no'); return { tipo: 'no', txt: `Código ${cb} sin registrar: activa Escaneo seguido para leer la etiqueta.` }; }
      sonido('nuevo'); return etiquetaCam(cb, H);
    })();
  }
  // Revisa ID y talla de una etiqueta contra la base y el inventario (igual que la captura a mano)
  async function validaEtiqueta(id, t0) {
    await cargaInv(); id = String(id || '').replace(/\D/g, ''); t0 = String(t0 || '').trim().replace(',', '.').toUpperCase();
    if (!/^\d{5,8}$/.test(id)) return { error: 'El ID son 7 números, como 1213754.' };
    const i0 = IDX && IDX.get(id), info = i0 && (((i0[0] || []).length && (i0[0][0] || [])[0]) || i0[1]) ? i0 : null, TS = tallasDe(INV, id, EQ), enInv = INV && existenciaDe(INV, id).hay;
    if (!info && !enInv && !TS.length) return { error: `El ID ${id} no existe en la base de ropa ni en el inventario.` };
    const lista = TS.map(([t, e]) => e && e !== t ? `${e} (${t})` : t).join(', ');
    if (!t0) return { error: 'Falta la talla.', id, TS };
    let ta = /^\d+(\.\d)?$/.test(t0) ? taCod(t0) : null;
    if (!ta) { const n = tallaDeEq(INV, id, t0, EQ); if (!n) return { error: TS.length ? `El ID ${id} no tiene talla ${t0}. Sus tallas: ${lista}.` : `No conozco las tallas del ID ${id}: escribe la talla en número.`, id, TS }; ta = taCod(n); }
    if (TS.length && !TS.some(([t]) => parseFloat(t) === parseFloat(ta))) return { error: `El ID ${id} no tiene talla ${t0}. Sus tallas: ${lista}.`, id, TS };
    return { id, ta, eq: tallaEq(INV, id, ta, EQ), d: (info && info[1]) || '', enBase: !!info, TS };
  }
  // Código sin ID: se lee el texto de la etiqueta ("ID: 1183645" y la talla de MEX) y se confirma en una tarjeta sobre la cámara
  function etiquetaCam(cb, H) {
    return new Promise(resolve => {
      const st = { id: '', t: '', err: '' }; let el = null;
      const chk = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
      const tar = html => { el = H.tarjeta(html); el.onclick = clic; el.onsubmit = enviar; };
      const datos = (id, t) => `<div class="etq-dat"><div><small>ID</small><b>${esc(id || '—')}</b></div><div><small>Talla (MEX)</small><b>${esc(t || '—')}</b></div></div>`;
      async function leer() {
        H.msg('Leyendo la etiqueta…');
        tar(`<h3 class="etq-t">Leyendo la etiqueta…</h3><p class="etq-s">El código ${esc(cb)} no trae el ID. Mantén la etiqueta frente a la cámara.</p>`);
        st.err = '';
        try {
          await cargaInv();
          const r = await leerEtiqueta(H.frame(), { cb, ids: idsConocidos, existe: id => !!(IDX && IDX.get(id)) || !!(INV && existenciaDe(INV, id).hay) || tallasDe(INV, id, EQ).length > 0, tallas: id => tallasDe(INV, id, EQ) });
          st.id = r.id; st.t = r.talla;
        } catch (e) { st.err = e.message || 'No se pudo leer la etiqueta.'; }
        H.msg(''); mostrar();
      }
      async function mostrar(v) {
        v = v || (st.id && st.t ? await validaEtiqueta(st.id, st.t) : null);
        if (v && !v.error) {
          st.v = v;
          tar(`<h3 class="etq-t">Etiqueta leída</h3><p class="etq-s">Código ${esc(cb)}</p>${datos(v.id, tl(v.id, v.ta))}
            <div class="etq-ok${v.enBase ? '' : ' warn'}">${v.enBase ? chk : '!'}<span>${v.enBase ? `${esc(v.d)}: coincide con la base` : 'No está en la base de ubicaciones (sí en el inventario)'}</span></div>
            <div class="etq-acc"><button class="btn" type="button" data-a="man">Corregir</button><button class="btn pri" type="button" data-a="ok">Agregar y seguir</button></div>`);
          return;
        }
        const TS = st.id ? tallasDe(INV, st.id, EQ) : [];
        if (st.id && TS.length) {   // el ID se leyó, la talla no: se elige con un toque
          tar(`<h3 class="etq-t">Elige la talla</h3><p class="etq-s">Se leyó el ID; la talla MEX no se alcanzó a leer.</p>${datos(st.id, '')}
            <div class="etq-chips">${TS.map(([t, e]) => `<button type="button" class="btn" data-t="${esc(t)}">${esc(e && nTaL(e) !== nTaL(t) ? `${e} · ${taCod(t)}` : taCod(t))}</button>`).join('')}</div>
            <div class="etq-acc"><button class="btn" type="button" data-a="man">Escribir a mano</button><button class="btn" type="button" data-a="otra">Leer otra vez</button></div>`);
          return;
        }
        tar(`<h3 class="etq-t">No se pudo leer la etiqueta</h3><p class="etq-s">${esc(st.err || 'Acerca la cámara y que se vean el ID y la talla MEX.')}</p>
          <div class="etq-acc"><button class="btn" type="button" data-a="man">Escribir a mano</button><button class="btn pri" type="button" data-a="otra">Leer otra vez</button></div>
          <p class="etq-pie"><button type="button" class="lk" data-a="no">Omitir esta prenda</button></p>`);
      }
      function manual(msg) {
        tar(`<form class="etq-f" autocomplete="off"><h3 class="etq-t">Escribe ID y talla</h3><p class="etq-s">Código ${esc(cb)} · talla de la columna MEX</p>
          ${msg ? `<p class="etq-err">${esc(msg)}</p>` : ''}
          <div class="etq-in"><label>ID<input name="id" inputmode="numeric" value="${esc(st.id)}" placeholder="1183645"></label><label>Talla<input name="t" value="${esc(st.t)}" placeholder="7" maxlength="6"></label></div>
          <div class="etq-acc"><button class="btn" type="button" data-a="no">Omitir</button><button class="btn pri" type="submit">Guardar y seguir</button></div></form>`);
      }
      async function enviar(ev) {
        ev.preventDefault(); const f = ev.target; st.id = f.id.value.trim(); st.t = f.t.value.trim();
        const v = await validaEtiqueta(st.id, st.t); if (v.error) { sonido('no'); manual(v.error); return; } mostrar(v);
      }
      async function guardar(v, b) {
        if (b) b.disabled = true;
        try { if (api.guardarCodigo) await api.guardarCodigo(cb, { id: v.id, ta: v.ta }); } catch (e) { toast(e.message); if (b) b.disabled = false; return; }
        CODS.set(cb, { id: v.id, ta: v.ta }); await escanear(cb);
        resolve({ tipo: 'ok', txt: `${v.id} · Talla ${tl(v.id, v.ta)} · etiqueta guardada` });
      }
      async function clic(e) {
        const t = e.target.closest('[data-t]'); if (t) { const v = await validaEtiqueta(st.id, t.dataset.t); if (v.error) { sonido('no'); toast(v.error); return; } st.t = t.dataset.t; mostrar(v); return; }
        const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
        if (a === 'ok' && st.v) guardar(st.v, b);
        else if (a === 'man') manual('');
        else if (a === 'otra') leer();
        else if (a === 'no') resolve({ tipo: 'ya', txt: 'Etiqueta omitida' });
      }
      leer();
    });
  }
  // Todos los IDs conocidos (base de ropa + inventario + equivalencias): para corregir un dígito mal leído
  function* idsConocidos() { if (IDX) yield* IDX.keys(); if (INV) for (const l of INV.split('\n')) { const k = l.indexOf('|'); if (k > 0) yield l.slice(0, k); } if (EQ) yield* Object.keys(EQ); }
  const nTaL = v => { const x = String(v ?? '').trim().toUpperCase(); return /^\d+(\.\d+)?$/.test(x) ? String(parseFloat(x)) : x; };
  // Aprender un código de barras nuevo: ID y talla de la etiqueta, una sola vez (queda para todos)
  const CODS = new Map();
  function aprender(cb) {
    ULT = null; const e = $('rult'); if (!e) { toast('Código nuevo: escanéalo en la computadora para registrarlo.'); return; }
    e.className = 'rult mini ya rapr';
    e.innerHTML = `<form id="rapf" class="rapf" autocomplete="off"><div><em>Código nuevo: ${esc(cb)}</em><span>Escribe el ID y la talla que trae la etiqueta (número o letra: M, CH, XG…). Solo se pide una vez; después este código se reconoce solo.</span></div>
      <label>ID<input id="rapi" inputmode="numeric" pattern="\\d{5,8}" required placeholder="1213754"></label><label>Talla<input id="rapt" required placeholder="M" maxlength="6"></label>
      <button class="btn pri" type="submit">Guardar y agregar</button><button class="btn" type="button" id="rapx">Omitir</button></form>`;
    if (!TACTIL) $('rapi').focus();
    $('rapx').onclick = () => { ULT = null; pintaUlt(false); const mi = $('rmi'); if (mi) mi.focus(); };
    $('rapf').onsubmit = async ev => {
      ev.preventDefault();
      const id = $('rapi').value.trim().replace(/\D/g, ''), t0 = $('rapt').value.trim().replace(',', '.').toUpperCase();
      if (!/^\d{5,8}$/.test(id)) { toast('El ID son 7 números, como 1213754.'); return; }
      if (!t0) { toast('Escribe la talla.'); return; }
      await cargaInv();
      // 1) El ID tiene que existir: en la base de ubicaciones de ropa, en el inventario o en las equivalencias guardadas
      const i0 = IDX && IDX.get(id), info = i0 && (((i0[0] || []).length && (i0[0][0] || [])[0]) || i0[1]) ? i0 : null, TS = tallasDe(INV, id, EQ), enInv = INV && existenciaDe(INV, id).hay;
      if (!info && !enInv && !TS.length) { sonido('no'); toast(`El ID ${id} no existe en la base de ropa ni en el inventario. Revisa el número.`); $('rapi').focus(); $('rapi').select(); return; }
      // 2) Talla con letra: se traduce a la del sistema (M de ese ID → 04 → 08$ en el TXT). Con número: se avisa si ese ID no la tiene.
      let ta = /^\d+(\.\d)?$/.test(t0) ? taCod(t0) : null;
      const lista = TS.map(([t, e]) => e && e !== t ? `${e} (${t})` : t).join(', ');
      if (!ta) { const n = tallaDeEq(INV, id, t0, EQ); if (!n) { sonido('no'); toast(TS.length ? `El ID ${id} no tiene talla ${t0}. Sus tallas: ${lista}.` : `No conozco las tallas del ID ${id}: escribe la talla en número.`); $('rapt').focus(); $('rapt').select(); return; } ta = taCod(n); }
      const conoce = TS.some(([t]) => parseFloat(t) === parseFloat(ta)), eq = tallaEq(INV, id, ta, EQ), cod = id + String(Math.round(parseFloat(ta) * 2)).padStart(2, '0') + '$';
      // 3) Confirmación: el colaborador ve qué prenda es antes de guardar
      const ok = await new Promise(r => { const d = $('dlg');
        d.innerHTML = `<div class="dh"><h2>¿Es correcto?</h2></div><div class="db"><div class="rcf"><small>Etiqueta ${esc(cb)}</small><b>${esc(id)}</b><span>${esc((info && info[1]) || 'Sin descripción en la base de ropa')}</span>
          <div class="rcft"><i>Talla <b>${esc(eq || String(parseFloat(ta)))}</b>${eq ? ` · sistema ${esc(String(parseFloat(ta)))}` : ''}</i><i>En el TXT: <b>${esc(cod)}</b></i></div>
          ${TS.length && !conoce ? `<p class="aviso warn" style="margin:8px 0 0">Esa talla no aparece para este ID. Sus tallas: ${esc(lista)}.</p>` : ''}</div>
          <div class="acc rnacc"><button class="btn" type="button" id="rcno">Corregir</button><button class="btn pri" type="button" id="rcsi">Sí, es correcto</button></div></div>`;
        d.showModal(); $('rcno').onclick = () => { d.close(); r(false); }; $('rcsi').onclick = () => { d.close(); r(true); }; d.addEventListener('cancel', () => r(false), { once: true }); });
      if (!ok) { $('rapi').focus(); return; }
      try { if (api.guardarCodigo) await api.guardarCodigo(cb, { id, ta }); } catch (err) { toast(err.message); return; }
      CODS.set(cb, { id, ta }); toast('Código guardado.');
      const mi = $('rmi'); if (mi && !TACTIL) mi.focus();
      escanear(cb);
    };
  }
  function flash(o) { ULT = { ...o, t: Date.now() }; pintaUlt(true); }

  // ---------- datos agrupados ----------
  // El mismo ID y talla se junta (×2, ×3…) y se ordena por ruta. Por procesar = falta ubicar; Procesado = ya ubicado.
  // Orden de la lista y de «Una por una»: más reciente primero (por defecto), por escaneo o por ubicación (pasillo)
  const ORDK = 'tc:ropa:ord', ORD = () => { const v = lsG(ORDK, 'rec'); return v === 'esc' || v === 'ubi' ? v : 'rec'; };
  function grupos(ord = ORD()) {
    const M = new Map();
    for (const y of ESC || []) {
      const k = y.id + '|' + y.ta; let g = M.get(k);
      if (!g) M.set(k, g = { k, id: y.id, ta: y.ta, c: y.c, L: locsDe(y), d: y.d, e: [], ok: 0, t: ms(y.t), tl: 0, tok: 0 });
      g.tl = Math.max(g.tl, ms(y.t)); g.e.push(y); if (y.ok) { g.ok++; g.tok = Math.max(g.tok, ms(y.ok)); }
    }
    const pu = (a, b) => ordenLoc(a.L, b.L) || coll.compare(a.id, b.id);
    return [...M.values()].sort(ord === 'rec' ? (a, b) => b.tl - a.tl || pu(a, b) : ord === 'esc' ? (a, b) => a.t - b.t || pu(a, b) : pu);
  }
  const cuenta = () => { const n = (ESC || []).length, ok = (ESC || []).filter(y => y.ok).length; return { n, ok, pend: n - ok }; };
  const pz = n => `${n} ${n === 1 ? 'pz' : 'pzs'}`;
  const locHTML = (L, big) => { const p = L[0] || []; if (!p.length || !p[0]) return `<div class="rloc sin${big ? ' big' : ''}"><b>Sin ubicación</b><small>No está en la base</small></div>`;
    const lb = pasLabel(p[0]), num = /^\d+$/.test(p[0]) ? p[0] : (String(p[0]).match(/\d+$/) || [''])[0], txt = num ? lb.slice(0, lb.length - num.length).trim() : lb;
    return `<div class="rloc${big ? ' big' : ''}"><small>${esc(txt || 'Pasillo')}</small><b>${esc(num || '')}</b><span>${[['Cara', p[1]], ['Tramo', p[2]], ['Nivel', p[3]]].filter(x => x[1]).map(x => `<i>${x[0]} <b>${esc(x[1])}</b></i>`).join('')}</span></div>`; };
  // Otras ubicaciones del ID (como en las listas de calzado): todas, debajo de la principal
  const otrasHTML = L => L.length > 1 ? `<div class="rotr"><small>Otras ubicaciones</small>${L.slice(1).map(q => `<span>${esc(ubiTxt([q]))}</span>`).join('')}</div>` : '';
  const ubiCorta = L => { const p = L[0] || []; return p[0] ? [/^\d+$/.test(p[0]) ? 'P' + p[0] : p[0], [p[1], p[2], p[3]].filter(Boolean).join('-')].filter(Boolean).join(' · ') : 'Sin ubicación'; };
  const navDe = v => String(v || '').trim().replace(/^nave\s*/i, '');   // el dato ya puede traer la palabra «NAVE» (NAVE A)
  const ubiTxt = L => { const p = L[0] || []; return p[0] ? [navDe(p[4]) && 'Nave ' + navDe(p[4]), pasLabel(p[0]), p[1] && 'Cara ' + p[1], p[2] && 'Tramo ' + p[2], p[3] && 'Nivel ' + p[3]].filter(Boolean).join(' · ') : 'Sin ubicación'; };

  // ---------- pintar ----------
  function pintar() {
    const b = $('rbody'); if (!b) return;
    document.querySelectorAll('.rmod [data-rm]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.rm === MODO)));
    const s = ses();
    $('rsub').textContent = s ? `${s.de === yo().uid ? 'Tu sesión' : s.deNombre} · ${s.estado === 'activa' ? 'en curso' : 'terminada'} · desde ${hora(s.creada)}` : (yo().jefe ? 'Avance del equipo' : enInicio() ? '' : 'Devolución nueva · sin prendas todavía');
    $('rback').hidden = !(yo().jefe && SID);
    $('rges').hidden = !(yo().jefe && !SID);
    if (ERR) { b.innerHTML = `<div class="aviso err">${esc(ERR)}</div>`; return; }
    if (yo().jefe && !SID) return pJefe(b);
    // En Escanear, antes de iniciar solo sale "Iniciar devolución" (Acomodar sigue igual)
    if (enInicio()) { $('rsub').textContent = ''; return pInicio(b); }
    if (MODO === 'pc') pPC(b); else pCel(b);
  }
  const contadores = () => { const c = cuenta(); return `<div class="rcnt2"><div class="rcpp"><small>Por procesar</small><b>${pz(c.pend)}</b></div><div class="rcpk"><small>Procesado</small><b>${pz(c.ok)}</b></div></div>`; };

  // ---- computadora: campo Código (como en PPrice) y lo escaneado en una tabla ----
  // Sin devolución activa propia, el colaborador ve "Iniciar devolución" (no se arranca sola)
  // Una sesión propia vacía (0 prendas) también cuenta como "sin devolución": hay que tocar Iniciar
  // …salvo que acabe de quitar la última con Deshacer: entonces sigue en pantalla con "Cancelar devolución"
  const enInicio = () => !yo().jefe && MODO === 'pc' && !NUEVA && !(ses() && ses().estado === 'activa' && ses().de === yo().uid && ((ses().n || 0) > 0 || (ULT && ULT.tipo === 'des')));
  function pInicio(b) {
    if (b.dataset.m === 'ini') return; b.dataset.m = 'ini';
    b.innerHTML = `<div class="rini"><b>Sin devolución en curso</b><span>Cuando tengas las prendas listas, inicia la devolución y escanéalas.</span><button class="btn pri" type="button" id="rini">Iniciar devolución</button></div>`;
    $('rini').onclick = () => { const v = (SES || []).filter(x => x.de === yo().uid && x.estado === 'activa' && !(x.n > 0)); if (api.ropaCancelar) v.forEach(x => api.ropaCancelar(x.id).catch(() => {}));   // las vacías no se quedan abiertas
      NUEVA = true; try { sessionStorage.setItem('tc:ropa:nueva', '1'); } catch (e) {} ULT = null; MIOS = []; abrirSes(''); const mi = $('rmi'); if (mi && !TACTIL) mi.focus(); };
  }
  // ---- Terminar: primero el TXT (para Price Soft), después terminar. Con 0 piezas se cancela. ----
  // Firma de las piezas: si después de bajar el TXT se agrega o quita una prenda, hay que bajarlo otra vez
  const firma = () => { const L = (ESC || []).map(y => String(y.eid)).sort(); let h = 0; for (const x of L) for (let i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) | 0; return L.length + ':' + (h >>> 0).toString(36); };
  const txtListo = s => !!(s && s.txt && s.txt.f === firma());
  const txtPedido = s => !!(s && s.txtPide && s.txtPide.f === firma() && !txtListo(s));
  const miActiva = () => { const s = ses(); return s && s.estado === 'activa' && s.de === yo().uid && !yo().jefe ? s : null; };
  const OKSVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  // pasos: en la computadora el paso 1 es "Descargar TXT"; en el celular, "TXT en la computadora"
  function pasosFin(enCel) {
    const s = ses(), ok = txtListo(s), pide = txtPedido(s), h = ok ? hora(s.txt.t) : '';
    const p1 = ok ? `<div class="tfpaso hecho"><span class="tfn">${OKSVG}</span><span class="tft"><b>${enCel ? 'TXT en la computadora' : 'Descargar TXT'}</b><small>${enCel ? 'Descargado en la computadora' : 'Descargado'}${h ? ' ' + esc(h) : ''}</small></span>${enCel ? '' : '<button class="btn" type="button" data-tf="txt">Otra vez</button>'}</div>`
      : enCel && pide ? `<div class="tfpaso espera"><span class="tfn">1</span><span class="tft"><b>TXT en la computadora</b><small>Esperando a la computadora…</small></span><button class="btn" type="button" data-tf="pide">Otra vez</button></div>`
      : `<div class="tfpaso"><span class="tfn">1</span><span class="tft"><b>${enCel ? 'TXT en la computadora' : 'Descargar TXT'}</b><small>Pendiente</small></span><button class="btn pri" type="button" data-tf="${enCel ? 'pide' : 'txt'}">${enCel ? 'Mandar' : 'TXT'}</button></div>`;
    const p2 = `<div class="tfpaso${ok ? '' : ' bloq'}"><span class="tfn">2</span><span class="tft"><b>Terminar devolución</b><small>Se le avisa al encargado</small></span></div>`;
    return `<div class="tfpasos">${p1}${p2}</div>`;
  }
  async function accionFin(k, btn) {
    if (btn) btn.disabled = true;
    try {
      if (k === 'txt') await txt(ses());
      else if (k === 'pide') { await api.ropaPideTxt(SID, firma()); toast('Listo: la computadora va a descargar el TXT.'); }
    } catch (e) { toast(e.message); }
    if (btn) btn.disabled = false; pintaFin();
  }
  async function cerrarDev() {
    const c = cuenta();
    try { await api.ropaTerminar(SID); } catch (e) { toast(e.message); return false; }
    if (api.avisoRopaFin) api.avisoRopaFin(`${String(yo().nombre || '').split(' ')[0]} terminó su devolución de ropa`, `${pz(c.n)} escaneadas · ${pz(c.ok)} procesado · TXT descargado`);
    NUEVA = false; ULT = null; MIOS = []; toast('Devolución terminada. Se avisó al encargado.'); abrirSes(''); return true;
  }
  // Computadora: cuadro con 2 pasos (Terminar se activa cuando ya se bajó el TXT)
  let DFIN = false;
  function pintaFin() {
    if (DFIN) { const d = $('dlg'), x = d && d.querySelector('#tfp'); if (x) { x.innerHTML = pasosFin(false); const b = d.querySelector('#rtsi'); if (b) b.disabled = !txtListo(ses()); } }
    if (HFIN) HFIN.pinta();
  }
  async function terminarDev() {
    const s = miActiva();
    if (!s) { NUEVA = false; ULT = null; MIOS = []; try { sessionStorage.removeItem('tc:ropa:nueva'); } catch (e) {} abrirSes(''); return; }   // sin sesión: solo queda en blanco
    const c = cuenta(); if (!c.n) return cancelarDev();   // sin piezas: se cierra directo
    if (c.pend > 0) return cerrarConPend(c);   // con piezas sin procesar: pregunta Sí (cerrar) / No (seguir)
    const ok = await new Promise(r => { const d = $('dlg');
      d.innerHTML = `<div class="dh"><h2>¿Terminar la devolución?</h2></div><div class="db"><p style="margin:0">Procesaste ${pz(c.n)}. Antes de terminar, descarga tu TXT para subirlo en Price Soft.</p>
        <div id="tfp">${pasosFin(false)}</div>
        <div class="acc rnacc"><button class="btn" type="button" id="rtno">Cancelar</button><button class="btn pri" type="button" id="rtsi"${txtListo(s) ? '' : ' disabled'}>Terminar devolución</button></div></div>`;
      DFIN = true; d.showModal(); document.activeElement && document.activeElement.blur && document.activeElement.blur();
      const fin = v => { DFIN = false; r(v); };
      d.querySelector('#tfp').onclick = e => { const b = e.target.closest('[data-tf]'); if (b) accionFin(b.dataset.tf, b); };
      $('rtno').onclick = () => { d.close(); fin(false); }; $('rtsi').onclick = () => { if (!txtListo(ses())) return; d.close(); fin(true); }; d.addEventListener('close', () => { if (DFIN) fin(false); }, { once: true }); });
    if (ok) await cerrarDev();
  }
  // Sin prendas: al tocar Terminar se cierra directo, sin TXT y sin avisar al encargado
  async function cancelarDev() {
    const s = miActiva(); if (!s || cuenta().n) return;
    try { await (api.ropaCancelar ? api.ropaCancelar(SID) : api.ropaTerminar(SID)); } catch (e) { toast(e.message); return; }
    NUEVA = false; ULT = null; MIOS = []; try { sessionStorage.removeItem('tc:ropa:nueva'); } catch (e) {} toast('Devolución cerrada.'); abrirSes('');
  }
  // Con piezas escaneadas sin procesar: aviso con Sí (cerrar la sesión) y No (seguir). Se cierra sin TXT.
  async function cerrarConPend(c) {
    if (!miActiva()) return;
    const ok = await new Promise(r => { const d = $('dlg');
      d.innerHTML = `<div class="dh"><h2>${c.ok ? 'Tienes piezas procesadas' : 'Tienes piezas escaneadas sin procesar'}</h2></div><div class="db"><p style="margin:0">${c.ok ? `Procesaste ${pz(c.ok)} y faltan ${pz(c.pend)} por procesar. ¿Terminar la sesión?` : `Faltan ${pz(c.pend)} por procesar. ¿Quieres cerrar la sesión?`}</p>
        <div class="acc rnacc" style="margin-top:16px"><button class="btn" type="button" id="rtno">No</button><button class="btn dan pri" type="button" id="rtsi">Sí</button></div></div>`;
      d.showModal(); document.activeElement && document.activeElement.blur && document.activeElement.blur();
      $('rtno').onclick = () => { d.close(); r(false); }; $('rtsi').onclick = () => { d.close(); r(true); }; d.addEventListener('cancel', () => r(false), { once: true }); });
    if (!ok) return;
    try { await api.ropaTerminar(SID); } catch (e) { toast(e.message); return; }
    if (api.avisoRopaFin) api.avisoRopaFin(`${String(yo().nombre || '').split(' ')[0]} cerró su devolución de ropa`, `${pz(c.n)} escaneadas · ${pz(c.ok)} procesado · ${pz(c.pend)} sin procesar`);
    NUEVA = false; ULT = null; MIOS = []; toast('Devolución cerrada. Se avisó al encargado.'); abrirSes('');
  }
  // Celular: hoja que sube sola al procesar la última prenda (y con el botón Terminar devolución)
  let HFIN = null;
  function hojaFin() {
    if (HFIN || !miActiva()) return;
    const bg = document.createElement('div'), h = document.createElement('div'); bg.className = 'tfbg'; h.className = 'tfhoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-label', 'Terminar devolución');
    document.body.append(bg, h); requestAnimationFrame(() => { bg.classList.add('on'); h.classList.add('on'); });
    let at = null;
    const cerrar = desdeAtras => { if (!HFIN) return; HFIN = null; bg.classList.remove('on'); h.classList.remove('on'); setTimeout(() => { bg.remove(); h.remove(); }, 260); if (at && window.tcAtras) window.tcAtras.quitar(at, desdeAtras === true); };
    const pinta = () => { const s = ses(), c = cuenta(); if (!s || s.estado !== 'activa' || c.pend > 0 || !c.n) { cerrar(); return; }
      const hh = `<div class="tfag" aria-hidden="true"></div><h3>Todo procesado</h3><p>${pz(c.n)}. Para terminar, baja el TXT en la computadora para Price Soft.</p>${pasosFin(true)}
        <div class="acc rnacc"><button class="btn" type="button" data-tf="no">Después</button><button class="btn pri" type="button" data-tf="fin"${txtListo(s) ? '' : ' disabled'}>Terminar devolución</button></div>`;
      if (h.dataset.h !== hh) { h.innerHTML = hh; h.dataset.h = hh; } };
    HFIN = { pinta, cerrar };
    h.onclick = async e => { const b = e.target.closest('[data-tf]'); if (!b) return; const k = b.dataset.tf;
      if (k === 'no') cerrar(); else if (k === 'fin') { if (!txtListo(ses())) return; b.disabled = true; cerrar(); await cerrarDev(); } else accionFin(k, b); };
    bg.onclick = () => cerrar();
    if (window.tcAtras) at = window.tcAtras.abrir(() => cerrar(true));
    pinta();
  }
  // Computadora: el celular pidió el TXT → se descarga solo (o, si el navegador no deja, con un toque)
  let PIDE_HECHO = '', AVISO = '';
  function revisaPide() {
    const s = miActiva(); if (!s || MODO !== 'pc' || TACTIL || !ESC) return;
    if (txtPedido(s)) {
      const k = s.txtPide.f + '|' + ms(s.txtPide.t); if (PIDE_HECHO === k || !ms(s.txtPide.t)) return; PIDE_HECHO = k;
      const ua = navigator.userActivation; if (ua && !ua.hasBeenActive) { AVISO = 'pend'; pintaAviso(); return; }
      AVISO = 'ok'; txt(s).then(() => pintaAviso());
    }
    pintaAviso();
  }
  function pintaAviso() {
    const e = $('raviso'); if (!e) return; const s = ses();
    let hh = '';
    if (AVISO === 'pend' && txtPedido(s)) hh = `<div class="tfav"><span class="tfn">!</span><span class="tft"><b>El celular pidió el TXT</b><small>El navegador no lo dejó bajar solo. Toca para descargarlo.</small></span><button class="btn pri" type="button" data-tf="txt">Descargar TXT</button></div>`;
    else if (AVISO && txtListo(s)) hh = `<div class="tfav ok"><span class="tfn">${OKSVG}</span><span class="tft"><b>El celular pidió el TXT: ya se descargó</b><small>${esc(hora(s.txt.t))} · revisa tu carpeta de Descargas y súbelo en Price Soft</small></span><button class="btn" type="button" data-tf="txt">Otra vez</button></div>`;
    if (e.dataset.h !== hh) { e.innerHTML = hh; e.dataset.h = hh; }
  }
  function pPC(b) {
    if (b.dataset.m !== 'pc') {
      b.dataset.m = 'pc';
      b.innerHTML = `<div class="rpc">
        <div class="rest" id="rest"></div>
        <div id="raviso"></div>
        <div id="rcnt"></div>
        ${TACTIL ? `<button class="btn pri big rcamb" type="button" id="rcam">${ICONO_ESCANER}Escanear con cámara</button>` : ''}
        <form id="rman" class="rcod" autocomplete="off"><label for="rmi">Código:</label><input id="rmi" placeholder="${TACTIL ? 'Escribe el código' : 'Da clic aquí y escanea'}" autocomplete="off" spellcheck="false" aria-describedby="rult"><button class="btn pri" type="submit">Agregar</button></form>
        <div class="rult" id="rult" aria-live="polite"></div>
        <div class="racc"><button class="btn" type="button" id="rdes">Deshacer última <kbd>Ctrl Z</kbd></button><button class="btn" type="button" id="rxls">Excel</button><button class="btn" type="button" id="rtxt">TXT</button><button class="btn" type="button" id="rnew">Terminar devolución</button></div>
        <label class="rbus"><span aria-hidden="true">⌕</span><input id="rq" type="search" placeholder="Buscar ID, código o descripción" autocomplete="off" aria-label="Buscar en lo escaneado"></label>
        <div class="rotabw"><table class="rotab"><thead><tr><th class="c-n">#</th><th class="c-id">Id Art</th><th class="c-ta">Talla</th><th class="c-co">Código</th><th class="c-ub">Ubicación</th><th class="c-de">Descripción</th><th class="c-st">Estado</th></tr></thead><tbody id="rlist"></tbody></table></div></div>`;
      $('rq').oninput = () => { QS = buscable($('rq').value); pintar(); };
      $('rdes').onclick = deshacer; $('rxls').onclick = () => excel(ses()); $('rtxt').onclick = () => txt(ses()); $('rnew').onclick = terminarDev;
      $('raviso').onclick = e => { const b = e.target.closest('[data-tf]'); if (b) accionFin(b.dataset.tf, b).then(() => { AVISO = 'ok'; pintaAviso(); }); };
      if ($('rcam')) $('rcam').onclick = camaraEscanear;
      const mi = $('rmi');
      $('rman').onsubmit = e => { e.preventDefault(); const v = mi.value.trim(); mi.value = ''; if (v) escanear(v.endsWith('$') ? v : v + '$'); mi.focus(); };
      // el escáner escribe el código y termina en $ (o Enter): se agrega solo
      mi.addEventListener('input', () => { if (mi.value.trim().endsWith('$')) { const v = mi.value.trim(); mi.value = ''; if (!ESCANER) { ESCANER = 1; pintaEstado(); } escanear(v); } });
      mi.addEventListener('focus', pintaEstado); mi.addEventListener('blur', () => setTimeout(pintaEstado, 0));
      $('rest').onclick = e => { if (e.target.closest('[data-foco]')) mi.focus(); };
      if (!TACTIL) setTimeout(() => mi.focus(), 50);
      pintaUlt(false);
    }
    pintaEstado();
    const ch = contadores(); if ($('rcnt').dataset.h !== ch) { $('rcnt').innerHTML = ch; $('rcnt').dataset.h = ch; }
    const s = ses(); $('rdes').disabled = !s || s.estado !== 'activa' || s.de !== yo().uid || !(ESC || []).length; $('rnew').hidden = yo().jefe; { const c = cuenta(); $('rnew').textContent = 'Terminar devolución'; $('rnew').classList.remove('dan'); $('rnew').disabled = false; $('rnew').title = c.pend > 0 ? `Faltan ${c.pend} por procesar` : ''; }
    revisaPide(); pintaFin();
    const L0 = [...(ESC || [])].reverse(), L = QS ? L0.filter(y => buscable([y.id, y.c, y.d, ubiTxt(locsDe(y))].join(' ')).includes(QS)) : L0;
    const h = L.map((y, i) => `<tr class="${y.ok ? 'ok' : ''}${i === 0 ? ' ult' : ''}"><td class="c-n">${L.length - i}</td><td class="c-id"><b>${esc(y.id)}</b></td><td class="c-ta">${esc(tl(y.id, y.ta))}</td><td class="mono c-co">${esc(y.c)}</td><td class="c-ub"><span class="ubl">${esc(ubiTxt(locsDe(y)))}</span><span class="ubc">${esc(ubiCorta(locsDe(y)))}</span>${locsDe(y).length > 1 ? `<small class="rotl">${locsDe(y).slice(1).map(q => esc(ubiTxt([q]))).join('<br>')}</small>` : ''}</td><td class="c-de">${esc(y.d || '')}</td><td class="c-st">${y.ok ? '<span class="rst ok" title="Procesado">Procesado</span>' : '<span class="rst" title="Por procesar">Por procesar</span>'}</td></tr>`).join('') || `<tr><td colspan="7" class="vacio">${QS ? 'Nada coincide con la búsqueda.' : 'Todavía no hay prendas en esta devolución.'}</td></tr>`;
    if ($('rlist').dataset.h !== h) { $('rlist').innerHTML = h; $('rlist').dataset.h = h; }
  }
  function pintaEstado() {
    const e = $('rest'); if (!e) return;
    // El escáner escribe en el campo Código: verde si está seleccionado, amarillo si no (en el celular no aplica)
    const mi = $('rmi'), listo = !!mi && document.activeElement === mi;
    const ind = TACTIL ? '' : listo ? '<span class="rlisto2 si"><span class="rdot on"></span>Listo para escanear</span><span class="rsep">·</span>'
      : '<button type="button" class="rlisto2 no" data-foco="1"><span class="rdot"></span>Da clic en Código para escanear</button><span class="rsep">·</span>';
    const ok = IDX && IDX.size, h = `${ind}${IDX ? (ok ? `Ubicaciones de ropa: ${IDX.size.toLocaleString('es-MX')} IDs${IDXF ? ' (' + esc(IDXF) + ')' : ''}` : 'Sin base de ubicaciones de ropa: pídele al jefe que la actualice') : 'Cargando ubicaciones…'}`;
    if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
  }
  function pintaUlt(nuevo) {
    const e = $('rult'); if (!e) return;
    const u = ULT;
    if (!u) { e.className = 'rult mini vacio'; e.innerHTML = `<span>Lo último que escanees aparece aquí con su ubicación.</span>`; return; }
    e.className = 'rult mini ' + u.tipo;
    e.innerHTML = u.id ? `${locHTML(u.L || [])}<div class="rinfo">${u.titulo ? `<em>${esc(u.titulo)}</em>` : ''}<b>${esc(u.id)}</b><span class="rta big">Talla ${esc(tl(u.id, u.ta))}</span><small>${esc(u.d || '')}</small>${otrasHTML(u.L || [])}</div>` : `<div class="rmsg"><b>${esc(u.titulo)}</b><span>${esc(u.sub || '')}</span></div>`;
    if (nuevo && !RM()) { e.classList.remove('rlate'); void e.offsetWidth; e.classList.add('rlate'); }
  }
  // Empezar de nuevo: no se guarda nada hasta la primera prenda (así no quedan sesiones vacías)
  async function nueva() {
    const s = ses(), n = (ESC || []).length;
    if (s && s.estado === 'activa' && n) {
      const r = await preguntarNueva(n); if (!r) return;
      if (r === 'borrar') await api.ropaDescartar(SID, ESC.map(y => y.eid)).catch(e => toast(e.message));
      else await api.ropaTerminar(SID).catch(e => toast(e.message));
    }
    NUEVA = true; ULT = null; MIOS = []; abrirSes('');
    toast('Sesión nueva lista. Escanea la primera prenda.');
    const mi = $('rmi'); if (mi && !TACTIL) mi.focus();
  }
  // ¿Crear nueva sesión sin guardar? → 'borrar' (se descarta lo escaneado), 'guardar' (queda en sesiones anteriores) o null
  function preguntarNueva(n) {
    return new Promise(ok => {
      const d = $('dlg');
      d.innerHTML = `<div class="dh"><h2>¿Crear una sesión nueva sin guardar?</h2></div><div class="db"><p style="margin:0">La sesión actual tiene ${pz(n)} escaneadas. Si la descartas, se borra todo lo escaneado y no se puede recuperar.</p>
        <div class="acc rnacc"><button class="btn" type="button" id="rnno">Cancelar</button><button class="btn" type="button" id="rnsi">Guardar y empezar nueva</button><button class="btn dan" type="button" id="rnbo">Empezar sin guardar</button></div></div>`;
      const fin = v => { d.close(); ok(v); };
      d.showModal(); $('rnno').onclick = () => fin(null); $('rnsi').onclick = () => fin('guardar'); $('rnbo').onclick = () => fin('borrar');
      d.addEventListener('cancel', () => ok(null), { once: true });
    });
  }

  // ---- celular: Por procesar (por ruta) y Procesado ----
  // ---- celular (Acomodar): mismo sistema que la lista de calzado: avance, filtros, buscador con escáner, ubicación y ruta ----
  const LUPA = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const PIN = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  const pkDe = g => (g.L[0] || [])[0] || '';
  const corto = pk => pk ? (/^\d+$/.test(pk) ? pk : pk.replace(/^(\D{3,4})\D*\s(\d+)$/, '$1 $2')) : 'S/U';
  const tileP = k => { if (!k) return '<span class="rpa no"><i>Sin ubicación</i></span>'; const m = String(k).match(/^(.*?)\s*(\d+)$/); return m ? `<span class="rpa"><b>${esc(m[2].padStart(2, '0'))}</b>${m[1].trim() ? `<i>${esc(m[1].trim())}</i>` : ''}</span>` : `<span class="rpa tx"><i>${esc(k)}</i></span>`; };
  const pasaQ = g => !QS || buscable([g.id, g.c, g.d, ubiTxt(g.L), 'T' + g.ta].join(' ')).includes(QS);
  const pasaP = g => PSEL === null || pkDe(g) === PSEL;
  const SEGK = 'tc:ropa:seg', esSeg = () => lsG(SEGK, '') === '1', alternar = () => { const v = !esSeg(); lsS(SEGK, v ? '1' : ''); return v; };
  // Un código leído en el celular: el de la prenda (ID+talla+$) o el de barras ya aprendido
  const resolver = raw => { raw = String(raw || '').trim().replace(/\s+/g, ''); const x = leerCodigo(raw); if (x) return x;
    if (ES_BARRAS(raw)) { const cb = raw.replace(/\$$/, ''), m = CODS.get(cb); if (m && m.id) return { c: cb, id: m.id, ta: m.ta }; if (m === undefined) return { cb }; return null; }
    return /^\d{5,8}$/.test(raw) ? { id: raw } : null; };
  const pideCodigo = async cb => { if (!api.codigo) return null; let m = null; try { m = await api.codigo(cb); } catch (e) {} CODS.set(cb, m); return m; };
  function marcaCodigo(x) {
    const G = grupos().filter(g => g.id === x.id && (!x.ta || g.ta === x.ta));
    if (!G.length) { sonido('no'); return { tipo: 'no', txt: `${x.id}${x.ta ? ' T ' + x.ta : ''} no está en esta sesión` }; }
    const g = G.find(g => g.ok < g.e.length); if (!g) { sonido('ya'); return { tipo: 'ya', txt: `${x.id} ya estaba procesada` }; }
    const y = g.e.find(z => !z.ok); acomodar(y.eid, true); sonido('ok');
    const c = cuenta(); return { tipo: 'ok', txt: `✓ ${g.id} · T ${g.ta} · Ubicado${g.e.length > 1 ? ` ${g.ok + 1} de ${g.e.length}` : ''}`, fin: c.pend - 1 <= 0 };
  }
  function enSeguido(raw) {
    const x = resolver(raw);
    if (x && x.cb) { pideCodigo(x.cb).then(m => { if (m && m.id) toast(marcaCodigo({ id: m.id, ta: m.ta }).txt); else toast(`Código ${x.cb} sin registrar: escanéalo una vez en la computadora.`); }); return { tipo: 'ya', txt: 'Revisando el código…' }; }
    if (!x) { sonido('no'); return { tipo: 'no', txt: `«${raw}» no es un código de prenda` }; }
    return marcaCodigo(x);
  }
  // Buscar lo escaneado: deja el ID en el buscador y resalta la tarjeta
  async function buscarCodigo(raw) {
    let x = resolver(raw);
    if (x && x.cb) { const m = await pideCodigo(x.cb); x = m && m.id ? { id: m.id, ta: m.ta } : null; if (!x) { sonido('no'); toast(`Código ${raw} sin registrar: escanéalo una vez en la computadora.`); return; } }
    if (!x) { sonido('no'); toast(`«${raw}» no es un código de prenda.`); return; }
    const g = grupos().find(g => g.id === x.id && (!x.ta || g.ta === x.ta)) || grupos().find(g => g.id === x.id);
    sonido(g ? 'ok' : 'no');
    if (!g) { toast(`${x.id} no está en esta sesión.`); return; }
    QS = x.id.toLowerCase(); FLT = g.ok < g.e.length ? FLT === 'ok' ? 'all' : FLT : 'all'; PSEL = null; const q = $('rq2'); if (q) q.value = x.id; pintar();
    setTimeout(() => { const e = document.querySelector(`#rcards .rcd[data-k="${CSS.escape(g.k)}"]`); if (e) { e.scrollIntoView({ block: 'center', behavior: RM() ? 'auto' : 'smooth' }); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); } }, 60);
  }
  const enCel = raw => { if (UNO && UNO.g) { unoEscaneo(raw); return; } if (esSeg()) { const r = enSeguido(raw); toast(r.txt); } else buscarCodigo(raw); };
  async function escaneoCel() {
    const c = await camara('Apunta al código de la prenda', { seguido: esSeg, onSeguido: enSeguido, alternar, segTxt: 'Cada prenda se marca como Ubicado', aviso: r => toast(r.txt) });
    if (c) buscarCodigo(c);
  }
  function hojaUbic() {
    const G = grupos('ubi'), M = new Map(); G.forEach(g => { const k = pkDe(g); if (!M.has(k)) M.set(k, []); M.get(k).push(g); });
    const it = (k, X, lab, tile) => { const n = X.reduce((a, g) => a + g.e.length, 0), f = X.reduce((a, g) => a + g.e.length - g.ok, 0);
      return `<button type="button" class="rpit" ${k === null ? 'data-all="1"' : `data-p="${esc(k)}"`} aria-pressed="${PSEL === k}">${tile}<span class="rpin2"><b>${esc(lab)}</b><small>${X.length} ${X.length === 1 ? 'ID' : 'IDs'} · ${pz(n)}</small></span><span class="rpst${f ? '' : ' ok'}">${f ? `Faltan ${f}` : '✓ Listo'}</span></button>`; };
    const np = [...M.keys()].filter(Boolean).length;
    const d = document.createElement('div'); d.className = 'rpsh-w';
    d.innerHTML = `<div class="rpbg"></div><div class="rpsh" role="dialog" aria-label="Ubicación"><div class="rpshd"><div><b>Ubicación</b><small>${np} ${np === 1 ? 'pasillo' : 'pasillos'} en la sesión · ${G.length} IDs</small></div><button type="button" class="rpx" aria-label="Cerrar">✕</button></div>
      <div class="rplist">${it(null, G, 'Todos los pasillos', '<span class="rpa all"><i>Todos</i></span>')}${[...M.entries()].map(([k, X]) => it(k, X, pasLabel(k), tileP(k))).join('')}</div></div>`;
    document.body.appendChild(d); document.documentElement.classList.add('plock');
    const cierra = () => { if (d.dataset.s) return; d.dataset.s = '1'; document.documentElement.classList.remove('plock'); removeEventListener('keydown', esc1); if (RM()) d.remove(); else { d.classList.add('sale'); setTimeout(() => d.remove(), 180); } }, esc1 = e => { if (e.key === 'Escape') cierra(); };
    addEventListener('keydown', esc1);
    d.querySelector('.rpbg').onclick = cierra; d.querySelector('.rpx').onclick = cierra;
    d.querySelector('.rplist').onclick = e => { const x = e.target.closest('[data-p],[data-all]'); if (!x) return; PSEL = x.dataset.all ? null : x.dataset.p; cierra(); pintar(); window.scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' }); };
    const sel = d.querySelector('[aria-pressed=true]'); if (sel) sel.scrollIntoView({ block: 'nearest' });
  }
  function pCel(b) {
    if (!SID) { b.dataset.m = ''; b.dataset.h = ''; b.innerHTML = `<div class="rvac"><b>Todavía no hay prendas escaneadas</b><span>Escanea en la computadora con tu mismo usuario: lo que escanees aparece aquí al instante, ordenado por ruta.</span>${hist()}</div>`; enlazarHist(b); return; }
    if (b.dataset.m !== 'cel') {
      b.dataset.m = 'cel';
      b.innerHTML = `<div class="rcel"><div class="rctl" id="rctl">
          <div class="rpgr"><div class="rring" aria-hidden="true"><svg viewBox="0 0 44 44"><circle class="rb" cx="22" cy="22" r="18"/><circle class="rv" id="rrv" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><b id="rpct">0%</b></div><div class="rpin"><b id="rpcap"></b><small id="rpmeta"></small></div><span class="rdesc"><button class="btn sm" type="button" id="rxls2">Excel</button><button class="btn sm" type="button" id="rtxt2">TXT</button></span></div>
          <div class="rchips" id="rchips"></div>
          <div class="rsrow"><div class="rsrch">${LUPA}<input id="rq2" type="search" placeholder="Buscar ID" aria-label="Buscar ID" autocomplete="off" spellcheck="false" inputmode="search"><button type="button" class="rsesc" id="rsesc" aria-label="Escanear código de la prenda">${ICONO_ESCANER}</button></div>
            <button class="rpbtn" id="rpb" type="button" aria-haspopup="dialog" aria-pressed="false">${PIN}<span id="rpbl">Ubicación</span></button></div>
          <div class="rord"><span>Orden</span><button type="button" class="rordb" id="rordb" aria-haspopup="menu" aria-expanded="false"><b id="rordl"></b><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
            <div class="rordm" id="rordm" role="menu" hidden>${ORDS.map(([k, t, d]) => `<button type="button" role="menuitemradio" class="rordo" data-ord="${k}"><span><b>${t}</b><small>${d}</small></span><i aria-hidden="true">✓</i></button>`).join('')}</div></div>
          <div class="ruta2" id="rruta" role="navigation" aria-label="Ruta de pasillos"></div>
          <div class="rfbar" id="rfbar" hidden><span id="rfdesc"></span><button type="button" id="rfclr">✕ Quitar filtros</button></div></div>
        <button class="btn pri big runob" type="button" id="runob">Ubicar una por una</button>
        <h2 class="rh2" id="rhp">Por procesar</h2><div id="rcards"></div>
        <details class="rproc" id="rproc"><summary id="rhk">Procesado</summary><div id="rok"></div></details><div id="rhist"></div></div>`;
      $('runob').onclick = () => unaPorUna();
      $('rq2').value = QS; $('rq2').oninput = () => { QS = buscable($('rq2').value); pintar(); };
      $('rxls2').onclick = () => excel(ses()); $('rtxt2').onclick = () => txt(ses());
      $('rsesc').onclick = escaneoCel; $('rpb').onclick = hojaUbic;
      { const m = $('rordm'), bo = $('rordb'), abre = v => { m.hidden = !v; bo.setAttribute('aria-expanded', String(v)); };
        bo.onclick = e => { e.stopPropagation(); abre(m.hidden); };
        m.onclick = e => { const x = e.target.closest('[data-ord]'); if (!x) return; lsS(ORDK, x.dataset.ord); abre(false); VISTO = new Set(); pintar(); window.scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' }); };
        if (!ORDD) { ORDD = true; document.addEventListener('click', e => { const mm = document.getElementById('rordm'); if (mm && !mm.hidden && !e.target.closest('.rord')) { mm.hidden = true; const b2 = document.getElementById('rordb'); if (b2) b2.setAttribute('aria-expanded', 'false'); } }); } }
      $('rfclr').onclick = () => { FLT = 'all'; PSEL = null; QS = ''; $('rq2').value = ''; pintar(); };
      $('rchips').onclick = e => { const x = e.target.closest('[data-f]'); if (!x) return; FLT = FLT === x.dataset.f ? 'all' : x.dataset.f; pintar(); };
      b.querySelector('.rcel').onclick = e => { if (e.target.closest('[data-fin]')) { hojaFin(); return; } if (e.target.closest('[data-can]')) { cancelarDev(); return; } const x = e.target.closest('[data-ok]'); if (x) acomodar(x.dataset.ok, x.dataset.si === '1'); };
      $('rruta').onclick = e => { const x = e.target.closest('[data-rp]'); if (!x) return; const g = document.querySelector(`#rcards .rgp[data-pk="${CSS.escape(x.dataset.rp)}"]`); if (g) window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - ($('rctl').offsetHeight + 8), behavior: RM() ? 'auto' : 'smooth' }); };
      // Barra fija: al bajar se encoge (como en la lista de calzado) y los encabezados de pasillo se pegan debajo
      const ctl = $('rctl');
      if (ROBS) ROBS.disconnect(); ROBS = new ResizeObserver(() => { if (!document.body.contains(ctl)) return; const t = document.getElementById('top'), th = t && t.offsetHeight && getComputedStyle(t).position === 'sticky' ? t.offsetHeight : 0; document.documentElement.style.setProperty('--rtop', th + 'px'); document.documentElement.style.setProperty('--rctlh', ctl.offsetHeight + 'px'); }); ROBS.observe(ctl);
      const sc = () => { if (!document.body.contains(ctl)) { removeEventListener('scroll', sc); return; } { const mn = ctl.classList.contains('mini'); if (mn ? scrollY < 60 : scrollY > 140) ctl.classList.toggle('mini', !mn); }
        // la ruta marca el pasillo que se está viendo
        const lim = ctl.getBoundingClientRect().bottom + 30; let cur = null; document.querySelectorAll('#rcards .rgp').forEach(g => { if (g.getBoundingClientRect().top <= lim) cur = g.dataset.pk; });
        const rr = $('rruta'); if (rr) { const fst = rr.querySelector('[data-rp]'); rr.querySelectorAll('[data-rp]').forEach(x => { const on = cur === null ? x === fst : x.dataset.rp === cur; if (on !== x.classList.contains('cur')) { x.classList.toggle('cur', on); if (on) rr.scrollTo({ left: Math.max(0, x.offsetLeft - 40), behavior: RM() ? 'auto' : 'smooth' }); } }); } };
      addEventListener('scroll', sc, { passive: true }); sc();
    }
    const c = cuenta(), s = ses(), all = grupos();
    const pc = c.n ? Math.round(c.ok / c.n * 100) : 0;
    $('rpct').innerHTML = `${pc}<small>%</small>`; $('rpct').classList.toggle('c3', pc >= 100); $('rrv').style.strokeDashoffset = String(100 - pc); $('rrv').classList.toggle('ok', c.n > 0 && !c.pend);
    $('rpcap').textContent = c.n ? `${c.ok} de ${pz(c.n)} procesadas` : 'Sin prendas todavía';
    const meta = `${s && s.estado === 'activa' ? '<i class="rvivo"></i>en vivo' : 'sesión terminada'}${s && s.de !== yo().uid ? ' · ' + esc(s.deNombre) : ''}${c.pend ? ` · faltan ${pz(c.pend)}` : c.n ? ' · ✓ todo procesado' : ''}`;
    if ($('rpmeta').dataset.h !== meta) { $('rpmeta').innerHTML = meta; $('rpmeta').dataset.h = meta; }
    const nSin = all.filter(g => !pkDe(g)).reduce((a, g) => a + g.e.length - g.ok, 0), nRep = all.filter(g => g.e.length > 1).length;
    const tile = (k, t, v, cl) => `<button type="button" class="rtile ${cl}" data-f="${k}" aria-pressed="${FLT === k}"><b>${v}</b><span>${t}</span></button>`;
    const chH = tile('pend', 'Pendientes', c.pend, 'pp') + tile('ok', 'Procesado', c.ok, 'pk') + tile('rep', 'Repetidas', nRep, 'rp2') + tile('sin', 'Sin ubicar', nSin, 'su');
    if ($('rchips').dataset.h !== chH) { $('rchips').innerHTML = chH; $('rchips').dataset.h = chH; }
    { const o = ORD(); $('rordl').textContent = ORDS.find(x => x[0] === o)[1]; document.querySelectorAll('#rordm [data-ord]').forEach(x => x.setAttribute('aria-checked', String(x.dataset.ord === o))); }
    $('rpbl').textContent = PSEL === null ? 'Ubicación' : PSEL ? pasLabel(PSEL) : 'Sin ubicación'; $('rpb').setAttribute('aria-pressed', String(PSEL !== null));
    const fd = [PSEL !== null && (PSEL ? pasLabel(PSEL) : 'Sin ubicación'), { pend: 'Por procesar', ok: 'Procesado', rep: 'Repetidas', sin: 'Sin ubicación' }[FLT], QS && `Búsqueda “${QS}”`].filter(Boolean);
    $('rfbar').hidden = !fd.length; $('rfdesc').textContent = fd.length ? 'Filtrando: ' + fd.join(' · ') : '';
    const G = all.filter(g => pasaQ(g) && pasaP(g) && (FLT !== 'rep' || g.e.length > 1) && (FLT !== 'sin' || !pkDe(g)));
    const PEN = FLT === 'ok' ? [] : G.filter(g => g.ok < g.e.length), OK = FLT === 'pend' || FLT === 'sin' ? [] : G.filter(g => g.ok > 0);
    $('runob').hidden = !c.pend; $('runob').textContent = `Ubicar una por una (${pz(c.pend)})`;
    $('rhp').hidden = FLT === 'ok'; $('rcards').hidden = FLT === 'ok';
    $('rhp').textContent = `Por procesar · ${pz(PEN.reduce((a, g) => a + g.e.length - g.ok, 0))}`; $('rhk').textContent = `Procesado · ${pz(OK.reduce((a, g) => a + g.ok, 0))}`;
    $('rproc').hidden = FLT === 'pend' || FLT === 'sin'; if (FLT === 'ok') $('rproc').open = true;
    const P = [], plano = ORD() !== 'ubi'; if (plano) { if (PEN.length) P.push({ pk: '', G: PEN, plano: true }); } else PEN.forEach(g => { const pk = pkDe(g); let p = P.find(x => x.pk === pk); if (!p) P.push(p = { pk, G: [] }); p.G.push(g); });
    const rh = !plano && P.length > 1 ? P.map((p, j) => (j ? '<span class="rsep">›</span>' : '') + `<button type="button" class="rp${j === 0 ? ' cur' : ''}" data-rp="${esc(p.pk)}">${esc(corto(p.pk))}</button>`).join('') : '';
    if ($('rruta').dataset.h !== rh) { $('rruta').innerHTML = rh; $('rruta').dataset.h = rh; } $('rruta').hidden = !rh;
    const filtrando = !!(QS || PSEL !== null || FLT !== 'all');
    const cardsH = P.map(p => `<section class="rgp" data-pk="${esc(p.pk)}">${p.plano ? '' : `<div class="rgh"><b>${esc(pasLabel(p.pk))}</b><span>${pz(p.G.reduce((a, g) => a + g.e.length - g.ok, 0))}</span></div>`}` +
      p.G.map(g => { const falta = g.e.length - g.ok, sig = g.e.find(y => !y.ok);
        return `<article class="rcd${VISTO.size && !VISTO.has(g.k) ? ' nuevo' : ''}" data-k="${esc(g.k)}">${locHTML(g.L)}<div class="rci"><div class="rcl"><b>${esc(g.id)}</b><span class="rta">T ${esc(tl(g.id, g.ta))}</span>${falta > 1 ? `<span class="rx">×${falta}</span>` : ''}</div><small>${esc(g.d || '')}</small>${otrasHTML(g.L)}<button type="button" class="rbok" data-ok="${esc(sig.eid)}" data-si="1">${ICU}Ubicar${falta > 1 ? ` <i>1 de ${falta}</i>` : ''}</button></div></article>`; }).join('') + '</section>').join('')
      || (filtrando ? '<p class="vacio">Nada por procesar con estos filtros.</p>'
        : !c.n && miActiva() ? `<div class="tfcard"><h3>Sin prendas</h3><p>Borraste todo lo escaneado. Puedes seguir escaneando en la computadora o cancelar la devolución.</p><div class="acc rnacc"><button class="btn dan pri" type="button" data-can="1">Cancelar devolución</button></div></div>`
        : `<div class="rlisto">✓ Todo procesado${c.n ? '' : '. Escanea en la computadora y aquí aparece.'}</div>${c.n && miActiva() ? '<button class="btn pri big tfbtn" type="button" data-fin="1">Terminar devolución</button>' : ''}`);
    const box = $('rcards');
    if (box.dataset.h !== cardsH) {
      const antes = new Map([...box.querySelectorAll('.rcd')].map(e => [e.dataset.k, e.getBoundingClientRect().top]));
      box.innerHTML = cardsH; box.dataset.h = cardsH;
      if (!RM() && antes.size) box.querySelectorAll('.rcd').forEach(e => { const y0 = antes.get(e.dataset.k); if (y0 == null) return; const dy = y0 - e.getBoundingClientRect().top; if (Math.abs(dy) > 2) e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); });
      VISTO = new Set(all.map(g => g.k));
    }
    const okH = OK.sort((a, b) => b.tok - a.tok).map(g => { const ult = [...g.e].reverse().find(y => y.ok);
      return `<div class="rokr"><span class="rokc">✓</span><b>${esc(g.id)}</b><span class="rta">T ${esc(tl(g.id, g.ta))}</span>${g.ok > 1 ? `<span class="rx">×${g.ok}</span>` : ''}<small>${esc(ubiTxt(g.L))} · ${hora(g.tok)}</small><button type="button" class="lk" data-ok="${esc(ult.eid)}" data-si="0" aria-label="Regresar ${esc(g.id)} a por procesar">Deshacer</button></div>`; }).join('') || `<p class="vacio">${filtrando ? 'Nada procesado con estos filtros.' : 'Aquí se van juntando las prendas que marques como Ubicado.'}</p>`;
    if ($('rok').dataset.h !== okH) { $('rok').innerHTML = okH; $('rok').dataset.h = okH; }
    const hh = hist(); if ($('rhist').dataset.h !== hh) { $('rhist').innerHTML = hh; $('rhist').dataset.h = hh; enlazarHist($('rhist')); }
    if (UNO) pintaUno();
    // al procesar la última prenda sube la hoja para terminar (una vez por sesión y firma)
    const sf = miActiva(), k = SID + '|' + firma();
    if (sf && c.n && !c.pend && PEND0 > 0 && HOJA_VISTA !== k && !filtrando) { HOJA_VISTA = k; setTimeout(() => { if (!UNO) hojaFin(); }, 350); }
    PEND0 = c.pend; pintaFin();
  }
  // Una prenda cuenta una sola vez: un doble toque en Ubicar (o un reintento) no la suma dos veces ni a la sesión ni a la productividad.
  const EN_C = new Set();
  async function aco(ids, si) {
    const L = ids.filter(e => { if (EN_C.has(e)) return false; const y = (ESC || []).find(x => x.eid === e); return !(y && !!y.ok === !!si); });
    if (!L.length) return false;
    L.forEach(e => EN_C.add(e));
    try { await api.ropaAcomodar(SID, L, si); return true; } finally { L.forEach(e => EN_C.delete(e)); }
  }
  async function acomodar(eid, si) {
    try { tic(); if (!(await aco([eid], si))) return; try { navigator.vibrate && navigator.vibrate(si ? 25 : 10); } catch (e) {} } catch (e) { toast(e.message); }
  }
  function hist() {
    const L = (SES || []).filter(s => s.de === yo().uid && s.id !== SID && s.n > 0).slice(0, 8); if (!L.length) return '';
    return `<h2 class="rh2">Sesiones anteriores</h2><div class="rhl">${L.map(s => `<button type="button" class="rhi" data-ses="${esc(s.id)}"><b>${new Date(ms(s.creada)).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · ${hora(s.creada)}</b><small>${pz(s.ok || 0)} procesado · ${pz(Math.max(0, (s.n || 0) - (s.ok || 0)))} por procesar · ${s.estado === 'activa' ? 'en curso' : 'cerrada'}</small></button>`).join('')}</div>`;
  }
  function enlazarHist(el) { el.querySelectorAll('[data-ses]').forEach(x => { x.onclick = () => { abrirSes(x.dataset.ses); window.scrollTo(0, 0); }; }); }

  // Una por una: la ubicación en grande, Ubicado y pasa a la siguiente de la ruta
  function unaPorUna() { UNO = { salt: new Set(), tot: cuenta().pend, hechas: [], ok0: cuenta().ok }; pintaUno(); }
  // Ubicar una por una: una prenda a la vez en orden de ruta, con su ubicación grande, la ruta, lo que sigue y escáner para confirmar
  async function unoMarca(g) {
    const ids = g.e.filter(y => !y.ok).map(y => y.eid); if (!ids.length) return;
    UNO.hechas.push(ids); 
    try { tic(); if (!(await aco(ids, true))) return; try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} sonido('ok'); } catch (e) { toast(e.message); }
  }
  async function unoDeshacer() { const ids = UNO && UNO.hechas.pop(); if (!ids) return; try { tic(); if (!(await aco(ids, false))) return; sonido('des'); } catch (e) { toast(e.message); } }
  function unoEscaneo(raw) {
    const g = UNO && UNO.g; if (!g) return;
    const fin = x => { if (!x) { sonido('no'); toast(`«${raw}» no es un código de prenda.`); return; }
      if (x.id === g.id && (!x.ta || x.ta === g.ta)) { unoMarca(g); return; }
      sonido('no'); toast(`No es esta prenda: escaneaste ${x.id}${x.ta ? ' T ' + x.ta : ''}. Busca la ${g.id} T ${g.ta}.`); };
    const x = resolver(raw);
    if (x && x.cb) pideCodigo(x.cb).then(m => fin(m && m.id ? { id: m.id, ta: m.ta } : null)); else fin(x);
  }
  // Incidencia de una prenda (dañada, faltante, etiqueta incorrecta…): foto + motivo; le llega al jefe en Avisos e incidencias
  function incidencia(g) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const d = document.createElement('div'); d.className = 'rpsh-w';
      d.innerHTML = `<div class="rpbg"></div><div class="rpsh" role="dialog" aria-label="Incidencia"><div class="rpshd"><div><b>¿Qué pasó con esta prenda?</b><small>${esc(g.id)} · T ${esc(tl(g.id, g.ta))}</small></div><button type="button" class="rpx" aria-label="Cancelar">✕</button></div>
        <div class="rplist"><div class="inch">${['Dañada', 'Manchada', 'Faltante', 'Etiqueta incorrecta', 'Sin ubicación real', 'Otro'].map(x => `<button type="button" data-m="${x}" aria-pressed="false">${x}</button>`).join('')}</div>
        <textarea id="incn" rows="2" maxlength="140" placeholder="Detalle (opcional)"></textarea><button type="button" class="btn pri big" id="inok">Mandar al jefe</button></div></div>`;
      document.body.appendChild(d); let sel = '';
      const cierra = () => d.remove(); d.querySelector('.rpbg').onclick = cierra; d.querySelector('.rpx').onclick = cierra;
      d.querySelector('.inch').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; sel = sel === b.dataset.m ? '' : b.dataset.m; d.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === sel))); };
      d.querySelector('#inok').onclick = async () => {
        const nota = [sel, d.querySelector('#incn').value.trim()].filter(Boolean).join(': ').slice(0, 140), bt = d.querySelector('#inok'); bt.disabled = true; bt.textContent = 'Subiendo foto…';
        try {
          const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
          c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
          const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)), r = await api.subirFoto(blob, { dias: 30 });
          await api.avisoJefes({ tipo: 'def', ropa: SID, foto: r.id, titulo: 'Incidencia en ropa', cuerpo: `ID ${g.id} · Talla ${tl(g.id, g.ta)}${g.d ? ' · ' + g.d : ''}\n${ubiTxt(g.L)}${nota ? '\nIncidencia: ' + nota : ''}\nReporta: ${yo().nombre}` });
          cierra(); toast('Incidencia enviada al jefe.');
        } catch (e) { bt.disabled = false; bt.textContent = 'Mandar al jefe'; toast('No se pudo mandar: ' + e.message); }
      };
    };
    window.tcAbrirCamara ? window.tcAbrirCamara(inp) : inp.click();
  }
  function pintaUno() {
    const cola = grupos().filter(g => g.ok < g.e.length), c = cuenta();
    let o = document.querySelector('.runo');
    // posición: se queda en la misma prenda; si ya se procesó, pasa a la que tomó su lugar
    let i = UNO.k ? cola.findIndex(g => g.k === UNO.k) : -1; if (i < 0) i = Math.min(UNO.i || 0, cola.length - 1);
    if (i >= 0 && UNO.salt.has(cola[i].k) && !UNO.nav) { const j = cola.findIndex((g, n) => n > i && !UNO.salt.has(g.k)); const j2 = j >= 0 ? j : cola.findIndex(g => !UNO.salt.has(g.k)); i = j2; }
    if (!cola.length || i < 0) {
      UNO.g = null;
      if (o) { const hoy = c.ok - (UNO.ok0 || 0); o.innerHTML = `<div class="runc fin"><div class="rfo">✓</div><h2>${c.pend ? 'Revisa las que saltaste' : 'Todo procesado'}</h2><p>${hoy > 0 ? `Acomodaste ${pz(hoy)} en esta vuelta. ` : ''}${pz(c.ok)} procesado${c.pend ? ' · ' + pz(c.pend) + ' por procesar' : ''}.</p>${c.pend ? '<button class="btn big" type="button" id="runr">Ver las saltadas</button>' : ''}<button class="btn pri big" type="button" id="runx">Listo</button></div>`;
        o.querySelector('#runx').onclick = () => cerrarUno(); const rr = o.querySelector('#runr'); if (rr) rr.onclick = () => { UNO.salt = new Set(); UNO.k = ''; UNO.i = 0; pintaUno(); };
        try { navigator.vibrate && navigator.vibrate([30, 50, 60]); } catch (e) {} }
      return;
    }
    if (!o) { o = document.createElement('div'); o.className = 'runo'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Ubicar una por una'); document.body.appendChild(o); if (window.tcAtras) UNO.at = window.tcAtras.abrir(() => cerrarUno(true)); }
    UNO.nav = false;
    const g = cola[i], sig = cola.slice(i + 1).find(x => !UNO.salt.has(x.k)), falta = g.e.length - g.ok, k0 = o.dataset.k;
    UNO.g = g; UNO.k = g.k; UNO.i = i; o.dataset.k = g.k;
    const tot = Math.max(UNO.tot, c.pend), hechos = Math.max(0, tot - c.pend);
    const p = g.L[0] || [], pk = p[0] || '', num = /^\d+$/.test(pk) ? pk : (String(pk).match(/\d+$/) || [''])[0], tipo = pk ? (num ? pasLabel(pk).slice(0, pasLabel(pk).length - num.length).trim() : '') : '';
    const enPas = cola.filter(x => ((x.L[0] || [])[0] || '') === pk).reduce((a, x) => a + x.e.length - x.ok, 0);
    const AL = grupos('ubi'), R = []; AL.forEach(x => { const k = (x.L[0] || [])[0] || ''; if (!R.includes(k)) R.push(k); });
    const listo = k => !cola.some(x => ((x.L[0] || [])[0] || '') === k), ri = R.indexOf(pk);
    const ruta = R.map((k, j) => `<span class="rur${j === ri ? ' on' : listo(k) ? ' ya' : ''}">${esc(corto(k))}</span>`).join('<i>›</i>');
    const nv = navDe(p[4]), cel = [['Cara', p[1]], ['Tramo', p[2]], ['Nivel', p[3]]].filter(x => x[1]);
    const largo = v => String(v).length > 3 ? ' lg' : '';
    const loc = pk ? `<section class="u2loc"><div class="u2lh"><span>Ubicación principal</span>${ORD() === 'ubi' ? `<em>${enPas > 1 ? `${pz(enPas)} en este pasillo` : 'Última en este pasillo'}</em>` : ''}</div>
        <div class="u2lr" style="grid-template-columns:minmax(0,1.35fr) repeat(${cel.length},minmax(0,1fr))"><div class="u2lp"><small>${esc(tipo || (num ? 'Pasillo' : 'Ubicación'))}</small><b class="${num ? '' : 'tx'}">${esc(num || pasLabel(pk))}</b></div>${cel.map(x => `<div><small>${x[0]}</small><b class="${largo(x[1])}">${esc(x[1])}</b></div>`).join('')}</div></section>`
      : `<section class="u2loc sin"><div class="u2lh"><span>Sin ubicación</span></div><p>Este ID no está en la base de ubicaciones. Déjala en la mesa de pendientes o avisa al encargado.</p></section>`;
    const otras = g.L.slice(1).map(q => `<div class="u2ol"><b>${esc(pasLabel(q[0]))}</b>${[['Nave', navDe(q[4])], ['Cara', q[1]], ['Tramo', q[2]], ['Nivel', q[3]]].filter(x => x[1]).map(x => `<span><small>${x[0]}</small>${esc(x[1])}</span>`).join('')}</div>`).join('');
    const desc = String(g.d || '').split('·').map(x => x.trim()).filter(Boolean);
    const cod = codigoTxt(g.e.find(y => !y.ok) || g.e[0]);
    const BK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    o.innerHTML = `<div class="runc u2">
      <div class="u2top"><button type="button" class="u2back" id="runx">${BK}<path d="m15 18-6-6 6-6"/></svg>Lista</button>
        <div class="u2nav"><button type="button" id="u2p" aria-label="Anterior"${i ? '' : ' disabled'}>${BK}<path d="m15 18-6-6 6-6"/></svg></button><b>${i + 1} / ${cola.length}</b><button type="button" id="u2n" aria-label="Siguiente"${i < cola.length - 1 ? '' : ' disabled'}>${BK}<path d="m9 18 6-6-6-6"/></svg></button></div>
        <div class="u2pen"><b>${c.pend.toLocaleString("es-MX")}</b><small>pendientes</small></div><button type="button" class="u2sc" id="rues" aria-label="Escanear la etiqueta para confirmar">${ICONO_ESCANER}</button></div>
      <div class="u2rw">${nv ? `<span class="u2nv"><small>Nave</small><b>${esc(nv)}</b></span>` : ''}<div class="u2rr"><div class="u2rx"><span>${pk && R.length > 1 && ORD() === 'ubi' ? `Pasillo ${ri + 1} de ${R.length}` : 'Avance'}</span><b>${hechos} de ${tot}</b></div><div class="runp"><i style="width:${tot ? hechos / tot * 100 : 0}%"></i></div></div></div>
      <div class="runb${k0 && k0 !== g.k && !RM() ? ' sig' : ''}">
        ${loc}${otras ? `<section class="u2otr"><h4>Otras ubicaciones</h4>${otras}</section>` : ''}
        <section class="u2id"><div class="u2idm"><small>ID</small><div class="u2idr"><b>${esc(g.id)}</b><button type="button" class="u2cp" id="u2cp" aria-label="Copiar ID"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button></div>
          <p>${desc.length ? `<b>${esc(desc[0])}</b> ${esc(desc.slice(1).join(', '))}` : '<span class="u2sd">Sin descripción en la base</span>'}</p></div>
          <div class="u2pz"><small>${falta > 1 ? 'Piezas' : 'Pieza'}</small><b>${falta}</b></div></section>
        <section class="u2g"><div><small>Talla</small><b>${esc(tl(g.id, g.ta))}</b></div><div><small>Código de la etiqueta</small><b class="u2cod">${esc(cod)}</b></div></section>
        ${ORD() === 'ubi' && R.length > 1 ? `<section class="u2rt"><small>Ruta</small><div class="rurt">${ruta}</div></section>` : ''}
        <div class="rusg">${sig ? `<small>Sigue</small><span>${esc(ubiTxt(sig.L))}</span><b>${esc(sig.id)} · T ${esc(tl(sig.id, sig.ta))}</b>` : '<small>Sigue</small><span>Es la última de la ruta ' + fig('fiesta') + '</span>'}</div>
        ${UNO.hechas.length ? '<button type="button" class="lk u2und" id="rund">↶ Deshacer el último Ubicado</button>' : ''}
      </div>
      <div class="u2acts"><p class="u2hint">Desliza a la derecha para saltar <span class="u2fl" aria-hidden="true"><i><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></i><i><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></i><i><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></i></span></p>
        <button class="u2b ok" type="button" id="runk"><svg class="u2hg" width="64" height="58" viewBox="0 0 48 44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="u2rl" d="M2 3h44"/><g class="u2pc"><path d="M24 14v-3a3 3 0 1 0-3-3"/><path d="M15 17l-8 4 3.5 5.5 4-2V37h19V24.5l4 2L41 21l-8-4c-1.2 2.6-3.2 3.8-6.9 3.8S16.2 19.6 15 17z"/></g></svg><span>Ubicar${falta > 1 ? ` (${falta})` : ''}</span></button></div></div>`;
    o.querySelectorAll('.u2lr b').forEach(b => { let f = parseFloat(getComputedStyle(b).fontSize), n = 0; while (b.scrollWidth > b.clientWidth + 1 && f > 22 && n < 40) { f -= 3; b.style.fontSize = f + 'px'; n++; } });
    o.querySelector('#runx').onclick = () => cerrarUno();
    const und = o.querySelector('#rund'); if (und) und.onclick = unoDeshacer;
    o.querySelector('#u2p').onclick = () => { UNO.k = cola[i - 1].k; UNO.nav = true; pintaUno(); };
    o.querySelector('#u2n').onclick = () => { UNO.k = cola[i + 1].k; UNO.nav = true; pintaUno(); };
    o.querySelector('#u2cp').onclick = () => { try { navigator.clipboard.writeText(g.id); toast('ID copiado'); } catch (e) {} };
    const ubGo = (b, ms, f) => { if (b.dataset.go) return; if (RM()) { f(); return; } b.dataset.go = '1'; b.classList.add('go'); { const sp = b.querySelector('span'); if (sp && b.id === 'runk') sp.textContent = sp.textContent.replace('Ubicar', 'Ubicado'); } setTimeout(() => { if (UNO) f(); }, ms); };   // deja ver la animación del botón y luego avanza
    const saltar = () => { UNO.salt.add(g.k); const j = cola.findIndex((x, n) => n > i && !UNO.salt.has(x.k)); const j2 = j >= 0 ? j : cola.findIndex(x => !UNO.salt.has(x.k)); if (j2 < 0) { UNO.i = -1; UNO.k = ''; } else { UNO.k = cola[j2].k; UNO.nav = true; } pintaUno(); };
    // Deslizar a la derecha = saltar (queda en "Revisa las que saltaste")
    const cu = o.querySelector('.runb'); let t0 = null;
    cu.addEventListener('touchstart', e => { t0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    cu.addEventListener('touchend', e => { if (!t0 || cu.dataset.go) return; const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y; t0 = null;
      if (dx > 80 && Math.abs(dy) < dx / 2) { if (RM()) { saltar(); return; } cu.dataset.go = '1'; cu.classList.add('u2sk'); setTimeout(() => { if (UNO) saltar(); }, 220); } }, { passive: true });
    o.querySelector('#runk').onclick = e => ubGo(e.currentTarget, 720, () => { UNO.k = ''; unoMarca(g); });
    o.querySelector('#rues').onclick = async () => { const v = await camara(`Escanea ${cod} - ${tallaEq(INV, g.id, g.ta, EQ) || g.ta}`); if (v) unoEscaneo(v); };
  }
  function cerrarUno(desdeAtras) { const at = UNO && UNO.at; UNO = null; const o = document.querySelector('.runo'); if (o) o.remove(); if (at && window.tcAtras) window.tcAtras.quitar(at, desdeAtras === true);
    const c = cuenta(); if (!desdeAtras && c.n && !c.pend && miActiva()) setTimeout(hojaFin, 300); }

  // ---- jefe: avance de todas las sesiones ----
  function pJefe(b) {
    b.dataset.m = 'jefe';
    (SES || []).filter(s => !s.n && (s.estado !== 'activa' || Date.now() - ms(s.act || s.creada) > 12 * 3600e3)).forEach(s => { if (api.ropaBorrar && !BORRADAS.has(s.id)) { BORRADAS.add(s.id); api.ropaBorrar(s.id).catch(() => {}); } });
    const L = (SES || []).filter(s => s.n > 0), hoy = L.filter(s => new Date(ms(s.creada)).toDateString() === new Date().toDateString());
    const ok = hoy.reduce((a, s) => a + (s.ok || 0), 0), n = hoy.reduce((a, s) => a + (s.n || 0), 0);
    const h = `<div class="rjx"><div class="rcnt2"><div class="rcpp"><small>Por procesar hoy</small><b>${pz(n - ok)}</b></div><div class="rcpk"><small>Procesado hoy</small><b>${pz(ok)}</b></div></div>
      <p class="nota">Ubicaciones de ropa: ${IDX ? `${IDX.size.toLocaleString('es-MX')} IDs${IDXF ? ' · ' + esc(IDXF) : ''}` : 'cargando…'} <button class="lk" type="button" id="ridx">Actualizar ubicaciones de ropa</button></p>
      <div class="rjl">${L.map(s => { const p = s.n ? Math.round((s.ok || 0) / s.n * 100) : 0;
        return `<button type="button" class="rjs" data-ses="${esc(s.id)}">${cx.avatar ? cx.avatar({ nombre: s.deNombre }, 40) : ''}<span class="rjt"><b>${esc(s.deNombre || '')}</b><small>${new Date(ms(s.creada)).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · ${hora(s.creada)} · ${pz(s.ok || 0)} procesado · ${pz((s.n || 0) - (s.ok || 0))} por procesar</small><span class="rjb"><i style="width:${p}%"></i></span></span><span class="rjp ${s.estado === 'activa' ? 'viva' : ''}">${s.estado === 'activa' ? '<i class="rvivo"></i>en vivo' : p + '%'}</span></button>`; }).join('') || '<p class="vacio">Todavía no hay devolución de ropa escaneada.</p>'}</div></div>`;
    if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h;
      b.querySelectorAll('[data-ses]').forEach(x => { x.onclick = () => { MODO = 'cel'; abrirSes(x.dataset.ses); }; });
      $('ridx').onclick = async () => { try { await revisarIndice(true); IDX = null; await cargarIndice(); } catch (e) { toast(e.message); } };
    }
  }

  // ---- TXT "salida": un renglón por pieza con ID + talla×2 (2 dígitos) + $, sin cantidades ----
  // Nunca letras en el TXT: si la talla viene con letra (M), se traduce con el inventario; si no se puede, la prenda no sale
  const codigoTxt = y => { let ta = String(y.ta || '').replace(',', '.').trim(); if (!/^\d+(\.\d+)?$/.test(ta)) ta = tallaDeEq(INV, y.id, ta, EQ) || '';
    const n = parseFloat(ta); if (isFinite(n) && n > 0) return String(y.id) + String(Math.round(n * 2)).padStart(2, '0') + '$';
    return RX.test(String(y.c || '')) ? String(y.c) : null; };
  async function txt(s) {
    if (!s || !ESC || !ESC.length) { toast('Todavía no hay piezas en esta sesión.'); return; }
    try {
      await cargaInv(); const T0 = [...ESC].sort((a, b) => ms(a.t) - ms(b.t)), L = T0.map(codigoTxt).filter(Boolean), sin = T0.filter(y => !codigoTxt(y));
      if (sin.length) toast(`${sin.length} ${sin.length === 1 ? 'prenda no sale' : 'prendas no salen'} en el TXT porque su talla no se pudo pasar a número: ${sin.slice(0, 5).map(y => y.id + ' ' + y.ta).join(', ')}`);
      if (!L.length) return;
      const blob = new Blob([L.join('\r\n') + '\r\n'], { type: 'text/plain' });
      if (window.tcGuardar) await window.tcGuardar(blob, 'salida.txt');
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'salida.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000); }
      // queda guardado en la sesión (así el celular sabe que ya se bajó); solo cuenta en la computadora
      if (s.id === SID && s.estado === 'activa' && s.de === yo().uid && !TACTIL && api.ropaTxt) api.ropaTxt(SID, firma()).catch(() => {});
      return true;
    } catch (e) { toast(e.message); }
  }
  // ---- Excel: una fila por pieza, con su estado ----
  async function excel(s) {
    if (!s || !ESC) return;
    try {
      const X = await cargarXLSX();
      const rows = ESC.map(y => { const L = locsDe(y), p = L[0] || [];
        return { Hora: hora(y.t), ID: y.id, Talla: tallaEq(INV, y.id, y.ta, EQ) || y.ta, 'Talla sistema': y.ta, 'Código': y.c, Pasillo: p[0] || '', Cara: p[1] || '', Tramo: p[2] || '', Nivel: p[3] || '', 'Otras ubicaciones': L.slice(1).map(q => q.filter(Boolean).join(' ')).join(' / '), 'Descripción': y.d || '', Estado: y.ok ? 'Procesado' : 'Por procesar', 'Hora ubicado': y.ok ? hora(y.ok) : '' }; });
      const c = cuenta(), res = [{ Concepto: 'Procesado', Piezas: c.ok }, { Concepto: 'Por procesar', Piezas: c.pend }, { Concepto: 'Total escaneado', Piezas: c.n }];
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, X.utils.json_to_sheet(res), 'Resumen');
      X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rows), 'Piezas');
      const nom = `devolucion_ropa_${(s.deNombre || '').split(' ')[0]}_${new Date(ms(s.creada)).toISOString().slice(0, 16).replace(/[T:]/g, '-')}.xlsx`;
      const blob = new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/octet-stream' });
      if (window.tcGuardar) return window.tcGuardar(blob, nom);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
    } catch (e) { toast(e.message); }
  }

  // Base actualizada por el jefe: se recargan solo esos datos; la sesión y lo escaneado siguen igual
  addEventListener('tc:bases', e => { const q = e.detail && e.detail.que; if (!$('rbody')) { if (q === 'inventario') INV = null; if (q === 'ropa') IDX = null; return; }
    if (q === 'inventario') { INV = null; cargaInv(); } if (q === 'ropa') cargarIndice(); });
  return { montar, salir, pintar, leerCodigo, revisar: () => revisarIndice(), _escanear: escanear };
}
