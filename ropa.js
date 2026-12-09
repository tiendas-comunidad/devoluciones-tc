// Devolución de ropa: se escanea en la computadora (escáner inalámbrico) y llega en vivo al celular.
// Código de cada prenda: ID + talla×2 (2 dígitos) + "$"  →  131258006$ = ID 1312580, talla 03.
// Cada tanda se acomoda por ruta (pasillo, cara, tramo, nivel) con la misma base de ubicaciones que el calzado.
import { esc } from './comun.js';
import { sonido } from './escaner.js';
import { crearMotor, mapaUBP, cargarXLSX } from './generacion.js';

const RX = /^(\d{5,8})(\d{2})\$$/;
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
  let SES = null, ERR = '', SID = '', ESC = null, stopS = null, stopE = null, IDX = null, IDXF = '', MODO = '', TV = 0, UNO = null, VISTO = new Set();
  const BORRADAS = new Set();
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
    const motor = crearMotor(DB, mapaUBP(ub)), h = n => DB.headers.find(x => norm(x) === n);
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
  function montar(main) {
    MODO = yo().jefe ? 'cel' : lsG('tc:ropa:modo', innerWidth >= 900 ? 'pc' : 'cel');
    main.innerHTML = `<section class="wrap ropa" id="ropa"><div class="rhd"><div><button class="lk rback" type="button" id="rback" hidden>‹ Todas las sesiones</button><a class="lk rback" href="#" id="rges" hidden>‹ Gestión</a><h1>Devolución de ropa</h1><p class="sub" id="rsub"></p></div>
      <div class="gtabs rmod" role="tablist" aria-label="Pantalla"${yo().jefe ? ' hidden' : ''}><button type="button" role="tab" data-rm="pc">Escanear</button><button type="button" role="tab" data-rm="cel">Acomodar</button></div></div>
      <div id="rbody"></div></section>`;
    main.querySelector('.rmod').onclick = e => { const b = e.target.closest('[data-rm]'); if (!b) return; MODO = b.dataset.rm; lsS('tc:ropa:modo', MODO); $('rbody').innerHTML = ''; $('rbody').dataset.m = ''; pintar(); };
    $('rback').onclick = () => { abrirSes(''); };
    stopS = api.watchRopa((v, e) => { if (v) { SES = v; elegir(); } else ERR = e || ''; pintar(); });
    document.addEventListener('keydown', teclas, true);
    if (!IDX) cargarIndice();
    pintar();
  }
  function salir() {
    if (stopS) stopS(); if (stopE) stopE(); stopS = stopE = null; SID = ''; ESC = null; SES = null; UNO = null;
    document.removeEventListener('keydown', teclas, true);
    const u = document.querySelector('.runo'); if (u) u.remove();
  }
  // Sesión que se ve: la activa más reciente (mía); el jefe elige cuál.
  function elegir() {
    const pedida = location.hash.startsWith('#ropa=') ? decodeURIComponent(location.hash.split('=')[1] || '') : '';
    if (pedida && pedida !== SID && SES.some(s => s.id === pedida)) { history.replaceState(null, '', location.pathname + location.search + '#ropa'); return abrirSes(pedida); }
    if (SID && SES.some(s => s.id === SID)) return;
    const mias = SES.filter(s => s.de === yo().uid && s.estado === 'activa');
    const s = mias[0] || (yo().jefe || NUEVA ? null : SES.find(s => s.de === yo().uid && s.n > 0));
    abrirSes(s ? s.id : '');
  }
  function abrirSes(id) {
    if (stopE) stopE(); stopE = null; SID = id; ESC = null; TV = 0; VISTO = new Set(); MIOS = [];
    if (id) stopE = api.watchRopaEsc(id, (v, e) => { if (v) ESC = v; else ERR = e || ''; pintar(); });
    const b = $('rbody'); if (b) { b.innerHTML = ''; b.dataset.m = ''; } pintar();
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
      else { sonido('ya'); aprender(cb); return; }
    }
    if (!x) { sonido('no'); flash({ tipo: 'no', titulo: 'Código no válido', sub: raw ? `Leí «${raw}». Debe ser ID + talla + $, como 131258006$.` : '' }); return; }
    if (yo().jefe && !SID) { flash({ tipo: 'no', titulo: 'Elige una sesión', sub: 'El escaneo lo hace el colaborador desde su usuario.' }); sonido('no'); return; }
    if (!SID || (ses() && ses().estado !== 'activa')) { const id = await api.ropaNueva(); NUEVA = false; abrirSes(id); await new Promise(r => setTimeout(r, 60)); }
    const s = ses(), tanda = 1, info = IDX && IDX.get(x.id), L = info ? info[0] : [], d = info ? info[1] : '';
    const rep = (ESC || []).filter(y => !y.ok && y.id === x.id && y.ta === x.ta).length;
    const eid = api.ropaEscanear(SID, { ...x, tanda, l: L, d });
    MIOS.push(eid);
    const sinU = !info || !L.length || !(L[0] || [])[0], tipo = sinU || rep ? 'ya' : 'ok';
    sonido(tipo === 'ok' ? 'ok' : 'ya');
    flash({ tipo, id: x.id, ta: x.ta, L, d, rep: rep + 1, titulo: sinU ? 'Sin ubicación en la base' + (rep ? ` · ×${rep + 1}` : '') : rep ? `Repetida ×${rep + 1}` : '' });
  }
  async function deshacer() {
    if (!SID || !ESC) return;
    let eid = MIOS.pop(); while (eid && !ESC.some(y => y.eid === eid)) eid = MIOS.pop();
    const y = eid ? ESC.find(z => z.eid === eid) : ESC[ESC.length - 1]; if (!y) return;
    await api.ropaDeshacer(SID, y.eid, !!y.ok).catch(e => toast(e.message));
    sonido('ya'); flash({ tipo: 'des', titulo: 'Se quitó la última', id: y.id, ta: y.ta, L: locsDe(y), d: y.d });
  }
  // Aprender un código de barras nuevo: ID y talla de la etiqueta, una sola vez (queda para todos)
  const CODS = new Map();
  function aprender(cb) {
    ULT = null; const e = $('rult'); if (!e) { toast('Código nuevo: escanéalo en la computadora para registrarlo.'); return; }
    e.className = 'rult mini ya rapr';
    e.innerHTML = `<form id="rapf" class="rapf" autocomplete="off"><div><em>Código nuevo: ${esc(cb)}</em><span>Escribe el ID y la talla que trae la etiqueta. Solo se pide una vez; después este código se reconoce solo.</span></div>
      <label>ID<input id="rapi" inputmode="numeric" pattern="\\d{5,8}" required placeholder="1213754"></label><label>Talla<input id="rapt" required placeholder="7" maxlength="5"></label>
      <button class="btn pri" type="submit">Guardar y agregar</button><button class="btn" type="button" id="rapx">Omitir</button></form>`;
    $('rapi').focus();
    $('rapx').onclick = () => { ULT = null; pintaUlt(false); const mi = $('rmi'); if (mi) mi.focus(); };
    $('rapf').onsubmit = async ev => {
      ev.preventDefault();
      const id = $('rapi').value.trim().replace(/\D/g, ''), t0 = $('rapt').value.trim().replace(',', '.').toUpperCase();
      if (!/^\d{5,8}$/.test(id)) { toast('El ID son 7 números, como 1213754.'); return; }
      if (!t0) { toast('Escribe la talla.'); return; }
      const ta = /^\d+(\.\d)?$/.test(t0) ? (t0.includes('.') ? t0 : t0.padStart(2, '0')) : t0;
      try { if (api.guardarCodigo) await api.guardarCodigo(cb, { id, ta }); } catch (err) { toast(err.message); return; }
      CODS.set(cb, { id, ta }); toast('Código guardado.');
      const mi = $('rmi'); if (mi) mi.focus();
      escanear(cb);
    };
  }
  function flash(o) { ULT = { ...o, t: Date.now() }; pintaUlt(true); }

  // ---------- datos agrupados ----------
  // El mismo ID y talla se junta (×2, ×3…) y se ordena por ruta. Por procesar = falta ubicar; Procesado = ya ubicado.
  function grupos() {
    const M = new Map();
    for (const y of ESC || []) {
      const k = y.id + '|' + y.ta; let g = M.get(k);
      if (!g) M.set(k, g = { k, id: y.id, ta: y.ta, c: y.c, L: locsDe(y), d: y.d, e: [], ok: 0, t: ms(y.t), tok: 0 });
      g.e.push(y); if (y.ok) { g.ok++; g.tok = Math.max(g.tok, ms(y.ok)); }
    }
    return [...M.values()].sort((a, b) => ordenLoc(a.L, b.L) || coll.compare(a.id, b.id));
  }
  const cuenta = () => { const n = (ESC || []).length, ok = (ESC || []).filter(y => y.ok).length; return { n, ok, pend: n - ok }; };
  const pz = n => `${n} ${n === 1 ? 'pz' : 'pzs'}`;
  const locHTML = (L, big) => { const p = L[0] || []; if (!p.length || !p[0]) return `<div class="rloc sin${big ? ' big' : ''}"><b>Sin ubicación</b><small>No está en la base</small></div>`;
    const lb = pasLabel(p[0]), num = /^\d+$/.test(p[0]) ? p[0] : (String(p[0]).match(/\d+$/) || [''])[0], txt = num ? lb.slice(0, lb.length - num.length).trim() : lb;
    return `<div class="rloc${big ? ' big' : ''}"><small>${esc(txt || 'Pasillo')}</small><b>${esc(num || '')}</b><span>${[['Cara', p[1]], ['Tramo', p[2]], ['Nivel', p[3]]].filter(x => x[1]).map(x => `<i>${x[0]} <b>${esc(x[1])}</b></i>`).join('')}</span>${L.length > 1 ? `<em>+${L.length - 1} más</em>` : ''}</div>`; };
  const ubiTxt = L => { const p = L[0] || []; return p[0] ? [pasLabel(p[0]), p[1] && 'Cara ' + p[1], p[2] && 'Tramo ' + p[2], p[3] && 'Nivel ' + p[3]].filter(Boolean).join(' · ') : 'Sin ubicación'; };

  // ---------- pintar ----------
  function pintar() {
    const b = $('rbody'); if (!b) return;
    document.querySelectorAll('.rmod [data-rm]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.rm === MODO)));
    const s = ses();
    $('rsub').textContent = s ? `${s.de === yo().uid ? 'Tu sesión' : s.deNombre} · ${s.estado === 'activa' ? 'en curso' : 'terminada'} · desde ${hora(s.creada)}` : (yo().jefe ? 'Avance del equipo' : 'Da clic en Código y escanea la primera prenda');
    $('rback').hidden = !(yo().jefe && SID);
    $('rges').hidden = !(yo().jefe && !SID);
    if (ERR) { b.innerHTML = `<div class="aviso err">${esc(ERR)}</div>`; return; }
    if (yo().jefe && !SID) return pJefe(b);
    if (MODO === 'pc') pPC(b); else pCel(b);
  }
  const contadores = () => { const c = cuenta(); return `<div class="rcnt2"><div class="rcpp"><small>Por procesar</small><b>${pz(c.pend)}</b></div><div class="rcpk"><small>Procesado</small><b>${pz(c.ok)}</b></div></div>`; };

  // ---- computadora: campo Código (como en PPrice) y lo escaneado en una tabla ----
  function pPC(b) {
    if (b.dataset.m !== 'pc') {
      b.dataset.m = 'pc';
      b.innerHTML = `<div class="rpc">
        <div class="rest" id="rest"></div>
        <div id="rcnt"></div>
        <form id="rman" class="rcod" autocomplete="off"><label for="rmi">Código:</label><input id="rmi" placeholder="Da clic aquí y escanea" autocomplete="off" spellcheck="false" aria-describedby="rult"><button class="btn pri" type="submit">Agregar</button></form>
        <div class="rult" id="rult" aria-live="polite"></div>
        <div class="racc"><button class="btn" type="button" id="rdes">Deshacer última <kbd>Ctrl Z</kbd></button><button class="btn" type="button" id="rxls">Excel</button><button class="btn" type="button" id="rnew">＋ Nueva sesión</button></div>
        <label class="rbus"><span aria-hidden="true">⌕</span><input id="rq" type="search" placeholder="Buscar ID, código o descripción" autocomplete="off" aria-label="Buscar en lo escaneado"></label>
        <div class="rtabw"><table class="rotab"><thead><tr><th>#</th><th>Id Art</th><th>Talla</th><th>Código</th><th>Ubicación</th><th>Descripción</th><th>Estado</th></tr></thead><tbody id="rlist"></tbody></table></div></div>`;
      $('rq').oninput = () => { QS = $('rq').value.trim().toLowerCase(); pintar(); };
      $('rdes').onclick = deshacer; $('rxls').onclick = () => excel(ses()); $('rnew').onclick = nueva;
      const mi = $('rmi');
      $('rman').onsubmit = e => { e.preventDefault(); const v = mi.value.trim(); mi.value = ''; if (v) escanear(v.endsWith('$') ? v : v + '$'); mi.focus(); };
      // el escáner escribe el código y termina en $ (o Enter): se agrega solo
      mi.addEventListener('input', () => { if (mi.value.trim().endsWith('$')) { const v = mi.value.trim(); mi.value = ''; if (!ESCANER) { ESCANER = 1; pintaEstado(); } escanear(v); } });
      setTimeout(() => mi.focus(), 50);
      pintaUlt(false);
    }
    pintaEstado();
    const ch = contadores(); if ($('rcnt').dataset.h !== ch) { $('rcnt').innerHTML = ch; $('rcnt').dataset.h = ch; }
    const s = ses(); $('rdes').disabled = !s || s.estado !== 'activa' || s.de !== yo().uid || !(ESC || []).length; $('rnew').hidden = yo().jefe;
    const L0 = [...(ESC || [])].reverse(), L = QS ? L0.filter(y => [y.id, y.c, y.d, ubiTxt(locsDe(y))].join(' ').toLowerCase().includes(QS)) : L0;
    const h = L.map((y, i) => `<tr class="${y.ok ? 'ok' : ''}${i === 0 ? ' ult' : ''}"><td>${L.length - i}</td><td><b>${esc(y.id)}</b></td><td>${esc(y.ta)}</td><td class="mono">${esc(y.c)}</td><td>${esc(ubiTxt(locsDe(y)))}</td><td>${esc(y.d || '')}</td><td>${y.ok ? '<span class="rst ok">Procesado</span>' : '<span class="rst">Por procesar</span>'}</td></tr>`).join('') || `<tr><td colspan="7" class="vacio">${QS ? 'Nada coincide con la búsqueda.' : 'Da clic en Código y escanea. Cada prenda aparece aquí y en el celular.'}</td></tr>`;
    if ($('rlist').dataset.h !== h) { $('rlist').innerHTML = h; $('rlist').dataset.h = h; }
  }
  function pintaEstado() {
    const e = $('rest'); if (!e) return;
    const ok = IDX && IDX.size, h = `<span class="rdot ${ESCANER ? 'on' : ''}"></span>${ESCANER ? 'Escáner conectado' : 'Da clic en Código y escanea'}<span class="rsep">·</span>${IDX ? (ok ? `Ubicaciones de ropa: ${IDX.size.toLocaleString('es-MX')} IDs${IDXF ? ' (' + esc(IDXF) + ')' : ''}` : 'Sin base de ubicaciones de ropa: pídele al jefe que la actualice') : 'Cargando ubicaciones…'}`;
    if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
  }
  function pintaUlt(nuevo) {
    const e = $('rult'); if (!e) return;
    const u = ULT;
    if (!u) { e.className = 'rult mini vacio'; e.innerHTML = `<span>Lo último que escanees aparece aquí con su ubicación.</span>`; return; }
    e.className = 'rult mini ' + u.tipo;
    e.innerHTML = u.id ? `${locHTML(u.L || [])}<div class="rinfo">${u.titulo ? `<em>${esc(u.titulo)}</em>` : ''}<b>${esc(u.id)}</b><span class="rta big">Talla ${esc(u.ta)}</span><small>${esc(u.d || '')}</small></div>` : `<div class="rmsg"><b>${esc(u.titulo)}</b><span>${esc(u.sub || '')}</span></div>`;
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
    const mi = $('rmi'); if (mi) mi.focus();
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
  function pCel(b) {
    if (!SID) { b.dataset.m = ''; b.innerHTML = `<div class="rvac"><b>Todavía no hay prendas escaneadas</b><span>Escanea en la computadora con tu mismo usuario: lo que escanees aparece aquí al instante, ordenado por ruta.</span>${hist()}</div>`; enlazarHist(b); return; }
    if (b.dataset.m !== 'cel') {
      b.dataset.m = 'cel';
      b.innerHTML = `<div class="rcel"><div class="rtop2"><div id="rcnt"></div><button class="btn sm" type="button" id="rxls2">Excel</button></div>
        <label class="rbus"><span aria-hidden="true">⌕</span><input id="rq2" type="search" placeholder="Buscar ID o descripción" autocomplete="off" aria-label="Buscar prenda"></label>
        <button class="btn pri big runob" type="button" id="runob">Ubicar una por una</button>
        <h2 class="rh2" id="rhp">Por procesar</h2><div class="ruta2" id="rruta"></div><div id="rcards"></div>
        <details class="rproc" id="rproc"><summary id="rhk">Procesado</summary><div id="rok"></div></details><div id="rhist"></div></div>`;
      $('runob').onclick = () => unaPorUna();
      $('rq2').oninput = () => { QS = $('rq2').value.trim().toLowerCase(); pintar(); };
      $('rxls2').onclick = () => excel(ses());
      b.querySelector('.rcel').onclick = e => { const x = e.target.closest('[data-ok]'); if (x) acomodar(x.dataset.ok, x.dataset.si === '1'); };
      $('rruta').onclick = e => { const x = e.target.closest('[data-rp]'); if (!x) return; const g = document.querySelector(`#rcards .rgp[data-pk="${CSS.escape(x.dataset.rp)}"]`); if (g) window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - 70, behavior: RM() ? 'auto' : 'smooth' }); };
    }
    const c = cuenta(), s = ses();
    const ch = contadores() + `<small class="rviv">${s && s.estado === 'activa' ? '<i class="rvivo"></i>en vivo' : 'sesión terminada'}${s && s.de !== yo().uid ? ' · ' + esc(s.deNombre) : ''}</small>`;
    if ($('rcnt').dataset.h !== ch) { $('rcnt').innerHTML = ch; $('rcnt').dataset.h = ch; }
    const G = grupos().filter(g => !QS || [g.id, g.c, g.d, ubiTxt(g.L)].join(' ').toLowerCase().includes(QS)), PEN = G.filter(g => g.ok < g.e.length), OK = G.filter(g => g.ok > 0);
    $('runob').hidden = !PEN.length; $('runob').textContent = `Ubicar una por una (${pz(c.pend)})`;
    $('rhp').textContent = `Por procesar · ${pz(c.pend)}`; $('rhk').textContent = `Procesado · ${pz(c.ok)}`;
    const P = []; PEN.forEach(g => { const pk = (g.L[0] || [])[0] || ''; let p = P.find(x => x.pk === pk); if (!p) P.push(p = { pk, G: [] }); p.G.push(g); });
    const rh = P.length > 1 ? P.map((p, j) => (j ? '<span class="rsep">›</span>' : '') + `<button type="button" class="rp${j === 0 ? ' cur' : ''}" data-rp="${esc(p.pk)}">${esc(p.pk ? (/^\d+$/.test(p.pk) ? p.pk : p.pk.replace(/^(\D{3,4})\D*\s(\d+)$/, '$1 $2')) : 'S/U')}</button>`).join('') : '';
    if ($('rruta').dataset.h !== rh) { $('rruta').innerHTML = rh; $('rruta').dataset.h = rh; }
    const cardsH = P.map(p => `<section class="rgp" data-pk="${esc(p.pk)}"><div class="rgh"><b>${esc(pasLabel(p.pk))}</b><span>${pz(p.G.reduce((a, g) => a + g.e.length - g.ok, 0))}</span></div>` +
      p.G.map(g => { const falta = g.e.length - g.ok, sig = g.e.find(y => !y.ok);
        return `<article class="rcd${VISTO.size && !VISTO.has(g.k) ? ' nuevo' : ''}" data-k="${esc(g.k)}">${locHTML(g.L)}<div class="rci"><div class="rcl"><b>${esc(g.id)}</b><span class="rta">T ${esc(g.ta)}</span>${falta > 1 ? `<span class="rx">×${falta}</span>` : ''}</div><small>${esc(g.d || '')}</small><button type="button" class="rbok" data-ok="${esc(sig.eid)}" data-si="1">Ubicado${falta > 1 ? ` <i>1 de ${falta}</i>` : ''}</button></div></article>`; }).join('') + '</section>').join('')
      || (QS ? '<p class="vacio">Nada por procesar coincide con la búsqueda.</p>' : `<div class="rlisto">✓ Todo procesado${c.n ? '' : '. Escanea en la computadora y aquí aparece.'}</div>`);
    const box = $('rcards');
    if (box.dataset.h !== cardsH) {
      const antes = new Map([...box.querySelectorAll('.rcd')].map(e => [e.dataset.k, e.getBoundingClientRect().top]));
      box.innerHTML = cardsH; box.dataset.h = cardsH;
      if (!RM() && antes.size) box.querySelectorAll('.rcd').forEach(e => { const y0 = antes.get(e.dataset.k); if (y0 == null) return; const dy = y0 - e.getBoundingClientRect().top; if (Math.abs(dy) > 2) e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); });
      VISTO = new Set(G.map(g => g.k));
    }
    const okH = OK.sort((a, b) => b.tok - a.tok).map(g => { const ult = [...g.e].reverse().find(y => y.ok);
      return `<div class="rokr"><span class="rokc">✓</span><b>${esc(g.id)}</b><span class="rta">T ${esc(g.ta)}</span>${g.ok > 1 ? `<span class="rx">×${g.ok}</span>` : ''}<small>${esc(ubiTxt(g.L))} · ${hora(g.tok)}</small><button type="button" class="lk" data-ok="${esc(ult.eid)}" data-si="0" aria-label="Regresar ${esc(g.id)} a por procesar">Deshacer</button></div>`; }).join('') || '<p class="vacio">Aquí se van juntando las prendas que marques como Ubicado.</p>';
    if ($('rok').dataset.h !== okH) { $('rok').innerHTML = okH; $('rok').dataset.h = okH; }
    const hh = hist(); if ($('rhist').dataset.h !== hh) { $('rhist').innerHTML = hh; $('rhist').dataset.h = hh; enlazarHist($('rhist')); }
    if (UNO) pintaUno();
  }
  async function acomodar(eid, si) {
    try { await api.ropaAcomodar(SID, [eid], si); try { navigator.vibrate && navigator.vibrate(si ? 25 : 10); } catch (e) {} } catch (e) { toast(e.message); }
  }
  function hist() {
    const L = (SES || []).filter(s => s.de === yo().uid && s.id !== SID && s.n > 0).slice(0, 8); if (!L.length) return '';
    return `<h2 class="rh2">Sesiones anteriores</h2><div class="rhl">${L.map(s => `<button type="button" class="rhi" data-ses="${esc(s.id)}"><b>${new Date(ms(s.creada)).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · ${hora(s.creada)}</b><small>${pz(s.ok || 0)} procesado · ${pz(Math.max(0, (s.n || 0) - (s.ok || 0)))} por procesar · ${s.estado === 'activa' ? 'en curso' : 'cerrada'}</small></button>`).join('')}</div>`;
  }
  function enlazarHist(el) { el.querySelectorAll('[data-ses]').forEach(x => { x.onclick = () => { abrirSes(x.dataset.ses); window.scrollTo(0, 0); }; }); }

  // Una por una: la ubicación en grande, Ubicado y pasa a la siguiente de la ruta
  function unaPorUna() { UNO = { salt: new Set(), tot: cuenta().pend }; pintaUno(); }
  function pintaUno() {
    const cola = grupos().filter(g => g.ok < g.e.length && !UNO.salt.has(g.k)), c = cuenta();
    let o = document.querySelector('.runo');
    if (!cola.length) {
      if (o) { o.innerHTML = `<div class="runc fin"><div class="rfo">✓</div><h2>${c.pend ? 'Revisa las que saltaste' : 'Todo procesado'}</h2><p>${pz(c.ok)} procesado${c.pend ? ' · ' + pz(c.pend) + ' por procesar' : ''}.</p><button class="btn pri big" type="button" id="runx">Listo</button></div>`; o.querySelector('#runx').onclick = cerrarUno; try { navigator.vibrate && navigator.vibrate([30, 50, 60]); } catch (e) {} }
      return;
    }
    if (!o) { o = document.createElement('div'); o.className = 'runo'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Ubicar una por una'); document.body.appendChild(o); }
    const g = cola[0], falta = g.e.length - g.ok, tot = Math.max(UNO.tot, c.pend), hechos = tot - c.pend, k0 = o.dataset.k;
    o.dataset.k = g.k;
    o.innerHTML = `<div class="runc"><div class="runh"><button type="button" class="lk" id="runx" aria-label="Cerrar">✕</button><b>Por procesar: ${pz(c.pend)}</b><span>Procesado: ${pz(c.ok)}</span></div>
      <div class="runp"><i style="width:${tot ? hechos / tot * 100 : 0}%"></i></div>
      <div class="runb${k0 && k0 !== g.k && !RM() ? ' sig' : ''}">${locHTML(g.L, true)}<div class="rinfo"><b>${esc(g.id)}</b><span class="rta big">Talla ${esc(g.ta)}</span>${falta > 1 ? `<span class="rx big">×${falta}</span>` : ''}<small>${esc(g.d || '')}</small>${g.L.length > 1 ? `<p class="rotr">También en: ${g.L.slice(1).map(p => esc([pasLabel(p[0]), p[1], p[2], p[3]].filter(Boolean).join(' '))).join(' · ')}</p>` : ''}</div></div>
      <div class="runa"><button class="btn big" type="button" id="runs">Saltar</button><button class="btn pri big" type="button" id="runk">Ubicado${falta > 1 ? ` (${falta})` : ''}</button></div></div>`;
    o.querySelector('#runx').onclick = cerrarUno;
    o.querySelector('#runs').onclick = () => { UNO.salt.add(g.k); pintaUno(); };
    o.querySelector('#runk').onclick = async () => { const ids = g.e.filter(y => !y.ok).map(y => y.eid); try { await api.ropaAcomodar(SID, ids, true); try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} sonido('ok'); } catch (e) { toast(e.message); } };
  }
  function cerrarUno() { UNO = null; const o = document.querySelector('.runo'); if (o) o.remove(); }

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

  // ---- Excel: una fila por pieza, con su estado ----
  async function excel(s) {
    if (!s || !ESC) return;
    try {
      const X = await cargarXLSX();
      const rows = ESC.map(y => { const L = locsDe(y), p = L[0] || [];
        return { Hora: hora(y.t), ID: y.id, Talla: y.ta, 'Código': y.c, Pasillo: p[0] || '', Cara: p[1] || '', Tramo: p[2] || '', Nivel: p[3] || '', 'Otras ubicaciones': L.slice(1).map(q => q.filter(Boolean).join(' ')).join(' / '), 'Descripción': y.d || '', Estado: y.ok ? 'Procesado' : 'Por procesar', 'Hora ubicado': y.ok ? hora(y.ok) : '' }; });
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

  return { montar, salir, pintar, leerCodigo, _escanear: escanear };
}
