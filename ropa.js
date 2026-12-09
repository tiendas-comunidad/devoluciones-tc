// Devolución de ropa: se escanea en la computadora (escáner inalámbrico) y llega en vivo al celular.
// Código de cada prenda: ID + talla×2 (2 dígitos) + "$"  →  131258006$ = ID 1312580, talla 03.
// Cada tanda se acomoda por ruta (pasillo, cara, tramo, nivel) con la misma base de ubicaciones que el calzado.
import { esc } from './comun.js';
import { sonido } from './escaner.js';
import { crearMotor, mapaUBP, cargarXLSX } from './generacion.js';

const RX = /^(\d{3,})(\d{2})\$$/;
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
  let NUEVA = false, MIOS = [], ESCANER = 0, buf = [], ultK = 0, ULT = null, flashT = 0;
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
    main.innerHTML = `<section class="wrap ropa" id="ropa"><div class="rhd"><div><button class="lk rback" type="button" id="rback" hidden>‹ Todas las sesiones</button><h1>Devolución de ropa</h1><p class="sub" id="rsub"></p></div>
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
    if (e.key === 'F2') { e.preventDefault(); cerrarTanda(); return; }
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
    const x = leerCodigo(raw);
    if (!x) { sonido('no'); flash({ tipo: 'no', titulo: 'Código no válido', sub: raw ? `Leí «${raw}». Debe ser ID + talla + $, como 131258006$.` : '' }); return; }
    if (yo().jefe && !SID) { flash({ tipo: 'no', titulo: 'Elige una sesión', sub: 'El escaneo lo hace el colaborador desde su usuario.' }); sonido('no'); return; }
    if (!SID || (ses() && ses().estado !== 'activa')) { const id = await api.ropaNueva(); NUEVA = false; abrirSes(id); await new Promise(r => setTimeout(r, 60)); }
    const s = ses(), tanda = s ? s.tanda || 1 : 1, info = IDX && IDX.get(x.id), L = info ? info[0] : [], d = info ? info[1] : '';
    const rep = (ESC || []).filter(y => y.tanda === tanda && y.id === x.id && y.ta === x.ta).length;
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
  async function cerrarTanda() {
    const s = ses(); if (!s || s.estado !== 'activa') return;
    const t = s.tanda || 1, n = (ESC || []).filter(y => y.tanda === t).length;
    if (!n) { toast('Esta tanda todavía no tiene piezas.'); return; }
    await api.ropaTanda(SID, t + 1).catch(e => toast(e.message));
    toast(`Tanda ${t} cerrada con ${n} ${n === 1 ? 'pieza' : 'piezas'}. Lo que escanees ahora va en la tanda ${t + 1}.`);
  }
  function flash(o) { ULT = { ...o, t: Date.now() }; pintaUlt(true); }

  // ---------- datos agrupados ----------
  // Por tanda, el mismo ID y talla se junta (×2, ×3…) y se ordena por ruta.
  function grupos(t) {
    const M = new Map();
    for (const y of ESC || []) {
      if (t && y.tanda !== t) continue;
      const k = y.tanda + '|' + y.id + '|' + y.ta; let g = M.get(k);
      if (!g) M.set(k, g = { k, tanda: y.tanda, id: y.id, ta: y.ta, c: y.c, L: locsDe(y), d: y.d, e: [], ok: 0, t: ms(y.t) });
      g.e.push(y); if (y.ok) g.ok++;
    }
    return [...M.values()].sort((a, b) => ordenLoc(a.L, b.L) || coll.compare(a.id, b.id));
  }
  const tandas = () => { const T = new Map(); for (const y of ESC || []) { const o = T.get(y.tanda) || { n: 0, ok: 0 }; o.n++; if (y.ok) o.ok++; T.set(y.tanda, o); } return [...T].sort((a, b) => a[0] - b[0]); };
  const locHTML = (L, big) => { const p = L[0] || []; if (!p.length || !p[0]) return `<div class="rloc sin${big ? ' big' : ''}"><b>Sin ubicación</b><small>No está en la base</small></div>`;
    const lb = pasLabel(p[0]), num = /^\d+$/.test(p[0]) ? p[0] : (String(p[0]).match(/\d+$/) || [''])[0], txt = num ? lb.slice(0, lb.length - num.length).trim() : lb;
    return `<div class="rloc${big ? ' big' : ''}"><small>${esc(txt || 'Pasillo')}</small><b>${esc(num || '')}</b><span>${[['Cara', p[1]], ['Tramo', p[2]], ['Nivel', p[3]]].filter(x => x[1]).map(x => `<i>${x[0]} <b>${esc(x[1])}</b></i>`).join('')}</span>${L.length > 1 ? `<em>+${L.length - 1} más</em>` : ''}</div>`; };

  // ---------- pintar ----------
  function pintar() {
    const b = $('rbody'); if (!b) return;
    document.querySelectorAll('.rmod [data-rm]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.rm === MODO)));
    const s = ses();
    $('rsub').textContent = s ? `${s.de === yo().uid ? 'Tu sesión' : s.deNombre} · ${s.estado === 'activa' ? 'en curso' : 'terminada'} · desde ${hora(s.creada)}` : (yo().jefe ? 'Avance de las sesiones del equipo' : 'Escanea la primera prenda para empezar');
    $('rback').hidden = !(yo().jefe && SID);
    if (ERR) { b.innerHTML = `<div class="aviso err">${esc(ERR)}</div>`; return; }
    if (yo().jefe && !SID) return pJefe(b);
    if (MODO === 'pc') pPC(b); else pCel(b);
  }

  // ---- computadora ----
  function pPC(b) {
    if (b.dataset.m !== 'pc') {
      b.dataset.m = 'pc';
      b.innerHTML = `<div class="rpc">
        <div class="rest" id="rest"></div>
        <div class="rult" id="rult" aria-live="polite"></div>
        <div class="rnum"><div><small>Tanda</small><b id="rnt">1</b></div><div><small>Piezas en la tanda</small><b id="rnp">0</b></div><div><small>Total de la sesión</small><b id="rntot">0</b></div><div><small>Acomodadas</small><b id="rnok">0</b></div></div>
        <div class="racc">
          <button class="btn pri rnew" type="button" id="rnew">＋ Nueva sesión</button>
          <button class="btn pri" type="button" id="rct">Cerrar tanda <kbd>F2</kbd></button>
          <button class="btn" type="button" id="rdes">Deshacer última <kbd>Ctrl Z</kbd></button>
          <button class="btn" type="button" id="rxls">Excel</button>
          <button class="btn" type="button" id="rfin">Terminar sesión</button>
          <form id="rman" class="rman"><input id="rmi" placeholder="Escribir código a mano: 131258006$" autocomplete="off" inputmode="text" aria-label="Escribir código a mano"><button class="btn" type="submit">Agregar</button></form>
        </div>
        <h2 class="rh2" id="rlt"></h2><div class="rlist" id="rlist"></div></div>`;
      $('rnew').onclick = nueva;
      $('rct').onclick = cerrarTanda; $('rdes').onclick = deshacer; $('rxls').onclick = () => excel(ses());
      $('rfin').onclick = terminar;
      $('rman').onsubmit = e => { e.preventDefault(); const v = $('rmi').value.trim(); if (!v) return; $('rmi').value = ''; escanear(v.endsWith('$') ? v : v + '$'); };
      pintaUlt(false);
    }
    pintaEstado();
    const s = ses(), t = s ? s.tanda || 1 : 1, enT = (ESC || []).filter(y => y.tanda === t);
    $('rnt').textContent = t; $('rnp').textContent = enT.length; $('rntot').textContent = (ESC || []).length; $('rnok').textContent = (ESC || []).filter(y => y.ok).length;
    ['rct', 'rdes', 'rfin'].forEach(k => { $(k).disabled = !s || s.estado !== 'activa' || s.de !== yo().uid; });
    // sesión terminada (o ninguna): el botón para empezar otra queda al frente
    const fin = !s || s.estado !== 'activa'; $('rnew').classList.toggle('pri', fin); $('rct').classList.toggle('pri', !fin);
    $('rnew').hidden = yo().jefe;
    $('rlt').textContent = `Tanda ${t} en orden de ruta`;
    const G = grupos(t), h = G.map(g => `<div class="rrow${g.ok === g.e.length ? ' ok' : ''}"><span class="rrp">${esc((g.L[0] || [])[0] ? pasLabel(g.L[0][0]) : 'Sin ubicación')}</span><b>${esc(g.id)}</b><span class="rta">T ${esc(g.ta)}</span>${g.e.length > 1 ? `<span class="rx">×${g.e.length}</span>` : ''}<small>${esc((g.L[0] || []).slice(1).filter(Boolean).join(' · '))}</small></div>`).join('') || '<p class="vacio">Escanea las prendas de esta tanda. Aparecen aquí ordenadas por ruta.</p>';
    if ($('rlist').dataset.h !== h) { $('rlist').innerHTML = h; $('rlist').dataset.h = h; }
  }
  function pintaEstado() {
    const e = $('rest'); if (!e) return;
    const ok = IDX && IDX.size, h = `<span class="rdot ${ESCANER ? 'on' : ''}"></span>${ESCANER ? 'Escáner conectado' : 'Esperando el escáner: escanea la primera prenda'}<span class="rsep">·</span>${IDX ? (ok ? `Ubicaciones de ropa: ${IDX.size.toLocaleString('es-MX')} IDs${IDXF ? ' (' + esc(IDXF) + ')' : ''}` : 'Sin base de ubicaciones de ropa: pídele al jefe que la actualice') : 'Cargando ubicaciones…'}`;
    if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
  }
  function pintaUlt(nuevo) {
    const e = $('rult'); if (!e) return;
    const u = ULT;
    if (!u) { e.className = 'rult vacio'; e.innerHTML = `<div class="rmsg"><b>Listo para escanear</b><span>Apunta el escáner al código de la prenda. Cada lectura aparece aquí en grande y le llega al celular.</span></div>`; return; }
    e.className = 'rult ' + u.tipo;
    e.innerHTML = (u.id ? `${locHTML(u.L || [], true)}<div class="rinfo">${u.titulo ? `<em>${esc(u.titulo)}</em>` : ''}<b>${esc(u.id)}</b><span class="rta big">Talla ${esc(u.ta)}</span>${u.rep > 1 ? `<span class="rx big">×${u.rep}</span>` : ''}<small>${esc(u.d || '')}</small></div>`
      : `<div class="rmsg"><b>${esc(u.titulo)}</b><span>${esc(u.sub || '')}</span></div>`);
    if (nuevo && !RM()) { e.classList.remove('rlate'); void e.offsetWidth; e.classList.add('rlate'); }
  }
  // Empezar de nuevo: sesión limpia (si la actual sigue abierta, primero se termina)
  async function nueva() {
    const s = ses();
    if (s && s.estado === 'activa' && (ESC || []).length) {
      if (!(await cx.confirmar('Empezar una sesión nueva', `La sesión actual (${(ESC || []).length} piezas en ${tandas().length} ${tandas().length === 1 ? 'tanda' : 'tandas'}) se termina y queda guardada en tus sesiones anteriores.`, 'Empezar nueva', false))) return;
      await api.ropaTerminar(SID).catch(e => toast(e.message));
    }
    // no se guarda nada hasta que se escanee la primera prenda (así no quedan sesiones vacías)
    NUEVA = true; ULT = null; MIOS = []; abrirSes('');
    toast('Sesión nueva lista. Escanea la primera prenda.');
  }
  async function terminar() {
    const s = ses(); if (!s) return;
    if (!(ESC || []).length) { await api.ropaTerminar(SID).catch(() => {}); NUEVA = true; abrirSes(''); return; }
    if (!(await cx.confirmar('Terminar la sesión', `Se cierra con ${(ESC || []).length} piezas en ${tandas().length} tandas. Lo que escanees después empieza una sesión nueva.`, 'Terminar', false))) return;
    await api.ropaTerminar(SID).catch(e => toast(e.message)); toast('Sesión terminada.');
  }

  // ---- celular: tarjetas por pasillo con ruta y modo una por una ----
  function pCel(b) {
    if (!SID) { b.dataset.m = ''; b.innerHTML = `<div class="rvac"><b>Todavía no hay prendas escaneadas</b><span>Escanea en la computadora con tu mismo usuario: lo que escanees aparece aquí al instante, ordenado por ruta.</span>${hist()}</div>`; enlazarHist(b); return; }
    if (b.dataset.m !== 'cel') {
      b.dataset.m = 'cel';
      b.innerHTML = `<div class="rcel"><div class="rtop" id="rtop"></div><div class="rtan" id="rtan" role="tablist" aria-label="Tandas"></div>
        <button class="btn pri big runob" type="button" id="runob">Acomodar una por una</button>
        <div class="ruta2" id="rruta"></div><div id="rcards"></div><div id="rhist"></div></div>`;
      $('rtan').onclick = e => { const x = e.target.closest('[data-t]'); if (!x) return; TV = +x.dataset.t; pintar(); window.scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' }); };
      $('runob').onclick = () => unaPorUna();
      $('rcards').onclick = e => { const x = e.target.closest('[data-ok]'); if (x) acomodar(x.dataset.ok, x.dataset.si === '1'); };
      $('rruta').onclick = e => { const x = e.target.closest('[data-rp]'); if (!x) return; const g = document.querySelector(`#rcards .rgp[data-pk="${CSS.escape(x.dataset.rp)}"]`); if (g) window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - 70, behavior: RM() ? 'auto' : 'smooth' }); };
    }
    const T = tandas(), s = ses();
    if (!TV || !T.some(([t]) => t === TV)) { const p = T.find(([, o]) => o.ok < o.n); TV = p ? p[0] : T.length ? T[T.length - 1][0] : 1; }
    const tot = (ESC || []).length, ok = (ESC || []).filter(y => y.ok).length, pct = tot ? Math.round(ok / tot * 100) : 0;
    const top = `<div class="ranillo" style="--p:${pct}"><b>${pct}%</b></div><div><b>${ok} de ${tot} ${tot === 1 ? 'pieza acomodada' : 'piezas acomodadas'}</b><small>${T.length} ${T.length === 1 ? 'tanda' : 'tandas'} · ${s && s.estado === 'activa' ? '<i class="rvivo"></i>en vivo' : 'terminada'}${s && s.de !== yo().uid ? ' · ' + esc(s.deNombre) : ''}</small></div><button class="btn sm" type="button" id="rxls2">Excel</button>`;
    if ($('rtop').dataset.h !== top) { $('rtop').innerHTML = top; $('rtop').dataset.h = top; $('rxls2').onclick = () => excel(s); }
    const th = T.map(([t, o]) => `<button type="button" role="tab" data-t="${t}" aria-selected="${t === TV}" class="${o.ok === o.n ? 'lista' : ''}">Tanda ${t}<small>${o.ok === o.n ? '✓ lista' : `${o.ok}/${o.n}`}</small></button>`).join('');
    if ($('rtan').dataset.h !== th) { $('rtan').innerHTML = th; $('rtan').dataset.h = th; const a = $('rtan').querySelector('[aria-selected=true]'); if (a) a.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }
    const G = grupos(TV), pend = G.filter(g => g.ok < g.e.length).length;
    $('runob').hidden = !pend; $('runob').textContent = `Acomodar una por una (${pend})`;
    // ruta y tarjetas por pasillo
    const P = []; G.forEach(g => { const pk = (g.L[0] || [])[0] || ''; let p = P.find(x => x.pk === pk); if (!p) P.push(p = { pk, G: [] }); p.G.push(g); });
    const cur = P.find(p => p.G.some(g => g.ok < g.e.length));
    const rh = P.length > 1 ? P.map((p, j) => { const lista = !p.G.some(g => g.ok < g.e.length); return (j ? '<span class="rsep">›</span>' : '') + `<button type="button" class="rp${lista ? ' ok' : ''}${p === cur ? ' cur' : ''}" data-rp="${esc(p.pk)}">${esc(p.pk ? (/^\d+$/.test(p.pk) ? p.pk : p.pk.replace(/^(\D{3,4})\D*\s(\d+)$/, '$1 $2')) : 'S/U')}${lista ? ' ✓' : ''}</button>`; }).join('') : '';
    if ($('rruta').dataset.h !== rh) { $('rruta').innerHTML = rh; $('rruta').dataset.h = rh; }
    const ch = P.map(p => { const lst = p.G.filter(g => g.ok === g.e.length).length;
      return `<section class="rgp" data-pk="${esc(p.pk)}"><div class="rgh"><b>${esc(pasLabel(p.pk))}</b><span class="${lst === p.G.length ? 'ok' : ''}">${lst === p.G.length ? '✓ ' : ''}${lst}/${p.G.length}</span></div>` +
        p.G.map(g => { const done = g.ok === g.e.length, sig = g.e.find(y => !y.ok), ult = [...g.e].reverse().find(y => y.ok);
          return `<article class="rcd${done ? ' ok' : ''}${VISTO.size && !VISTO.has(g.k) ? ' nuevo' : ''}" data-k="${esc(g.k)}">${locHTML(g.L)}<div class="rci"><div class="rcl"><b>${esc(g.id)}</b><span class="rta">T ${esc(g.ta)}</span>${g.e.length > 1 ? `<span class="rx">×${g.e.length}</span>` : ''}</div><small>${esc(g.d || '')}</small>` +
            (done ? `<button type="button" class="rbok on" data-ok="${esc(ult.eid)}" data-si="0" aria-label="Desmarcar acomodado">✓ Acomodado${g.e.length > 1 ? ` ${g.ok}/${g.e.length}` : ''}</button>` : `<button type="button" class="rbok" data-ok="${esc(sig.eid)}" data-si="1">Acomodado${g.e.length > 1 ? ` <i>${g.ok}/${g.e.length}</i>` : ''}</button>`) + `</div></article>`; }).join('') + '</section>'; }).join('')
      || '<p class="vacio">Esta tanda no tiene prendas.</p>';
    const box = $('rcards');
    if (box.dataset.h !== ch) {
      const antes = new Map([...box.querySelectorAll('.rcd')].map(e => [e.dataset.k, e.getBoundingClientRect().top]));
      box.innerHTML = ch; box.dataset.h = ch;
      // FLIP: las tarjetas se recorren suave cuando entra una nueva
      if (!RM() && antes.size) box.querySelectorAll('.rcd').forEach(e => { const y0 = antes.get(e.dataset.k); if (y0 == null) return; const dy = y0 - e.getBoundingClientRect().top; if (Math.abs(dy) > 2) e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); });
      VISTO = new Set(G.map(g => g.k));
    }
    const hh = hist(); if ($('rhist').dataset.h !== hh) { $('rhist').innerHTML = hh; $('rhist').dataset.h = hh; enlazarHist($('rhist')); }
    if (UNO) pintaUno();
  }
  async function acomodar(eid, si) {
    try { await api.ropaAcomodar(SID, [eid], si); if (si) { try { navigator.vibrate && navigator.vibrate(25); } catch (e) {} } } catch (e) { toast(e.message); }
  }
  // Sesiones anteriores (mías) para abrirlas o bajar su Excel
  function hist() {
    const L = (SES || []).filter(s => s.de === yo().uid && s.id !== SID && s.n > 0).slice(0, 8); if (!L.length) return '';
    return `<h2 class="rh2">Sesiones anteriores</h2><div class="rhl">${L.map(s => `<button type="button" class="rhi" data-ses="${esc(s.id)}"><b>${new Date(ms(s.creada)).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · ${hora(s.creada)}</b><small>${s.n || 0} piezas · ${s.ok || 0} acomodadas · ${s.estado === 'activa' ? 'en curso' : 'terminada'}</small></button>`).join('')}</div>`;
  }
  function enlazarHist(el) { el.querySelectorAll('[data-ses]').forEach(x => { x.onclick = () => { abrirSes(x.dataset.ses); window.scrollTo(0, 0); }; }); }

  // Una por una: la ubicación en grande, Acomodado y pasa a la siguiente de la ruta
  function unaPorUna() { UNO = { i: 0, salt: new Set() }; pintaUno(); }
  function pintaUno() {
    const cola = grupos(TV).filter(g => g.ok < g.e.length && !UNO.salt.has(g.k));
    let o = document.querySelector('.runo');
    if (!cola.length) {
      if (o) { o.innerHTML = `<div class="runc fin"><div class="rfo">✓</div><h2>Tanda ${TV} acomodada</h2><p>${grupos(TV).reduce((a, g) => a + g.e.length, 0)} piezas en su lugar.</p><button class="btn pri big" type="button" id="runx">Listo</button></div>`; o.querySelector('#runx').onclick = cerrarUno; try { navigator.vibrate && navigator.vibrate([30, 50, 60]); } catch (e) {} }
      return;
    }
    if (!o) { o = document.createElement('div'); o.className = 'runo'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Acomodar una por una'); document.body.appendChild(o); }
    const g = cola[0], tot = grupos(TV).length, hechos = tot - grupos(TV).filter(x => x.ok < x.e.length).length, k0 = o.dataset.k;
    o.dataset.k = g.k;
    o.innerHTML = `<div class="runc"><div class="runh"><button type="button" class="lk" id="runx" aria-label="Cerrar">✕</button><b>Tanda ${TV}</b><span>${hechos + 1} de ${tot}</span></div>
      <div class="runp"><i style="width:${tot ? hechos / tot * 100 : 0}%"></i></div>
      <div class="runb${k0 && k0 !== g.k && !RM() ? ' sig' : ''}">${locHTML(g.L, true)}<div class="rinfo"><b>${esc(g.id)}</b><span class="rta big">Talla ${esc(g.ta)}</span>${g.e.length - g.ok > 1 ? `<span class="rx big">×${g.e.length - g.ok}</span>` : ''}<small>${esc(g.d || '')}</small>${g.L.length > 1 ? `<p class="rotr">También en: ${g.L.slice(1).map(p => esc([pasLabel(p[0]), p[1], p[2], p[3]].filter(Boolean).join(' '))).join(' · ')}</p>` : ''}</div></div>
      <div class="runa"><button class="btn big" type="button" id="runs">Saltar</button><button class="btn pri big" type="button" id="runk">Acomodado${g.e.length - g.ok > 1 ? ` (${g.e.length - g.ok})` : ''}</button></div></div>`;
    o.querySelector('#runx').onclick = cerrarUno;
    o.querySelector('#runs').onclick = () => { UNO.salt.add(g.k); pintaUno(); };
    o.querySelector('#runk').onclick = async () => { const ids = g.e.filter(y => !y.ok).map(y => y.eid); try { await api.ropaAcomodar(SID, ids, true); try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} sonido('ok'); } catch (e) { toast(e.message); } };
  }
  function cerrarUno() { UNO = null; const o = document.querySelector('.runo'); if (o) o.remove(); }

  // ---- jefe: avance de todas las sesiones ----
  function pJefe(b) {
    b.dataset.m = 'jefe';
    // sesiones sin piezas: no se muestran; las terminadas (o abandonadas más de 12 h) se borran
    (SES || []).filter(s => !s.n && (s.estado !== 'activa' || Date.now() - ms(s.act || s.creada) > 12 * 3600e3)).forEach(s => { if (api.ropaBorrar && !BORRADAS.has(s.id)) { BORRADAS.add(s.id); api.ropaBorrar(s.id).catch(() => {}); } });
    const L = (SES || []).filter(s => s.n > 0), act = L.filter(s => s.estado === 'activa');
    const h = `<div class="rjx"><div class="rnum"><div><small>Sesiones en curso</small><b>${act.length}</b></div><div><small>Piezas hoy</small><b>${L.filter(s => new Date(ms(s.creada)).toDateString() === new Date().toDateString()).reduce((a, s) => a + (s.n || 0), 0)}</b></div></div>
      <p class="nota">Ubicaciones de ropa: ${IDX ? `${IDX.size.toLocaleString('es-MX')} IDs${IDXF ? ' · ' + esc(IDXF) : ''}` : 'cargando…'} <button class="lk" type="button" id="ridx">Actualizar ubicaciones de ropa</button></p>
      <div class="rjl">${L.map(s => { const p = s.n ? Math.round((s.ok || 0) / s.n * 100) : 0;
        return `<button type="button" class="rjs" data-ses="${esc(s.id)}">${cx.avatar ? cx.avatar({ nombre: s.deNombre }, 40) : ''}<span class="rjt"><b>${esc(s.deNombre || '')}</b><small>${new Date(ms(s.creada)).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} · ${hora(s.creada)} · tanda ${s.tanda || 1} · ${s.n || 0} pz</small><span class="rjb"><i style="width:${p}%"></i></span></span><span class="rjp ${s.estado === 'activa' ? 'viva' : ''}">${s.estado === 'activa' ? '<i class="rvivo"></i>en vivo' : p + '%'}</span></button>`; }).join('') || '<p class="vacio">Todavía no hay sesiones de devolución de ropa.</p>'}</div></div>`;
    if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h;
      b.querySelectorAll('[data-ses]').forEach(x => { x.onclick = () => { MODO = 'cel'; abrirSes(x.dataset.ses); }; });
      $('ridx').onclick = async () => { try { await revisarIndice(true); IDX = null; await cargarIndice(); } catch (e) { toast(e.message); } };
    }
  }

  // ---- Excel: una fila por pieza, con su tanda ----
  async function excel(s) {
    if (!s || !ESC) return;
    try {
      const X = await cargarXLSX();
      const rows = ESC.map(y => { const L = locsDe(y), p = L[0] || [];
        return { Tanda: y.tanda, Hora: hora(y.t), ID: y.id, Talla: y.ta, 'Código': y.c, Pasillo: p[0] || '', Cara: p[1] || '', Tramo: p[2] || '', Nivel: p[3] || '', 'Otras ubicaciones': L.slice(1).map(q => q.filter(Boolean).join(' ')).join(' / '), 'Descripción': y.d || '', Acomodado: y.ok ? 'Sí' : 'No', 'Hora acomodado': y.ok ? hora(y.ok) : '' }; });
      const res = tandas().map(([t, o]) => ({ Tanda: t, Piezas: o.n, Acomodadas: o.ok, Pendientes: o.n - o.ok }));
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, X.utils.json_to_sheet(res), 'Resumen por tanda');
      X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rows), 'Piezas');
      const nom = `devolucion_ropa_${(s.deNombre || '').split(' ')[0]}_${new Date(ms(s.creada)).toISOString().slice(0, 16).replace(/[T:]/g, '-')}.xlsx`;
      const blob = new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/octet-stream' });
      if (window.tcGuardar) return window.tcGuardar(blob, nom);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
    } catch (e) { toast(e.message); }
  }

  return { montar, salir, pintar, leerCodigo, _escanear: escanear };
}
