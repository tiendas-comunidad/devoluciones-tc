// Página principal: entrar, "Mis listas" (cada persona), tablero en vivo, personas y recibir listas (encargado).
import { api, DEMO } from './api.js';
import { escanear, ICONO_ESCANER, sonido } from './escaner.js';
import { crearChat } from './chat.js';
import { crearGeneracion } from './generacion.js';
import { crearRopa } from './ropa.js';
import { crearCircuito } from './circuito.js';
import { menuOrden, tocaOrden, ordenDe, guardaOrden, opcionesOrden, comparaListas, comparaPasillo } from './orden.js';
import { compartirSolicitudes, porBodega } from './solbod.js';
import { iniciarSelector, abrirSelector } from './selector.js';
import { fig, figPre, sinEmoji } from './figuras.js';
import { iniciarSalud, avisarVersion, reportar, buscarActualizacion, ocupado, subirPend, APPV } from './salud.js';
import { claveEnvio, esc, nf, pl, hace, fechaCorta, ms, leerListaHTML, validarLista, TEMAS, aplicarTema, fotoChica, avatar, leerInventario, tallasDe, existenciaDe, tallaVer, buscable, trabajadas } from './comun.js';

const $ = id => document.getElementById(id);
const main = $('main');
const dq = DEMO ? '&demo=1' : '';
let ADM = [], ME, LISTAS = null, USU = null, TERM = null, MIST = null, ERR = '', stop = [], vista = '', instalar = null;
let CONS = null;   // consolidación en curso o recién hecha: {para, estado, av, msg, res}
const RECIB = [];            // listas recibidas, esperando a quién mandarlas
const vistos = new Set();
const RELL = new Set();     // listas a las que ya se les calculó el inicio con sus marcas    // ids de envíos del artefacto ya recibidos

const IC = {
  abajo: '<path d="m6 9 6 6 6-6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  imprimir: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  sub: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  ver: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  baja: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
};
const SOL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
const LUNA = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>';
const oscuro = () => (window.tcOscuro ? window.tcOscuro() : false);
function cambiarModo(m) { if (window.tcModo) window.tcModo(m); top(); if (vista === 'perfil') { vista = ''; pintar(); } }
const ic = (k, z = 20) => `<svg class="ic" width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

// ---------- utilidades de pantalla ----------
let tT = 0;
// Carga con esqueleto: siluetas con la forma de las tarjetas mientras llegan los datos
function SKEL(n = 3) { return `<div class="skl" aria-busy="true" aria-label="Cargando">${'<div class="skc"><div class="skr"><i style="width:55%;height:20px"></i><i style="width:16%;height:26px"></i></div><i style="width:72%;height:13px;margin-top:12px"></i><i style="width:100%;height:10px;margin-top:16px"></i><i style="width:38%;height:14px;margin-top:12px"></i></div>'.repeat(n)}</div>`; }
function toast(m) {
  if (/no se pudo|error|fall[óo]|permiso|no tienes/i.test(String(m))) reportar(m, { tipo: 'aviso' }); const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(tT); tT = setTimeout(() => { t.hidden = true; }, 3500); }
let raf = 0;
const pintar = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
const ruta = () => location.hash.slice(1).split('=')[0];
const titulo = l => l.mov || l.titulo || 'Lista';
// Nombre corto: nombre + primer apellido (Marcelo De la Cruz, Susana Xala, Carlos Leon). Si el usuario trae `corto`, se usa.
const PART_NOM = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'di', 'van', 'von']);
function nomCorto(n, u) {
  if (u && u.corto) return String(u.corto);
  const w = String(n || '').trim().split(/\s+/).filter(Boolean).map((x, i) => i && PART_NOM.has(x.toLowerCase()) ? x.toLowerCase() : x); if (w.length <= 2) return w.join(' ');
  const g = []; let c = []; for (const x of w) { c.push(x); if (!PART_NOM.has(x)) { g.push(c.join(' ')); c = []; } } if (c.length) g.push(c.join(' '));
  return g.length <= 2 ? g.join(' ') : g.length === 3 ? g[0] + ' ' + g[1] : g[0] + ' ' + g[2];
}

const enLinea = () => navigator.onLine !== false;
function barra(r) {
  const t = r && r.tot ? r.tot : 0, w = x => (t ? Math.min(100, (x / t) * 100) : 0);
  return `<div class="barra" role="img" aria-label="Ubicado ${r?.U || 0}, Bodega ${r?.B || 0}, No ubicado ${r?.N || 0}, faltan ${r?.pend || 0} de ${t} piezas">` +
    `<i class="u" style="width:${w(r?.U || 0)}%"></i><i class="b" style="width:${w(r?.B || 0)}%"></i><i class="n" style="width:${w(r?.N || 0)}%"></i></div>`;
}
// Estado de una lista para pintar su tarjeta: sin iniciar, en curso, sin avance o completa
// Piezas que faltan: en Boutique y Pedidos lo solicitado a bodega sigue pendiente por surtir hasta que se resuelve. (res.pend no cambia: es lo que falta marcar.)
const faltan = l => { const r = l.res || {}; return (r.pend || 0) + (tipoL(l) === 'dev' ? 0 : r.B || 0); };
// Piezas solicitadas a bodega sin resolver. En devolución, "bodega" es donde se guardó la pieza, no una solicitud.
const solB = l => (tipoL(l) === 'dev' ? 0 : (l.res && +l.res.B) || 0);
const avisoSolB = L => { const n = L.reduce((a, l) => a + solB(l), 0); return n ? `<p class="nota" id="acc-sol"><b>Hay ${nf(n)} ${pl(n, 'pieza solicitada', 'piezas solicitadas')} a bodega sin resolver.</b> Conviene marcarlas como Entregado o Negado antes de continuar.</p>` : ''; };
const estadoL = (l, para) => { const r = l.res || {}, f = faltan(l); return r.tot && !f ? 'ok' : para ? 'para' : r.pend < r.tot ? 'curso' : 'sin'; };
const pctL = l => { const r = l.res || {}; return r.tot ? Math.round((r.tot - faltan(l)) / r.tot * 100) : 0; };
// Hoja que sube desde abajo (detalle de una lista, etc.)
// Atrás del celular: si hay una hoja o un cuadro abierto, lo cierra (no cambia de pantalla).
// Cada ventana deja un paso en el historial; al cerrarla con un botón, ese paso se quita.
const ATR = { pila: [], muerta: false };
function atrasAbrir(cerrar) { const it = { cerrar }; ATR.pila.push(it); ATR.muerta = false; try { history.pushState({ tcv: 1 }, ''); } catch (e) {} return it; }
// Cerrar con un botón no mueve el historial (así no se deshace una navegación que venga justo después): el paso queda "usado"
function atrasQuitar(it, sinVolver) { const i = ATR.pila.indexOf(it); if (i < 0) return; ATR.pila.splice(i, 1); if (sinVolver) return;
  try { if (history.state && history.state.tcv === 1) { history.replaceState({ tcv: 'usada' }, ''); ATR.muerta = true; ATR.href = location.href; } } catch (e) {} }
window.tcAtras = { abrir: atrasAbrir, quitar: atrasQuitar };   // para ventanas de otros módulos (cámara, Ubicar una por una)
addEventListener('hashchange', () => { ATR.muerta = false; });   // si ya se navegó, el paso usado quedó abajo
addEventListener('popstate', () => {
  const st = history.state;
  if (ATR.muerta && location.href !== ATR.href) ATR.muerta = false;   // ya se había navegado a otra parte
  if (ATR.muerta) { ATR.muerta = false; const it = ATR.pila.pop(); if (it) { it.cerrar(true); return; } try { history.back(); } catch (e) {} return; }
  if (st && st.tcv === 'usada') { try { history.back(); } catch (e) {} return; }
  const it = ATR.pila.pop(); if (it) it.cerrar(true); else VOLVER = true;   // sin ventana abierta: es un regreso de pantalla
});
let VOLVER = false; const SCR = new Map();
// El cuadro (dialog) también se cierra con atrás
addEventListener('DOMContentLoaded', () => {}); (() => { const d = document.getElementById('dlg'); if (!d) return; let it = null;
  new MutationObserver(() => { if (d.open && !it) it = atrasAbrir(() => { const x = it; it = null; ATR.pila.includes(x); d.close(); }); else if (!d.open && it) { const x = it; it = null; atrasQuitar(x); } }).observe(d, { attributes: true, attributeFilter: ['open'] }); })();
function hojaApp(html, alAbrir) {
  const bg = document.createElement('div'), h = document.createElement('div'); bg.className = 'hojabg'; h.className = 'hoja'; h.setAttribute('role', 'dialog');
  h.innerHTML = `<div class="hjm" aria-hidden="true"></div>${html}`;
  document.body.append(bg, h); requestAnimationFrame(() => { bg.classList.add('on'); h.classList.add('on'); });
  let abierta = true; document.documentElement.classList.add('con-hoja');
  const cierra = desdeAtras => { if (!abierta) return; abierta = false; h.classList.remove('on'); bg.classList.remove('on'); h.style.transform = ''; setTimeout(() => { h.remove(); bg.remove(); if (!document.querySelector('.hoja')) document.documentElement.classList.remove('con-hoja'); }, 260);
    removeEventListener('hashchange', porHash); atrasQuitar(at, desdeAtras === true || desdeAtras === 'hash'); };
  const porHash = () => cierra('hash'), at = atrasAbrir(cierra);
  bg.onclick = () => cierra(); addEventListener('hashchange', porHash);
  // Arrastrar hacia abajo para cerrar solo cuando el contenido ya está hasta arriba; si no, se desplaza normal (fluido)
  let y0 = -1, dy = 0, arr = false;
  const fin = () => { h.style.transition = ''; if (arr && dy > 90) cierra(); else h.style.transform = ''; y0 = -1; dy = 0; arr = false; };
  h.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; arr = false; }, { passive: true });
  h.addEventListener('touchmove', e => { if (y0 < 0) return; const d = e.touches[0].clientY - y0;
    if (!arr && d > 6 && h.scrollTop <= 0) { arr = true; h.style.transition = 'none'; }
    if (arr) { dy = Math.max(0, d); h.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); } }, { passive: false });
  h.addEventListener('touchend', fin); h.addEventListener('touchcancel', fin);
  if (alAbrir) alAbrir(h, cierra); return cierra;
}
const falta = l => (faltan(l) > 0 ? `<span class="fal">Faltan <b>${nf(faltan(l))}</b> ${pl(faltan(l), 'pieza', 'piezas')}</span>` : `<span class="ok">${ic('ok', 18)}</span><span class="ok">Completa</span>`);
const linkLista = id => `lista.html?id=${encodeURIComponent(id)}${dq}`;
// La lista se abre ENCIMA de la app (sin salir de ella): al regresar no se vuelve a cargar todo ni sale el logo.
// Para que abra rápido, siempre hay una página de lista ya cargada y escondida, esperando cuál abrir (ver "espera" en lista.js).
let PREP = null;
function preparaLista() {
  if (PREP || !ME || !(ME.jefe || ME.activo) || document.getElementById('lemb')) return;
  const w = document.createElement('div'), p = { w, ok: false, abre: null }; w.className = 'lemb prep'; w.setAttribute('aria-hidden', 'true');
  w.innerHTML = `<iframe src="lista.html?emb=1&espera=1${dq}" title="Lista" allow="camera; clipboard-write; fullscreen"></iframe><i></i>`;
  const oye = e => { if (e.source !== w.firstChild.contentWindow || !e.data || e.data.t !== 'tc-lista-espera') return; p.ok = true; if (p.abre) p.abre(); };
  p.fin = () => removeEventListener('message', oye); addEventListener('message', oye); document.body.appendChild(w); PREP = p;
}
const quitaPrep = () => { if (PREP) { PREP.fin(); PREP.w.remove(); } PREP = null; };
// Enlace a otra pantalla de la app: solo cambia de pantalla, sin volver a cargar la página
const irApp = u => { const h = new URL(u, location.href); if (h.origin === location.origin && /(\/|index\.html)$/.test(h.pathname)) location.hash = h.hash || '#'; else location.href = u; };
// Al cerrarse la lista, un segundo toque (el dedo rebota) no debe caer en la pantalla de abajo
function escudo() { const x = document.createElement('div'); x.style.cssText = 'position:fixed;inset:0;z-index:451'; document.body.appendChild(x); setTimeout(() => x.remove(), 400); }
function abrirListaEnApp(url) {
  if (document.getElementById('lemb')) return;
  preparaLista(); const p = PREP; if (!p) { location.href = url; return; }
  PREP = null;
  const u = new URL(url, location.href); u.searchParams.set('emb', '1');
  const w = p.w; w.id = 'lemb'; w.className = 'lemb'; w.removeAttribute('aria-hidden'); document.documentElement.classList.add('con-lemb');
  let at = null, viva = false, tmr = 0;
  const fr = w.firstChild;
  // Si la lista no responde en 7 s (o marca error), avisa y ofrece abrirla directo
  const falla = () => { if (viva || w.querySelector('.lfal')) return; const d = document.createElement('div'); d.className = 'lfal';
    d.innerHTML = '<b>La lista no cargó</b><span>Puede ser mala señal o una versión vieja de la app.</span><button type="button" class="btn pri" data-d>Abrir directo</button><button type="button" class="btn" data-x>Cerrar</button>';
    d.onclick = ev => { if (ev.target.closest('[data-d]')) { const q = new URL(u.href); q.searchParams.delete('emb'); cierra(); if (at) atrasQuitar(at, true); location.href = q.href; } else if (ev.target.closest('[data-x]')) { cierra(); if (at) atrasQuitar(at); } };
    w.appendChild(d); };
  tmr = setTimeout(falla, 7000); fr.addEventListener('error', falla);
  const abre = () => {
    // Si el celular también le da a la lista el margen de la hora, la app no lo pone otra vez
    try { const d = fr.contentDocument, s = d.createElement('i'); s.style.cssText = 'position:fixed;display:block;height:env(safe-area-inset-top)'; d.body.appendChild(s); w.classList.toggle('conarea', s.offsetHeight > 0); s.remove(); } catch (e) {}
    fr.contentWindow.postMessage({ t: 'tc-lista-abre', u: u.href }, location.origin); };
  const porHash = () => { cierra(); if (at) atrasQuitar(at, true); };   // un aviso llevó a otra pantalla: la lista se quita para que se vea
  addEventListener('hashchange', porHash);
  const cierra = () => { clearTimeout(tmr); p.fin(); removeEventListener('message', msg); removeEventListener('hashchange', porHash); w.remove(); document.documentElement.classList.remove('con-lemb'); avisoPend(); if (window.tcBarras) window.tcBarras(); setTimeout(preparaLista, 600); };
  const msg = e => { if (e.source !== fr.contentWindow || !e.data) return;
    if (e.data.t === 'tc-lista-viva') { viva = true; clearTimeout(tmr); }
    else if (e.data.t === 'tc-lista-falla') { viva = false; falla(); }
    else if (e.data.t === 'tc-lista-cerrar') { cierra(); escudo(); if (at) atrasQuitar(at); }
    else if (e.data.t === 'tc-lista-ir' && e.data.u) { cierra(); escudo(); if (at) atrasQuitar(at, true); irApp(e.data.u); } };
  addEventListener('message', msg); p.abre = abre; if (p.ok) abre();
  if (window.tcBarras) window.tcBarras();
  at = atrasAbrir(() => cierra());   // atrás del celular (después de los pasos de la propia lista) la cierra
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href*="lista.html?"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault(); const d = $('dlg'), url = a.getAttribute('href');
  // La ventana se cierra primero (si no, taparía la lista); la lista se abre después para que Atrás siga en orden
  if (d && d.open) { d.close(); setTimeout(() => abrirListaEnApp(url), 0); } else abrirListaEnApp(url);
}, true);
// Chat del equipo (ver chat.js)
const listasParaCompartir = () => [...(LISTAS || []).map(l => ({ id: l.id, titulo: titulo(l), sub: (ME.jefe ? (l.asignadoNombre || '') + ' · ' : '') + 'activa' })),
  ...((ME.jefe ? TERM : MIST) || []).map(l => ({ id: l.id, titulo: titulo(l), sub: (ME.jefe ? (l.asignadoNombre || '') + ' · ' : '') + 'finalizada' }))];
const chat = crearChat({ api, $, esc, avatar, toast, ms, main, ME: () => ME, USU: () => USU, linkLista: id => linkLista(id), listasParaCompartir, notificar: (...x) => notificar(...x) });
const ROPA = crearRopa({ api, $, toast, yo: () => ME, confirmar: (t, x, si, d) => confirmarApp(t, x, si, d), avatar: (u, z) => avatar(u, z) });
const CIRC = crearCircuito({ api, $, toast, yo: () => ME, listas: () => LISTAS, linkLista });
// Lo que espera a bodega en Boutique y Pedidos: solo se leen las marcas de las listas que tienen algo solicitado
const ESPB = crearCircuito({ api, $, toast, yo: () => ME, listas: () => LISTAS, linkLista, quiere: l => tipoL(l) !== 'dev' && (solB(l) > 0 || l.res?.pend > 0), avisa: () => { pintaEsp(); pintaEspD(); }, visible: () => !!$('espb') });
const GEN = crearGeneracion({ api, $, toast, ic: (k, z) => ic(k, z), agregar: (D, origen) => agregar(D, origen), paso: n => pasoGen(n),
  usuarios: () => (USU || []).filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre)),
  confirmar: (t, x, si, d) => confirmarApp(t, x, si, d), listas: () => [...(LISTAS || []), ...(TERM || [])],
  asignar: (D, p) => mandaLista(D, p), avatar: u => avatar(u, 30), fechas: () => pintaFechas(),
  mandar: async (crea, origen, uid) => { const red = () => { if (!enLinea()) throw new Error('Sin internet: conéctate para mandar la lista.'); }; red(); const D = await crea(); red(); const v = RECIB.findIndex(x => x.estado === 'error' && x.origen === origen); if (v >= 0) RECIB.splice(v, 1); agregar(D, origen); const it = RECIB[0]; it.para = uid; await enviar(it); if (it.estado === 'enviada') toast(`Devolución mandada a ${it.a}. Ya le aparece en su celular.`); else if (it.estado === 'error') toast(it.msg); } });
// Manda una lista a una persona. El mismo envío (mismos renglones, misma persona) no se crea dos veces: si un intento anterior
// sí llegó, se reconoce y no se repite. Regresa {id, ya: true si ya estaba mandada, fin: si además ya la terminó}.
async function mandaLista(D, p, avance) {
  if (!enLinea()) throw new Error('Sin internet: conéctate para mandar la lista.');
  const e = await api.listaEnviada(await claveEnvio([p.uid, D.t || '', D.b || '', D.tienda || '', D.cat || '', ...(D.modo === 'rec' ? [(D.folios || []).slice().sort(), D.r.map(r => ['ID', 'TALLA', 'PIEZAS', 'PEDIDO', 'TIENDA'].map(c => r[D.c.indexOf(c)]).join('|')).sort()] : [new Date().toLocaleDateString('en-CA'), D.c, D.r])]));   // un folio de surtido no se repite nunca; una devolución, no el mismo día
  if (e.ya) return { id: e.id, ya: true, fin: e.ya.estado !== 'activa' };
  const id = await api.crearLista(D, { uid: p.uid, nombre: p.nombre }, avance, null, e.id);
  api.avisarPush(p.uid, 'Lista nueva', `${D.b || D.t || 'Lista'} · ${nf(D.r.length)} IDs`, 'nueva-' + id); return { id };
}
let nChatAnt = 0;
const vivo = l => ms(l.ult) && Date.now() - ms(l.ult) < 10 * 60000;
const deQuien = l => (l.origenes || []).filter(o => o.uid !== l.asignado).map(o => (o.nombre || '').split(' ')[0]).filter(Boolean);
// Tiempo de trabajo de cada lista (solo en el panel del encargado)
const dur = x => { const m = Math.round(Math.max(0, x) / 60000); if (m < 1) return 'menos de 1 min'; const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };
const hora = t => { const d = new Date(t), hoy = new Date().toDateString() === d.toDateString();
  return (hoy ? '' : d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' }) + ' ') + d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }); };
// Productividad: siempre fecha y hora al minuto (inicio y fin), también si fue hoy
const fh = t => { if (!t) return '—'; const d = new Date(t); return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }); };
function tiempo(l, fin) {
  const t0 = ms(l.t0), t1 = ms(l.t1) || t0, a = l.act || 0;
  if (!t0) return fin ? '' : '<span class="tm">Sin iniciar</span>';
  return `<span class="tm" title="${fin ? `Inicio ${fh(t0)} · fin ${fh(t1)}` : `Inicio ${fh(t0)}`} · activo ${dur(a)}>${fig('reloj')} ${fin ? `${fh(t0)} – ${fh(t1)} · <b>${dur(t1 - t0)}</b>` : `<b>${dur(Date.now() - t0)}</b>`} · activo ${dur(a)}</span>`;
}
const tagApoyo = l => l.tipo === 'rec' ? `<span class="tg bod">Recolección Boutique${l.tienda && !String(titulo(l)).startsWith(l.tienda) ? ' · ' + esc(l.tienda) : ''}</span>` : (l.apoyo ? `<span class="tg apoyo">Apoyo${deQuien(l).length ? ' · bodegas de ' + esc(deQuien(l).join(', ')) : ''}</span>` : (l.tipo === 'bodegas' ? '<span class="tg bod">Bodegas</span>' : ''));

const avisosOn = () => 'Notification' in window && Notification.permission === 'granted';
// ---------- listas nuevas (colaborador) ----------
// Se recuerdan en el teléfono las listas que ya vio; las demás salen como "Nueva" y se avisa al llegar.
const kVistas = () => 'tc:vistas:' + (ME ? ME.uid : '');
const leerVistas = () => { try { const v = localStorage.getItem(kVistas()); return v == null ? null : new Set(JSON.parse(v)); } catch (e) { return new Set(); } };
const guardarVistas = S => { try { localStorage.setItem(kVistas(), JSON.stringify([...S])); } catch (e) {} };
function nuevas() { const V = leerVistas(); return V ? (LISTAS || []).filter(l => !V.has(l.id)) : []; }
let yaAvisadasN = new Set();
function revisarNuevas() {
  let V = leerVistas();
  if (!V) { guardarVistas(new Set((LISTAS || []).map(l => l.id))); return; }   // la primera vez no se avisa de todas
  const N = nuevas();
  N.forEach(l => {
    if (yaAvisadasN.has(l.id)) return; yaAvisadasN.add(l.id);
    toast(`Te llegó una lista nueva: ${titulo(l)}`);
    try { navigator.vibrate && navigator.vibrate([60, 60, 60]); } catch (e) {}
    if (document.hidden) notificar('Lista nueva', `${titulo(l)} · ${nf(l.ids)} IDs`, '', 'nueva-' + l.id);
  });
  try { if (navigator.setAppBadge) N.length ? navigator.setAppBadge(N.length) : navigator.clearAppBadge(); } catch (e) {}
}
function marcarVista(id) { const V = leerVistas() || new Set(); V.add(id); guardarVistas(V); }

// ---------- sesión ----------
iniciarSalud({ api, yo: () => ME });
iniciarSelector();
// En el celular, al abrir un cuadro de diálogo no se abre el teclado solo (el navegador enfoca el primer campo)
try { const tact = matchMedia('(pointer: coarse)').matches, orig = HTMLDialogElement.prototype.showModal;
  if (tact) HTMLDialogElement.prototype.showModal = function () { orig.call(this); const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && this.contains(a)) { a.blur(); this.setAttribute('tabindex', '-1'); this.focus({ preventScroll: true }); } }; } catch (e) {}
// Copia de las listas del Monitor: al volver de una lista se pinta de una vez, sin pantalla de carga
const guardaMon = () => { if (!ME || !ME.jefe || !LISTAS || !USU) return; try { sessionStorage.setItem('tc:mon', JSON.stringify({ uid: ME.uid, L: LISTAS, U: USU }, function (k, v) { const o = this[k]; return o && typeof o.toMillis === 'function' ? o.toMillis() : v; })); } catch (e) {} };
const copiaMon = uid => { try { const c = JSON.parse(sessionStorage.getItem('tc:mon') || 'null'); return c && c.uid === uid ? c : null; } catch (e) { return null; } };
api.onAuth(me => {
  stop.forEach(f => f()); stop = []; CIRC.salir(); ESPB.salir(); quitaPrep(); LISTAS = null; USU = null; TERM = null; MIST = null; ERR = ''; vista = ''; CONS = null;
  ME = me;
  if (me) { aplicarTema(me.color); avisarVersion(); }
  if (me && api.procesarPendientes) setTimeout(() => api.procesarPendientes(), 2000);
  if (me && window.tcNativa && api.activarNativo) setTimeout(() => { api.activarNativo(); nativoListo(); }, 1500);   // app de Android: avisos nativos
  if (me && avisosOn() && api.pushListo()) setTimeout(() => api.activarPush(minSinAvance()).catch(() => {}), 3000);
  if (me) {
    const sig = new URLSearchParams(location.search).get('next');
    if (sig && /^lista\.html\?id=[\w-]+/.test(sig)) { location.replace(sig + (DEMO && !/demo=/.test(sig) ? dq : '')); return; }
    setTimeout(preparaLista, 1200);
    if (me.jefe) {
      const c = copiaMon(me.uid); if (c) { LISTAS = c.L; USU = c.U; }
      stop.push(api.watchListas((v, e) => { if (v) { LISTAS = v; guardaMon(); } else ERR = e; pintar(); }));
      stop.push(api.watchUsuarios((v, e) => { if (v) { USU = v; guardaMon(); } else ERR = e; pintar(); }));
      stop.push(api.watchAdmins(v => { ADM = v || []; pintar(); }));
      revisarSols(); const isol = setInterval(revisarSols, 45000), vsol = () => { if (!document.hidden) revisarSols(); };
      document.addEventListener('visibilitychange', vsol); stop.push(() => { clearInterval(isol); document.removeEventListener('visibilitychange', vsol); });
      stop.push(api.watchTerminadas((v, e) => { if (v) TERM = v.map(l => l.tipo === 'ped' && l.porConsolidar ? { ...l, porConsolidar: false } : l); else ERR = e;   // los Pedidos cerrados antes de la v178 no se consolidan
         pintar(); }));
      let avb0 = null;
      stop.push(api.watchAvisosBod(v => {
        AVB = (v || []).sort((a, b) => ms(b.t) - ms(a.t));
        if (avb0) AVB.filter(a => !avb0.has(a.id)).forEach(a => { toast(sinEmoji(a.titulo) || 'Aviso'); notificar(sinEmoji(a.titulo) || 'Aviso', a.cuerpo || '', '#avisosbod', 'ab-' + a.id); });
        avb0 = new Set(AVB.map(a => a.id)); if (vista === 'tablero') dTablero(); if ($('dlg').open && $('avbl')) pintaAvb();
      }));
      stop.push(api.watchAvisosVistos(v => { AVV = (v || []).sort((a, b) => ms(b.t) - ms(a.t)); if (vista === 'tablero') dTablero(); if ($('dlg').open && $('avbl')) pintaAvb(); }));
    } else if (me.activo) {
      stop.push(api.watchMisListas((v, e) => { if (v) { LISTAS = v; revisarNuevas(); } else ERR = e; pintar(); }));
      stop.push(api.watchMisTerminadas((v, e) => { if (v) MIST = v; else ERR = e; pintar(); }));
    }
    if ((me.jefe || me.activo) && api.watchBases) {
      // Una base cambió (la subió el jefe): se avisa a las pantallas para que recarguen solo esos datos, sin recargar la página
      let bv0 = -1; const NOMB = { inventario: 'el inventario', ropa: 'las ubicaciones de ropa', dommy: 'el DOMMY', ubp: 'las ubicaciones del portal', curvas: 'las curvas' };
      stop.push(api.watchBases(d => { if (bv0 < 0 || !d) { bv0 = Math.max(0, bv0, d ? d.v : 0); return; } if (d.v <= bv0) return; bv0 = d.v;
        window.dispatchEvent(new CustomEvent('tc:bases', { detail: d }));
        if (d.uid === ME.uid) { if (ME.jefe && ['dommy', 'ubp'].includes(d.que) && ROPA.revisar) ROPA.revisar(); return; }
        if (NOMB[d.que]) avisoBases(d); }));
    }
    if (me.jefe || me.activo) {
      // productividad de hoy y metas (el jefe ve a todos; cada colaborador, la suya)
      if (api.watchProd) { let dia = '', sp = null; const hoyK = () => { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
        const vigila = () => { if (dia === hoyK()) return; dia = hoyK(); if (sp) sp(); sp = api.watchProd(dia, v => { PROD = v || []; if (['tablero', 'mias', 'mias:rec'].includes(vista)) pintar(); }); };
        vigila(); const ip = setInterval(vigila, 60000); stop.push(() => { clearInterval(ip); if (sp) sp(); }); }
      if (api.watchMetas) stop.push(api.watchMetas(v => { METAS = v || {}; if (['tablero', 'mias', 'mias:rec'].includes(vista)) pintar(); }));
      if (me.jefe && api.watchErrores) { stop.push(api.watchErrores(v => { ERRS = v || []; pintaSaludIc(); if (vista === 'salud') pintar(); })); stop.push(api.watchDispositivos(v => { DISP = v || []; pintaSaludIc(); if (vista === 'salud') pintar(); })); }
      chat.alEntrar(stop, pintar);
      // "en línea" en el chat: se avisa cada 90 s mientras la app está abierta
      const lat = () => { if (!document.hidden) api.latido(); };
      lat(); const iv = setInterval(lat, 90000); document.addEventListener('visibilitychange', lat);
      stop.push(() => { clearInterval(iv); document.removeEventListener('visibilitychange', lat); });
    }
  }
  pintar();
});
addEventListener('hashchange', pintar);
// Los módulos de la barra (Monitor, Historial, Generación, Equipo, Chat) no se apilan en el historial: "atrás" sale de la app o cierra lo que esté abierto dentro del módulo
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('.nit, .sbl, .sbme'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; const h = a.getAttribute('href'); if (!h || h[0] !== '#') return;
  const u = new URL(location.pathname + location.search + h, location.href).href; e.preventDefault(); if (u !== location.href) location.replace(u); });
// Los módulos del menú (barra de abajo y lateral) y las vistas hermanas de Historial no se apilan: atrás sale del nivel, no recorre los módulos
document.addEventListener('click', e => { const a = e.target.closest('a.nit, [data-hist]'); if (!a || e.ctrlKey || e.metaKey) return; const h = a.dataset.hist || a.getAttribute('href'); if (!h || !h.startsWith('#')) return;
  e.preventDefault(); e.stopPropagation(); if (location.hash === h || (h === '#' && !location.hash)) return; location.replace(h === '#' ? location.pathname + location.search + '#' : h); }, true);
// El encabezado se esconde al bajar y vuelve al subir (en celular)
{ let y0 = 0, tk = false;
  addEventListener('scroll', () => { if (tk) return; tk = true; requestAnimationFrame(() => { tk = false;
    const y = scrollY, b = document.body, d = y - y0;
    if (window.tcAjuste) { window.tcAjuste = false; y0 = y; return; }   // el Circuito acomodó la lista solo: no es que el usuario haya subido
    if (y < 60 || d < -6) b.classList.remove('topoculto'); else if (d > 6 && y > 120) b.classList.add('topoculto');
    b.classList.toggle('topsombra', y > 4); if (Math.abs(d) > 6) y0 = y; }); }, { passive: true });
  addEventListener('hashchange', () => document.body.classList.remove('topoculto')); }
// Lo que se guardó sin señal (fotos de defectos, avisos) se manda solo al volver la señal.
addEventListener('online', () => { if (api.procesarPendientes) api.procesarPendientes(); });
function avisoPend() { try { const m = sessionStorage.getItem('tc:aviso'); if (m) { sessionStorage.removeItem('tc:aviso'); setTimeout(() => toast(m), 600); } } catch (e) {} }
avisoPend();
// Pestañas: se pueden cambiar con las flechas del teclado.
document.addEventListener('keydown', e => {
  const t = e.target.closest && e.target.closest('[role="tab"]'); if (!t || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const L = [...t.parentElement.querySelectorAll('[role="tab"]')], i = L.indexOf(t);
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? L.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + L.length) % L.length;
  e.preventDefault(); L[j].focus(); L[j].click();
});
addEventListener('online', red); addEventListener('offline', red);
function red() { $('net').hidden = enLinea(); }
red();
setInterval(() => { if (!document.hidden && (vista === 'tablero' || vista.startsWith('mias'))) pintar(); }, 30000);   // también actualiza "Transcurrido"
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; pintar(); });

// ---------- dibujar ----------
function render() {
  $('demo').hidden = !DEMO;
  if (ME === undefined) return;
  if (!ME) { $('top').hidden = true; $('nav').hidden = true; document.body.classList.remove('connav'); return ruta() === 'olvide' ? ver('olvide', vOlvide) : ver('login', vLogin); }
  top();
  if (!ME.jefe && !ME.activo) return ver('inactivo', vInactivo);
  const r = ruta();
  if (r === 'chat') { const cid = decodeURIComponent(location.hash.split('=')[1] || ''); return cid ? ver('conv:' + cid, () => chat.vConv(cid), () => chat.dConv(cid)) : ver('chats', chat.vChats, chat.dChats); }
  if (r === 'avisosbod') { history.replaceState(null, '', location.pathname + location.search + '#'); if (ME.jefe) setTimeout(verAvb, 300); return render(); }
  if (r === 'clave') return ver('clave', vClave);
  if (r === 'ropa') return ver('ropa', () => ROPA.montar(main), () => ROPA.pintar());
  if (r === 'circuito' && !ME.jefe) return ver('circuito', () => CIRC.montar(main), () => CIRC.pintar());
  if (r === 'perfil') { const sp = location.hash.split('=')[1] || ''; return ver('perfil:' + sp, () => vPerfil(sp)); }
  if (ME.jefe) {
    if (r === 'personas') return ver('personas', vPersonas, dPersonas);
    if (r === 'agregar') return ver('agregar', vAgregar);
    if (r === 'solicitudes') return ver('solicitudes', vSolicitudes, dSolicitudes);
    if (r === 'persona') { const uid = location.hash.split('=')[1] || ''; return ver('persona:' + uid, () => vPersona(uid), () => dPersona(uid)); }
    if (r === 'recibir') return ver('recibir', vRecibir, dRecibir);
    if (r === 'archivadas') return ver('archivadas', vArchivadas);
    if (r === 'reportes') return ver('reportes', vReportes);
    if (r === 'productividad') return ver('productividad', vProductividad, pintaPrd);
    if (r === 'salud') return ver('salud', vSalud, dSalud);
    if (r === 'buscar') return ver('buscar', vBuscar, dBuscar);
    if (r === 'est') { const uid = location.hash.split('=')[1] || ''; return ver('est:' + uid, () => vEstColab(uid)); }
    if (r === 'finalizadas' || r === 'terminadas') return ver('finalizadas', vFinalizadas, dFinalizadas);
    return ver('tablero', vTablero, dTablero);
  }
  if (r === 'finalizadas' || r === 'terminadas') return ver('misterm', vMisTerm, dMisTerm);
  if (r === 'recoleccion') return ver('mias:rec', () => vMias('rec'), dMias);
  return ver('mias', () => vMias('dev'), dMias);
}
// Arma la página una vez (esqueleto) y en cada cambio solo actualiza los datos, para no borrar lo que se escribe.
function ver(k, esqueleto, datos) {
  if (vista !== k) { const antes = vista; if (antes) SCR.set(antes, scrollY); if (vista.startsWith('conv:')) chat.alSalirConv(); if (vista === 'ropa') ROPA.salir(); if (vista === 'circuito') CIRC.salir(); if (vista.startsWith('mias')) ESPB.salir(); vista = k; main.innerHTML = ''; esqueleto(); window.scrollTo(0, 0); entrada(antes, k);
    if (VOLVER && SCR.get(k)) { const y = SCR.get(k); setTimeout(() => window.scrollTo(0, y), 60); setTimeout(() => window.scrollTo(0, y), 400); } }
  VOLVER = false;
  if (datos) datos();
}
// Al cambiar de pantalla: el chat entra desde la derecha, al regresar la lista vuelve desde la izquierda, las pestañas suben suave.
function entrada(antes, k) {
  if (!antes || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = main.firstElementChild; if (!el) return;
  const cl = k.startsWith('conv:') ? 'mv-entra' : antes.startsWith('conv:') ? 'mv-regresa' : 'mv-tab';
  el.classList.add(cl); el.addEventListener('animationend', e => { if (e.target === el) el.classList.remove(cl); }, { once: true });
}
// Íconos de la navegación
const NI = {
  gestion: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  fin: '<circle cx="12" cy="12" r="9"/><path d="m7.8 12.3 2.9 2.9 5.6-5.8"/>',
  asignar: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14"/>',
  equipo: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><circle cx="17.5" cy="9" r="2.6"/><path d="M16.5 13.6c2.9.2 5 2.6 5 5.9"/>',
  // Devolución: escáner con flecha de regreso (opción H)
  listas: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M15 12H8m3-3-3 3 3 3"/>',
  perfil: '<circle cx="12" cy="8.5" r="4"/><path d="M4 20.5c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5"/>',
  reportes: '<path d="M4 20V11M10 20V5M16 20v-6M21.5 20h-19"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  chat: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 15.5z"/><path d="M8.5 9h7M8.5 12.5h4.5"/>',
  // Recolección: canasta (opción I)
  recol: '<path d="M3 10h18l-2 10H5L3 10z"/><path d="m7 10 4-6M17 10l-4-6"/><path d="M9 14v3M12 14v3M15 14v3"/>',
  ropa: '<path d="M10 5.5a2 2 0 1 1 2.8 1.8c-.5.2-.8.7-.8 1.2V9.5"/><path d="M12 9.5 3.6 15.2A1.6 1.6 0 0 0 4.5 18h15a1.6 1.6 0 0 0 .9-2.8z"/>',
  salir: '<path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15"/><path d="M10 16.5 14.5 12 10 7.5M14.5 12H4"/>',
};
const nic = k => `<svg class="ni" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NI[k]}</svg>`;
function top() {
  const t = $('top'), nv = $('nav'); t.hidden = false; nv.hidden = false; document.body.classList.add('connav');
  const r = ruta() || 'tablero';
  const nT = (TERM || []).filter(l => l.porConsolidar).length, nS = ME.jefe ? sinAvance().length : 0, nN = ME.jefe ? 0 : nuevas().length, nC = chat.noLeidos();
  const nND = ME.jefe ? 0 : nuevas().filter(l => tipoL(l) === 'dev').length, nNR = ME.jefe ? 0 : nN - nND;
  if (nC > nChatAnt && ruta() !== 'chat') try { navigator.vibrate && navigator.vibrate(40); } catch (e) {}
  nChatAnt = nC;
  const act = h => r === h || (h === 'recoleccion' && r === 'circuito') || (h === 'finalizadas' && (r === 'terminadas' || (ME.jefe && (r === 'reportes' || r === 'productividad')))) || (h === 'tablero' && (r === 'archivadas' || r === 'ropa')) || (h === 'perfil' && r === 'clave') || (h === 'personas' && ['agregar', 'persona', 'est', 'solicitudes'].includes(r));
  const its = ME.jefe
    ? [['tablero', 'Monitor', 'Monitor', 'gestion', nS ? `<span class="dot am" title="Listas sin avance">${nS}</span>` : 0], ['finalizadas', 'Historial', 'Historial', 'fin', nT], ['recibir', 'Generar', 'Generación', 'asignar'], ['personas', 'Equipo', 'Colaboradores', 'equipo'], ['chat', 'Chat', 'Chat', 'chat', nC], ['buscar', 'Buscar', 'Buscar', 'buscar']]
    : [['tablero', 'Devolución', 'Devolución', 'listas', nND], ['recoleccion', 'Recolección', 'Recolección', 'recol', nNR], ['finalizadas', 'Mis Procesos', 'Mis Procesos', 'fin'], ['chat', 'Chat', 'Chat', 'chat', nC], ['perfil', 'Mi perfil', 'Mi perfil', 'perfil']];
  const modoBtn = id => `<button class="lk mo" type="button" id="${id}" title="${oscuro() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}" aria-label="${oscuro() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}">${oscuro() ? SOL : LUNA}</button>`;
  const html = `<div class="tr"><a class="brand" href="#" aria-label="Inicio"><img src="logo.svg" alt=""><span class="bn"><span>TIENDAS</span><span>COMUNIDAD</span></span></a>` +
    `<div class="who">${ME.jefe ? saludIc() : ''}${ME.jefe ? `<a class="lk mo" href="#buscar" title="Buscar" aria-label="Buscar un ID, folio, tienda o persona">${nic('buscar')}</a>` : ''}${modoBtn('modo')}<a class="me" href="#perfil" title="Mi perfil" aria-label="Mi perfil">${avatar(ME, 36)}</a></div></div>`;
  const nav = `<a class="sbl" href="#" aria-label="Inicio"><img src="logo.svg" alt=""><span class="bn"><span>TIENDAS</span><span>COMUNIDAD</span></span></a>` +
    `<div class="nis">${its.map(([h, l, ll, k, n]) => `<a class="nit" aria-label="${l}${typeof n === 'number' && n ? `: ${n} por ver` : ''}" href="#${h === 'tablero' ? '' : h}"${act(h) ? ' aria-current="page"' : ''}><span class="nic">${nic(k)}${n ? (typeof n === 'string' ? n : `<span class="dot">${n}</span>`) : ''}</span><span class="nl">${l}</span><span class="nll">${ll}</span></a>`).join('')}</div>` +
    `<div class="sbf"><a class="sbme${act('perfil') ? ' on' : ''}" href="#perfil">${avatar(ME, 36)}<span><b>${esc(ME.nombre)}</b><small>${esc(ME.puesto || (ME.delegado ? 'Administrador' : ME.jefe ? 'Jefe Operativo' : 'Colaborador'))} · Mi perfil</small></span></a>` +
    `<div class="sbb">${ME.jefe ? saludIc() : ''}${modoBtn('modo2')}<button class="lk sbs" type="button" id="salir2">${nic('salir')}Salir</button></div></div>`;
  if (t.dataset.h !== html) { t.innerHTML = html; t.dataset.h = html; $('modo').onclick = () => cambiarModo(oscuro() ? 'claro' : 'oscuro'); }
  if (nv.dataset.h !== nav) {
    const dots0 = new Map([...nv.querySelectorAll('.nit')].map(a => [a.getAttribute('href'), (a.querySelector('.dot') || {}).textContent || '']));
    const act0 = (nv.querySelector('.nit[aria-current=page]') || { getAttribute: () => '' }).getAttribute('href');
    nv.innerHTML = nav; nv.dataset.h = nav;
    // la pastilla del activo se estira si cambió de pestaña; un número nuevo brinca
    const a1 = nv.querySelector('.nit[aria-current=page]'); if (a1 && dots0.size && a1.getAttribute('href') !== act0) a1.classList.add('mv');
    nv.querySelectorAll('.nit').forEach(a => { const d = a.querySelector('.dot'); if (d && dots0.size && dots0.get(a.getAttribute('href')) !== d.textContent) d.classList.add('pop'); }); $('modo2').onclick = () => cambiarModo(oscuro() ? 'claro' : 'oscuro'); $('salir2').onclick = salir; }
}
// Pregunta con el cuadro de la app (no con la ventanita del navegador). Regresa true si toca el botón principal.
function confirmarApp(tit, txt, si, dan = true) {
  return new Promise(ok => {
    const d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>${esc(tit)}</h2></div><div class="db"><p style="margin:0">${esc(txt)}</p>
      <div class="acc"><button class="btn" type="button" id="cfno">Cancelar</button><button class="btn ${dan ? 'dan' : 'pri'}" type="button" id="cfsi">${esc(si)}</button></div></div>`;
    const fin = v => { d.close(); ok(v); };
    d.showModal(); $('cfno').onclick = () => fin(false); $('cfsi').onclick = () => fin(true); d.addEventListener('cancel', () => ok(false), { once: true });
  });
}
// ---- App de Android ----
let NATIVO_OK = false;
function irA(u) {
  u = String(u || ''); if (!u) return;
  const i = u.indexOf('#');
  if (u.includes('lista.html')) { if (document.getElementById('lemb')) { location.href = new URL(u, location.href).href; return; }
    const d = $('dlg'); if (d && d.open) { d.close(); setTimeout(() => abrirListaEnApp(u), 0); } else abrirListaEnApp(u); return; }   // con una ventana abierta, la lista quedaría tapada
  if (i >= 0) location.hash = u.slice(i);
}
async function nativoListo() {
  const T = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Tc; if (!T || NATIVO_OK) return; NATIVO_OK = true;
  T.addListener('abrir', e => irA(e && e.url));
  T.addListener('compartido', e => { if (e && e.archivos) chat.compartirEntrante(e.archivos); });
  try { const p = await T.pendiente(); if (p.url) irA(p.url); if (p.archivos) chat.compartirEntrante(p.archivos); } catch (e) {}
  // si Android duerme la app (ahorro de batería), los avisos llegan tarde: se avisa una vez por semana
  try {
    const b = await T.bateria(), k = 'tc:bat', ult = +(localStorage.getItem(k) || 0);
    if (!b.libre && Date.now() - ult > 7 * 86400e3) {
      localStorage.setItem(k, String(Date.now()));
      if (await confirmarApp('Para que te lleguen los avisos', 'Android está ahorrando batería con esta app y los avisos o llamadas pueden llegar tarde. Toca "Permitir" y elige "Permitir" o "Sin restricciones".', 'Permitir', false)) T.pedirBateria();
    }
  } catch (e) {}
}
async function salir() {
  if (RECIB.some(x => x.estado === 'nueva') && !(await confirmarApp('Tienes listas recibidas sin mandar', '¿Salir de todos modos? Esas listas se pierden.', 'Salir'))) return;
  const faltan = api.pendientesLocales ? await api.pendientesLocales() : 0, marcas = api.sincronizado ? await Promise.race([api.sincronizado().then(() => false, () => false), new Promise(r => setTimeout(() => r(true), 1500))]) : false;
  if ((faltan > 0 || marcas) && !(await confirmarApp('Hay cosas sin subir', `Tienes ${[marcas && 'marcas', faltan > 0 && 'avisos o fotos'].filter(Boolean).join(' y ')} en este celular que todavía no se mandan. Si sales, se mandan cuando vuelvas a entrar tú en este celular.`, 'Salir'))) return;
  if (window.tcNativa && api.cerrarSesionNativa) api.cerrarSesionNativa();
  try { sessionStorage.removeItem('tc:mon'); } catch (e) {}
  await api.logout();
}
const errBox = () => (ERR ? `<div class="aviso err" role="alert">${esc(ERR)}</div>` : '');

// ---------- entrar ----------
function vLogin() {
  main.innerHTML = `<section class="login">
    <div class="lg"><img src="logo.svg" alt=""><span class="bn"><span>TIENDAS</span><span>COMUNIDAD</span></span></div>
    <h1>Iniciar sesión</h1>
    <p class="sub">Entra con tu usuario (iniciales y número de nómina) y tu contraseña.</p>
    <form id="fl" novalidate>
      <label class="f">Usuario<input id="lu" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
      <label class="f">Contraseña<input id="lc" name="password" type="password" autocomplete="current-password" required></label>
      <p class="err" id="le" role="alert"></p>
      <button class="btn pri big" id="lb">Entrar</button>
    </form>
    <p class="nota"><a href="#olvide" class="lk" style="padding:6px 0">¿Olvidaste tu contraseña?</a></p>
    <p class="nota"><button class="lk" type="button" id="lidi">${window.tcIdioma && window.tcIdioma() === 'en' ? 'Español' : 'English'}</button></p>
    ${DEMO ? '<div class="pista">Modo de prueba. Usuarios: <b>encargado</b>, <b>juan</b> y <b>ana</b>; contraseña <b>123456</b>.</div>' : ''}
  </section>`;
  try { const lu = sessionStorage.getItem('tc:lu'); if (lu && !$('lu').value) $('lu').value = lu; } catch (z) {}
  $('lidi').onclick = () => window.tcIdioma && window.tcIdioma(window.tcIdioma() === 'en' ? 'es' : 'en');
  $('fl').onsubmit = async e => {
    e.preventDefault();
    const u = $('lu').value.trim(), c = $('lc').value;
    try { sessionStorage.setItem('tc:lu', u); } catch (z) {}
    if (!u || !c) { $('le').textContent = 'Escribe tu usuario y tu contraseña.'; return; }
    $('lb').disabled = true; $('lb').textContent = 'Entrando…'; $('le').textContent = '';
    try { await api.login(u, c); } catch (err) { $('le').textContent = err.message; $('lb').disabled = false; $('lb').textContent = 'Entrar'; }
  };
}
// ---------- Solicitudes de contraseña (jefe) ----------
let SOLS = [], AVB = [], AVV = [], AVTAB = 'n', AVKIND = 'todo', PROD = null, METAS = {}, ERRS = [], DISP = [];
// CLAVH: historial (vencidas, autorizadas y rechazadas); null mientras el servicio de avisos no lo mande. CLAVE: si la última consulta falló.
const SOLV = new Set(); let CLAVH = null, CLAVE = '', CLAVL = false, CLAVT = 'p';
const clavVenc = () => (CLAVH || []).filter(x => x.estado === 'vencida');
async function revisarSols(abrir) {
  if (!ME || !ME.jefe) return;
  try { const r = await api.solicitudes(); SOLS = r.sols; CLAVH = r.hist; CLAVE = ''; CLAVL = true; } catch (e) { CLAVE = e.message || 'No se pudieron consultar las solicitudes.'; }
  if (vista === 'tablero') dTablero(); else if (vista === 'personas') dClavR(); else if (vista === 'solicitudes') return dSolicitudes();   // en su pantalla se contestan ahí mismo, sin ventana
  const n = SOLS.find(x => abrir || !SOLV.has(x.id));
  if (n && !$('dlg').open) autorizarSol(n);
}
function autorizarSol(x) {
  SOLV.add(x.id);
  const d = $('dlg'), u = (USU || []).find(p => p.usuario === x.usuario), min = Math.max(0, Math.round((Date.now() - x.creado) / 60000));
  d.innerHTML = `<div class="dh"><h2>${fig('llave')} Restablecer contraseña</h2></div><div class="db">
    <div class="perf" style="margin:0 0 14px">${avatar(u || { nombre: x.nombre }, 52)}<div><b>${esc(x.nombre)}</b><small>Usuario: ${esc(String(x.usuario).toUpperCase())} · ${min < 1 ? 'hace un momento' : 'hace ' + min + ' min'}</small></div></div>
    <p style="margin:0">Pide restablecer su contraseña. ¿Lo autorizas?</p>
    <p class="nota">Si dices que sí, en su celular le sale "Solicitud aceptada" y pone una contraseña nueva. La autorización dura 30 minutos.</p>
    <p class="err" id="sle" role="alert"></p>
    <div class="acc"><button class="btn dan" type="button" id="slno">No autorizar</button><button class="btn pri" type="button" id="slsi">Sí, autorizar</button></div>
    <p style="margin:12px 0 0;text-align:center"><button class="lk" type="button" id="sldes">Después</button></p></div>`;
  d.showModal();
  const resp = async si => { $('slsi').disabled = $('slno').disabled = true;
    try { await api.responderSol(x.id, si); d.close(); toast(si ? `Autorizado: ${x.nombre.split(' ')[0]} ya puede poner su contraseña nueva.` : 'Solicitud rechazada.'); }
    catch (e) { $('sle').textContent = e.message; $('slsi').disabled = $('slno').disabled = false; }
    revisarSols(); };
  $('slsi').onclick = () => resp(true); $('slno').onclick = () => resp(false); $('sldes').onclick = () => d.close();
}
// Equipo: renglón fijo que abre las solicitudes, haya o no
function dClavR() {
  const b = $('clavr'); if (!b) return;
  const p = SOLS.length, v = clavVenc().length;
  const t = CLAVE ? 'No se pudo revisar. Toca para intentar otra vez' : !CLAVL ? 'Revisando…' : [p ? `${nf(p)} por autorizar` : '', v ? `${nf(v)} ${pl(v, 'vencida', 'vencidas')}` : ''].filter(Boolean).join(' · ') || 'Ninguna por atender';
  const h = `<a class="mrow${p + v || CLAVE ? ' am' : ''}" href="#solicitudes"><span class="mi">${pic('clave')}</span><span class="mt"><b>Solicitudes de contraseña</b><small>${t}</small></span>${p + v ? `<span class="cnt">${nf(p + v)}</span>` : ''}<span class="chev" aria-hidden="true">›</span></a>`;
  if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; }
}
function vSolicitudes() {
  CLAVT = 'p';
  main.innerHTML = `<section class="wrap narrow"><a class="atras" href="#personas">‹ Equipo</a><h1>Solicitudes de contraseña</h1><div id="clav"></div></section>`;
  $('clav').onclick = async e => {
    const t = e.target.closest('[data-clt]'), b = e.target.closest('[data-cla]');
    if (t) { CLAVT = t.dataset.clt; return dSolicitudes(); }
    if (e.target.closest('#clre')) { e.target.closest('#clre').disabled = true; return revisarSols(); }
    if (!b) return;
    const { cla, id } = b.dataset, x = [...SOLS, ...(CLAVH || [])].find(s => s.id === id); if (!x) return;
    if (cla === 'nueva') { const u = (USU || []).find(p => p.uid === x.uid); return u ? claveColab(u) : toast('No encontré a esta persona en tu equipo.'); }
    b.parentElement.querySelectorAll('button').forEach(z => { z.disabled = true; });
    try {
      if (cla === 'fin') { await api.cerrarSol(id, 'descartada'); toast('Solicitud descartada.'); }
      else { await api.responderSol(id, cla === 'si'); toast(cla === 'si' ? `Autorizado: ${x.nombre.split(' ')[0]} ya puede poner su contraseña nueva.` : 'Solicitud rechazada.'); }
    } catch (err) { toast(err.message); b.parentElement.querySelectorAll('button').forEach(z => { z.disabled = false; }); }
    revisarSols();
  };
  revisarSols();
}
function dSolicitudes() {
  const box = $('clav'); if (!box) return;
  SOLS.forEach(x => SOLV.add(x.id));
  const V = clavVenc(), n = SOLS.length + V.length, H = (CLAVH || []).filter(x => x.estado !== 'vencida');
  const cuando = t => { const d = new Date(t), h = d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }); return (d.toDateString() === new Date().toDateString() ? 'Hoy' : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })) + ' · ' + h; };
  const por = x => x.por ? ' por ' + esc(x.por) : '';
  const EST = { usada: x => ['ok', `Autorizada${por(x)} · ya la cambió`], aprobada: x => ['am', `Autorizada${por(x)} · falta que la cambie`], sincambio: x => ['mal', `Autorizada${por(x)} · no la cambió a tiempo`], rechazada: x => ['mal', `No autorizada${por(x)}`], descartada: x => ['', `Venció · descartada${por(x)}`], puesta: x => ['ok', `Venció · contraseña nueva puesta${por(x)}`] };
  const bt = (k, x, c, t) => `<button class="btn ${c}" type="button" data-cla="${k}" data-id="${esc(x.id)}">${t}</button>`;
  const tar = (x, c, t, bs) => `<article class="clv"><div class="clvp">${avatar((USU || []).find(u => u.uid === x.uid || u.usuario === x.usuario) || { nombre: x.nombre }, 46)}<span><b>${esc(x.nombre)}</b><small>Usuario: ${esc(String(x.usuario).toUpperCase())}</small><small>${cuando(x.creado)}</small></span></div><p class="clve ${c}">${t}</p>${bs ? `<div class="acc">${bs}</div>` : ''}</article>`;
  const pend = SOLS.map(x => tar(x, 'am', `Por autorizar · vence en ${Math.max(1, Math.ceil((x.creado + 30 * 6e4 - Date.now()) / 6e4))} min`, bt('no', x, 'dan', 'No autorizar') + bt('si', x, 'pri', 'Sí, autorizar'))).join('')
    + V.map(x => tar(x, 'mal', 'Venció sin respuesta', bt('fin', x, '', 'Descartar') + bt('nueva', x, 'pri', 'Ponerle una nueva'))).join('');
  const vacio = (a, b) => `<div class="vacio"><b>${a}</b>${b}</div>`;
  const cuerpo = !CLAVL ? (CLAVE ? '' : SKEL())
    : CLAVT === 'p' ? (pend || vacio('Ninguna por atender.', 'Cuando alguien toque «¿Olvidaste tu contraseña?», aparece aquí.'))
    : !CLAVH ? vacio('El historial todavía no está disponible.', 'Falta actualizar el servicio de avisos.')
    : H.map(x => { const [c, t] = (EST[x.estado] || (() => ['', esc(x.estado)]))(x); return tar(x, c, t, ''); }).join('') || vacio('Todavía no hay historial.', 'Aquí quedan las de los últimos 30 días.');
  const h = (CLAVE ? `<div class="aviso err clvr" role="alert"><span>${esc(CLAVE)} Puede haber solicitudes que no se ven.</span><button class="btn sm" type="button" id="clre">Reintentar</button></div>` : '')
    + `<div class="avtabs" role="tablist">${[['p', 'Por atender' + (n ? ` · ${nf(n)}` : '')], ['h', 'Historial']].map(([k, t]) => `<button type="button" role="tab" data-clt="${k}" aria-selected="${CLAVT === k}" class="${CLAVT === k ? 'on' : ''}">${t}</button>`).join('')}</div>${cuerpo}`;
  if (box.dataset.h !== h || box.querySelector(':disabled')) { box.innerHTML = h; box.dataset.h = h; }
}
// ---------- Avisos de recolección (jefe y administradores) ----------
const AVABR = new Map();
const esRep = a => a.tipo === 'def' || /defecto/i.test(a.titulo || '');
// Estado de cada aviso de solicitud: el guardado al gestionarla, 'rep' si el colaborador la volvió a pedir (solo manda la última) o 'res' si su lista ya no tiene nada solicitado.
const listaAv = a => (a.lid && [...(LISTAS || []), ...(TERM || [])].find(l => l.id === a.lid)) || null;
const claveAv = a => (a.tipo === 'sol' && a.lid && a.i != null ? a.lid + '|' + a.i : '');
const ultimoAv = k => [...AVB, ...AVV].filter(x => claveAv(x) === k).sort((a, b) => ms(b.t) - ms(a.t))[0];
function estAv(a) {
  const k = claveAv(a); if (!k) return ''; if (a.est === 'ent' || a.est === 'neg') return a.est;
  if (ultimoAv(k) !== a) return 'rep';
  const l = listaAv(a); return l && l.res && !solB(l) ? 'res' : a.est || '';
}
const EST_AV = { sol: 'Solicitada', ent: 'Entregada', neg: 'Negada', res: 'Resuelta', rep: 'Reemplazada' };
const avNuevos = () => AVB.filter(a => !['ent', 'neg', 'res', 'rep'].includes(estAv(a)));
const avVistos = () => { const N = new Set(avNuevos()); return [...AVB.filter(a => !N.has(a)), ...AVV].sort((a, b) => ms(b.t) - ms(a.t)); };
// En Boutique y Pedidos cada quien cuenta los suyos; un aviso cuya lista no se conoce sale en los dos
const avDe = (a, m) => { const l = listaAv(a); return !m || !l || modDe(l) === m; };
// Al gestionar una solicitud, su aviso guarda cómo quedó y pasa a Vistos
function avisoGestionado(lid, i, est) {
  const k = lid + '|' + i, u = ultimoAv(k);
  [...AVB, ...AVV].filter(a => claveAv(a) === k && (a === u || !a.visto)).forEach(a => api.vistoAvisoBod(a.id, a === u ? est : '').catch(() => {}));
}
// Acceso fijo en el Monitor (Boutique y Pedidos): solicitudes a bodega, avisos y reportes de defecto, aunque ya estén vistos
function pintaAcc3() {
  const c = $('acc3'); if (!c) return; if (GT === 'dev') { c.hidden = true; c.innerHTML = ''; return; } c.hidden = false;
  const L = (LISTAS || []).filter(l => modDe(l) === GT), pz = L.reduce((a, l) => a + ((l.res && l.res.B) || 0), 0), nfol = L.filter(l => l.res && l.res.B > 0).length, cz = solCerr().reduce((a, l) => a + solB(l), 0);
  const N = avNuevos().filter(a => avDe(a, GT)), V = avVistos().filter(a => avDe(a, GT)), nA = N.filter(a => !esRep(a)).length, nR = N.filter(esRep).length, vA = V.filter(a => !esRep(a)).length, vR = V.filter(esRep).length;
  const k = (id, cl, l, cs, v, s) => `<button type="button" class="acc3k ${cl}" data-acc="${id}"><small><span class="l">${l}</span><span class="c">${cs}</span></small><b>${v}</b><span>${s}</span></button>`;
  c.innerHTML = k('sol', pz ? 'am' : '', 'Solicitudes a bodega', 'Solicitudes', `${nf(pz)} pz`, pz ? `${nf(nfol)} ${pl(nfol, 'folio', 'folios')}` : cz ? `${nf(cz)} pz en cerrados` : 'Nada pendiente')
    + k('avi', nA ? 'am' : '', 'Avisos', 'Avisos', nf(nA), nA ? `${nf(nA)} ${pl(nA, 'nuevo', 'nuevos')}` : `${nf(vA)} ${pl(vA, 'visto', 'vistos')}`)
    + k('rep', nR ? 'rj' : '', 'Reportes de defecto', 'Reportes', nf(nR), nR ? `${nf(nR)} ${pl(nR, 'nuevo', 'nuevos')}` : `${nf(vR)} ${pl(vR, 'visto', 'vistos')}`);
}
function pintaAvb() {
  const box = $('avbl'); if (!box) return;
  const SV = (d, w = 20) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PLANE = '<path d="M10 14 21 3"/><path d="M21 3l-6.5 18a.55.55 0 0 1-1 0L10 14l-7-3.5a.55.55 0 0 1 0-1z"/>', ALERTA = '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.4v.1"/>', TIENDA = '<path d="M3 9l1.5-5h15L21 9M3 9v1a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9M5 13v7h14v-7"/>', FLECHA = '<path d="m6 9 6 6 6-6"/>';
  const fk = a => AVKIND === 'todo' || ((AVTODAS || avDe(a, GT)) && esRep(a) === (AVKIND === 'rep')), nN = avNuevos().filter(fk).length, LA = (AVTAB === 'v' ? avVistos() : avNuevos()).filter(fk), tabs = $('avtabs'), nsol = (LISTAS || []).reduce((s, l) => s + solB(l), 0), bs = $('avsolb');
  if (tabs) tabs.innerHTML = `<button type="button" data-avtab="n"${AVTAB === 'n' ? ' class="on"' : ''}>Nuevos${nN ? ' (' + nN + ')' : ''}</button><button type="button" data-avtab="v"${AVTAB === 'v' ? ' class="on"' : ''}>Vistos</button>`;
  if (bs) { bs.hidden = !nsol; bs.textContent = `Ver solicitudes pendientes · ${nf(nsol)} pz`; }
  box.innerHTML = LA.length ? LA.map((a, n) => {
    const t = String(a.titulo || 'Aviso'), L = String(a.cuerpo || '').split('\n').map(x => x.trim()).filter(Boolean), cuando = ms(a.t) ? hace(ms(a.t)) : '';
    const ms1 = t.match(/^Solicitud a (.+?): ID (\S+) talla (.*)$/), def = /defecto/i.test(t);
    let tipo = 'SOLICITUD A BODEGA', prin = t, id = '', talla = '', pz = '', dato = {}, defe = '', pie = '', pide = '', resto = [];
    if (ms1) { prin = ms1[1]; id = ms1[2]; talla = ms1[3]; } else { tipo = def ? 'DEFECTO' : 'AVISO'; if (/^Solicitud a /.test(t)) tipo = 'SOLICITUD A BODEGA'; }
    L.forEach(x => { let m;
      if ((m = x.match(/^ID (\S+)(?: · Talla (.*?))?(?: · (\d+ pieza[s]?))?$/))) { id = id || m[1]; if (m[2] && m[2] !== '—') talla = m[2]; if (m[3]) pz = m[3]; }
      else if ((m = x.match(/^(Marca|Modelo|Color): (.*)$/))) { dato[m[1]] = m[2]; }
      else if (/^Bodega:/.test(x)) { /* ya va en el título */ }
      else if ((m = x.match(/^(Solicita|Reporta): (.*)$/))) { pide = (m[1] === 'Solicita' ? 'Pide: ' : 'Reporta: ') + m[2]; }
      else if ((m = x.match(/^(?:Defecto|Incidencia): (.*)$/))) { defe = m[1]; }
      else if (/ · (Folio|Pedido) \S+$/.test(x) || (!pie && !id && L.indexOf(x) === 0 && / · /.test(x))) { pie = x; }
      else resto.push(x); });
    const cl = def ? 'rj' : 'am', abr = AVABR.has(a.id) ? AVABR.get(a.id) : n === 0, ident = [dato.Marca, dato.Modelo, dato.Color].filter(Boolean);
    const caja = (l, v, c) => `<span class="avx${c ? ' ' + c : ''}"><i>${l}</i><b>${esc(v)}</b></span>`;
    const ficha = id ? `<div class="avf"><div class="avxs">${caja('ID', id, 'pr')}${talla ? caja('Talla', tallaCorta(talla)) : ''}${pz ? caja('Pzas', pz.replace(/\D+/g, '')) : ''}</div>${ident.length ? `<p class="avm">${dato.Marca ? `<b>${esc(dato.Marca)}</b>` : ''}${[dato.Modelo, dato.Color].filter(Boolean).map(x => ' · ' + esc(x)).join('')}</p>` : ''}${defe ? `<p class="avd">Defecto: ${esc(defe)}</p>` : ''}</div>` : '';
    return `<div class="avc ${cl}${abr ? ' ab' : ''}"><button type="button" class="avh" data-avt="${esc(a.id)}" aria-expanded="${abr}"><span class="avi">${SV(def ? ALERTA : PLANE, 18)}</span><span class="avtx"><small>${tipo}${cuando ? ' · ' + esc(cuando) : ''}${EST_AV[estAv(a)] ? ` · <span class="ave">${EST_AV[estAv(a)]}</span>` : ''}</small><b>${figPre(esc(prin))}</b></span>${id ? `<span class="avs">ID ${esc(id)}</span>` : ''}<span class="avfl">${SV(FLECHA, 18)}</span></button>
      <div class="avcb">${ficha}${resto.length ? `<p class="avr">${figPre(esc(resto.join('\n')))}</p>` : ''}
        ${pie ? `<p class="avti">${SV(TIENDA, 16)}<span>${esc(pie)}</span></p>` : ''}
        ${a.foto ? `<a href="${esc(api.urlFoto(a.foto))}" target="_blank" rel="noopener"><img src="${esc(api.urlFoto(a.foto))}" alt="Foto del defecto"></a>` : ''}
        ${pide ? `<p class="avp">${esc(pide)}</p>` : ''}
        <div class="ava">${a.tipo === 'sol' && !['ent', 'neg', 'rep'].includes(estAv(a)) ? `<button class="btn${estAv(a) === 'res' ? '' : ' pri ges'}" type="button" data-avg="${esc(a.id)}">${estAv(a) === 'res' ? 'Ver cómo quedó' : 'Gestionar solicitud'}</button>` : ''}${a.visto ? '' : `<button class="btn" type="button" data-avv="${esc(a.id)}">Visto</button>`}${a.lid ? `<a class="btn pri" href="${linkLista(a.lid)}${a.i != null ? '#' + esc(a.i) : ''}">Abrir la lista</a>` : ''}</div></div></div>`;
  }).join('')
    : `<p class="nota">${AVTAB === 'v' ? 'Todavía no hay avisos vistos.' : 'No hay avisos pendientes.'}</p>`;
}
// todas = los de los cuatro procesos (el renglón de pendientes del celular), no solo los del proceso que se está viendo
let AVTODAS = false;
function verAvb(kind, todas) {
  AVTODAS = todas === true;
  const d = $('dlg'); AVKIND = kind === 'rep' || kind === 'avi' ? kind : 'todo';
  d.innerHTML = `<div class="dh"><h2>${fig('tienda')} ${AVKIND === 'rep' ? 'Reportes de defecto' : AVKIND === 'avi' ? 'Avisos' : 'Avisos e incidencias'}</h2><p class="sub">${AVKIND === 'rep' ? 'Piezas con defecto reportadas con foto.' : AVKIND === 'avi' ? 'Solicitudes a bodega y otros avisos.' : 'Solicitudes a bodega, defectos e incidencias con foto.'}</p></div><div class="db"><div id="avtabs" class="avtabs"></div><div id="avbl" class="avbl"></div>
    <button class="btn" type="button" id="avsolb" hidden style="width:100%;margin-top:10px"></button><div class="sep"></div><button class="btn" type="button" id="avbx" style="width:100%">Cerrar</button></div>`;
  d.showModal(); AVTAB = 'n'; $('avbx').onclick = () => d.close(); $('avsolb').onclick = () => verSolicitadas(true); $('avtabs').onclick = e => { const t = e.target.closest('[data-avtab]'); if (t) { AVTAB = t.dataset.avtab; pintaAvb(); } }; pintaAvb();
  $('avbl').onclick = async e => { const g = e.target.closest('[data-avg]'); if (g) { const a = [...AVB, ...AVV].find(x => x.id === g.dataset.avg); verSolicitadas(true, a && a.lid && a.i != null ? { lid: a.lid, i: String(a.i) } : null); return; } const h = e.target.closest('[data-avt]'); if (h) { const c = h.closest('.avc'); AVABR.set(h.dataset.avt, !c.classList.contains('ab')); pintaAvb(); return; } const b = e.target.closest('[data-avv]'); if (!b) return; b.disabled = true; try { await api.vistoAvisoBod(b.dataset.avv); } catch (err) { toast(err.message); b.disabled = false; } };
}
// ---------- Olvidé mi contraseña ----------
// 1) el colaborador escribe su usuario y pide; 2) al jefe le llega el aviso y autoriza (sí o no);
// 3) en el celular del colaborador sale "Solicitud aceptada" y pone su contraseña nueva. La solicitud dura 30 min.
const solG = () => { try { return JSON.parse(localStorage.getItem('tc:sol') || 'null'); } catch (e) { return null; } };
const solS = v => { try { if (v) localStorage.setItem('tc:sol', JSON.stringify(v)); else localStorage.removeItem('tc:sol'); } catch (e) {} };
let solT = 0;
function vOlvide() {
  clearTimeout(solT);
  const S = solG(), cab = `<div class="lg"><img src="logo.svg" alt=""><span class="bn"><span>TIENDAS</span><span>COMUNIDAD</span></span></div><h1 style="font-size:32px">Restablecer contraseña</h1>`;
  const pinta = html => { main.innerHTML = `<section class="login olv">${cab}${html}<p class="nota" style="margin-top:22px"><a href="#" class="lk" id="olx" style="padding:6px 0">‹ Regresar a entrar</a></p></section>`; $('olx').onclick = e => { e.preventDefault(); clearTimeout(solT); location.hash = ''; }; };
  if (!S) {
    pinta(`<p class="sub">Escribe tu usuario. Le llegará un aviso a tu jefe para que autorice el cambio.</p>
      <form id="olf" novalidate style="margin-top:22px"><label class="f">Usuario<input id="olu" autocomplete="username" autocapitalize="characters" autocorrect="off" spellcheck="false" value="${esc(sessionStorage.getItem('tc:lu') || '')}"></label>
      <p class="err" id="ole" role="alert"></p><button class="btn pri big" id="olb">Pedir autorización</button></form>`);
    $('olf').onsubmit = async e => {
      e.preventDefault(); const u = $('olu').value.trim(); if (!u) { $('ole').textContent = 'Escribe tu usuario.'; return; }
      $('olb').disabled = true; $('olb').textContent = 'Mandando…'; $('ole').textContent = '';
      try { const r = await api.olvide(u); solS({ id: r.id, tok: r.tok, usuario: u.toLowerCase(), t: Date.now() }); vOlvide(); }
      catch (err) { $('ole').textContent = err.message; $('olb').disabled = false; $('olb').textContent = 'Pedir autorización'; }
    };
    return;
  }
  const otra = () => { solS(null); vOlvide(); };
  const revisa = async () => {
    let r; try { r = S.id === '-' ? { estado: Date.now() - S.t > 30 * 6e4 ? 'vencida' : 'pendiente' } : await api.estadoOlvide(S.id, S.tok); } catch (e) { r = { estado: 'sinred' }; }
    if (ruta() !== 'olvide' || ME) return;
    if (r.estado === 'pendiente' || r.estado === 'sinred') {
      if (!$('olw')) pinta(`<div class="olcard" id="olw"><span class="spin"></span><div><b>Si el usuario existe, le avisamos a tu jefe</b><p>Pediste el cambio con el usuario «${esc(String(S.usuario || '').toUpperCase())}». Deja esta pantalla abierta: en cuanto tu jefe autorice, aquí te sale. Si lo escribiste mal, cancela y pídelo otra vez.</p></div></div>
        <p class="nota" id="olr"></p><button class="btn" type="button" id="olc" style="width:100%;margin-top:12px">Cancelar solicitud</button>`), $('olc').onclick = otra;
      $('olr').textContent = r.estado === 'sinred' ? 'Sin internet: revisando otra vez en unos segundos…' : `Pedida a las ${new Date(S.t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}. Dura 30 minutos.`;
      solT = setTimeout(revisa, 4000); return;
    }
    if (r.estado === 'aprobada') {
      pinta(`<div class="okc" style="margin-top:18px">${ic('ok', 22)}<span>Solicitud aceptada${r.por ? ' por ' + esc(r.por) : ' por tu jefe'}. Ya puedes poner tu contraseña nueva.</span></div>
        <form id="olp" novalidate style="margin-top:18px"><label class="f">Contraseña nueva<input id="op1" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></label>
        <label class="f">Repite la nueva<input id="op2" type="password" autocomplete="new-password"></label><p class="err" id="ope" role="alert"></p><button class="btn pri big" id="opb">Guardar contraseña</button></form>`);
      $('olp').onsubmit = async e => {
        e.preventDefault(); const a = $('op1').value, b = $('op2').value;
        if (a.length < 6) { $('ope').textContent = 'La contraseña debe tener al menos 6 caracteres.'; return; }
        if (a !== b) { $('ope').textContent = 'Las contraseñas no coinciden.'; return; }
        $('opb').disabled = true; $('opb').textContent = 'Guardando…';
        try { const x = await api.cambiarOlvide(S.id, S.tok, a); solS(null); try { sessionStorage.setItem('tc:lu', (x.usuario || S.usuario || '').toUpperCase()); } catch (z) {}
          pinta(`<div class="okc" style="margin-top:18px">${ic('ok', 22)}<span>¡Listo! Tu contraseña cambió. Ya puedes entrar.</span></div><a class="btn pri big" href="#" style="margin-top:16px">Entrar</a>`); }
        catch (err) { $('ope').textContent = err.message; $('opb').disabled = false; $('opb').textContent = 'Guardar contraseña'; }
      };
      return;
    }
    const msg = { rechazada: 'Tu jefe no autorizó el cambio. Habla con él o pide otra vez.', vencida: 'La solicitud venció (duran 30 minutos). Pide otra.', usada: 'Esta solicitud ya se usó.' }[r.estado] || 'La solicitud ya no existe. Pide otra.';
    pinta(`<div class="aviso err" style="margin-top:18px;border-radius:12px;text-align:left">${esc(msg)}</div><button class="btn pri big" type="button" id="olo" style="margin-top:14px">Pedir otra vez</button>`);
    $('olo').onclick = otra;
  };
  pinta('<div class="cargando" style="padding:40px 0"><span class="spin"></span>Revisando…</div>');
  revisa();
}
function vInactivo() {
  main.innerHTML = `<section class="wrap narrow"><h1>Usuario desactivado</h1><p class="sub">Tu usuario está desactivado: ya no puedes ver ni marcar listas. Si es un error, habla con tu jefe.</p>
    <p style="margin-top:18px"><button class="btn dan" type="button" id="inxs">Cerrar sesión</button></p></section>`;
  $('inxs').onclick = () => api.logout();
}

// Saludo del día: cambia cada día (mismo saludo todo el día para cada persona) y según la hora.
const SALUDOS = {
  es: {
    madrugada: ['Buena madrugada', 'Qué temprano empiezas', 'Arriba desde temprano', 'Madrugador como siempre', 'El día apenas empieza', 'Tú sí que madrugas'],
    manana: ['Buen día', 'Buenos días', 'Excelente día', 'Bonito día', 'Feliz día', 'Muy buen día', 'Que tengas un gran día', 'Arrancamos con todo', 'Hoy va a ser un buen día', 'Buenos días, a darle', 'Qué gusto verte', 'Listos para hoy', 'Un día más para lucirse', 'Que hoy salga todo bien', 'Excelente mañana'],
    tarde: ['Buenas tardes', 'Excelente tarde', 'Bonita tarde', 'Que tengas una gran tarde', 'Seguimos con todo', 'Ya vamos a medio día, tú puedes', 'Feliz tarde', 'Buena tarde', 'Qué gusto verte', 'Vamos por la recta final', 'Ánimo, va muy bien el día', 'Muy buenas tardes'],
    noche: ['Buenas noches', 'Excelente noche', 'Bonita noche', 'Ya casi terminamos', 'Gracias por el esfuerzo de hoy', 'Buen cierre de día', 'Último empujón del día', 'Feliz noche', 'Qué gusto verte', 'Cerramos el día con todo'],
  },
  en: {
    madrugada: ['Early start today', 'Up early as always', 'The day is just beginning', 'Good early morning'],
    manana: ['Good morning', 'Have a great day', 'Lovely day', 'Happy day', "Let's get going", 'Today is going to be a good day', 'Great to see you', 'Ready for today'],
    tarde: ['Good afternoon', 'Have a great afternoon', 'Keep it up', 'Happy afternoon', 'Great to see you', 'Home stretch, you got this'],
    noche: ['Good evening', 'Have a nice evening', 'Almost done', 'Thanks for your effort today', 'Last push of the day'],
  },
};
// Cómo llama la app a cada quien: su apodo, o si no tiene, su primer nombre.
const llamame = () => (ME && (ME.apodo || String(ME.nombre || '').split(' ')[0])) || '';
const salFig = t => { const i = t.lastIndexOf(' '); return `${esc(t.slice(0, i + 1))}<span class="nowrap">${esc(t.slice(i + 1))} ${figMomento()}</span>`; };
// Aviso de base actualizada: barra abajo con "Ver qué cambió" (no interrumpe; se quita sola a los 12 s)
const BASEINFO = {
  inventario: ['Inventario nuevo', 'Las existencias en bodegas y las tallas (CH, M, G…) ya usan el inventario nuevo. Si estabas escaneando o marcando, todo sigue igual: no se perdió nada.'],
  ropa: ['Ubicaciones de ropa nuevas', 'Al escanear y al acomodar ropa ya sale la ubicación nueva de cada prenda. Lo que ya escaneaste sigue en tu devolución.'],
  dommy: ['DOMMY nuevo', 'Las listas nuevas que te mande el encargado ya salen con los datos del DOMMY nuevo. Tus listas abiertas no cambian.'],
  ubp: ['Ubicaciones del portal nuevas', 'Las listas nuevas y la ropa usan las ubicaciones del portal de hoy. Tus listas abiertas no cambian.'],
  curvas: ['Curvas nuevas', 'El botón Curva de cada pieza ya muestra las curvas nuevas.'],
};
function avisoBases(d) { const [t, det] = BASEINFO[d.que] || ['Datos nuevos', 'Ya tienes los datos nuevos.'];
  let b = document.querySelector('.bavi'); if (!b) { b = document.createElement('div'); b.className = 'bavi'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  const hr = new Date(d.v).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  b.innerHTML = `<span class="bavt">${ic('ok', 20)}<b>${esc(t)}</b></span><button type="button" class="bavb">Ver qué cambió</button>`;
  b.querySelector('.bavb').onclick = () => { b.classList.remove('va'); hojaApp(`<div class="dh"><h2>${esc(t)}</h2><p class="sub">${esc(String(d.por || 'El encargado').split(' ')[0])} lo actualizó a las ${hr}</p></div><div class="db"><p style="margin:0 0 14px">${esc(det)}</p><div class="botones"><button class="btn pri" type="button" data-cierra>Entendido</button></div></div>`,
    (h, cierra) => { const x = h.querySelector('[data-cierra]'); if (x) x.onclick = cierra; }); };
  b.classList.remove('va'); void b.offsetWidth; b.classList.add('va'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('va'), 12000); }
function saludo(nombre) {
  const d = new Date(), h = d.getHours(), en = window.tcIdioma && window.tcIdioma() === 'en';
  const t = h < 6 ? 'madrugada' : h < 12 ? 'manana' : h < 19 ? 'tarde' : 'noche';
  const L = SALUDOS[en ? 'en' : 'es'][t], semilla = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${t}-${ME ? ME.uid : ''}`;
  let x = 0; for (const c of semilla) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return `${L[x % L.length]}, ${nombre}`;
}
// Figura del momento del día que acompaña al saludo (propia, no emoji)
function figMomento() { const h = new Date().getHours(); return fig(h < 6 ? 'madrugada' : h < 12 ? 'sol' : h < 19 ? 'tarde' : 'luna', 'fsal'); }

// ---------- mis listas (cada persona) ----------
let MT = (() => { try { return localStorage.getItem('tc:mias:tab') || ''; } catch (e) { return ''; } })(), MMOD = 'dev';
function vMias(modo) {
  MMOD = modo === 'rec' ? 'rec' : 'dev'; if (MMOD === 'dev') MT = 'dev'; else if (!['bou', 'ped'].includes(MT)) MT = '';
  main.innerHTML = `<section class="wrap">${errBox()}<h1>${MMOD === 'dev' ? 'Devolución' : 'Recolección'}</h1><p class="sub sal" translate="no">${salFig(saludo(llamame()))}</p>
    <div class="gtabs mtabs" id="mtabs" role="tablist" aria-label="Tipo de lista"></div><div id="espb" class="espb" hidden></div><div class="nog" id="espm" role="alert" hidden></div><div id="miprod"></div>
    <div class="srch">${ic('buscar', 18)}<input id="bq" type="search" placeholder="Buscar por nombre o movimiento" aria-label="Buscar lista" autocomplete="off"></div>
    <div id="mord"></div><div id="mias"></div><div id="inst"></div></section>`;
  $('mord').onclick = e => tocaOrden(e, dMias);
  $('bq').oninput = dMias; $('espb').onclick = e => { if (e.target.closest('[data-esp]')) esperanDlg(); };
  $('espm').onclick = e => { if (e.target.closest('[data-otra]')) ESPB.otraVez(); };
  $('mtabs').onclick = e => { const b = e.target.closest('[data-mt]'); if (!b) return; if (b.dataset.mt === 'ropa') { location.hash = 'ropa'; return; } MT = b.dataset.mt; try { localStorage.setItem('tc:mias:tab', MT); } catch (x) {} dMias(); };
  $('mias').onclick = e => {
    const c = e.target.closest('[data-tf]'); if (c) { MTF = c.dataset.tf; dMias(); return; }
    const a = e.target.closest('[data-lid]'); if (a) marcarVista(a.dataset.lid);
  };
}
let MTF = '';   // filtro por tienda en Recolección · Boutique ('' = todas)
// Recolección: lo que falta por buscar y lo que espera a bodega, en dos cifras. Las cuentas salen del resumen de cada lista; la hora, de la solicitud más vieja
const ESPM = { b2u: 'Ya llegó: cuenta como surtida', b2n: 'No la tienen: quedó como negada' };
function pintaEsp() {
  const c = $('espb'); if (!c || !LISTAS) return; const L = MMOD === 'rec' ? LISTAS.filter(l => l.tipo === (MT === 'ped' ? 'ped' : 'rec')) : [];
  const nog = ESPB.barra(), m = $('espm'); m.hidden = !nog; if (m.innerHTML !== nog) m.innerHTML = nog;
  c.hidden = !L.length; if (!L.length) return;
  const P = L.filter(l => l.res?.pend > 0), pz = P.reduce((a, l) => a + l.res.pend, 0), nt = new Set(P.map(l => l.tienda || l.id)).size, b = L.reduce((a, l) => a + solB(l), 0), v = b ? ESPB.esperan().find(x => !x.hecho && x.t && (x.tipo === 'ped') === (MT === 'ped')) : null;
  const np = pz && MT !== 'ped' ? ESPB.pasillos(l => l.tipo === 'rec') : 0;   // mientras abren las listas dice en cuántas tiendas
  const sP = pz ? (MT === 'ped' ? `en ${nf(P.length)} ${pl(P.length, 'lista', 'listas')}` : np ? `en ${nf(np)} ${pl(np, 'pasillo', 'pasillos')}` : `en ${nf(nt)} ${pl(nt, 'tienda', 'tiendas')}`) : 'Ya recorriste todo', sB = !b ? 'Nada pendiente' : v ? `Más vieja: ${dur(Date.now() - v.t)}` : 'Ver cuáles';
  const ir = MT !== 'ped' ? '#circuito' : P.length === 1 ? linkLista(P[0].id) : '', dP = `<small>Por buscar</small><b>${nf(pz)}</b><span>${sP}</span>`;
  const h = `${ir && pz ? `<a href="${esc(ir)}">${dP}</a>` : `<div>${dP}</div>`}<button type="button" data-esp class="${b ? 'am' : ''}"${b ? '' : ' disabled'}><small>Esperan a bodega</small><b>${nf(b)}</b><span>${sB}</span></button>`;
  if (c.dataset.h !== h) { c.innerHTML = h; c.dataset.h = h; }
}
function esperanDlg() {
  const d = $('dlg'); d.innerHTML = `<div class="dh"><h2>Esperan a bodega</h2><p class="sub" id="esps"></p></div><div class="db"><div class="nog" id="espn" role="alert" hidden></div><div id="espl" class="espl"></div><button class="btn" type="button" id="espx" style="width:100%;margin-top:12px">Cerrar</button></div>`;
  $('espn').onclick = $('espm').onclick; pintaEspD(); d.showModal(); $('espx').onclick = () => d.close(); d.addEventListener('close', () => { ESPB.olvidaHechas(); if (vista.startsWith('mias')) dMias(); }, { once: true });
  $('espl').onclick = e => { const b = e.target.closest('[data-ec]'); if (b) ESPB.contesta(b.dataset.k, b.dataset.ec); };
}
function pintaEspD() {
  const c = $('espl'); if (!c) return; const R = ESPB.esperan().filter(x => (x.tipo === 'ped') === (MT === 'ped')), V = R.filter(x => !x.hecho), pz = V.reduce((a, x) => a + x.q, 0), ids = new Set(V.map(x => x.id)).size, nog = ESPB.barra();
  $('esps').textContent = V.length ? `${nf(pz)} ${pl(pz, 'pieza', 'piezas')} de ${nf(ids)} ${pl(ids, 'ID', 'IDs')}, primero lo más viejo` : ESPB.cargando() ? 'Cargando…' : 'Ya no espera nada.';
  $('espn').hidden = !nog; if ($('espn').innerHTML !== nog) $('espn').innerHTML = nog;
  const h = R.map(x => `<div class="espc${x.hecho ? ' he' : ''}"><div class="espi"><b>${esc(x.id)}</b>${x.ta ? `<span class="ctl">T ${esc(tallaVer(x.ta))}</span>` : ''}<span>${nf(x.q)} pz</span></div>${x.tienda || x.pe ? `<p>${[x.tienda && esc(x.tienda), x.pe && `${x.tipo === 'ped' ? 'Pedido' : 'Folio'} ${esc(x.pe)}`].filter(Boolean).join(' · ')}</p>` : ''}<p>${x.b ? `<b>${esc(x.b)}</b>` : 'Bodega'}${x.t ? ` · pedida hace ${dur(Date.now() - x.t)}` : ''}</p>${x.hecho ? `<div class="espr"><span>${ESPM[x.hecho]}</span><button type="button" class="btn sm" data-ec="des" data-k="${esc(x.k)}">Deshacer</button></div>`
    : `<span class="espe${x.jefe ? ' ok' : ''}">${x.jefe ? 'Tu jefe ya la pidió' : 'Sin respuesta todavía'}</span><div class="espa"><button type="button" class="si" data-ec="b2u" data-k="${esc(x.k)}">Ya llegó</button><button type="button" class="no" data-ec="b2n" data-k="${esc(x.k)}">No la tienen</button></div>`}</div>`).join('');
  if (c.dataset.h !== h) { c.innerHTML = h; c.dataset.h = h; }
}
function dMias() {
  const box = $('mias'); if (!box) return;
  if ($('miprod')) { const h = prodColab(); if ($('miprod').dataset.h !== h) { $('miprod').innerHTML = h; $('miprod').dataset.h = h; } }
  if (!LISTAS) { box.innerHTML = SKEL(); return; }
  const q = buscable($('bq').value);
  const NV = new Set(nuevas().map(l => l.id));
  if (enLinea() && api.precargar) LISTAS.forEach(l => api.precargar(l.id));
  if (enLinea() && api.inventario && LISTAS.some(l => l.tipo === 'rec')) api.inventario().catch(() => {});   // el inventario queda guardado en el celular: la ventana de bodega funciona también sin señal
  const L = LISTAS.filter(l => !q || [l.mov, l.titulo, l.key].some(x => buscable(x).includes(q)))
    .sort((a, b) => (ms(b.creada) || 0) - (ms(a.creada) || 0));
  const carta = l => `<a class="li lcard est-${estadoL(l)}${NV.has(l.id) ? ' nueva' : ''}" href="${linkLista(l.id)}" data-lid="${esc(l.id)}">
      ${NV.has(l.id) ? '<span class="tg nv">Nueva</span>' : ''}<div class="lt"><b>${esc(titulo(l))}</b><span class="pct" style="--p:${pctL(l)}">${pctL(l)}<small>%</small></span></div>${tagApoyo(l)}
      <div class="ln">${nf(l.ids)} ${pl(l.ids, 'ID', 'IDs')} · ${nf(l.res?.tot)} ${pl(l.res?.tot, 'pieza', 'piezas')}${l.nfotos ? ' · con fotos' : ''} · ${esc(fechaCorta(l.fecha))}</div>
      ${barra(l.res)}<div class="est">${falta(l)}</div></a>`;
  // Secciones por tipo de lista: Devolución (Calzado / Ropa), Recolección Boutique y Recolección Pedidos
  const tipoDe = l => l.tipo === 'rec' ? 'bou' : l.tipo === 'ped' ? 'ped' : 'dev';
  const cuenta = k => LISTAS.filter(l => tipoDe(l) === k).length, nuevasDe = k => LISTAS.filter(l => tipoDe(l) === k && NV.has(l.id)).length;
  if (MMOD === 'dev') {
    // Devolución: Calzado (las listas) y Ropa (el módulo de escaneo y acomodo)
    ropaWatch(); const rp = (RSES || []).filter(s => s.estado === 'activa').reduce((a, s) => a + s.n - (s.ok || 0), 0);
    const h = `<button type="button" role="tab" data-mt="dev" aria-selected="true">${fig('calzado')} Calzado${cuenta('dev') ? ` <span class="mtn${nuevasDe('dev') ? ' nv' : ''}">${cuenta('dev')}</span>` : ''}</button><button type="button" role="tab" data-mt="ropa" aria-selected="false">${fig('ropa')} Ropa${rp ? ` <span class="mtn">${rp} pz</span>` : ''}</button>`;
    if ($('mtabs').dataset.h !== h) { $('mtabs').innerHTML = h; $('mtabs').dataset.h = h; }
  } else {
    const TT = [['bou', 'Boutique'], ['ped', 'Pedidos']];
    if (!TT.some(([k]) => k === MT)) MT = (TT.find(([k]) => cuenta(k)) || TT[0])[0];   // la primera vez: la sección que tenga listas
    $('mtabs').innerHTML = TT.map(([k, t]) => `<button type="button" role="tab" data-mt="${k}" aria-selected="${MT === k}">${t}${cuenta(k) ? ` <span class="mtn${nuevasDe(k) ? ' nv' : ''}">${cuenta(k)}</span>` : ''}</button>`).join('');
  }
  ESPB.pintar();
  const LT = L.filter(l => tipoDe(l) === MT);
  if (MT !== 'dev') LT.sort(comparaListas(ordenDe('mis-' + MT), datosOrden));
  { const h = MT !== 'dev' && LT.length > 1 ? menuOrden('mis-' + MT) : ''; if ($('mord').dataset.h !== h) { $('mord').innerHTML = h; $('mord').dataset.h = h; } }
  const sub = (t, X) => X.length ? `<div class="mcat"><div class="q2">${esc(t)}</div><div class="grid">${X.map(carta).join('')}</div></div>` : '';
  const vacioT = { dev: 'No tienes listas de devolución por ahora.', bou: 'No tienes listas de recolección de Boutique por ahora.', ped: 'No tienes listas de recolección de pedidos por ahora.' }[MT];
  if (MT !== 'bou') {
    box.innerHTML = LT.length ? (MT === 'dev' ? (LT.some(l => l.cat === 'Ropa') ? sub('Calzado', LT.filter(l => l.cat !== 'Ropa')) + sub('Listas de ropa', LT.filter(l => l.cat === 'Ropa')) : `<div class="grid">${LT.map(carta).join('')}</div>`) : `<div class="grid">${LT.map(carta).join('')}</div>`)
      : `<div class="vacio"><b>${q ? 'Ninguna lista coincide.' : vacioT}</b>${q ? 'Prueba con otro nombre o movimiento.' : 'Cuando el encargado te mande una, aparece aquí sola.'}</div>`;
  }
  // Recolección: agrupadas por tienda y separadas por categoría
  // Boutique: una tarjeta por lista, con la tienda como título (sin repetir "Recolección Boutique") y filtro por tienda
  const rec = LT, tiendas = [...new Set(rec.map(l => l.tienda || '—'))].sort();
  if (MTF && !tiendas.includes(MTF)) MTF = '';
  // Folios de la tarjeta: últimos 4 dígitos de cada uno (los 3 primeros y "+N" si son más)
  const folios4 = l => { const F = [...new Set((l.folios || []).map(x => String(x ?? '').trim()).filter(Boolean))]; if (!F.length) return '';
    return `<div class="ln fol">${F.length === 1 ? 'Folio' : 'Folios'} ${F.slice(0, 3).map(x => esc(x.slice(-4))).join(' · ')}${F.length > 3 ? ` +${F.length - 3}` : ''}</div>`; };
  const cartaB = l => `<a class="li lcard est-${estadoL(l)}${NV.has(l.id) ? ' nueva' : ''}" href="${linkLista(l.id)}" data-lid="${esc(l.id)}">
      ${NV.has(l.id) ? '<span class="tg nv">Nueva</span>' : ''}<div class="lt"><b>${esc(l.tienda || '—')}</b><span class="pct" style="--p:${pctL(l)}">${pctL(l)}<small>%</small></span></div>
      <div class="ln">${esc(l.cat || 'Otras')} · ${nf(l.ids)} ${pl(l.ids, 'ID', 'IDs')} · ${nf(l.res?.tot)} ${pl(l.res?.tot, 'pieza', 'piezas')}${l.nfotos ? ' · con fotos' : ''} · ${esc(fechaCorta(l.fecha))}</div>
      ${folios4(l)}${barra(l.res)}<div class="est">${falta(l)}</div></a>`;
  const vis = rec.filter(l => !MTF || (l.tienda || '—') === MTF);
  const chips = tiendas.length > 1 ? `<div class="mtf" role="group" aria-label="Filtrar por tienda">${['', ...tiendas].map(t => `<button type="button" class="chip${MTF === t ? ' on' : ''}" data-tf="${esc(t)}" aria-pressed="${MTF === t}">${t ? esc(t) : 'Todas'}</button>`).join('')}</div>` : '';
  const circB = `<a class="circb" href="#circuito"><span><b>Circuito</b><small>Todas tus tiendas juntas, en orden de pasillo</small></span><span class="circc" aria-hidden="true">›</span></a>`;
  if (MT === 'bou') box.innerHTML = rec.length ? circB + chips + `<div class="grid">${vis.map(cartaB).join('')}</div>`
    : `<div class="vacio"><b>${vacioT}</b>Cuando el encargado te mande una, aparece aquí sola.</div>`;
  const sr = document.querySelector('.srch'); if (sr) sr.hidden = MMOD === 'rec' && MT === 'bou';   // en Boutique el buscador sobra: se filtra por tienda
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone;
  $('inst').innerHTML = instalar ? `<p class="mas"><button class="btn" id="ins" type="button">Instalar en el celular</button></p>`
    : (ios ? '<p class="nota mas">Para tenerla como app en el iPhone: botón Compartir → Agregar a inicio.</p>' : '');
  if (instalar) $('ins').onclick = async () => { instalar.prompt(); await instalar.userChoice; instalar = null; pintar(); };
}

// ---------- productividad y metas ----------
const metaDe = uid => { const v = (METAS.por || {})[uid]; return +v > 0 ? +v : +METAS.general || 0; };
const pzh = x => x && x.act >= 10 * 60000 ? Math.round(x.pz / (x.act / 36e5)) : 0;
function barraMeta(pz, meta) { const p = meta ? Math.min(100, Math.round(pz / meta * 100)) : 0; return meta ? `<div class="pmb"><i style="width:${p}%"${p >= 100 ? ' class="ok"' : ''}></i></div>` : ''; }
function prodColab() {
  if (!PROD) return ''; const x = PROD[0] || { pz: 0, act: 0 }, meta = metaDe(ME.uid), h = pzh(x);
  if (!x.pz && !meta) return '';
  return `<div class="mprod"><div><small>Hoy llevas</small><b>${nf(Math.max(0, x.pz))} pz</b>${meta ? `<span>de ${nf(meta)} · ${Math.min(999, Math.round(Math.max(0, x.pz) / meta * 100))}%</span>` : ''}</div>${h ? `<div class="mph"><b>${nf(h)}</b><small>procesadas por hora</small></div>` : ''}${barraMeta(Math.max(0, x.pz), meta)}</div>`;
}
// Colaboradores para productividad y metas: nunca jefes ni administradores
// Estado de cada colaborador para el selector "Asignar a": libre, con piezas por surtir o sin avance
const personasAct = () => (USU || []).filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre));
// Campo de persona (reemplaza la fila larga de botones): abre el selector propio con la carga de cada quien
const campoPersona = (uid, k) => { const p = personasAct().find(u => u.uid === uid);
  return `<button type="button" class="pickp${p ? ' on' : ''}" data-pick${k ? ` data-k="${k}"` : ''} aria-haspopup="listbox">${p ? `${avatar(p, 30)}<span><b>${esc(p.nombre)}</b></span>` : '<span class="pk-v">Elegir persona…</span>'}<i class="pk-c" aria-hidden="true"></i></button>`; };
function elegirPersona(uid, ancla, cb) {
  const P = personasAct(); if (!P.length) { toast('No hay colaboradores activos.'); return; }
  const s = document.createElement('select'); s.setAttribute('aria-label', '¿A quién se la mandas?');
  s.innerHTML = P.map(u => `<option value="${esc(u.uid)}"${cargaOpt(u)}>${esc(u.nombre)}</option>`).join(''); s.value = uid || ''; if (!uid) s.selectedIndex = -1;
  s.onchange = () => cb(s.value); abrirSelector(s, ancla);
}
const cargaOpt = u => { const L = (LISTAS || []).filter(l => l.asignado === u.uid && !(l.res && faltan(l) === 0)), pz = L.reduce((a, l) => a + faltan(l), 0), ult = Math.max(0, ...L.map(l => ms(l.ult) || 0));
  if (!L.length) return ` data-sub="Libre ahora" data-est="ok"`;
  const par = ult && Date.now() - ult > minSinAvance() * 60000;
  return ` data-sub="${esc(par ? `Sin avance hace ${hace(ult).replace(/^hace\s+/i, '')}` : `${nf(L.length)} ${pl(L.length, 'lista activa', 'listas activas')} · ${nf(pz)} pz`)}" data-est="${par ? 'mal' : 'am'}"`; };
const soloColabs = () => (USU || []).filter(u => u.activo !== false && !u.jefe && !ADM.includes(u.uid) && !(ME && u.uid === ME.uid));
// Historial: también quienes ya están inactivos, para que sus piezas de días pasados no desaparezcan (para asignar trabajo se usa soloColabs)
// y quienes pasaron a administrador, mientras tengan piezas de cuando eran colaboradores
const esAdm = u => !!u && (!!u.jefe || ADM.includes(u.uid));
const conPiezas = uid => (PRD.D || []).some(x => x.uid === uid && +x.pz > 0) || [...(TERM || []), ...(REP.L || [])].some(l => l.asignado === uid && l.estado === 'finalizada');
const colabsHist = () => (USU || []).filter(u => !(esAdm(u) || (ME && u.uid === ME.uid)) || conPiezas(u.uid));
const tagIna = u => !u ? '' : u.activo === false ? ' <span class="tg ina">Inactivo</span>' : esAdm(u) ? ' <span class="tg ina">Administrador</span>' : '';
const NPROC = { cal: 'Calzado', ropa: 'Ropa', bou: 'Boutique', ped: 'Pedidos' };
// Productividad general: todo lo que hace una persona en el día (de cualquier proceso) suma a su meta diaria
function prodJefe() {
  if (!PROD || !USU) return '';
  const col = soloColabs(), P = new Map(PROD.map(x => [x.uid, x]));
  const filas = col.map(u => ({ u, x: P.get(u.uid) || { pz: 0, act: 0 }, meta: metaDe(u.uid) })).sort((a, b) => b.x.pz - a.x.pz);
  const tot = filas.reduce((a, f) => a + Math.max(0, f.x.pz), 0), metaT = filas.reduce((a, f) => a + f.meta, 0);
  const abierto = (() => { try { return localStorage.getItem('tc:prodg') === '1'; } catch (e) { return false; } })();
  if ($('mhoy')) { const h = `<b>${nf(tot)}${metaT ? ' de ' + nf(metaT) : ''} pz</b> hoy <i aria-hidden="true">›</i>`; if ($('mhoy').dataset.h !== h) { $('mhoy').innerHTML = h; $('mhoy').dataset.h = h; $('mhoy').setAttribute('aria-label', `Equipo hoy: ${nf(tot)}${metaT ? ' de ' + nf(metaT) : ''} piezas. Ver el equipo y las metas`); } }
  return `<details class="prodg"${abierto ? ' open' : ''}><summary><span><b>Equipo hoy</b><small>${nf(tot)} pz en todos los procesos${metaT ? ` · ${Math.round(tot / metaT * 100)}% de ${nf(metaT)}, la meta de todos los activos` : ''}</small></span></summary>
    ${metaT ? barraMeta(tot, metaT) : ''}
    <div class="prl">${filas.map(({ u, x, meta }) => { const pz = Math.max(0, x.pz), h = pzh(x), p = meta ? Math.round(pz / meta * 100) : 0;
      const det = Object.keys(NPROC).filter(k => +x[k] > 0).map(k => `${NPROC[k]} ${nf(x[k])}`).join(' · ');
      return `<div class="prr"><span class="pra">${avatar(u, 30)}</span><span class="prn"><b>${esc(String(u.nombre).split(' ')[0])}</b><small>${pz ? esc(det) + (h ? ` · ${nf(h)} pz/h` : '') : 'sin piezas hoy'}</small>${barraMeta(pz, meta)}</span><span class="prv"><b>${nf(pz)}</b><small>${meta ? p + '% de ' + nf(meta) : 'pz'}</small></span></div>`; }).join('') || '<p class="nota">Sin colaboradores activos.</p>'}</div><p class="mas" style="margin:10px 0 0"><button type="button" class="btn sm" data-rcd>Recalcular un día</button></p></details>`;
}
// Celular: lo del equipo se abre desde las piezas de hoy, arriba a la derecha (en la computadora va en la página)
function equipoDlg() {
  const d = $('dlg'); d.innerHTML = `<div class="dh"><h2>Equipo hoy</h2></div><div class="db"><div id="eqh"></div><button class="btn pri" type="button" id="eqm" style="width:100%;margin-top:12px">Metas</button><button class="btn" type="button" id="eqx" style="width:100%;margin-top:8px">Cerrar</button></div>`;
  pintaEquipo(); d.showModal(); $('eqx').onclick = () => d.close(); $('eqm').onclick = () => { d.close(); metasDlg(); };
  $('eqh').onclick = e => { if (e.target.closest('[data-rcd]')) { d.close(); recalcDlg(); } };
}
const pintaEquipo = () => { if (!$('eqh')) return; const h = prodJefe().replace(/^<details[^>]*><summary>([\s\S]*?)<\/summary>/, '<div class="eqt">$1</div>').replace(/<\/details>$/, ''); if ($('eqh') && $('eqh').dataset.h !== h) { $('eqh').innerHTML = h; $('eqh').dataset.h = h; } };
// Celular: todo lo que espera una respuesta del jefe, junto y con su cuenta, en un solo renglón
function atender() {
  const R = (LISTAS || []).filter(l => tipoL(l) !== 'dev'), pz = R.reduce((a, l) => a + solB(l), 0), fol = R.filter(l => solB(l) > 0).length, cz = solCerr(true).reduce((a, l) => a + solB(l), 0);
  const N = avNuevos(), V = avVistos(), nR = N.filter(esRep).length, nA = N.length - nR, vR = V.filter(esRep).length, nT = (TERM || []).filter(l => l.porConsolidar).length;
  return [
    { k: 'sol', n: pz, r: `<b>${nf(pz)} pz</b> por resolver`, t: 'Solicitudes a bodega', s: pz ? `${nf(pz)} pz en ${nf(fol)} ${pl(fol, 'lista', 'listas')}` : cz ? `${nf(cz)} pz en listas cerradas` : 'Nada pendiente' },
    { k: 'avi', n: nA, r: `<b>${nf(nA)}</b> ${pl(nA, 'aviso', 'avisos')}`, t: 'Avisos', s: nA ? `${nf(nA)} ${pl(nA, 'nuevo', 'nuevos')}` : `${nf(V.length - vR)} vistos` },
    { k: 'rep', n: nR, r: `<b>${nf(nR)}</b> ${pl(nR, 'defecto', 'defectos')}`, t: 'Reportes de defecto', s: nR ? `${nf(nR)} ${pl(nR, 'nuevo', 'nuevos')}` : `${nf(vR)} vistos` },
    ...(SOLS.length ? [{ k: 'cla', n: SOLS.length, r: `<b>${nf(SOLS.length)}</b> ${pl(SOLS.length, 'contraseña', 'contraseñas')}`, t: 'Restablecer contraseña', s: `${nf(SOLS.length)} ${pl(SOLS.length, 'solicitud', 'solicitudes')}` }] : []),
    ...(nT ? [{ k: 'con', n: nT, r: `<b>${nf(nT)}</b> por consolidar`, t: 'Bodegas por consolidar', s: `${nf(nT)} ${pl(nT, 'lista finalizada', 'listas finalizadas')}` }] : []),
  ];
}
function pintaMav() {
  const b = $('mav'); if (!b) return; const A = atender().filter(x => x.n > 0), h = `<span>${A.length ? A.map(x => x.r).join(' · ') : 'Nada por atender'}</span><i>Ver ›</i>`;
  b.classList.toggle('am', A.length > 0); if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; }
}
function porAtender() {
  const ir = { sol: () => verSolicitadas(true), avi: () => verAvb('avi', true), rep: () => verAvb('rep', true), cla: () => revisarSols(true), con: () => { location.hash = 'finalizadas'; } }, T = atender(), A = T.filter(x => x.n > 0);
  if (A.length === 1) { ir[A[0].k](); return; }
  const d = $('dlg'); d.innerHTML = `<div class="dh"><h2>Por atender</h2></div><div class="db"><div class="patl">${T.map(x => `<button type="button" data-at="${x.k}" class="${x.n ? 'am' : ''}"><span><b>${x.t}</b><small>${x.s}</small></span><i aria-hidden="true">›</i></button>`).join('')}</div><button class="btn" type="button" id="patx" style="width:100%;margin-top:12px">Cerrar</button></div>`;
  d.showModal(); $('patx').onclick = () => d.close();
  d.querySelector('.patl').onclick = e => { const b = e.target.closest('[data-at]'); if (b) { d.close(); ir[b.dataset.at](); } };
}
function metasDlg() {
  const d = $('dlg'), col = soloColabs().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es')), por = { ...(METAS.por || {}) }, g0 = +METAS.general || 0;
  d.innerHTML = `<div class="dh"><h2>${fig('meta')} Metas del día</h2><p class="sub">Se guardan para hoy y siguen igual los días siguientes hasta que las cambies.</p></div><div class="db mtd">
    <div class="mtg"><span>Meta general</span><label><input id="mtg" type="number" min="1" max="5000" step="1" inputmode="numeric" value="${g0 || ''}" placeholder="0" aria-label="Meta general"><small>pz</small></label></div>
    <div class="mtl">${col.map(u => `<div class="mtr">${avatar(u, 36)}<span><b>${esc(nomCorto(u.nombre))}</b><small data-ms="${esc(u.uid)}">${+por[u.uid] > 0 ? 'Meta propia' : 'Usa la general'}</small></span><label><input type="number" min="1" max="5000" step="1" inputmode="numeric" data-mu="${esc(u.uid)}" value="${+por[u.uid] || ''}" placeholder="${g0 || '—'}" aria-label="Meta de ${esc(u.nombre)}"><small>pz</small></label></div>`).join('') || '<p class="nota">No hay colaboradores activos.</p>'}</div>
    <p class="avmal" id="mterr" role="alert" hidden></p><div class="row2 mtb"><button class="btn" type="button" id="mtx">Cerrar</button><button class="btn pri" type="button" id="mtok">Guardar</button></div></div>`;
  d.oninput = e => { const t = e.target; if (t.id === 'mtg') d.querySelectorAll('[data-mu]').forEach(i => { i.placeholder = +t.value || '—'; }); else if (t.dataset && t.dataset.mu) { const m = d.querySelector(`[data-ms="${CSS.escape(t.dataset.mu)}"]`); if (m) m.textContent = +t.value > 0 ? 'Meta propia' : 'Usa la general'; } };
  d.showModal(); $('mtx').onclick = () => d.close();
  $('mtok').onclick = async () => {
    // Solo enteros de 1 a 5,000, o vacío (sin meta). Un número mal escrito se señala en vez de guardarse o cambiarse solo.
    const mal = [...d.querySelectorAll('#mtg,[data-mu]')].filter(i => { const b = !i.validity.valid && i.validity.badInput || (i.value !== '' && !(/^\d+$/.test(i.value) && +i.value >= 1 && +i.value <= 5000)); i.classList.toggle('mal', b); i.setAttribute('aria-invalid', b); return b; });
    $('mterr').hidden = !mal.length;
    if (mal.length) { $('mterr').textContent = `Revisa ${pl(mal.length, 'la meta marcada', 'las metas marcadas')}: escribe un número entero del 1 al 5,000, o deja vacío si no hay meta.`; mal[0].focus(); return; }
    const x = { general: Math.max(0, +$('mtg').value || 0), por: {} };
    d.querySelectorAll('[data-mu]').forEach(i => { if (+i.value > 0) x.por[i.dataset.mu] = +i.value; });
    try { await api.guardarMetas(x); d.close(); toast('Metas guardadas.'); } catch (e) { toast(e.message); }
  };
}
// Recalcular un día: vuelve a contar las piezas y el tiempo desde las marcas guardadas. Primero enseña antes y después; solo cambia a quien
// el jefe deje marcado, y queda registro de quién lo hizo y lo que decía antes.
function recalcDlg() {
  const d = $('dlg'), hoy = new Date().toLocaleDateString('en-CA');
  d.innerHTML = `<div class="dh"><h2>${fig('actualizar')} Recalcular un día</h2><p class="sub">Vuelve a contar piezas y tiempo con las marcas que ya están guardadas. Nada cambia hasta que toques Guardar.</p></div><div class="db">
    <div class="rcdia"><label class="f"><span>Día</span><input type="date" id="rcd" value="${hoy}" max="${hoy}"></label><label class="f"><span>Colaborador</span><select id="rcu"><option value="">Todos</option>${(USU || []).filter(u => !esAdm(u)).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es')).map(u => `<option value="${esc(u.uid)}">${esc(u.nombre)}${u.activo === false ? ' (inactivo)' : ''}</option>`).join('')}</select></label></div>
    <div id="rcr"></div><div class="row2 mtb"><button class="btn" type="button" id="rcx">Cerrar</button><button class="btn pri" type="button" id="rcok">Calcular</button></div></div>`;
  let F = null, dia = '';
  const limpia = () => { F = null; $('rcr').innerHTML = ''; $('rcok').textContent = 'Calcular'; $('rcok').disabled = false; };
  $('rcd').onchange = $('rcu').onchange = limpia; $('rcx').onclick = () => d.close(); if (!d.open) d.showModal();
  const calcula = async () => {
    const v = $('rcd').value, ini = v ? +new Date(v + 'T00:00:00') : NaN; if (!(ini <= Date.now())) { $('rcr').innerHTML = '<p class="avmal" role="alert">Elige un día de hoy hacia atrás.</p>'; return; }
    const fin = +new Date(new Date(ini).setDate(new Date(ini).getDate() + 1)), solo = $('rcu').value; dia = v.replace(/-/g, '');
    if (!enLinea()) { $('rcr').innerHTML = '<p class="avmal" role="alert">Sin internet no se puede calcular: faltarían las piezas más recientes.</p>'; return; }
    $('rcok').disabled = true; $('rcok').textContent = 'Calculando…'; $('rcr').innerHTML = SKEL(2);
    try {
      const [V, A, S, P] = await Promise.all([api.todasListas(ini, true), api.listasArchivadas ? api.listasArchivadas(true) : [], api.ropaDesde ? api.ropaDesde(ini - 14 * 864e5, true) : (RSES || []), api.prodRango(dia, true)]);   // true = del servidor, no de la copia de este equipo
      const act = l => Math.max(ms(l.t1), ms(l.ult), ms(l.terminada)), L = [...new Map([...(V || []), ...(A || []), ...(LISTAS || []), ...(TERM || [])].map(l => [l.id, l])).values()].filter(l => act(l) >= ini && (ms(l.t0) || ms(l.creada) || 0) < fin);
      const ses = [...new Map([...(S || []), ...(RSES || [])].map(s => [s.id, s])).values()].filter(s => ms(s.creada) < fin && Math.max(ms(s.act), ms(s.fin), ms(s.creada)) >= ini);
      const prev = new Map((P || []).filter(x => String(x.d) === dia).map(x => [x.uid, x])), nombres = {};
      // Las correcciones de un jefe no son piezas suyas; quien hoy es administrador pero ese día tuvo piezas sí cuenta
      (USU || []).forEach(u => { nombres[u.nombre] = esAdm(u) && !(+(prev.get(u.uid) || {}).pz > 0) ? '' : u.uid; });
      const r = await api.calcularDia({ L: L.map(l => ({ id: l.id, tipo: tipoL(l) === 'dev' ? 'cal' : tipoL(l) })), ropaIds: ses.map(s => s.id), nombres, ini, fin });
      if (!$('rcr')) return;
      const K = ['cal', 'bou', 'ped', 'ropa'], nada = { cal: 0, bou: 0, ped: 0, ropa: 0, act: 0, pz: 0 };
      F = [...new Set([...prev.keys(), ...Object.keys(r.R)])].filter(u => !solo || u === solo).map(uid => { const p = prev.get(uid) || {}, q = r.R[uid] || nada, u = (USU || []).find(x => x.uid === uid) || { uid, nombre: p.n || '?' };
        const antes = Object.fromEntries([...K, 'act', 'pz'].map(k => [k, +p[k] || 0]));
        return { uid, u, n: p.n || u.nombre, antes, queda: q, rec: p.rec || [], cambia: [...K, 'pz'].some(k => antes[k] !== q[k]) || Math.abs(antes.act - q.act) >= 6e4 }; }).sort((a, b) => b.cambia - a.cambia || b.queda.pz - a.queda.pz);
      const cam = F.filter(f => f.cambia), sin = Object.entries(r.sin);
      $('rcr').innerHTML = (F.length ? `<div class="rcl">${F.map((f, i) => { const u = f.rec[f.rec.length - 1];
        return `<label class="rcp${f.cambia ? '' : ' ig'}">${f.cambia ? `<input type="checkbox" data-rc="${i}" checked>` : '<i></i>'}<span><b>${esc(nomCorto(f.u.nombre))}</b>${u ? `<small>Ya se recalculó el ${new Date(u.t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} por ${esc(nomCorto(u.pn || ''))}: decía ${nf((u.antes || {}).pz)} pz</small>` : ''}</span>${f.cambia
          ? `<span class="rcn"><small>Decía</small>${nf(f.antes.pz)} pz<em>${dur(f.antes.act)}</em></span><span class="rcn q"><small>Queda</small>${nf(f.queda.pz)} pz<em>${dur(f.queda.act)}</em></span>` : `<span class="rcn q"><small>Sin cambio</small>${nf(f.queda.pz)} pz</span>`}</label>`; }).join('')}</div>` : '<p class="nota">No encontré piezas ni registros de ese día.</p>')
        + (sin.length ? `<p class="nota">Marcas de personas que ya no están con ese nombre, no se pueden asignar: ${sin.map(([n, q]) => `${esc(n)} (${nf(q)} pz)`).join(', ')}.</p>` : '')
        + (cam.some(f => f.queda.pz < f.antes.pz) ? '<p class="nota">Si ese día se borró una lista, sus piezas ya no se pueden contar: revisa antes de bajar un número.</p>' : '');
      $('rcok').disabled = !cam.length; $('rcok').textContent = cam.length ? `Guardar ${nf(cam.length)} ${pl(cam.length, 'cambio', 'cambios')}` : 'Todo está bien'; if (!cam.length) F = null;
    } catch (e) { if ($('rcr')) { limpia(); $('rcr').innerHTML = `<p class="avmal" role="alert">No se pudo calcular: ${esc(e.message)}</p>`; } }
  };
  $('rcr').onchange = () => { const n = d.querySelectorAll('[data-rc]:checked').length; $('rcok').disabled = !n; $('rcok').textContent = `Guardar ${nf(n)} ${pl(n, 'cambio', 'cambios')}`; };
  $('rcok').onclick = async () => { if (!F) return calcula();
    const X = [...d.querySelectorAll('[data-rc]:checked')].map(i => F[+i.dataset.rc]).map(({ uid, n, antes, queda }) => ({ uid, n, antes, queda })); if (!X.length) return;
    $('rcok').disabled = true; $('rcok').textContent = 'Guardando…';
    try { const no = (await api.guardarDia(dia, X)) || [], ok = X.length - no.length; if (ok) { PRD.D = null; toast(`Listo: ${nf(ok)} ${pl(ok, 'persona actualizada', 'personas actualizadas')}.`); if (vista === 'productividad') pintar(); }
      if (!no.length) return d.close();
      const q = no.map(u => nomCorto((F.find(f => f.uid === u) || {}).u?.nombre || '')).join(', '); limpia(); $('rcr').innerHTML = `<p class="avmal" role="alert">${esc(q)}: entraron piezas nuevas mientras veías esto, así que no se cambió nada suyo. Vuelve a calcular.</p>`; } catch (e) { $('rcok').disabled = false; $('rcok').textContent = 'Guardar'; toast('No se guardó: ' + e.message); } };
}
// ---------- salud de la app (jefe): errores de los celulares y versión de cada uno ----------
// Aparatos de cada persona: uno por tipo (celular / compu). Los registros viejos traían un solo aparato sin clasificar.
const dispLista = () => DISP.flatMap(x => x.eq && (x.eq.cel || x.eq.pc) ? ['cel', 'pc'].filter(k => x.eq[k]).map(k => ({ ...x.eq[k], k, uid: x.uid, n: x.n, id: x.id + k })) : [{ ver: x.ver, apk: x.apk, ua: x.cel, k: '', uid: x.uid, n: x.n, id: x.id, t: x.t }]);
const dViejo = x => +x.ver < APPV && Date.now() - ms(x.t) < 14 * 864e5;
const nSalud = () => { const dia = Date.now() - 864e5; return ERRS.filter(e => ms(e.t) > dia).length + dispLista().filter(dViejo).length; };
const saludIc = () => { const n = nSalud(); return `<a class="lk mo hsal" href="#salud" title="Salud de la app" aria-label="Salud de la app${n ? ': ' + n + ' avisos' : ''}">${fig('salud')}${n ? `<span class="dot">${n}</span>` : ''}</a>`; };
function pintaSaludIc() { const n = nSalud(); document.querySelectorAll('.hsal').forEach(a => { let d = a.querySelector('.dot'); if (!n) { if (d) d.remove(); return; } if (!d) { d = document.createElement('span'); d.className = 'dot'; a.appendChild(d); } d.textContent = n; }); }
function saludAviso() {
  const dia = Date.now() - 864e5, E = ERRS.filter(e => ms(e.t) > dia), V = dispLista().filter(dViejo);
  if (!E.length && !V.length) return '';
  return `<a class="avti" href="#salud">${fig('salud')} ${E.length ? `<b>${E.length}</b> ${pl(E.length, 'error', 'errores')} en celulares (24 h)` : ''}${E.length && V.length ? ' · ' : ''}${V.length ? `<b>${V.length}</b> con versión vieja` : ''} · Ver</a>`;
}
function vSalud() {
  main.innerHTML = `<section class="wrap narrow"><a class="atras" href="#">‹ Monitor</a><h1>Salud de la app</h1><p class="sub">Errores que salen en los celulares y la versión que tiene cada uno. Versión actual: <b>${APPV}</b>.</p>
    <h2 class="q2">Versión de cada celular</h2><div id="sdv"></div><h2 class="q2" style="margin-top:18px">Errores</h2><div id="sde"></div></section>`;
  $('sde').onclick = async e => { const b = e.target.closest('#sdl'); if (!b) return; try { await api.borrarErrores(ERRS.map(x => x.id)); toast('Errores borrados.'); } catch (x) { toast(x.message); } };
}
function dSalud() {
  if (!$('sdv')) return;
  const nom = uid => ((USU || []).find(u => u.uid === uid) || {}).nombre;
  const L = dispLista();
  $('sdv').innerHTML = L.length ? `<div class="sdl">${L.sort((a, b) => (+a.ver || 0) - (+b.ver || 0)).map(x => `<div class="sdr${+x.ver < APPV ? ' vie' : ''}"><b>${esc(nom(x.uid) || x.n || '—')}</b><span>${x.k === 'cel' ? (x.apk ? 'Celular · App' : 'Celular · Navegador') : x.k === 'pc' ? 'Compu · Navegador' : (x.apk ? 'App' : 'Navegador (sin clasificar)')} · ${esc(x.ua || '')}${x.k && (x.rec || x.ok) ? ` · reconectó ${x.rec || 0}×` : ''}</span><em>v${esc(String(x.ver || '?'))}${+x.ver < APPV ? ' · vieja' : ' ✓'}</em><small>${ms(x.t) ? hace(ms(x.t)) : ''}</small></div>`).join('')}</div>` : '<p class="nota">Todavía ningún aparato reporta su versión (lo hace al entrar).</p>';
  const G = new Map(); ERRS.forEach(e => { const k = e.msg || '?'; const g = G.get(k) || { msg: k, n: 0, quien: new Set(), t: 0, pant: e.pant, ver: e.ver }; g.n++; g.quien.add(e.n || nom(e.uid) || '?'); g.t = Math.max(g.t, ms(e.t)); G.set(k, g); });
  $('sde').innerHTML = G.size ? `<div class="sdl">${[...G.values()].sort((a, b) => b.t - a.t).map(g => `<div class="sdr err"><b>${esc(g.msg)}</b><span>${esc([...g.quien].join(', '))} · pantalla ${esc(g.pant || '#')} · v${esc(String(g.ver || '?'))}</span><em>×${g.n}</em><small>${hace(g.t)}</small></div>`).join('')}</div><p class="mas"><button class="btn" type="button" id="sdl">Borrar todos los errores</button></p>` : '<div class="vacio"><b>Sin errores registrados.</b>Cuando algo falle en un celular, aparece aquí con quién, dónde y la versión.</div>';
}

// ---------- tablero (encargado) ----------
function vTablero() {
  main.innerHTML = `<section class="wrap"><div id="terr"></div>
    <div class="thead"><div><h1>Monitor</h1><p class="sub sal">${salFig(saludo(llamame()))}</p></div><button type="button" class="btn sm metasb" id="metasb">${fig('meta')} Metas</button><button type="button" class="mhoy" id="mhoy"></button></div>
    <div class="gaten"><div id="tgen"></div></div><div id="prodg"></div>
    <div class="gproc"><div class="gcats" id="gmod" role="tablist" aria-label="Categoría del Monitor"></div><button type="button" class="mav" id="mav"></button><div id="acc3" class="acc3" hidden></div>
    <div id="mfil" class="mfil" hidden><div class="mb3"><button type="button" id="mbe" aria-haspopup="listbox"></button><button type="button" id="mbq" aria-controls="mfq">Buscar</button><button type="button" id="mbf" aria-controls="mfp">Filtros</button></div><div class="gtabs mfe" id="mfe" role="tablist" aria-label="Estatus de la lista">${[['act', 'Activas'], ['cer', 'Cerradas'], ['can', 'Canceladas'], ['todas', 'Todas']].map(([k, t]) => `<button type="button" role="tab" data-me="${k}"><span>${t}</span> <span class="mtn" data-c></span></button>`).join('')}</div>
      <div class="mfrow"><input id="mfq" class="mfq" type="search" placeholder="Buscar movimiento o colaborador" autocomplete="off" inputmode="search" aria-label="Buscar movimiento o colaborador"><button type="button" class="chip mfb" id="mfb" aria-expanded="false" aria-controls="mfp">Filtros</button></div>
      <div class="mfp" id="mfp" hidden><div class="mfd"><label>Desde<input type="date" id="mfd0" max="2099-12-31"></label><label>Hasta<input type="date" id="mfd1" max="2099-12-31"></label></div>
      <div class="mfc" id="mfs" role="group" aria-label="Estatus del folio">${[['', 'Todos los movimientos'], ['sin', 'Sin avance'], ['proc', 'En proceso'], ['rev', 'Por revisar']].map(([k, t]) => `<button type="button" class="chip" data-fs="${k}">${t}</button>`).join('')}</div></div></div>
    <details class="resg" id="resg" hidden><summary id="resgs"></summary><div id="tlink"></div><div id="kpis" class="kpis"></div></details><div id="grupos" class="grupos"></div></div>
    <p class="mas" id="gpie"></p></section>`;
  $('metasb').onclick = () => metasDlg(); $('mhoy').onclick = equipoDlg; $('mav').onclick = porAtender;
  const estado = k => { MF.est = k; if (MF.est !== 'act' && MF.est !== 'todas') MF.fs = ''; if (MF.est === 'can' || MF.est === 'todas') cargaArch(); dTablero(); };
  $('mfe').onclick = e => { const b = e.target.closest('[data-me]'); if (b) estado(b.dataset.me); };
  // Celular: estatus, buscar y filtros en un renglón; cada uno abre lo suyo
  $('mbe').onclick = () => { const s = document.createElement('select'); s.setAttribute('aria-label', 'Estatus de la lista'); s.innerHTML = Object.entries(ESTM).map(([k, t]) => `<option value="${k}"${MF.est === k ? ' selected' : ''}>${t}</option>`).join(''); s.onchange = () => estado(s.value); abrirSelector(s, $('mbe')); };
  $('mbq').onclick = () => { const f = $('mfil'), on = f.classList.toggle('busca'); if (on) $('mfq').focus(); else if (MF.q) { MF.q = ''; dTablero(); } pintaBtnFiltros(); };
  $('mfs').onclick = e => { const b = e.target.closest('[data-fs]'); if (!b) return; MF.fs = b.dataset.fs; dTablero(); };
  $('mfq').oninput = e => { MF.q = e.target.value; dTablero(); };
  $('mfb').onclick = $('mbf').onclick = () => { $('mfp').hidden = !$('mfp').hidden; if (!$('mfp').hidden) FYR = true; dTablero(); };
  { const rd = $('resg'); try { rd.open = localStorage.getItem('tc:resg') === '1'; } catch (e) {}
    rd.addEventListener('toggle', () => { try { localStorage.setItem('tc:resg', rd.open ? '1' : '0'); } catch (e) {} });
    // el resumen se esconde si no tiene nada y avisa en su título cuántas listas llevan rato sin avance
    const rs = () => { const k = $('kpis'), t = $('tlink'); if (!k || !t) return; rd.hidden = !k.innerHTML.trim() && !t.innerHTML.trim(); const b = t.querySelector('b'), T = window.tcT || (x => x);
      $('resgs').innerHTML = `<span>${T('Resumen')}${b ? ' · ' + esc(b.textContent) + ' ' + T('sin avance') : ''}</span><span class="resc" aria-hidden="true">›</span>`; rd.classList.toggle('am', !!b); };
    new MutationObserver(rs).observe($('kpis'), { childList: true }); new MutationObserver(rs).observe($('tlink'), { childList: true }); rs(); }
  $('grupos').addEventListener('change', e => { const t = e.target;
    if (t.dataset.mxe) { MF.est = t.dataset.mxe; if (MF.est !== 'act' && MF.est !== 'todas') MF.fs = ''; if (MF.est === 'can' || MF.est === 'todas') cargaArch(); dTablero(); }
    else if (t.dataset.mxd) ponFecha(t.dataset.mxd, t.value);
    else if ('mxu' in t.dataset) { MF.u = t.value; dTablero(); }
    else if (t.dataset.mxo) { guardaOrden(t.dataset.mxo, t.value); dTablero(); }
    else if (t.dataset.mxs) { MF[t.dataset.mxs] = t.value; dTablero(); }
    else if (t.dataset.mxn) { MF[t.dataset.mxn] = t.value.replace(/\D/g, ''); dTablero(); }
    else if ('mxk' in t.dataset) { const u = t.dataset.mxk; MF.us = t.checked ? [...MF.us, u] : MF.us.filter(x => x !== u); dTablero(); } });
  $('grupos').addEventListener('toggle', e => { if (e.target.id === 'fyr') FYR = e.target.open; }, true);
  $('grupos').addEventListener('click', e => { const b = e.target.closest('[data-mxx]'); if (!b) return; const k = b.dataset.mxx; if (k === 'fil') { Object.assign(MF, MF0()); dTablero(); } else if (k === 'exp') exportaMon(); else if (k === 'imp') window.print(); else limpiaMon(); });
  $('mfd0').onchange = e => ponFecha('d0', e.target.value);
  $('mfd1').onchange = e => ponFecha('d1', e.target.value);
  // si dejan el año a medias, al salir vuelve la fecha que sí está filtrando
  $('grupos').addEventListener('focusout', e => { const k = e.target.dataset.mxd; if (k && e.target.value !== MF[k]) e.target.value = MF[k]; });
  ['d0', 'd1'].forEach(k => { $('mf' + k).onblur = e => { if (e.target.value !== MF[k]) e.target.value = MF[k]; }; });
  $('prodg').onclick = e => { const b = e.target.closest('[data-rcd]'); if (b) { e.preventDefault(); recalcDlg(); } };
  $('prodg').addEventListener('toggle', e => { try { localStorage.setItem('tc:prodg', e.target.open ? '1' : '0'); } catch (x) {} }, true);
  $('gmod').onclick = e => { const b = e.target.closest('[data-gm],[data-gsb]'); if (!b) return;
    if (b.dataset.gsb) { GT = 'dev'; GS = b.dataset.gsb; lsGes('tc:ges:sub', GS); } else GT = b.dataset.gm;
    lsGes('tc:ges:tab', GT); Object.assign(MF, { u: '', ...MF0() }); MSEL.clear(); dTablero(); };   // los filtros propios de cada categoría no se arrastran a la otra
  $('tgen').onclick = e => { if (e.target.closest('#solb')) revisarSols(true); else if (e.target.closest('#avbb')) verAvb(); };
  $('acc3').onclick = e => { const b = e.target.closest('[data-acc]'); if (!b) return; if (b.dataset.acc === 'sol') verSolicitadas(); else verAvb(b.dataset.acc); };
  $('grupos').addEventListener('click', e => { const r = e.target.closest('[data-rses]'); if (r) hojaRopa(r.dataset.rses); });
  $('grupos').onclick = e => { const b = e.target.closest('[data-mas]'); if (b) { menuLista(b.dataset.mas); return; } const d = e.target.closest('[data-det]'); if (d) { detalleLista(d.dataset.det); return; } const sa = e.target.closest('[data-selall]'); if (sa) { const ids = [...$('grupos').querySelectorAll('.monr [data-sel]')].map(x => x.dataset.sel), todos = ids.length > 0 && ids.every(i => MSEL.has(i)); ids.forEach(i => todos ? MSEL.delete(i) : MSEL.add(i)); dTablero(); return; } const sl = e.target.closest('[data-sel]'); if (sl) { const k = sl.dataset.sel; MSEL.has(k) ? MSEL.delete(k) : MSEL.add(k); dTablero(); return; } const ac = e.target.closest('[data-ac]'); if (ac && !ac.disabled) accionMon(ac.dataset.ac); };
}
// ---- Gestión por módulos: Devolución (Calzado / Ropa), Recolección Boutique y Recolección Pedidos ----
const lsGes = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } };
let GT = ['dev', 'bou', 'ped'].includes(lsGes('tc:ges:tab')) ? lsGes('tc:ges:tab') : 'dev', GS = lsGes('tc:ges:sub') === 'ropa' ? 'ropa' : 'cal', GB = lsGes('tc:ges:bou') === 'pend' ? 'pend' : 'lis';
const modDe = l => tipoL(l) === 'dev' ? (l.cat === 'Ropa' ? 'ropa' : 'cal') : tipoL(l);
// Recolección: el colaborador la marca como procesada y el encargado la cierra desde el Monitor (desde el 16/12/2026 15:00, hora de México; las anteriores se cerraban solas)
const POR_REV_DESDE = Date.UTC(2026, 11, 16, 21, 0);
const porRev = l => l.estado === 'finalizada' && tipoL(l) !== 'dev' && !l.cerradaPorJefe && ms(l.terminada) >= POR_REV_DESDE;
const listaMon = id => (LISTAS || []).find(x => x.id === id) || (TERM || []).find(x => x.id === id && porRev(x)) || MONX.find(x => x.id === id);
const modAct = () => GT === 'dev' ? GS : GT;
// Monitor: Activas (en proceso o por revisar), Cerradas, Canceladas y Todas, con buscador, fechas y estatus del folio
const MF0 = () => ({ f0: '', f1: '', us: [], su: '', ti: '', ta: '' });   // solo Boutique y Pedidos
const MF = { est: 'act', q: '', d0: '', d1: '', fs: '', u: '', ...MF0() };
let MN = null, MOPC = { ti: [], ta: [] }, FYR = false;
// Al escribir la fecha con el teclado el navegador avisa desde la primera cifra del año (0002): se filtra hasta que el año está completo
const fechaOk = v => !v || (v.length === 10 && v >= '2000');
function ponFecha(k, v) { if (!fechaOk(v) || MF[k] === v) return; MF[k] = v; if (k === 'd0') cargaViejas(); dTablero(); }
const esRec = () => modAct() === 'bou' || modAct() === 'ped';
const folioMon = l => l.folios && l.folios.length ? l.folios.map(String) : [titulo(l)];
// Pedido = lo solicitado; sin existencia = lo negado; total real = pedido menos sin existencia.
// Los porcentajes van sobre todo lo pedido: negar piezas no debe subir el % surtido.
const pctPed = (n, ped) => ped ? Math.round(n / ped * 100) : 0;
const datosOrden = l => ({ pz: l.res?.tot || 0, tienda: l.tienda, folio: folioMon(l)[0] + ' ' + (l.cat || ''), t: ms(l.creada) || 0 });   // para ordenar listas
const cifras = l => { const x = l.res || {}, ped = x.tot || 0, neg = x.N || 0, real = Math.max(0, ped - neg), sur = x.U || 0, sin = Math.max(0, real - sur); return { ped, neg, real, sur, sin, p: pctPed(sur, ped), ps: pctPed(sin, ped) }; };
let ARCH = null, VIEJAS = [], VIEJAS_D = Infinity, MONX = [], MONV = [], MUS = [];
async function cargaArch() { if (ARCH !== null || !api.listasArchivadas) return; ARCH = []; try { ARCH = (await api.listasArchivadas()) || []; } catch (e) { ARCH = []; } if (vista === 'tablero') dTablero(); }
async function cargaViejas() { const d = MF.d0 ? new Date(MF.d0 + 'T00:00:00').getTime() : 0; if (!d || d >= Date.now() - 55 * 86400e3 || d >= VIEJAS_D) return; VIEJAS_D = d; try { VIEJAS = (await api.todasListas(d)) || []; } catch (e) { VIEJAS = []; } if (vista === 'tablero') dTablero(); }
// Activa, con piezas pendientes y sin una sola marca en el tiempo que avisa el Monitor (20 min si no se cambió)
const sinMov = l => l.estado === 'activa' && l.res?.pend > 0 && !!ms(l.ult) && Date.now() - ms(l.ult) > minSinAvance() * 60000;
// Ya no queda nada por surtir: cómo terminó. Un folio con todo negado no está surtido
const comoQuedo = c => !c.ped || c.sin ? '' : !c.neg ? 'Surtido completo' : c.sur ? 'Surtido en parte' : 'Nada surtido';
// Tiempo del folio (general = de la primera a la última marca, sin lo que se esperó a bodega; activo = trabajando) y piezas por hora: procesadas (surtidas + negadas) y solo surtidas
function ritmoL(l) {
  const r = l.res || {}, t0 = ms(l.t0), u = ms(l.t1) || ms(l.ult) || ms(l.terminada) || t0, act = l.act || 0, gen = t0 ? Math.max(1, act, u - t0 - (+r.esp || 0)) : 0;
  const bs = act >= 6e5 ? act : gen >= 6e5 ? gen : 0, h = n => bs && n ? Math.round(n / (bs / 36e5)) : 0;
  return { gen, act, proc: h(trabajadas(r, true)), sur: h(r.U || 0) };
}
const etMon = l => l.estado === 'archivada' ? { t: 'Cancelada', c: 'ca' } : porRev(l) ? { t: 'Procesada, por revisar', c: 'rv' } : l.estado === 'finalizada' ? { t: 'Cerrada', c: 'ce' } : null;
const fechaMon = l => ms(l.estado === 'archivada' ? (l.archivada || l.creada) : l.estado === 'finalizada' ? (l.terminada || l.creada) : l.creada) || 0;
function listasMon(m) {
  const A = (LISTAS || []).filter(l => modDe(l) === m), rev = (TERM || []).filter(l => porRev(l) && modDe(l) === m);
  const cer = [...new Map([...(TERM || []), ...VIEJAS].filter(l => l.estado === 'finalizada' && !porRev(l) && modDe(l) === m).map(l => [l.id, l])).values()].sort((a, b) => ms(b.terminada) - ms(a.terminada));
  const can = (ARCH || []).filter(l => l.cancelada && modDe(l) === m).sort((a, b) => ms(b.archivada) - ms(a.archivada));
  // primero quien lleva rato sin avanzar (el más detenido arriba), luego lo procesado por revisar y al final lo demás
  const act = [...A.filter(sinMov).sort((a, b) => ms(a.ult) - ms(b.ult)), ...rev, ...A.filter(l => !sinMov(l)).sort((a, b) => (b.res?.pend || 0) - (a.res?.pend || 0))];
  const n = { act: act.length, cer: cer.length, can: can.length };
  let R = MF.est === 'act' ? act : MF.est === 'cer' ? cer : MF.est === 'can' ? can : [...act, ...cer, ...can];
  MUS = [...new Map(R.map(l => [l.asignado || '', (USU || []).find(x => x.uid === l.asignado)?.nombre || l.asignadoNombre || 'Sin asignar'])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  MN = n;
  if (MF.u) R = R.filter(l => (l.asignado || '') === MF.u);
  if (m === 'bou' || m === 'ped') {
    const un = f => [...new Set(R.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b)); MOPC = { ti: un(l => l.tienda), ta: un(l => l.cat) };
    const a = parseInt(MF.f0, 10) || 0, b = parseInt(MF.f1, 10) || Infinity;
    if (a || b !== Infinity) R = R.filter(l => folioMon(l).some(f => { const x = parseInt((f.match(/\d+/g) || []).pop(), 10); return x >= a && x <= b; }));
    if (MF.us.length) R = R.filter(l => MF.us.includes(l.asignado || ''));
    if (MF.ti) R = R.filter(l => l.tienda === MF.ti);
    if (MF.ta) R = R.filter(l => l.cat === MF.ta);
    if (MF.su) R = R.filter(l => { const c = cifras(l); return MF.su === 'nada' ? !c.sur : MF.su === 'todo' ? c.ped > 0 && c.sur >= c.ped : c.sur > 0 && c.sur < c.ped; });
  }
  const q = buscable(MF.q), d0 = MF.d0 ? new Date(MF.d0 + 'T00:00:00').getTime() : 0, d1 = MF.d1 ? new Date(MF.d1 + 'T23:59:59').getTime() : 0;
  if (q) R = R.filter(l => [l.tienda, titulo(l), l.mov, l.asignadoNombre, ...(l.folios || [])].some(x => buscable(x).includes(q)));
  if (d0) R = R.filter(l => fechaMon(l) >= d0);
  if (d1) R = R.filter(l => fechaMon(l) <= d1);
  if (MF.fs) R = R.filter(l => { const r = l.res || {}; return MF.fs === 'rev' ? porRev(l) : l.estado === 'activa' && (MF.fs === 'sin' ? r.pend >= r.tot : r.pend < r.tot); });
  if (m === 'bou' || m === 'ped') { const o = ordenDe('mon-' + m); if (o !== 'ava') R.sort(comparaListas(o, datosOrden)); }
  return { R, n };
}
const ESTM = { act: 'Activas', cer: 'Cerradas', can: 'Canceladas', todas: 'Todas' };
const nFyr = () => (MF.f0 ? 1 : 0) + (MF.f1 ? 1 : 0) + MF.us.length + (MF.su ? 1 : 0) + (MF.ti ? 1 : 0) + (MF.ta ? 1 : 0);
function pintaBtnFiltros() {
  const b = $('mfb'); if (!b) return; const c = (MF.d0 ? 1 : 0) + (MF.d1 ? 1 : 0) + (MF.fs ? 1 : 0), T = window.tcT || (x => x), ab = !$('mfp').hidden;
  b.textContent = T('Filtros') + (c ? ' · ' + c : ''); b.setAttribute('aria-pressed', String(c > 0 || ab)); b.setAttribute('aria-expanded', String(ab));
  // los tres botones del celular dicen lo mismo que las pestañas y el panel
  const e = $('mbe'), n = MN && MF.est !== 'todas' && !(MF.est === 'can' && ARCH === null && modAct() !== 'ropa') ? MN[MF.est] : MN && MF.est === 'todas' ? MN.act + MN.cer + MN.can : '', x = $('mbf'), y = $('mbq'), cx = c + (esRec() ? nFyr() : 0), bq = $('mfil').classList.contains('busca') || !!MF.q;
  if (MF.q) $('mfil').classList.add('busca');
  e.textContent = T(ESTM[MF.est]) + (n === '' ? '' : ' ' + nf(n)); x.textContent = T('Filtros') + (cx ? ' · ' + cx : ''); x.setAttribute('aria-pressed', String(cx > 0 || ab)); x.setAttribute('aria-expanded', String(ab)); y.setAttribute('aria-pressed', String(bq));
  document.querySelector('.gproc').classList.toggle('fab3', ab);
}
function pintaFiltrosMon(n, m) {
  const f = $('mfil'); if (!f) return; f.hidden = false;
  // Devolución (Calzado y Ropa) habla de movimientos, Pedidos de listas; Boutique conserva folio o tienda
  const T = window.tcT || (x => x), dv = m === 'cal' || m === 'ropa', bo = m === 'bou', ph = dv ? 'Buscar movimiento o colaborador' : bo ? 'Buscar folio o tienda' : 'Buscar lista o colaborador', tt = dv ? 'Todos los movimientos' : bo ? 'Todos los folios' : 'Todas las listas';
  if ($('mfq').placeholder !== T(ph)) { $('mfq').placeholder = T(ph); $('mfq').setAttribute('aria-label', T(ph)); }
  const c0 = f.querySelector('[data-fs=""]'); if (c0 && c0.dataset.t !== tt) { c0.dataset.t = tt; c0.textContent = T(tt); }
  f.querySelectorAll('[data-me]').forEach(b => { const on = b.dataset.me === MF.est; b.setAttribute('aria-selected', on); const c = b.querySelector('[data-c]'), v = b.dataset.me === 'todas' ? (n.act + n.cer + (ARCH || m === 'ropa' ? n.can : 0)) : b.dataset.me === 'can' && ARCH === null && m !== 'ropa' ? '' : n[b.dataset.me]; c.textContent = v ? nf(v) : ''; });
  f.querySelectorAll('[data-fs]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.fs === MF.fs); b.hidden = MF.est === 'cer' || MF.est === 'can' || (m === 'ropa' && b.dataset.fs === 'rev'); });
  if ($('mfq').value !== MF.q) $('mfq').value = MF.q;
  pintaBtnFiltros();
  ['d0', 'd1'].forEach(k => { const i = $('mf' + k); if (i.value !== MF[k] && (i !== document.activeElement || fechaOk(i.value))) i.value = MF[k]; });
}
let RSES = null, RW = null;
const hoyR = t => new Date(ms(t)).toDateString() === new Date().toDateString();
// Sesiones de ropa que cuentan en Gestión: las de hoy y las de otros días que aún tienen piezas por procesar
const ropaFin = s => s.estado === 'terminada' || (s.n > 0 && (s.ok || 0) >= s.n);
// En Gestión solo las sesiones en proceso; las terminadas pasan a Reportes
const ropaG = () => (RSES || []).filter(s => s.n > 0 && !ropaFin(s));
const ropaStall = s => s.n - (s.ok || 0) > 0 && ms(s.act) && Date.now() - ms(s.act) > minSinAvance() * 60000;
function ropaWatch() { if (!RW && api.watchRopa) RW = api.watchRopa(v => { if (v) { if (RSES && ME.jefe) v.forEach(s => { const a = RSES.find(x => x.id === s.id); if (a && a.estado === 'activa' && s.estado === 'terminada' && s.de !== ME.uid) { toast(`${String(s.deNombre || '').split(' ')[0]} terminó su devolución de ropa.`); notificar('Devolución de ropa terminada', `${s.deNombre || ''} · ${nf(s.n || 0)} pz`, '#', 'rf-' + s.id); } }); RSES = v; if (vista === 'tablero') dTablero(); else if (vista === 'mias') dMias(); else if (vista === 'reportes') pintaRep(); } }); }
function gTabs() {
  const L = LISTAS || [], cu = k => L.filter(l => modDe(l) === k).length + (TERM || []).filter(l => porRev(l) && modDe(l) === k).length;   // igual que Activas: también las procesadas por revisar
  const RG = ropaG();
  // Un solo Monitor: Devolución (Calzado, Ropa) y Recolección (Boutique, Pedidos) en botones grandes
  const m = modAct(), bt = (k, at, ico, t, n) => `<button type="button" role="tab" ${at} aria-selected="${m === k}">${fig(ico)}<span>${t}</span><span class="mtn">${nf(n)}</span></button>`;
  const h = `<div class="gcat"><small>Devolución</small><div>${bt('cal', 'data-gsb="cal"', 'calzado', 'Calzado', cu('cal'))}${bt('ropa', 'data-gsb="ropa"', 'ropa', 'Ropa', RG.length + cu('ropa'))}</div></div>`
    + `<div class="gcat"><small>Recolección</small><div>${bt('bou', 'data-gm="bou"', 'tienda', 'Boutique', cu('bou'))}${bt('ped', 'data-gm="ped"', 'caja', 'Pedidos', cu('ped'))}</div></div>`;
  if ($('gmod').dataset.h !== h) { $('gmod').innerHTML = h; $('gmod').dataset.h = h; }
  GB = 'lis';
}
function dTablero() {
  $('terr').innerHTML = errBox(); ropaWatch();
  const nT = (TERM || []).filter(l => l.porConsolidar).length;
  $('tgen').innerHTML = (nT && GT === 'dev' && GS === 'cal' ? `<a class="avti" href="#finalizadas"><b>${nT}</b> ${pl(nT, 'lista finalizada tiene', 'listas finalizadas tienen')} bodegas por consolidar →</a>` : '')
    + (SOLS.length ? `<button type="button" class="avt am solb" id="solb">${fig('llave')} <b>${SOLS.length}</b> ${pl(SOLS.length, 'solicitud', 'solicitudes')} para restablecer contraseña · Ver</button>` : '')
    + (avNuevos().length ? `<button type="button" class="avt am solb" id="avbb">${fig('tienda')} <b>${avNuevos().length}</b> ${pl(avNuevos().length, 'aviso', 'avisos')} e incidencias (bodega, defectos, piezas con problema) · Ver</button>` : '');
  { const h = prodJefe(); if ($('prodg').dataset.h !== h) { $('prodg').innerHTML = h; $('prodg').dataset.h = h; } };
  pintaEquipo(); pintaMav(); pintaAcc3(); gTabs();
  const m = modAct();
  if (m === 'ropa') return dRopaG();
  $('gpie').innerHTML = '<a href="#reportes" data-rhoy>Ver reporte de hoy</a> · <a href="#archivadas">Ver listas archivadas</a>';
  if (!LISTAS) { $('tlink').innerHTML = ''; $('kpis').innerHTML = ''; $('grupos').innerHTML = SKEL(); return; }
  avisarSinAvance();
  LISTAS.forEach(l => { if (!l.t0 && l.res && l.res.pend < l.res.tot && !RELL.has(l.id)) { RELL.add(l.id); api.rellenarTiempo(l.id).catch(() => {}); } });
  const L = LISTAS.filter(l => modDe(l) === m), SA = sinAvance().filter(l => modDe(l) === m);
  $('tlink').innerHTML = SA.length ? `<div class="avt am"><b>${SA.length}</b> ${pl(SA.length, 'lista lleva', 'listas llevan')} más de ${minSinAvance()} min sin avance: ${esc(SA.map(l => `${titulo(l)} (${(l.asignadoNombre || '').split(' ')[0]})`).join(', '))}</div>` : '';
  const pend = L.reduce((s, l) => s + (l.res?.pend || 0), 0);
  const ahora = new Set(L.filter(vivo).map(l => l.asignado)).size;
  const tot = L.reduce((s, l) => s + (l.res?.tot || 0), 0), emp = L.filter(l => l.res && l.res.pend < l.res.tot).length, con = new Set(L.map(l => l.asignado)).size;
  { const H = L.filter(l => ms(l.ult) && hoyR(l.ult)), d0 = new Date().setHours(0, 0, 0, 0);
    const vj = L.filter(l => l.res && l.res.pend > 0).sort((a, b) => ms(a.creada) - ms(b.creada))[0];
    kpisG(m, tot, pend, Math.min(...H.map(l => Math.max(d0, ms(l.t0) || ms(l.creada) || d0))), Math.max(...H.map(l => ms(l.ult))), vj && { n: vj.asignadoNombre, p: vj.res.pend, c: vj.creada }, 0, { act: L.length, u: pl(L.length, 'lista activa', 'listas activas'), viv: ahora, con }); }
  if (m === 'bou' || m === 'ped') kpisB(L, ahora, con, m);
  const nomMod = { cal: 'de devolución de calzado', bou: 'de recolección Boutique', ped: 'de recolección de pedidos' }[m] || '';
  const { R: X, n: NX } = listasMon(m); pintaFiltrosMon(NX, m); MONX = X.filter(l => l.estado !== 'activa'); MONV = X;
  if (MF.est !== 'act') { $('kpis').innerHTML = ''; $('tlink').innerHTML = ''; }
  if (!X.length) { const f = MF.q || MF.d0 || MF.d1 || MF.fs || MF.u || MF.f0 || MF.f1 || MF.us.length || MF.su || MF.ti || MF.ta; pintaGr(`<div class="vacio"><b>${f ? 'No encontré listas con esos filtros.' : MF.est === 'act' ? `No hay listas activas ${nomMod}.` : MF.est === 'cer' ? 'Todavía no hay listas cerradas.' : MF.est === 'can' ? (ARCH === null ? 'Cargando…' : 'No hay listas canceladas.') : 'No hay listas.'}</b>${!f && MF.est === 'act' ? 'Créalas en <a href="#recibir">Generación</a>.' : ''}</div>`, m); return; }
  if (m === 'bou' || m === 'ped') { pintaGr(monitorB(X, m === 'ped')); return; }
  pintaGr(monitor(X.map(l => { const r = l.res || {}, et = etMon(l), ce = l.estado !== 'activa', u = ms(ce ? (l.estado === 'archivada' ? l.archivada : l.terminada) : l.ult) || 0;
    return { uid: l.asignado || '', nombre: (USU || []).find(x => x.uid === l.asignado)?.nombre || l.asignadoNombre || 'Sin asignar', lista: titulo(l), alta: l.creada, tot: r.tot || 0, pend: r.pend || 0, u, gen: (ms(l.t0) ? Math.max(0, (ce ? u : Date.now()) - ms(l.t0)) : 0), actv: l.act || 0,
      on: !ce && !!u && Date.now() - u < 10 * 60000, para: !ce && r.pend > 0 && !!u && Date.now() - u > minSinAvance() * 60000, et, g: et ? (et.c === 'rv' ? 0 : et.c === 'ce' ? 2 : 3) : 1, attr: 'data-det', id: l.id, mas: true }; })));
}
// Si no hay renglones el panel de filtros se queda, para poder quitarlos. Si alguien escribe en un filtro, conserva lo escrito.
function pintaGr(h, vacio) {
  if (vacio) h = `<div class="mxw"><div>${vacio === 'bou' || vacio === 'ped' ? fyr() : ''}${h}</div>${accMon()}</div>`;
  const a = document.activeElement;
  if (a && a.dataset && a.dataset.mxd && $('grupos').contains(a) && pintaSinFecha(h, a)) return;
  const k = a && a.dataset && a.dataset.mxn && $('grupos').contains(a) ? a.dataset.mxn : '', v = k ? a.value : '', fy = k && !!a.closest('#fyr');
  $('grupos').innerHTML = h;
  if (k) { const n = $('grupos').querySelector(`${fy ? '#fyr' : '.mxp'} [data-mxn="${k}"]`); if (n) { n.value = v; n.focus(); } }
}
// Mientras escriben una fecha se cambia todo menos su recuadro: si se vuelve a crear, se pierde el cursor y lo que va escrito
function pintaSinFecha(h, a) {
  const t = document.createElement('template'); t.innerHTML = h;
  const pasos = ['.mxw', '.mxp', 'fieldset'], n = t.content.querySelector('.mxp [data-mxd]'); if (!n) return false;
  let v = $('grupos'), w = t.content;
  for (const s of pasos) { const hv = a.closest(s), hn = n.closest(s);
    [...v.childNodes].forEach(x => { if (x !== hv) x.remove(); });
    let antes = true; [...w.childNodes].forEach(x => { if (x === hn) antes = false; else if (antes) hv.before(x); else v.append(x); });
    v = hv; w = hn; }
  v.querySelectorAll('[data-mxd]').forEach(i => { const f = MF[i.dataset.mxd]; if (i.value !== f && (i !== a || fechaOk(i.value))) i.value = f; });
  return true;
}
const fyr = () => { const c = nFyr(); return `<details class="fyr" id="fyr"${FYR ? ' open' : ''}><summary>Orden, folio y recolectores${c ? ` · ${c}` : ''}</summary><div>${filRec()}<button type="button" class="mxb" data-mxx="fil">Limpiar</button></div></details>`; };
// Indicadores iguales en calzado y ropa: procesado, procesado hoy, ritmo y lo más viejo sin procesar
function kpisG(k, tot, pend, t0, t1, vj, okLoc, X = {}) {
  const ok = tot - pend, P = (PROD || []).filter(x => +x[k] > 0), sum = P.reduce((a, x) => a + (+x[k] || 0), 0), okH = sum || okLoc || 0;
  const hrs = isFinite(t0) && t1 > t0 ? (t1 - t0) / 36e5 : 0, ritmo = hrs >= 1 / 6 ? Math.round(okH / hrs) : 0;
  const kp = (t, v, s, cl = '') => `<div class="kpi ${cl}"><small>${t}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
  $('kpis').innerHTML = kp('Por procesar', `${nf(pend)} pz`, `${nf(X.act || 0)} ${X.u || ''}${tot ? ` · ${Math.round(ok / tot * 100)}% de avance` : ''}`)
    + kp('Procesado hoy', `${nf(okH)} pz`, sum ? `${nf(P.length)} ${pl(P.length, 'colaborador', 'colaboradores')}` : 'del equipo')
    + kp('Ritmo de hoy', ritmo ? `${nf(ritmo)} pz/h` : '—', ritmo ? 'promedio del equipo' : 'Se calcula con 10 min de trabajo')
    + kp('Procesando ahora', `${nf(X.viv || 0)} de ${nf(X.con || 0)}`, 'colaboradores con avance en 10 min', X.viv ? 'ok' : '')
    + kp('Pendiente más antigua', vj ? hace(ms(vj.c)) : '—', vj ? `${esc(String(vj.n || '').split(' ')[0])} · ${nf(vj.p)} pz` : 'Nada pendiente', vj && !hoyR(vj.c) ? 'am' : '');
}
// Acciones del Monitor siempre visibles: Abrir, Reasignar, Cerrar (aunque falten piezas), Cancelar y Bitácora
const MSEL = new Set();
const selLs = () => [...MSEL].map(listaMon).filter(Boolean);
const hdSel = ids => { const k = ids.filter(i => MSEL.has(i)).length, t = ids.length; return `<button type="button" class="mxrad mxall${t && k === t ? ' on' : k ? ' part' : ''}" data-selall aria-label="Elegir todos" aria-pressed="${t > 0 && k === t}"></button>`; };
const barSel = ids => { const k = ids.filter(i => MSEL.has(i)).length; return `<div class="mxsa${k ? ' con' : ''}">${hdSel(ids)}<span>Elegir todos</span><i>${k} de ${ids.length}</i></div>`; };
const palL = l => l && l.tipo === 'rec' ? 'folio' : 'lista';
const mxFil = () => {
  const E = [['act', 'Activas'], ['cer', 'Cerradas'], ['can', 'Canceladas'], ['todas', 'Todas']], us = MF.u && !MUS.some(x => x[0] === MF.u) ? [[MF.u, 'Seleccionado'], ...MUS] : MUS;
  const cn = k => !MN ? '' : k === 'todas' || (k === 'can' && ARCH === null) ? '' : nf(MN[k] || 0);
  return `<fieldset class="mxf"><legend>Estatus</legend>${E.map(([k, t]) => `<label class="mxr"><input type="radio" name="mxe" data-mxe="${k}"${MF.est === k ? ' checked' : ''}><span>${t}</span><b>${cn(k)}</b></label>`).join('')}</fieldset>`
    + `<fieldset class="mxf"><legend>Fechas de alta</legend><label class="mxd">Desde<input type="date" data-mxd="d0" max="2099-12-31" value="${esc(MF.d0)}"></label><label class="mxd">Hasta<input type="date" data-mxd="d1" max="2099-12-31" value="${esc(MF.d1)}"></label></fieldset>`
    + (esRec() ? filRec() : `<fieldset class="mxf"><legend>${modAct() === 'cal' || modAct() === 'ropa' ? 'Colaborador' : 'Recolector'}</legend><select data-mxu aria-label="Recolector"><option value="">Todos</option>${us.map(([u, n]) => `<option value="${esc(u)}"${MF.u === u ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></fieldset>`);
};
// Filtros de Recolección: rango de folio, surtido, tienda destino y tipo de artículo (Boutique) y varios recolectores a la vez
function filRec() {
  const op = (v, L) => L.map(([k, t]) => `<option value="${esc(k)}"${v === k ? ' selected' : ''}>${esc(t)}</option>`).join(''), con = (v, L) => v && !L.includes(v) ? [v, ...L] : L;
  const falt = MF.us.filter(u => !MUS.some(x => x[0] === u)).map(u => [u, (USU || []).find(x => x.uid === u)?.nombre || 'Sin asignar']);
  const mo = 'mon-' + modAct();
  return `<fieldset class="mxf"><legend>Orden</legend><select data-mxo="${mo}" aria-label="Orden de las listas">${op(ordenDe(mo), opcionesOrden(mo))}</select></fieldset>`
    + `<fieldset class="mxf"><legend>Rango de folio</legend><label class="mxd">De<input inputmode="numeric" autocomplete="off" data-mxn="f0" value="${esc(MF.f0)}"></label><label class="mxd">A<input inputmode="numeric" autocomplete="off" data-mxn="f1" value="${esc(MF.f1)}"></label></fieldset>`
    + `<fieldset class="mxf"><legend>Surtido</legend><select data-mxs="su" aria-label="Surtido">${op(MF.su, [['', 'Todos'], ['nada', 'Sin surtir'], ['parte', 'Surtido en parte'], ['todo', 'Surtido completo']])}</select></fieldset>`
    + (modAct() === 'bou' ? `<fieldset class="mxf"><legend>Tienda destino</legend><select data-mxs="ti" aria-label="Tienda destino">${op(MF.ti, [['', 'Todas'], ...con(MF.ti, MOPC.ti).map(x => [x, x])])}</select></fieldset><fieldset class="mxf"><legend>Tipo de artículo</legend><select data-mxs="ta" aria-label="Tipo de artículo">${op(MF.ta, [['', 'Todos'], ...con(MF.ta, MOPC.ta).map(x => [x, x])])}</select></fieldset>` : '')
    + `<fieldset class="mxf"><legend>Recolectores</legend>${[...falt, ...MUS].map(([u, n]) => `<label class="mxr"><input type="checkbox" data-mxk="${esc(u)}"${MF.us.includes(u) ? ' checked' : ''}>${avatar((USU || []).find(x => x.uid === u) || { nombre: n }, 22)}<span>${esc(nomCorto(n))}</span></label>`).join('')}</fieldset>`;
}
function exportaMon() {
  const f = t => { const d = new Date(ms(t)); return ms(t) ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''; }, q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  if (!MONV.length) { toast(modAct() === 'ropa' ? 'No hay devoluciones que exportar.' : 'No hay listas que exportar.'); return; }
  const nomU = l => (USU || []).find(x => x.uid === l.asignado)?.nombre || l.asignadoNombre || 'Sin asignar', rec = esRec(), bou = modAct() === 'bou';
  const L = [['Lista', 'Colaborador', 'Fecha de alta', 'Estatus', 'Piezas', 'Procesadas', 'Pendientes', '% Procesado'].map(q).join(',')];
  if (rec) { L[0] = ['Folio', 'Fecha y hora', ...(bou ? ['Tienda destino'] : []), 'Recolector', 'Estatus', ...(bou ? ['Pedido', 'Sin existencia', 'Total real'] : ['Solicitados', 'Negadas', 'Total real']), 'Surtido', '% Surtido', 'Sin surtir', '% Sin surtir', 'Tiempo general (min)', 'Tiempo activo (min)', 'Procesadas por hora', 'Surtidas por hora', ...(bou ? ['Tipo de artículo'] : [])].map(q).join(',');
    MONV.forEach(l => { const c = cifras(l), e = etMon(l), rt = ritmoL(l), mi = t => t ? Math.round(t / 6e4) : ''; L.push([folioMon(l).join(' '), f(l.creada), ...(bou ? [l.tienda || ''] : []), nomU(l), e ? e.t : comoQuedo(c) || 'Por surtir', c.ped, c.neg, c.real, c.sur, c.p + '%', c.sin, c.ps + '%', mi(rt.gen), mi(rt.act), rt.proc || '', rt.sur || '', ...(bou ? [l.cat || ''] : [])].map(q).join(',')); }); }
  else if (modAct() === 'ropa') { L[0] = ['Colaborador', 'Fecha de alta', 'Estatus', 'Escaneadas', 'Procesadas', 'Faltan', '% Procesado'].map(q).join(','); MONV.forEach(x => { const t = x.n || 0, h = x.ok || 0, e = ropaEst(x); L.push([(USU || []).find(u => u.uid === x.de)?.nombre || x.deNombre || '', f(x.creada), e === 'can' ? 'Cancelada' : e === 'cer' ? 'Cerrada' : 'Activa', t, h, t - h, t ? Math.round(h / t * 100) + '%' : '0%'].map(q).join(',')); }); }
  else MONV.forEach(l => { const r = l.res || {}, t = r.tot || 0, p = r.pend || 0, e = etMon(l); L.push([titulo(l), (USU || []).find(x => x.uid === l.asignado)?.nombre || l.asignadoNombre || 'Sin asignar', f(l.creada), e ? e.t : 'Activa', t, t - p, p, t ? Math.round((t - p) / t * 100) + '%' : '0%'].map(q).join(',')); });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `monitor-${fISO(Date.now())}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const limpiaMon = () => { Object.assign(MF, { est: 'act', q: '', d0: '', d1: '', fs: '', u: '', ...MF0() }); MSEL.clear(); dTablero(); };
const mxTot = (n, tot, pend) => `<div class="mxtot" role="group" aria-label="Totales"><b class="mxtt">Totales</b><div><span>Total de listas</span><b>${nf(n)}</b></div><div><span>Piezas solicitadas</span><b>${nf(tot)}</b></div><div><span>Piezas surtidas</span><b>${nf(tot - pend)}</b></div><div><span>Piezas pendientes</span><b>${nf(pend)}</b></div><div><span>Porcentaje surtido</span><b>${tot ? Math.round((tot - pend) / tot * 100) : 0}%</b></div></div>`;
function accMon() {
  const LS = selLs(), n = LS.length, l = n === 1 ? LS[0] : null, rv = n > 0 && LS.every(porRev), w = LS[0] ? palL(LS[0]) : (modAct() === 'bou' ? 'folio' : 'lista'), d = n ? '' : ' disabled';
  const ok = LS.filter(x => x.estado === 'activa' || porRev(x)), cerr = !!l && l.estado !== 'activa' && !rv, pw = w === 'folio' ? 'folios' : 'listas';
  const off = a => n > 1 ? (a !== 'bit' && !ok.length) : (cerr && a !== 'bit');
  const B = (a, c, t) => `<button type="button" class="mxb ${c}" data-ac="${a}"${d || off(a) ? ' disabled' : ''}>${t}</button>`;
  const RE = rv ? B('reg', 're', 'Regresar') : B('reas', 're', 'Reasignar');
  const q = `${RE}${B('cerrar', 'ce', n > 1 ? `Cerrar ${n} ${pw}` : `Cerrar ${w}`)}${B('cancel', 'ca', n > 1 ? `Cancelar ${n} ${pw}` : `Cancelar ${w}`)}${B('bit', '', 'Bitácora')}`;
  const pista = `Toca los círculos para elegir ${w === 'folio' ? 'uno, varios o todos los folios' : 'una, varias o todas las listas'}`, tit = n > 1 ? `${n} ${pw} elegidos` : l ? esc(titulo(l)) : pista;
  return `<aside class="mxp">${mxFil()}<h4>Opciones</h4><div class="q">${tit}</div>${q}<button type="button" class="mxb" data-mxx="exp">Exportar</button><button type="button" class="mxb" data-mxx="imp">Imprimir</button><button type="button" class="mxb" data-mxx="lim">Limpiar</button></aside>`
    + `<div class="mxfix${n ? '' : ' sin'}"><p class="mxh">${tit}</p>${RE}${B('cerrar', 'ce', 'Cerrar')}${B('cancel', 'ca', 'Cancelar')}${B('bit', '', 'Bitácora')}</div>`;
}
function confirmaMulti(LS, a) {
  const w = palL(LS[0]), d = $('dlg'), cer = a === 'cerrar', reg = a === 'reg', E = LS.filter(x => reg ? porRev(x) : (x.estado === 'activa' || porRev(x))), n = E.length;
  if (!n) return; const pw = n === 1 ? w : (w === 'folio' ? 'folios' : 'listas'), verbo = cer ? 'Cerrar' : reg ? 'Regresar' : 'Cancelar', pend = E.reduce((s, x) => s + faltan(x), 0), saltan = LS.length - n;
  const txt = cer ? `${pend > 0 ? `Todavía faltan ${nf(pend)} ${pl(pend, 'pieza', 'piezas')} en total. ` : ''}Se marcan como finalizados y dejan de aparecer en el celular de quien los lleva. Lo que ya marcaron se guarda.`
    : reg ? 'Vuelven al celular de quien los procesó para que los corrija. Lo que ya marcó se conserva.' : 'Se quitan del celular de quien los lleva y del Monitor. Quedan en Listas archivadas por si los necesitas.';
  d.innerHTML = `<div class="dh"><h2>${verbo} ${n} ${pw}</h2><p class="sub">${esc(E.map(titulo).join(' · '))}</p></div><div class="db"><p class="nota">${txt}${saltan ? ` ${saltan} ${pl(saltan, 'ya está cerrado y no se toca', 'ya están cerrados y no se tocan')}.` : ''}</p>${reg ? '' : avisoSolB(E)}
    <div class="sep"></div><button class="btn ${cer || reg ? 'pri' : 'dan pri'}" type="button" id="acc-si" style="width:100%">Sí, ${verbo.toLowerCase()} ${n} ${pw}</button><button class="btn sec" type="button" id="acc-no" style="width:100%;margin-top:8px">Volver</button></div>`;
  d.showModal(); $('acc-no').onclick = () => d.close();
  $('acc-si').onclick = async () => { $('acc-si').disabled = true; d.close(); let hechos = 0, mal = 0, cor = 0;
    for (const l of E) { try { if (reg) await api.regresarActiva(l.id); else if (cer && porRev(l)) { if (await api.cerrarRevisada(l.id)) cor++; } else if (cer) await api.cerrarLista(l.id, l.tipo, l.res || {}); else await api.cancelarLista(l.id); hechos++; } catch (e) { mal++; } }
    MSEL.clear(); toast(`${nf(hechos)} ${pl(hechos, w === 'folio' ? 'folio' : 'lista', w === 'folio' ? 'folios' : 'listas')} ${cer ? pl(hechos, 'cerrado', 'cerrados') : reg ? pl(hechos, 'regresado', 'regresados') : pl(hechos, 'cancelado', 'cancelados')}${mal ? ` · ${mal} con error` : ''}${cor ? ` · ${cor} con el total corregido según sus marcas` : ''}.`); if (vista === 'tablero') dTablero(); };
}
function accionMon(a) {
  if (modAct() === 'ropa') return accionRopa(a);
  const LS = selLs(); if (LS.length > 1) { if (a === 'cerrar' || a === 'cancel' || a === 'reg') confirmaMulti(LS, a); else if (a === 'reas') reasignarMulti(LS); else if (a === 'bit') verBitacoraMulti(LS); return; }
  const l = LS[0]; if (!l) return;
  if (a === 'reg') confirmaReg(l); else if (a === 'reas') menuLista(l.id, true); else if (a === 'bit') verBitacora(l); else if (a === 'cerrar' || a === 'cancel') confirmaAcc(l, a);
}
// Reasignar varias listas o folios a la vez a una misma persona (las que ya son de esa persona se saltan; solo las activas).
function reasignarMulti(LS) {
  const E = LS.filter(x => x.estado === 'activa'); if (!E.length) return;
  const w = palL(E[0]), pw = E.length === 1 ? w : (w === 'folio' ? 'folios' : 'listas');
  const per = (USU || []).filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (!per.length) { toast('No hay colaboradores activos.'); return; }
  const sel = document.createElement('select'); sel.setAttribute('aria-label', `Reasignar ${E.length} ${pw}`);
  sel.innerHTML = per.map(u => `<option value="${esc(u.uid)}"${cargaOpt(u)}>${esc(u.nombre)}</option>`).join(''); sel.selectedIndex = -1;
  sel.onchange = async () => {
    const u = per.find(x => x.uid === sel.value); if (!u) return; let hechos = 0, mal = 0;
    for (const l of E) { if (l.asignado === u.uid) continue;
      try { const ex = l.tipo === 'bodegas' ? { apoyo: !(l.origenes || []).some(o => o.uid === u.uid) } : undefined; await api.reasignar(l.id, { uid: u.uid, nombre: u.nombre }, ex); hechos++; } catch (e) { mal++; } }
    if (hechos) { try { api.avisarPush(u.uid, hechos === 1 ? 'Lista nueva' : 'Listas nuevas', `${hechos} ${hechos === 1 ? w : pw} para ti`, 'nueva-multi-' + Date.now()); } catch (e) {} }
    MSEL.clear(); toast(hechos ? `${nf(hechos)} ${pl(hechos, w, pw)} ${w === 'folio' ? pl(hechos, 'pasado', 'pasados') : pl(hechos, 'pasada', 'pasadas')} a ${u.nombre}${mal ? ` · ${mal} con error` : ''}.` : (mal ? 'No se pudo reasignar.' : `Ya eran de ${u.nombre}.`));
    if (vista === 'tablero') dTablero();
  };
  abrirSelector(sel, [...document.querySelectorAll('[data-ac="reas"]')].find(b => b.offsetParent));
}
function confirmaAcc(l, a) {
  const w = palL(l), r = l.res || {}, nom = (l.asignadoNombre || 'la persona').split(' ')[0], d = $('dlg'), cer = a === 'cerrar';
  d.innerHTML = `<div class="dh"><h2>${cer ? 'Cerrar' : 'Cancelar'} ${w} ${esc(titulo(l))}</h2><p class="sub">Asignada a ${esc(l.asignadoNombre || '—')}</p></div><div class="db">
    <p class="nota">${cer && porRev(l) ? `${esc(l.asignadoNombre || 'La persona')} ya la procesó. Se cierra y pasa al Historial.` : cer ? `${faltan(l) > 0 ? `Todavía faltan ${nf(faltan(l))} ${pl(faltan(l), 'pieza', 'piezas')}. ` : ''}Se marca como finalizada y deja de aparecer en el celular de ${esc(nom)}. Lo que ya marcó se guarda.`
      : `Se quita del celular de ${esc(nom)} y del Monitor. Queda en Listas archivadas por si la necesitas.`}</p>${avisoSolB([l])}
    <div class="sep"></div><button class="btn ${cer ? 'pri' : 'dan pri'}" type="button" id="acc-si" style="width:100%">${cer ? `Sí, cerrar ${w}${faltan(l) > 0 ? ' con pendientes' : ''}` : `Sí, cancelar ${w}`}</button><button class="btn sec" type="button" id="acc-no" style="width:100%;margin-top:8px">Volver</button></div>`;
  d.showModal(); $('acc-no').onclick = () => d.close();
  $('acc-si').onclick = async () => { $('acc-si').disabled = true; d.close(); try { let co = null; if (cer && porRev(l)) co = await api.cerrarRevisada(l.id); else if (cer) await api.cerrarLista(l.id, l.tipo, l.res || {}); else await api.cancelarLista(l.id); MSEL.clear(); toast(cer ? `${w === 'folio' ? 'Folio cerrado' : 'Lista cerrada'}.${co ? ` El total no coincidía con las marcas y se corrigió: ${nf(co.res.tot - co.res.pend)} de ${nf(co.res.tot)} pz.` : ''}` : `${w === 'folio' ? 'Folio cancelado' : 'Lista cancelada'}.`); if (vista === 'tablero') dTablero(); } catch (e) { toast(e.message); } };
}
// Qué piezas se pidieron a bodega, a cuál y quién las pidió (lo que está en "Solicitado a bodega" del Monitor)
// La copia del aparato puede venir atrasada justo después de tocar un botón: lo recién hecho manda sobre lo leído.
const SOLH = new Map();
const MOTN = { inv: 'Error de inventario', nf: 'No encontrado', def: 'Defecto' };
// `una` = { lid, i }: solo esa solicitud (desde su aviso). Si ya se resolvió, dice cómo terminó.
// `cer`: las que quedaron sin resolver en folios ya cerrados.
// SVACIO: folios cerrados que ya se revisaron y no tenían nada solicitado, aunque su contador diga que sí.
const SVACIO = new Set();
const solCerr = todas => (TERM || []).filter(l => (todas || modDe(l) === modAct()) && solB(l) > 0 && !SVACIO.has(l.id));
const tallaCorta = t => tallaVer(String(t ?? '').trim().replace(/^(\d+)[.,]0+$/, '$1'));   // 27.0 se ve como 27
const ICO_COMP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg>';
async function verSolicitadas(todas, una, cer) {
  const d = $('dlg'); d.classList.toggle('svw', !una); const LS = una ? [[...(LISTAS || []), ...(TERM || [])].find(l => l.id === una.lid) || { id: una.lid }] : cer ? solCerr(todas) : (LISTAS || []).filter(l => (todas || modDe(l) === modAct()) && solB(l) > 0);
  const nc = una || cer ? 0 : solCerr(todas).reduce((a, l) => a + solB(l), 0);
  d.innerHTML = `<div class="dh"><h2>Solicitado a bodega</h2><p class="sub">${una ? 'La solicitud de este aviso.' : cer ? 'Quedaron sin resolver en folios ya cerrados.' : 'Piezas que el colaborador pidió y siguen sin entregarse.'}</p></div><div class="db"><div id="svall"></div><div id="svl" class="avbl svl"><p class="nota">Cargando…</p></div><div class="sep"></div>${una || cer ? '<button class="btn" type="button" id="svt" style="width:100%;margin-bottom:8px">Ver todas las pendientes</button>' : ''}${nc ? `<button class="btn" type="button" id="svc" style="width:100%;margin-bottom:8px">En folios cerrados · ${nf(nc)} pz</button>` : ''}<button class="btn" type="button" id="svx" style="width:100%">Cerrar</button></div>`;
  d.showModal(); $('svx').onclick = () => d.close(); if (una || cer) $('svt').onclick = () => verSolicitadas(una ? true : todas); if (nc) $('svc').onclick = () => verSolicitadas(todas, null, true);
  const filas = [], caja = $('svl'); let fin = '', atras = false;
  await Promise.all(LS.map(async l => { try {
    const [{ D, meta }, { M, sol, fresca }] = await Promise.all([api.cargarLista(l.id), api.marcasDe(l.id)]);
    if (!fresca) atras = true; if (una) l = { ...(meta || {}), ...l };
    if (cer && fresca && !Object.values(M).some(m => +m.B > 0)) SVACIO.add(l.id);
    const ix = n => (D.c || []).findIndex(c => String(c).trim().toLowerCase() === n), cel = (i, n) => { const k = ix(n); return k >= 0 ? String((D.r[i] || [])[k] ?? '').trim() : ''; };
    if (una) { const m = M[una.i] || {}, x = sol[una.i] || {}, hz = SOLH.get(una.lid + '|' + una.i), e = hz && !(x.t > hz.t) && hz.a !== 'sol' ? hz.a : +m.B > 0 ? '' : ['ent', 'neg'].includes(x.est) ? x.est : +m.U > 0 ? 'ent' : +m.N > 0 ? 'neg' : 'no';
      const mot = MOTN[x.mot] ? ` Motivo: ${MOTN[x.mot]}.` : '';
      if (e) fin = `<p class="nota"><b>ID ${esc(cel(una.i, 'id'))}${l.tienda ? ' · ' + esc(l.tienda) : ''}</b><br>${e === 'ent' ? 'Ya se resolvió: quedó como surtida.' : e === 'neg' ? 'Ya se resolvió: quedó como negada.' + mot : 'Esta pieza ya no está solicitada a bodega.'}</p>`; }
    Object.entries(M).filter(([i, m]) => +m.B > 0 && (!una || i === una.i)).forEach(([i, m]) => { const x = sol[i] || null, hz = SOLH.get(l.id + '|' + i), h = hz && !(x && x.t > hz.t) ? hz.a : ''; if (h === 'ent' || h === 'neg') return;
      filas.push({ l, i, fo: cel(i, 'pedido'), est: h === 'pen' ? '' : h || (x ? x.est || '' : ''), id: cel(i, 'id') || String((D.r[i] || [])[0] ?? ''), prod: [cel(i, 'marca'), cel(i, 'modelo'), cel(i, 'color')].filter(Boolean).join(' · '), talla: tallaCorta(cel(i, 'talla') || (D.ta || [])[i]), q: +m.B, b: (x && x.b) || '', quien: (x && x.pn) || l.asignadoNombre, t: (x && x.t) || 0 }); });
  } catch (e) { atras = true; } }));
  if ($('svl') !== caja || !d.open) return;   // mientras cargaba se cerró o se abrió otra ventana
  filas.sort((a, b) => (b.t || 0) - (a.t || 0));
  const pzs = L => L.reduce((a, f) => a + f.q, 0), nPz = n => `${nf(n)} ${pl(n, 'pieza', 'piezas')}`, manda = L => { const P = L.filter(f => f.est !== 'sol'); return P.length ? P : L; }, forma = () => (localStorage.getItem('tc:solforma') === 'txt' ? 'txt' : 'img');
  let bods = porBodega(filas), hecho = null;
  const arriba = () => { const pend = filas.filter(f => f.est !== 'sol'); $('svall').innerHTML = (hecho && hecho.length ? `<div class="svhe" role="status"><span>${nf(hecho.length)} ${pl(hecho.length, 'solicitud quedó como solicitada', 'solicitudes quedaron como solicitadas')}.</span><button type="button" id="svun">Deshacer</button></div>` : '')
    + (!una && filas.length > 1 ? `<button type="button" class="btn ${pend.length ? 'pri ' : ''}svsh" id="svta">${ICO_COMP}${pend.length ? `Compartir todo · ${nPz(pzs(pend))}` : `Volver a compartir todo · ${nPz(pzs(filas))}`}</button>` : '')
    + (filas.length ? `<div class="svfo" role="group" aria-label="Cómo se manda"><span>Mandar como</span>${[['img', 'Imagen'], ['txt', 'Solo texto']].map(([k, t]) => `<button type="button" data-svf="${k}" aria-pressed="${forma() === k}">${t}</button>`).join('')}</div>` : '')
    + (atras ? '<p class="nota svat">Sin conexión con el servidor: puede faltar lo más reciente.</p>' : ''); };
  const PLN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14 21 3"/><path d="M21 3l-6.5 18a.55.55 0 0 1-1 0L10 14l-7-3.5a.55.55 0 0 1 0-1z"/></svg>';
  const tarj = f => { const k = `${esc(f.l.id)}|${f.i}`, so = f.est === 'sol', fol = f.fo ? `${tipoL(f.l) === 'ped' ? 'Pedido' : 'Folio'} ${f.fo}` : f.l.folios && f.l.folios.length ? `Folio ${f.l.folios.slice(0, 3).join(', ')}${f.l.folios.length > 3 ? ` +${f.l.folios.length - 3}` : ''}` : '';
    return `<div class="svc" data-c="${k}"><div class="svh"><b class="svid">${esc(f.id)}</b><span class="sves${so ? ' on' : ''}">${so ? 'Solicitada' : 'Pendiente'}</span></div>
      <p class="svd"><b>${[String(f.talla) ? 'Talla ' + esc(f.talla) : '', nPz(f.q)].filter(Boolean).join(' · ')}</b>${f.prod ? `<br>${esc(f.prod)}` : ''}</p>
      <p class="svm">${esc([f.l.tienda, fol].filter(Boolean).join(' · ') || titulo(f.l))}<br>Pide ${esc(nomCorto(f.quien || ''))}${f.t ? ' · ' + esc(hace(f.t)) : ''}</p>
      <div class="svac"><button type="button" data-svp="${k}">${ICO_COMP}Compartir</button><button type="button" class="svok" data-svs="ent" data-k="${k}">Entregado</button><button type="button" class="svno" data-svs="neg" data-k="${k}">Negado</button></div>
      <div class="svmo" hidden><button type="button" data-svm="inv" data-k="${k}">Error de inventario</button><button type="button" data-svm="nf" data-k="${k}">No encontrado</button><button type="button" data-svm="def" data-k="${k}">Defecto</button></div>
      <div class="svli"><button type="button" data-svs="${so ? 'pen' : 'sol'}" data-k="${k}">${so ? 'Regresar a pendiente' : 'Marcar solicitada'}</button><a href="${linkLista(f.l.id)}#${f.i}">Abrir la lista</a></div></div>`; };
  const cabeza = ([b, L], n) => `<h3><span class="avi">${PLN}</span><b${b ? '' : ' class="avnb"'}>${esc(b || 'Sin bodega asignada')}<small>${nPz(pzs(L))}</small></b>${bods.length > 1 ? `<button type="button" data-svb="${n}">${ICO_COMP}${L.some(f => f.est !== 'sol') ? 'Compartir bodega' : 'Volver a compartir'}</button>` : ''}</h3>`;
  arriba();
  caja.innerHTML = filas.length ? bods.map((g, n) => `<section class="svgp" data-b="${esc(g[0])}">${cabeza(g, n)}<div class="svgr">${g[1].map(tarj).join('')}</div></section>`).join('')
    : fin || (una ? '<p class="nota">No se pudo abrir esta solicitud. Puede que su lista ya no exista.</p>' : `<p class="nota">${cer ? 'Ya no hay piezas solicitadas en folios cerrados: el contador estaba atrasado.' : 'No hay piezas solicitadas a bodega en este momento.'}</p>`);
  // Después de tocar un botón cambian solo las tarjetas `L`, el encabezado de su bodega y lo de arriba: la ventana no se vuelve a cargar ni se mueve
  const nodo = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
  const cambia = (L, acc) => {
    if (!d.open || $('svl') !== caja) return;
    const y = caja.scrollTop;
    L.forEach(f => { const c = [...caja.querySelectorAll('.svc')].find(x => x.dataset.c === f.l.id + '|' + f.i), foco = c && c.contains(document.activeElement);
      if (acc === 'ent' || acc === 'neg') { const n = filas.indexOf(f); if (n >= 0) filas.splice(n, 1); if (c) c.remove(); return; }
      f.est = acc === 'sol' ? 'sol' : ''; if (!c) return;
      const nv = nodo(tarj(f)); c.replaceWith(nv); if (foco) nv.querySelector('.svli button').focus({ preventScroll: true }); });
    bods = porBodega(filas); arriba();
    caja.querySelectorAll('.svgp').forEach(g => { const n = bods.findIndex(x => x[0] === g.dataset.b); if (n < 0) g.remove(); else g.querySelector('h3').replaceWith(nodo(cabeza(bods[n], n))); });
    if (!filas.length) caja.innerHTML = `<p class="nota">${una ? (acc === 'ent' ? 'Ya se resolvió: quedó como surtida.' : 'Ya se resolvió: quedó como negada.') : cer ? 'Ya no hay piezas solicitadas en folios cerrados.' : 'No hay piezas solicitadas a bodega en este momento.'}</p>`;
    caja.scrollTop = y;
  };
  // Compartir marca como solicitadas las que seguían pendientes; si se cancela el menú, no marca nada. Se quedan así hasta marcar Entregado o Negado.
  const marcaVarias = async (L, acc) => { const ok = [], cola = [...L]; let mal = '';
    await Promise.all([1, 2, 3, 4].map(async () => { for (let f; (f = cola.shift());) try { await api.resolverSolicitud(f.l.id, f.i, acc); SOLH.set(f.l.id + '|' + f.i, { a: acc, t: Date.now() }); avisoGestionado(f.l.id, f.i, acc); ok.push(f); } catch (err) { mal = err.message; } }));
    if (mal) toast(`No se pudo cambiar ${nf(L.length - ok.length)} de ${nf(L.length)}: ${mal}`); return ok; };
  const manda1 = async (L, bt) => { bt.disabled = true;
    try { const r = await compartirSolicitudes(L.map(f => ({ id: f.id, talla: String(f.talla || ''), q: f.q, prod: f.prod, b: f.b })), forma());
      if (r === 'copiada') toast('Imagen copiada: pégala en el chat de WhatsApp.'); else if (r === 'descargada') toast(porBodega(L).length > 1 || L.length > 9 ? 'Imágenes descargadas: adjúntalas en el chat de WhatsApp.' : 'Imagen descargada: adjúntala en el chat de WhatsApp.');
      const ya = r ? await marcaVarias(L.filter(f => f.est !== 'sol'), 'sol') : [];
      if (ya.length) { hecho = ya; cambia(ya, 'sol'); } }
    catch (err) { toast('No se pudo compartir: ' + err.message); }
    bt.disabled = false; };
  $('svall').onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'svta') return manda1(manda(filas), b);
    if (b.dataset.svf) { localStorage.setItem('tc:solforma', b.dataset.svf); $('svall').querySelectorAll('[data-svf]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (b.id !== 'svun') return; b.disabled = true; const ya = await marcaVarias(hecho, 'pen'); hecho = hecho.filter(f => !ya.includes(f)); cambia(ya, 'pen'); };
  $('svl').onclick = async e => {
    const cb = e.target.closest('[data-svb]'); if (cb) return manda1(manda(bods[+cb.dataset.svb][1]), cb);
    const cp = e.target.closest('[data-svp]'); if (cp) { const f = filas.find(x => x.l.id + '|' + x.i === cp.dataset.svp); if (f) manda1([f], cp); return; }
    const s = e.target.closest('[data-svs]'), mo = e.target.closest('[data-svm]'); if (!s && !mo) return;
    const b = s || mo, [lid, i] = b.dataset.k.split('|');
    if (s && s.dataset.svs === 'neg') { const p = s.closest('.svc').querySelector('.svmo'); p.hidden = !p.hidden; return; }
    const acc = s ? s.dataset.svs : 'neg'; b.disabled = true;
    try { await api.resolverSolicitud(lid, i, acc, mo ? mo.dataset.svm : ''); SOLH.set(lid + '|' + i, { a: acc, t: Date.now() }); avisoGestionado(lid, i, acc); toast(acc === 'sol' ? 'Marcada como solicitada.' : acc === 'pen' ? 'Regresó a pendiente.' : acc === 'ent' ? 'Entregado: ya cuenta como surtido.' : 'Negado.'); hecho = null; const f = filas.find(x => x.l.id + '|' + x.i === b.dataset.k); if (f) cambia([f], acc); } catch (err) { toast(err.message); b.disabled = false; }
  };
}
function confirmaReg(l) {
  const w = palL(l), nom = (l.asignadoNombre || 'la persona').split(' ')[0], d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>Regresar ${w} ${esc(titulo(l))}</h2><p class="sub">Procesada por ${esc(l.asignadoNombre || '—')}</p></div><div class="db"><p class="nota">Vuelve al celular de ${esc(nom)} para que la corrija. Lo que ya marcó se conserva.</p><div class="sep"></div><button class="btn pri" type="button" id="reg-si" style="width:100%">Sí, regresar ${w}</button><button class="btn sec" type="button" id="reg-no" style="width:100%;margin-top:8px">Volver</button></div>`;
  d.showModal(); $('reg-no').onclick = () => d.close();
  $('reg-si').onclick = async () => { $('reg-si').disabled = true; d.close(); try { await api.regresarActiva(l.id); MSEL.clear(); toast(`${w === 'folio' ? 'Folio regresado' : 'Lista regresada'}.`); if (vista === 'tablero') dTablero(); } catch (e) { toast(e.message); } };
}
// Recolección Boutique: todo por pieza. Negadas = No encontrado; Solicitado = pedido a bodega
const tmin = l => { const a = ms(l.t0) || ms(l.creada), b = ms(l.ult); return a && b && b > a ? Math.round((b - a) / 6e4) : 0; };
const durC = x => x < 6e4 ? '< 1 min' : dur(x);
const durMin = m => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
function kpisB(L, viv, con, k = 'bou') {
  const R = l => l.res || {}, sum = f => L.reduce((a, l) => a + (f(l) || 0), 0), tot = sum(l => R(l).tot), pend = sum(faltan), ok = sum(l => R(l).U);
  const H = L.filter(l => ms(l.ult) && hoyR(l.ult)), d0 = new Date().setHours(0, 0, 0, 0);
  const P = (PROD || []).filter(x => +x[k] > 0), okP = P.reduce((a, x) => a + (+x[k] || 0), 0), okH = okP || H.reduce((a, l) => a + trabajadas(R(l), true), 0), surH = H.reduce((a, l) => a + (R(l).U || 0), 0);
  const neg = H.reduce((a, l) => a + (R(l).N || 0), 0), sol = sum(l => R(l).B);
  const t0 = Math.min(...H.map(l => Math.max(d0, ms(l.t0) || ms(l.creada) || d0))), t1 = Math.max(...H.map(l => ms(l.ult)));
  const hrs = isFinite(t0) && t1 > t0 ? (t1 - t0) / 36e5 : 0, ritmo = hrs >= 1 / 6 ? Math.round(okH / hrs) : 0;
  const T = H.map(tmin).filter(x => x > 0), tp = T.length ? Math.round(T.reduce((a, x) => a + x, 0) / T.length) : 0;
  const kp = (t, v, s, cl = '', at = '') => `<div class="kpi ${cl}"${at}><small>${t}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
  $('kpis').onclick = e => { if (e.target.closest('[data-vsol]')) verSolicitadas(); };
  $('kpis').innerHTML = kp('Por surtir', `${nf(pend)} pz`, `${nf(L.length)} ${pl(L.length, 'folio activo', 'folios activos')} · ${nf(tot)} solicitadas${tot ? `<br>${Math.round((tot - pend) / tot * 100)}% de avance · ${(ok / tot * 100).toFixed(2)}% surtido` : ''}`)
    + kp('Procesado hoy', `${nf(okH)} pz`, okP ? `${nf(P.length)} ${pl(P.length, 'colaborador', 'colaboradores')}` : `${nf(viv)} procesando ahora`, 'ok')
    + kp('Solicitado a bodega', `${nf(sol)} pz`, sol ? 'esperando entrega · toca para ver cuál' : 'Nada por entregar', sol ? 'am' : '', sol ? ' data-vsol role="button" tabindex="0" style="cursor:pointer"' : '')
    + kp('Negadas hoy', `${nf(neg)} pz`, neg ? `Negado${surH + neg ? ' · ' + Math.round(neg / (surH + neg) * 100) + '%' : ''}` : 'Negado', neg ? 'mal' : '')
    + kp('Ritmo de hoy', ritmo ? `${nf(ritmo)} pz/h` : '—', ritmo ? 'promedio del equipo' : 'Se calcula con 10 min de trabajo')
    + kp('Tiempo por folio', tp ? durMin(tp) : '—', tp ? 'promedio de hoy' : 'Sin folios con avance');
}
function monitorB(R, ped) {
  [...MSEL].forEach(k => { if (!R.some(l => l.id === k)) MSEL.delete(k); });
  const T = R.map(cifras).reduce((a, c) => { ['ped', 'neg', 'real', 'sur', 'sin'].forEach(k => { a[k] += c[k]; }); return a; }, { ped: 0, neg: 0, real: 0, sur: 0, sin: 0 });
  const tt = (t, v) => `<div><small>${t}</small><b>${v}</b></div>`;
  const tot = `<div class="mtot" role="group" aria-label="Totales">${tt('Folios', nf(R.length))}${tt(ped ? 'Solicitados' : 'Total pedido', nf(T.ped))}${tt(ped ? 'Negadas' : 'Sin existencia', nf(T.neg))}${ped ? '' : tt('Total real', nf(T.real))}${tt('Surtido', `${nf(T.sur)} · ${pctPed(T.sur, T.ped)}%`)}${tt(ped ? 'Pendientes' : 'Sin surtir', `${nf(T.sin)} · ${pctPed(T.sin, T.ped)}%`)}</div>`;
  const H = [ped ? 'Lista' : 'Folio', 'Recolector', 'Avance', ped ? 'Solicit.' : 'Pedido', 'Surtido', ped ? 'Negadas' : 'Sin exist.', ped ? 'Pend.' : 'Sin surtir', 'Tiempo', 'Por hora'];
  const fila = l => {
    const r = l.res || {}, c = cifras(l), u = ms(l.ult) || 0, nom = (USU || []).find(x => x.uid === l.asignado)?.nombre || l.asignadoNombre || 'Sin asignar', pu = (USU || []).find(x => x.uid === l.asignado) || { nombre: nom };
    const et = etMon(l), ce = l.estado !== 'activa', on = !ce && !!u && Date.now() - u < 10 * 60000, para = sinMov(l), sel = MSEL.has(l.id), rt = ritmoL(l);
    const sub = r.B > 0 ? `<em class="pa">${nf(r.B)} en bodega</em>` : '';
    const F = folioMon(l), fol = F.length > 3 ? `${F.slice(0, 3).join(', ')} +${F.length - 3}` : F.join(', '), t = ms(l.creada), d = t ? new Date(t) : null, fe = d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : '—', ho = d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '', cat = l.cat || '—';
    // El estatus va debajo del nombre: lo que pide atención primero (sin avance), y aparte lo que espera a bodega
    const es = et ? `<i class="mon-${et.c}">${et.t}</i>` : para ? `<em class="pa">Sin avance ${dur(Date.now() - u)}</em>` : on ? '<em class="on">Procesando</em>' : `<em class="pa">${comoQuedo(c) || (u ? 'Por surtir' : 'Sin empezar')}</em>`, chico = (a, b) => `${a}<small>${b}</small>`;
    const D = [chico(`<b>${esc(fol)}</b>`, `${ped ? '' : esc(l.tienda || '—') + '<br>'}${fe} ${ho}`), `<span class="mre">${avatar(pu, 30)}<span><b>${esc(nomCorto(nom))}</b><span class="mes">${es}</span></span></span>`,
      `${barB(c)}${sub}`, chico(`<b>${nf(c.ped)}</b>`, ped ? '' : esc(cat)),
      chico(`<b class="su">${nf(c.sur)}</b>`, c.p + '%'), chico(`<b>${nf(c.neg)}</b>`, pctPed(c.neg, c.ped) + '%'), chico(`<b class="${c.sin ? 'si' : ''}">${nf(c.sin)}</b>`, c.ps + '%'), rt.act || rt.gen ? chico(`<b>${durC(rt.act || rt.gen)}</b>`, rt.act && durC(rt.act) !== durC(rt.gen) ? `de ${durC(rt.gen)}` : 'en total') : '—', rt.proc ? chico(`<b>${nf(rt.proc)}</b> proc.`, `${nf(rt.sur)} surtidas`) : '—'];
    return `<div class="monr${para ? ' para' : ''}${et && et.c === 'rv' ? ' rev' : ''}${sel ? ' sel' : ''}" role="row"><a class="cov" href="${linkLista(l.id)}" aria-label="Abrir ${esc(titulo(l))} de ${esc(nom)}"></a><button type="button" class="mxrad${sel ? ' on' : ''}" data-sel="${esc(l.id)}" aria-label="Elegir ${esc(titulo(l))}" aria-pressed="${sel}"></button>${D.map((x, k) => `<span class="d${k === 0 ? ' fo' : ''}">${x}</span>`).join('')}${tarjMon({ pu, nom, fol, fe, ho, es, sub, c, ped, tienda: l.tienda, cat, rt })}</div>`; };
  return `<div class="mxw"><div class="monw">${fyr()}${tot}<div class="monx"><div class="mon monn${ped ? ' mped' : ''}" role="table" aria-label="Monitor ${ped ? 'Pedidos' : 'Boutique'}"><div class="monh" role="row">${hdSel(R.map(l => l.id))}${H.map(x => `<span>${x}</span>`).join('')}</div>${barSel(R.map(l => l.id))}${R.map(fila).join('')}</div></div></div>${accMon()}</div>`;
}
// Tarjeta compacta del celular: barra con lo surtido (verde), lo que falta (rosa) y lo negado (gris al final), y abajo los demás datos
// Barra de avance: verde lo surtido, gris lo negado y rosa lo que falta
const barB = c => `<div class="tb" role="img" aria-label="Surtido ${c.p}%, falta ${c.ps}%"><i style="width:${c.p}%"></i><i class="ng" style="width:${pctPed(c.neg, c.ped)}%"></i></div>`;
function tarjMon(x) {
  const { c, ped } = x;
  const L = [ped ? 'Solicit.' : 'Pedido', ped ? 'Negadas' : 'Sin exist.', ped ? 'Pend.' : 'Sin surtir'];
  const cab = `<div class="tc1">${avatar(x.pu, 28)}<b>${esc(nomCorto(x.nom))}</b><span class="tce">${x.sub}${x.es}</span></div><div class="tc2"><b>${esc(x.fol)}</b>${!ped && x.tienda ? `<b>${esc(x.tienda)}</b>` : ''}<span>${x.fe} ${x.ho}</span>${ped ? '' : `<span>${esc(x.cat)}</span>`}</div>`;
  const cu = `${barB(c)}<div class="tc4"><span class="su">Surtido <b>${nf(c.sur)}</b> · ${c.p}%</span><span class="si">${L[2]} <b>${nf(c.sin)}</b> · ${c.ps}%</span></div><div class="tc5"><span>${L[0]} <b>${nf(c.ped)}</b></span><span>${L[1]} <b>${nf(c.neg)}</b></span><span>Real <b>${nf(c.real)}</b></span></div>${x.rt.proc ? `<div class="tc5 tc6"><span>${x.rt.act ? 'Activo' : 'Tiempo'} <b>${durC(x.rt.act || x.rt.gen)}</b></span><span>Por hora <b>${nf(x.rt.proc)}</b> proc.</span><span><b>${nf(x.rt.sur)}</b> surt.</span></div>` : ''}`;
  return `<div class="tarj">${cab}${cu}</div>`;
}
// Monitor de Gestión (como el monitor de listas del sistema): un renglón por lista o sesión con su avance, y totales al final
function monitor(R) {
  const hr = t => new Date(ms(t)).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  R.sort((a, b) => b.para - a.para || (a.para ? a.u - b.u : 0) || (a.g || 0) - (b.g || 0) || b.on - a.on || b.u - a.u || a.nombre.localeCompare(b.nombre));   // primero quien lleva rato sin avanzar
  const tot = R.reduce((a, r) => a + r.tot, 0), pend = R.reduce((a, r) => a + r.pend, 0), hechas = tot - pend;
  const RO = !!R[0] && R[0].attr === 'data-rses', SEL = !!R[0] && (R[0].attr === 'data-det' || RO); if (SEL) [...MSEL].forEach(k => { if (!R.some(r => r.id === k)) MSEL.delete(k); });
  const cuando = r => `${hoyR(r.alta) ? 'Hoy' : esc(new Date(ms(r.alta)).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }))} · ${hr(r.alta)}`;
  const tb = `<div class="mon${SEL ? ' msel' : ''}${RO ? ' mropa' : ''}" role="table" aria-label="Monitor"><div class="monh" role="row">${SEL ? hdSel(R.map(r => r.id)) : ''}<span>Colaborador</span>${RO ? '' : '<span>Lista</span>'}<span>Avance</span>${RO ? '<span class="n">Escaneadas</span>' : ''}<span class="n">Procesadas</span><span class="n">Faltan</span><span class="n">General</span><span class="n">Activo</span><span class="n">Ritmo</span></div>${SEL ? barSel(R.map(r => r.id)) : ''}
    ${R.map(r => { const pc = r.tot ? Math.round((r.tot - r.pend) / r.tot * 100) : 0, pu = (USU || []).find(u => u.uid === r.uid) || { nombre: r.nombre };
      return `<div class="monr${r.para ? ' para' : ''}${SEL && MSEL.has(r.id) ? ' sel' : ''}" role="row">${SEL ? `${RO ? `<button type="button" class="cov" data-rses="${esc(r.id)}" aria-label="Ver ${esc(r.lista)} de ${esc(r.nombre)}"></button>` : `<a class="cov" href="${linkLista(r.id)}" aria-label="Abrir ${esc(r.lista)} de ${esc(r.nombre)}"></a>`}<button type="button" class="mxrad${MSEL.has(r.id) ? ' on' : ''}" data-sel="${esc(r.id)}" aria-label="Elegir ${esc(r.lista)}" aria-pressed="${MSEL.has(r.id)}"></button>` : `<button type="button" class="cov" ${r.attr}="${esc(r.id)}" aria-label="Ver ${esc(r.lista)} de ${esc(r.nombre)}"></button>`}
        <span class="mc">${avatar(pu, 30)}<b>${esc(nomCorto(r.nombre))}</b>${r.et ? `<i class="mon-${r.et.c}">${r.et.t}</i>` : r.on ? '<i class="mon-on">Procesando</i>' : r.para ? `<i class="mon-pa">Sin avance ${dur(Date.now() - r.u)}</i>` : ''}${RO ? `<small>${cuando(r)}</small>` : ''}</span>
        ${RO ? '' : `<span class="ml"><b>${esc(r.lista)}</b><small>${cuando(r)}</small></span>`}
        <span class="ma"><span class="mbar"><i style="width:${pc}%"></i></span><b>${pc}%</b></span>
        ${RO ? `<span class="n mf mk"><small>Escaneadas</small><b>${nf(r.tot)}</b></span>` : ''}<span class="n mf mh"><small>Procesadas</small><b>${nf(r.tot - r.pend)}</b></span>${RO ? `<span class="n mf mfa"><small>Faltan</small><b class="${r.pend ? 'si' : ''}">${nf(r.pend)}</b></span>` : `<span class="n mf"><b>${nf(r.pend)}</b><small>de ${nf(r.tot)}</small></span>`}<span class="n mf mg"><small>General</small><b>${r.gen ? durC(r.gen) : '—'}</b></span><span class="n mf ma2"><small>Activo</small><b>${r.actv ? durC(r.actv) : '—'}</b></span><span class="n mf mr"><small>Ritmo</small><b>${(() => { const bs = r.actv >= 6e5 ? r.actv : r.gen >= 6e5 ? r.gen : 0, h = r.tot - r.pend; return bs && h ? `${nf(Math.round(h / (bs / 36e5)))} pz/h` : '—'; })()}</b></span></div>`; }).join('')}
    <div class="mont mfin" role="row"><span>${nf(R.length)} ${pl(R.length, R[0] && R[0].attr === 'data-rses' ? 'devolución' : 'lista', R[0] && R[0].attr === 'data-rses' ? 'devoluciones' : 'listas')}</span><span>${RO ? 'Escaneadas' : 'Piezas'} <b>${nf(tot)}</b></span><span>Procesadas <b>${nf(hechas)}</b></span><span>Faltan <b>${nf(pend)}</b></span><span>Avance <b>${tot ? Math.round(hechas / tot * 100) : 0}%</b></span></div>${SEL && !RO ? mxTot(R.length, tot, pend) : ''}</div>`;
  return SEL ? `<div class="mxw">${tb}${RO ? accRopa() : accMon()}</div>` : tb;
}
// Ropa en Gestión: mismos indicadores que calzado, con las sesiones de escaneo de cada colaborador
// Detalle de una sesión de ropa para el jefe: tiempos, ritmo, bitácora, deshacer y manejo de la sesión.
async function hojaRopa(id) {
  const s = (RSES || []).find(x => x.id === id) || (HR || []).find(x => x.id === id); if (!s) return;
  const pu = (USU || []).find(u => u.uid === s.de) || { nombre: s.deNombre || '?' }, fin = ropaFin(s), p = s.n - (s.ok || 0), pc = s.n ? Math.round((s.ok || 0) / s.n * 100) : 0;
  const hr = t => new Date(ms(t)).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  let E = []; try { E = await api.ropaEscDe(id); } catch (e) {}
  const oks = E.filter(x => x.ok).map(x => ms(x.ok)).filter(Boolean).sort((a, b) => a - b), mins = oks.length > 1 ? (oks[oks.length - 1] - oks[0]) / 6e4 : 0, rit = mins >= 10 ? Math.round(oks.length / (mins / 60)) : 0;
  const kv = (a, b) => `<div class="bitr"><small>${a}</small><b>${b}</b></div>`;
  hojaApp(`<div class="dh"><h2>${esc(pu.nombre)}</h2><p class="sub">Sesión de ropa · ${fin ? 'Terminada' : 'En curso'}</p></div><div class="db">
    ${kv('Avance', `${pc}% · ${nf(s.ok || 0)} de ${nf(s.n)} pz`)}${kv('Por procesar', `${nf(p)} ${pl(p, 'pieza', 'piezas')}`)}${kv('Inicio', hr(s.creada))}${kv('Último movimiento', s.act ? `${hr(s.act)} (${hace(ms(s.act))})` : '—')}${kv('Ritmo de acomodo', rit ? `${nf(rit)} pz/h` : 'Se calcula con 10 min de trabajo')}
    <div class="sep"></div><div class="botones" style="display:grid;gap:8px">
      <button class="btn" id="hr-ab">Abrir sesión</button><button class="btn sec" id="hr-bit">Bitácora</button>
      <button class="btn sec" id="hr-ter">${fin && s.estado === 'terminada' ? 'Reabrir sesión' : 'Terminar sesión'}</button>
      <button class="btn sec" id="hr-und" ${oks.length ? '' : 'disabled'}>Deshacer última acomodada</button><button class="btn sec" id="hr-esc" ${E.length ? '' : 'disabled'}>Quitar última escaneada</button>
      <button class="btn sec" id="hr-del" style="color:var(--mal,#c0392b)">Eliminar sesión</button></div></div>`, (h, cierra) => {
    const q = x => h.querySelector('#' + x), hecho = async (f, m) => { try { await f(); toast(m); cierra(); } catch (e) { toast(e.message); } };
    q('hr-ab').onclick = () => { cierra(); location.hash = 'ropa=' + id; };
    q('hr-bit').onclick = () => { cierra(); bitacoraRopa(s, pu, E); };
    // Es el conteo de otra persona: se confirma antes de cambiarlo
    const seg = (tit, txt, si, f, m) => async () => { cierra(); if (!(await confirmarApp(tit, txt, si))) return hojaRopa(id); try { await f(); toast(m); } catch (e) { toast(e.message); } };
    q('hr-ter').onclick = s.estado !== 'terminada' ? seg('¿Terminar la sesión?', `La sesión de ropa de ${pu.nombre} se cierra${p ? ` con ${nf(p)} ${pl(p, 'pieza', 'piezas')} por procesar` : ''}. Después se puede reabrir.`, 'Terminar sesión', () => api.ropaTerminar(id, true), 'Sesión terminada') : () => hecho(() => api.ropaTerminar(id, s.estado !== 'terminada'), s.estado === 'terminada' ? 'Sesión reabierta' : 'Sesión terminada');
    { const u = E.filter(x => x.ok).sort((a, b) => ms(b.ok) - ms(a.ok))[0], v = E[E.length - 1], q0 = x => `${x.id || x.c}${x.ta ? ', talla ' + x.ta : ''}`;
      if (u) q('hr-und').onclick = seg('¿Deshacer la última acomodada?', `${q0(u)} regresa a «por procesar» y se le resta una pieza a ${pu.nombre}.`, 'Deshacer', () => api.ropaAcomodar(id, [u.eid], false), 'Se deshizo la última acomodada');
      if (v) q('hr-esc').onclick = seg('¿Quitar la última escaneada?', `${q0(v)} se quita de la sesión de ${pu.nombre}. No se puede recuperar: habría que escanearla otra vez.`, 'Quitar', () => api.ropaDeshacer(id, v.eid, !!v.ok), 'Se quitó la última escaneada'); }
    let c = 0; q('hr-del').onclick = e => { if (!c++) { e.target.textContent = 'Toca otra vez: se borra para siempre'; return; } hecho(() => api.ropaBorrarSesion(id), 'Sesión eliminada'); };
  });
}
function bitacoraRopa(s, pu, E) {
  const d = $('dlg'), dia = t => new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const ev = []; E.forEach(x => { const nom = (USU || []).find(u => u.uid === x.por)?.nombre || pu.nombre; if (ms(x.t)) ev.push({ t: ms(x.t), pn: nom, a: `Escaneó ${x.id || x.c}${x.ta ? ' · talla ' + x.ta : ''}` }); (x.h || []).forEach(h => ev.push({ t: +h.t || 0, pn: h.pn, a: `${h.a === 'Ubicado' ? 'Acomodó' : 'Deshizo'} ${x.id || x.c}` })); });
  ev.sort((a, b) => b.t - a.t);
  d.innerHTML = `<div class="dh"><h2>${fig('historial')} Bitácora</h2><p class="sub">Ropa de ${esc(pu.nombre)} · lo más nuevo primero</p></div><div class="db"><div class="bitl">${ev.length ? ev.slice(0, 300).map(x => `<div class="bitr"><small>${dia(x.t)}</small><b>${esc(x.pn || '—')}</b><span>${esc(x.a)}</span></div>`).join('') : '<p class="nota">Sin movimientos.</p>'}</div><div class="sep"></div><button class="btn sec" id="bitx">Cerrar</button></div>`;
  if (!d.open) d.showModal(); $('bitx').onclick = () => d.close();
}
async function bitacoraRopaMulti(SR) {
  const d = $('dlg'), dia = t => new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  d.innerHTML = `<div class="dh"><h2>${fig('historial')} Bitácora</h2><p class="sub">Ropa · ${SR.length} devoluciones · lo más nuevo primero</p></div><div class="db"><div id="bitl" class="bitl">${SKEL(2)}</div><div class="sep"></div><button class="btn" type="button" id="bitx" style="width:100%">Cerrar</button></div>`;
  if (!d.open) d.showModal(); $('bitx').onclick = () => d.close();
  try {
    const ev = [];
    await Promise.all(SR.map(async s => { const pu = (USU || []).find(u => u.uid === s.de) || { nombre: s.deNombre || '?' }, E = (await api.ropaEscDe(s.id)) || [], dueño = nomCorto(pu.nombre || '');
      E.forEach(x => { const nom = (USU || []).find(u => u.uid === x.por)?.nombre || pu.nombre; if (ms(x.t)) ev.push({ t: ms(x.t), pn: nom + ' · ' + dueño, a: `Escaneó ${x.id || x.c}${x.ta ? ' · talla ' + x.ta : ''}` }); (x.h || []).forEach(h => ev.push({ t: +h.t || 0, pn: (h.pn || '—') + ' · ' + dueño, a: `${h.a === 'Ubicado' ? 'Acomodó' : 'Deshizo'} ${x.id || x.c}` })); }); }));
    ev.sort((a, b) => b.t - a.t);
    $('bitl').innerHTML = ev.length ? ev.slice(0, 300).map(x => `<div class="bitr"><small>${dia(x.t)}</small><b>${esc(x.pn || '—')}</b><span>${esc(x.a)}</span></div>`).join('') : '<p class="nota">Sin movimientos.</p>';
  } catch (e) { $('bitl').innerHTML = `<p class="nota">${esc(e.message)}</p>`; }
}
// ---- Monitor de ropa: mismas acciones que Calzado (Reasignar, Cerrar, Cancelar, Bitácora y Reabrir) sobre las sesiones elegidas ----
let RVIEJAS = [], RVIEJAS_D = Infinity;
async function cargaViejasR() { const d = MF.d0 ? new Date(MF.d0 + 'T00:00:00').getTime() : 0; if (!d || d >= RVIEJAS_D || !api.ropaDesde) return; RVIEJAS_D = d; try { RVIEJAS = (await api.ropaDesde(d)) || []; } catch (e) { RVIEJAS = []; } if (vista === 'tablero') dTablero(); }
const ropaEst = s => s.cancelada ? 'can' : ropaFin(s) ? 'cer' : 'act';
const selR = () => [...MSEL].map(id => (RSES || []).find(x => x.id === id) || RVIEJAS.find(x => x.id === id)).filter(Boolean);
function accRopa() {
  const SR = selR(), n = SR.length, s = n === 1 ? SR[0] : null, d = n ? '' : ' disabled', ok = SR.filter(x => ropaEst(x) === 'act'), rv = n > 0 && SR.every(x => ropaEst(x) !== 'act'), cerr = !!s && ropaEst(s) !== 'act';
  const off = a => a === 'reab' ? !rv : n > 1 ? (a !== 'bit' && !ok.length) : (cerr && a !== 'bit');
  const B = (a, c, t) => `<button type="button" class="mxb ${c}" data-ac="${a}"${d || off(a) ? ' disabled' : ''}>${t}</button>`;
  const RE = rv ? B('reab', 're', 'Reabrir') : B('reas', 're', 'Reasignar');
  const q = `${RE}${B('cerrar', 'ce', n > 1 ? `Cerrar ${n} devoluciones` : 'Cerrar devolución')}${B('cancel', 'ca', n > 1 ? `Cancelar ${n} devoluciones` : 'Cancelar devolución')}${B('bit', '', 'Bitácora')}`;
  const pista = 'Toca los círculos para elegir una, varias o todas las devoluciones', tit = n > 1 ? `${n} devoluciones elegidas` : s ? esc(nomCorto(s.deNombre || '')) + ' · Ropa' : pista;
  return `<aside class="mxp">${mxFil()}<h4>Opciones</h4><div class="q">${tit}</div>${q}<button type="button" class="mxb" data-mxx="exp">Exportar</button><button type="button" class="mxb" data-mxx="imp">Imprimir</button><button type="button" class="mxb" data-mxx="lim">Limpiar</button></aside>`
    + `<div class="mxfix${n ? '' : ' sin'}"><p class="mxh">${tit}</p>${RE}${B('cerrar', 'ce', 'Cerrar')}${B('cancel', 'ca', 'Cancelar')}${B('bit', '', 'Bitácora')}</div>`;
}
function accionRopa(a) {
  const SR = selR(); if (!SR.length) return;
  if (a === 'bit' && SR.length > 1) { bitacoraRopaMulti(SR); return; }
  if (a === 'bit') { const s = SR[0], pu = (USU || []).find(u => u.uid === s.de) || { nombre: s.deNombre || '?' }; api.ropaEscDe(s.id).then(E => bitacoraRopa(s, pu, E)).catch(e => toast(e.message)); return; }
  if (a === 'reas') { reasignarRopa(SR.filter(x => ropaEst(x) === 'act')); return; }
  confirmaRopa(SR, a);
}
function reasignarRopa(S) {
  S = [].concat(S); if (!S.length) return;
  const per = (USU || []).filter(u => u.activo && (S.length > 1 || u.uid !== S[0].de)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (!per.length) { toast('No hay otros colaboradores activos.'); return; }
  const sel = document.createElement('select'); sel.setAttribute('aria-label', S.length > 1 ? `Reasignar ${S.length} devoluciones de ropa` : 'Reasignar devolución de ropa'); sel.innerHTML = per.map(u => `<option value="${esc(u.uid)}"${cargaOpt(u)}>${esc(u.nombre)}</option>`).join(''); sel.selectedIndex = -1;
  sel.onchange = async () => { const u = per.find(x => x.uid === sel.value); if (!u) return; let hechos = 0, mal = 0;
    for (const s of S) { if (s.de === u.uid) continue; try { await api.ropaReasignar(s.id, { uid: u.uid, nombre: u.nombre }); hechos++; } catch (e) { mal++; } }
    MSEL.clear(); toast(hechos ? `${hechos === 1 ? 'Devolución pasada' : hechos + ' devoluciones pasadas'} a ${u.nombre}${mal ? ` · ${mal} con error` : ''}.` : (mal ? 'No se pudo reasignar.' : `Ya eran de ${u.nombre}.`)); if (vista === 'tablero') dTablero(); };
  abrirSelector(sel, [...document.querySelectorAll('[data-ac="reas"]')].find(b => b.offsetParent));
}
function confirmaRopa(SR, a) {
  const cer = a === 'cerrar', reab = a === 'reab', E = SR.filter(x => reab ? ropaEst(x) !== 'act' : ropaEst(x) === 'act'), n = E.length; if (!n) return;
  const d = $('dlg'), pw = n === 1 ? 'devolución' : 'devoluciones', verbo = cer ? 'Cerrar' : reab ? 'Reabrir' : 'Cancelar', pend = E.reduce((t, x) => t + (x.n - (x.ok || 0)), 0), saltan = SR.length - n;
  const txt = cer ? `${pend > 0 ? `Todavía faltan ${nf(pend)} ${pl(pend, 'pieza', 'piezas')} por procesar. ` : ''}Se marcan como terminadas. Lo que ya acomodaron se guarda.`
    : reab ? 'Vuelven a estar en curso y aparecen en Activas.' : 'Se cancelan y salen de Activas. Quedan en Canceladas por si las necesitas.';
  d.innerHTML = `<div class="dh"><h2>${verbo} ${n} ${pw}</h2><p class="sub">${esc(E.map(x => nomCorto(x.deNombre || '')).join(' · '))}</p></div><div class="db"><p class="nota">${txt}${saltan ? ` ${saltan} ${pl(saltan, 'ya no aplica y no se toca', 'ya no aplican y no se tocan')}.` : ''}</p>
    <div class="sep"></div><button class="btn ${cer || reab ? 'pri' : 'dan pri'}" type="button" id="acc-si" style="width:100%">Sí, ${verbo.toLowerCase()} ${n} ${pw}</button><button class="btn sec" type="button" id="acc-no" style="width:100%;margin-top:8px">Volver</button></div>`;
  d.showModal(); $('acc-no').onclick = () => d.close();
  $('acc-si').onclick = async () => { $('acc-si').disabled = true; d.close(); let hechos = 0, mal = 0;
    for (const x of E) { try { if (cer) await api.ropaTerminar(x.id, true); else if (reab) await api.ropaTerminar(x.id, false); else await api.ropaCancelar(x.id); hechos++; } catch (e) { mal++; } }
    MSEL.clear(); toast(`${nf(hechos)} ${pl(hechos, 'devolución', 'devoluciones')} ${cer ? pl(hechos, 'cerrada', 'cerradas') : reab ? pl(hechos, 'reabierta', 'reabiertas') : pl(hechos, 'cancelada', 'canceladas')}${mal ? ` · ${mal} con error` : ''}.`); if (vista === 'tablero') dTablero(); };
}
function dRopaG() {
  $('gpie').innerHTML = '<a href="#ropa">Ver todas las sesiones de ropa y ubicaciones ›</a>';
  if (!RSES) { $('tlink').innerHTML = ''; $('kpis').innerHTML = ''; $('grupos').innerHTML = SKEL(); return; }
  const S = ropaG(), now = Date.now();
  // Mismos indicadores que calzado
  const n = S.reduce((a, s) => a + s.n, 0);
  const pend = S.reduce((a, s) => a + s.n - (s.ok || 0), 0), ok = n - pend;
  const viv = s => s.estado === 'activa' && now - ms(s.act) < 10 * 60000;
  const per = new Set(S.map(s => s.de)), vivos = new Set(S.filter(viv).map(s => s.de));
  const nA = S.length, emp = S.filter(s => s.ok > 0).length;
  { const H = S.filter(s => ms(s.act) && hoyR(s.act)), d0 = new Date().setHours(0, 0, 0, 0);
    const okH = S.filter(s => hoyR(s.creada)).reduce((a, s) => a + (s.ok || 0), 0);
    const t0 = Math.min(...H.map(s => Math.max(d0, ms(s.creada)))), t1 = Math.max(...H.map(s => ms(s.act)));
    const V = S.filter(s => s.n - (s.ok || 0) > 0).map(s => ({ n: s.deNombre, p: s.n - (s.ok || 0), c: s.creada })).sort((a, b) => ms(a.c) - ms(b.c));
    kpisG('ropa', n, pend, t0, t1, V[0], okH, { act: nA, u: pl(nA, 'devolución en curso', 'devoluciones en curso'), viv: vivos.size, con: per.size }); }
  const SA = S.filter(ropaStall);
  $('tlink').innerHTML = SA.length ? `<div class="avt am"><b>${SA.length}</b> ${pl(SA.length, 'sesión de ropa lleva', 'sesiones de ropa llevan')} más de ${minSinAvance()} min sin avance: ${esc(SA.map(s => `${String(s.deNombre || '').split(' ')[0]} (${s.n - (s.ok || 0)} pz)`).join(', '))}</div>` : '';
  const P = new Map(); S.forEach(s => { const x = P.get(s.de) || { uid: s.de, n: s.deNombre || '—', tot: 0, pend: 0, u: 0, on: false }; x.tot += s.n; x.pend += s.n - (s.ok || 0); x.u = Math.max(x.u, ms(s.act) || 0); x.on = x.on || viv(s); P.set(s.de, x); });
  const hr = t => new Date(ms(t)).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  const carta = s => { const p = s.n - (s.ok || 0), pc = Math.round((s.ok || 0) / s.n * 100), para = ropaStall(s), pu = (USU || []).find(u => u.uid === s.de) || { nombre: s.deNombre || '?' };
    return `<article class="li lc2 lcard est-${!p ? 'ok' : para ? 'para' : s.ok ? 'curso' : 'sin'}${para ? ' stall' : ''}"><button type="button" class="cov" data-rses="${esc(s.id)}" aria-label="Abrir sesión de ${esc(pu.nombre)}"></button>
      ${para ? `<div class="stl">Sin avance desde hace ${dur(now - ms(s.act))}</div>` : ''}<div class="lt">${avatar(pu, 30)}<b>${hoyR(s.creada) ? 'Hoy' : esc(new Date(ms(s.creada)).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }))} · ${hr(s.creada)}${viv(s) ? ' <span class="tg rvv">En vivo</span>' : ''}</b><span class="pct">${pc}<small>%</small></span></div>
      ${barra({ tot: s.n, pend: p, U: s.ok || 0 })}<div class="ln2">${p ? `<span class="fal">Por procesar <b>${nf(p)}</b> ${pl(p, 'pieza', 'piezas')}</span>` : `<span class="ok">${ic('ok', 18)}</span><span class="ok">Todo procesado</span>`}<span class="fe">${nf(s.n)} pz</span></div></article>`; };
  // Pestañas, buscador y filtros como en Calzado: Activas, Cerradas, Canceladas y Todas
  if (MF.d0) cargaViejasR();
  const base = [...new Map([...(RSES || []), ...RVIEJAS].map(x => [x.id, x])).values()].filter(x => x.n > 0), porFin = (a, b) => ms(b.fin || b.act) - ms(a.fin || a.act);
  const LC = { act: S, cer: base.filter(x => ropaFin(x) && !x.cancelada).sort(porFin), can: base.filter(x => x.cancelada).sort(porFin) };
  const nn = { act: LC.act.length, cer: LC.cer.length, can: LC.can.length };
  let RR = MF.est === 'act' ? LC.act : MF.est === 'cer' ? LC.cer : MF.est === 'can' ? LC.can : [...LC.act, ...LC.cer, ...LC.can];
  const nomR = x => (USU || []).find(u => u.uid === x.de)?.nombre || x.deNombre || '?', q = buscable(MF.q), f0 = MF.d0 ? new Date(MF.d0 + 'T00:00:00').getTime() : 0, f1 = MF.d1 ? new Date(MF.d1 + 'T23:59:59').getTime() : 0;
  MN = nn; MUS = [...new Map(RR.map(x => [x.de || '', nomR(x)])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  if (MF.u) RR = RR.filter(x => (x.de || '') === MF.u);
  if (q) RR = RR.filter(x => ['ropa', nomR(x), x.deNombre].some(v => buscable(v).includes(q)));
  if (f0) RR = RR.filter(x => ms(x.creada) >= f0);
  if (f1) RR = RR.filter(x => ms(x.creada) <= f1);
  if (MF.fs) RR = RR.filter(x => ropaEst(x) === 'act' && (MF.fs === 'sin' ? !(x.ok > 0) : x.ok > 0));
  pintaFiltrosMon(nn, 'ropa');
  if (MF.est !== 'act') { $('kpis').innerHTML = ''; $('tlink').innerHTML = ''; }
  const etR = x => x.cancelada ? { t: 'Cancelada', c: 'ca' } : ropaEst(x) === 'cer' ? { t: 'Cerrada', c: 'ce' } : null;
  const fil = MF.q || MF.d0 || MF.d1 || MF.fs || MF.u; MONV = RR;
  pintaGr(RR.length ? monitor(RR.map(x => ({ uid: x.de, nombre: nomR(x), lista: 'Ropa', alta: x.creada, tot: x.n, pend: x.n - (x.ok || 0), u: ms(x.act) || 0, gen: ms(x.creada) ? Math.max(0, (x.estado === 'terminada' ? ms(x.fin) || ms(x.act) : Date.now()) - ms(x.creada)) : 0, actv: x.tact || 0,
      on: ropaEst(x) === 'act' && viv(x), para: ropaEst(x) === 'act' && ropaStall(x), et: etR(x), attr: 'data-rses', id: x.id, mas: false })))
    : `<div class="mxw"><div class="vacio"><b>${fil ? 'No encontré devoluciones con esos filtros.' : MF.est === 'cer' ? 'Todavía no hay devoluciones de ropa cerradas.' : MF.est === 'can' ? 'No hay devoluciones de ropa canceladas.' : 'No hay ropa escaneada hoy.'}</b>${!fil && MF.est === 'act' ? 'Cuando un colaborador escanee en Devolución de ropa, aparece aquí en vivo.' : ''}</div>${accRopa()}</div>`);
}
// Listas sin avance: ya empezaron, les faltan piezas y nadie marca desde hace más de X minutos.
const minSinAvance = () => { try { return parseInt(localStorage.getItem('tc:sinav') || '20', 10) || 20; } catch (e) { return 20; } };
const sinAvance = () => (LISTAS || []).filter(l => l.res && l.res.pend > 0 && ms(l.ult) && Date.now() - ms(l.ult) > minSinAvance() * 60000);
const yaAvisadas = new Set();
function avisarSinAvance() {
  sinAvance().forEach(l => {
    const k = l.id + ':' + ms(l.ult); if (yaAvisadas.has(k)) return; yaAvisadas.add(k);
    notificar(`Sin avance: ${titulo(l)}`, `${l.asignadoNombre || 'Nadie'} no marca nada desde hace ${dur(Date.now() - ms(l.ult))}.`, '#', 'sinav-' + l.id);
  });
}
// Aviso del sistema (si la persona lo permitió); se ve aunque la app esté en segundo plano.
async function notificar(t, cuerpo, hash, tag) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    const op = { body: cuerpo, icon: 'icono.svg', badge: 'badge.svg', tag: tag || t, data: { url: location.pathname + location.search + (hash || '') } };
    const T = window.tcT || (x => x); t = T(t); op.body = T(cuerpo);
    if (reg) await reg.showNotification(t, op); else new Notification(t, op);
  } catch (e) {}
}
function cartaJefe(l) {
  const r = l.res || {}, para = r.pend > 0 && ms(l.ult) && Date.now() - ms(l.ult) > minSinAvance() * 60000;
  const pu = (USU || []).find(u => u.uid === l.asignado) || { nombre: l.asignadoNombre || '?' };
  return `<article class="li lc2 lcard est-${estadoL(l, para)}${para ? ' stall' : ''}"><button type="button" class="cov" data-det="${esc(l.id)}" aria-label="Ver detalle de ${esc(titulo(l))}"></button>
    ${para ? `<div class="stl">Sin avance desde hace ${dur(Date.now() - ms(l.ult))}</div>` : ''}<div class="lt">${avatar(pu, 30)}<b>${esc(titulo(l))}</b><span class="pct" style="--p:${pctL(l)}">${pctL(l)}<small>%</small></span><button class="mas" type="button" data-mas="${esc(l.id)}" aria-label="Más opciones" title="Más opciones">⋯</button></div>
    ${barra(r)}<div class="ln2">${falta(l)}<span class="fe">${nf(r.tot)} pz</span></div>
  </article>`;
}
// Detalle de una lista (Gestión): sube desde abajo con su avance, cifras, tiempos y acciones
function detalleLista(id) {
  const l = (LISTAS || []).find(x => x.id === id); if (!l) return; const r = l.res || {}, pu = (USU || []).find(u => u.uid === l.asignado) || { nombre: l.asignadoNombre || '—' };
  const para = r.pend > 0 && ms(l.ult) && Date.now() - ms(l.ult) > minSinAvance() * 60000, p = pctL(l);
  hojaApp(`<div class="dlh"><div class="dlr" style="--p:${p}"><b>${p}<small>%</small></b></div><div><h2>${esc(titulo(l))}</h2><p class="sub">${avatar(pu, 22)} ${esc(pu.nombre)}</p>${tagApoyo(l)}</div></div>
    <div class="dlb">${barra(r)}<div class="ln2">${falta(l)}<span class="fe">${nf(l.ids || 0)} IDs · ${nf(r.tot)} pz</span></div>${para ? `<div class="stl dls">Sin avance desde hace ${dur(Date.now() - ms(l.ult))}</div>` : ''}
    ${r.U || r.B || r.N ? cifrasDe(r, l.id, l.tipo) : ''}<div class="dlt">${tiempo(l, false)}</div></div>
    <div class="dla"><a class="btn pri" href="${linkLista(l.id)}">Abrir lista</a><button class="btn" type="button" data-x="mas">Reasignar, cerrar o cancelar</button></div>`, (h, cierra) => {
    h.querySelector('[data-x="mas"]').onclick = () => { cierra(); setTimeout(() => menuLista(id), 200); };
  });
}
// Una marca en palabras, con los nombres del proceso de su lista
const txtMarca = (m, l) => { const E = ETQ(tipoL(l || {})), q = [['U', E[0]], ['B', E[1]], ['N', E[2]]].filter(([k]) => +(m || {})[k] > 0).map(([k, n]) => `${m[k]} ${n}`); return q.length ? q.join(' · ') : 'Desmarcó'; };
// Bitácora de una lista: quién marcó, deshizo, reportó o reasignó, y a qué hora
async function verBitacora(l) {
  const d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>${fig('historial')} Bitácora</h2><p class="sub">${esc(titulo(l))} · lo más nuevo primero</p></div><div class="db"><div id="bitl" class="bitl">${SKEL(2)}</div><div class="sep"></div><button class="btn" type="button" id="bitx" style="width:100%">Cerrar</button></div>`;
  if (!d.open) d.showModal(); $('bitx').onclick = () => d.close();
  try {
    const L = await api.bitacora(l.id), D = l.D || null;
    const txt = txtMarca;
    const dia = t => new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    $('bitl').innerHTML = L.length ? L.slice(0, 300).map(x => `<div class="bitr"><small>${dia(x.t)}</small><b>${esc(x.pn || '—')}</b><span>${x.i != null ? `Renglón ${x.i + 1} · ` : ''}${esc(x.a || txt(x.m, l))}</span></div>`).join('') : '<p class="nota">Todavía no hay movimientos registrados (se guardan desde esta versión).</p>';
  } catch (e) { $('bitl').innerHTML = `<p class="nota">${esc(e.message)}</p>`; }
}
// Bitácora de varias listas o folios juntas: movimientos mezclados, lo más nuevo primero, con el nombre de la lista.
async function verBitacoraMulti(LS) {
  const d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>${fig('historial')} Bitácora</h2><p class="sub">${LS.length} ${palL(LS[0]) === 'folio' ? 'folios' : 'listas'} · lo más nuevo primero</p></div><div class="db"><div id="bitl" class="bitl">${SKEL(2)}</div><div class="sep"></div><button class="btn" type="button" id="bitx" style="width:100%">Cerrar</button></div>`;
  if (!d.open) d.showModal(); $('bitx').onclick = () => d.close();
  try {
    const R = await Promise.all(LS.map(l => api.bitacora(l.id).then(L => (L || []).map(x => ({ ...x, lt: titulo(l), l }))).catch(() => [])));
    const L = R.flat().sort((a, b) => ms(b.t) - ms(a.t));
    const txt = txtMarca;
    const dia = t => new Date(ms(t)).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    $('bitl').innerHTML = L.length ? L.slice(0, 300).map(x => `<div class="bitr"><small>${dia(x.t)}</small><b>${esc(x.pn || '—')} · ${esc(x.lt)}</b><span>${x.i != null ? `Renglón ${x.i + 1} · ` : ''}${esc(x.a || txt(x.m, x.l))}</span></div>`).join('') : '<p class="nota">Todavía no hay movimientos registrados.</p>';
  } catch (e) { $('bitl').innerHTML = `<p class="nota">${esc(e.message)}</p>`; }
}
function menuLista(id, soloPersona) {
  const l = (LISTAS || []).find(x => x.id === id); if (!l) return;
  const per = (USU || []).filter(u => u.activo && u.uid !== l.asignado).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const d = $('dlg');
  const reasignar = async u => {
    const ex = l.tipo === 'bodegas' ? { apoyo: !(l.origenes || []).some(o => o.uid === u.uid) } : undefined;
    try { await api.reasignar(id, { uid: u.uid, nombre: u.nombre }, ex); api.avisarPush(u.uid, 'Lista nueva', `${titulo(l)} · ${nf(l.ids)} IDs`, 'nueva-' + id); toast(`Lista pasada a ${u.nombre}${ex && ex.apoyo ? ' como apoyo' : ''}.`); } catch (e) { toast(e.message); }
  };
  // Mismo selector propio de toda la app: búsqueda, recientes y carga de trabajo de cada persona
  const elegir = ancla => {
    if (!per.length) { toast('No hay otros colaboradores activos.'); return; }
    const s = document.createElement('select'); s.setAttribute('aria-label', `Reasignar ${titulo(l)}`);
    s.innerHTML = per.map(u => `<option value="${esc(u.uid)}"${cargaOpt(u)}>${esc(u.nombre)}</option>`).join(''); s.selectedIndex = -1;
    s.onchange = () => { const u = per.find(x => x.uid === s.value); if (u) { if (d.open) d.close(); reasignar(u); } };
    abrirSelector(s, ancla);
  };
  if (soloPersona) { elegir([...document.querySelectorAll('[data-ac="reas"]')].find(b => b.offsetParent)); return; }
  d.innerHTML = `<div class="dh"><h2>${esc(titulo(l))}</h2><p class="sub">Asignada a ${esc(l.asignadoNombre || '—')}</p></div><div class="db">
    <button class="btn" type="button" id="reas-b" style="width:100%">Reasignar a otra persona…</button>
    <div class="sep"></div>
    <div class="acc"><button class="btn" type="button" id="bitb">${fig('historial')} Bitácora</button><button class="btn" type="button" id="cerl">Cerrar ${palL(l)}</button><button class="btn dan" type="button" id="canl">Cancelar ${palL(l)}</button></div>
    <div class="sep"></div><button class="btn sec" type="button" id="cer" style="width:100%">Volver</button></div>`;
  d.showModal();
  $('cer').onclick = () => d.close();
  $('bitb').onclick = () => verBitacora(l);
  $('reas-b').onclick = () => elegir($('reas-b'));
  $('cerl').onclick = () => confirmaAcc(l, 'cerrar');
  $('canl').onclick = () => confirmaAcc(l, 'cancel');
}

// ---------- archivadas ----------
function vArchivadas() {
  main.innerHTML = `<section class="wrap narrow"><h1>Listas archivadas</h1><p class="sub">Ya no aparecen en los celulares. Puedes regresarlas o borrarlas.</p><div id="arl" class="pl" style="margin-top:18px">${SKEL()}</div></section>`;
  const cargar = async () => {
    try {
      const L = (await api.listasArchivadas()).sort((a, b) => (ms(b.archivada) || 0) - (ms(a.archivada) || 0));
      $('arl').innerHTML = L.length ? L.map(l => `<div class="pp"><div class="pn"><b>${esc(titulo(l))}</b><small>${esc(l.asignadoNombre || '')} · ${nf(l.ids)} IDs · ${faltan(l) ? `faltaron ${nf(faltan(l))} pz` : 'completa'}</small></div>
        <button class="btn sm" type="button" data-re="${esc(l.id)}">Regresar</button><button class="btn sm dan" type="button" data-bo="${esc(l.id)}">Borrar</button></div>`).join('')
        : '<div class="vacio"><b>No hay listas archivadas.</b></div>';
    } catch (e) { $('arl').innerHTML = `<div class="aviso err">${esc(e.message)}</div>`; }
  };
  $('arl').onclick = async e => {
    const r = e.target.closest('[data-re]'), b = e.target.closest('[data-bo]');
    try {
      if (r) { await api.reactivar(r.dataset.re); toast('La lista regresó al Monitor (sin fotos).'); cargar(); }
      if (b) { if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Sí, borrar'; return; } await api.borrarLista(b.dataset.bo); toast('Lista borrada.'); cargar(); }
    } catch (err) { toast(err.message); }
  };
  cargar();
}

// ---------- finalizadas (encargado) ----------
// Cifras de una lista; con id, cada una abre la lista filtrada en ese estado (qué piezas se marcaron así).
const cifrasDe = (r, id, tipo) => {
  const E = ETQ(tipoL({ tipo }));
  const c = (k, cl, lb, v) => id ? `<a class="${cl}" href="${linkLista(id)}&f=${k}" title="Ver las piezas marcadas como ${lb}"><i></i>${lb} <b>${nf(v)}</b></a>`
    : `<span class="${cl}"><i></i>${lb} <b>${nf(v)}</b></span>`;
  return `<div class="cifras${id ? ' lk3' : ''}">${c('U', 'u', E[0], r.U)}${c('B', 'b', E[1], r.B)}${c('N', 'n', E[2], r.N)}</div>`;
};
let FTJ = 'dev', FTC = '';
let FVIS = (() => { try { return localStorage.getItem('tc:fvis') || 't'; } catch (e) { return 't'; } })();
// Historial: tres vistas (Terminadas, Por colaborador, Por día) con el mismo filtro de proceso y periodo
const HPROC = [['cal', 'Calzado'], ['ropa', 'Ropa'], ['gen', 'Calzado y ropa'], ['bou', 'Boutique'], ['ped', 'Pedidos']];
let HF = (() => { try { const x = JSON.parse(localStorage.getItem('tc:hf') || '{}'); return { pro: HPROC.some(p => p[0] === x.pro) ? x.pro : 'cal', per: ['hoy', 'semana', 'lunes', 'pasada', 'mes', 'todo', 'rango'].includes(x.per) ? x.per : 'semana', d0: +x.d0 || 0, d1: +x.d1 || 0, col: x.col || '' }; } catch (e) { return { pro: 'cal', per: 'semana', d0: 0, d1: 0, col: '' }; } })();
// Fin del periodo (rango con "Hasta") y filtro de colaborador: se aplican en las tres vistas
const finPer = () => HF.per === 'rango' && HF.d1 ? new Date(HF.d1).setHours(24, 0, 0, 0) : HF.per === 'pasada' ? iniPer('lunes') : Infinity;   // las semanas van de lunes a domingo
const enHF = (t, uid) => (!t || t < finPer()) && (!HF.col || uid === HF.col);
const fISO = t => { if (!t) return ''; const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dISO = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0; };
function syncHF() { try { localStorage.setItem('tc:hf', JSON.stringify(HF)); } catch (e) {} REP.per = HF.per; PRD.per = HF.per; REP.tipo = ['bou', 'ped'].includes(HF.pro) ? HF.pro : 'dev'; REP.sub = ['cal', 'ropa', 'gen'].includes(HF.pro) ? HF.pro : 'cal'; FTJ = REP.tipo; }
const histHead = (k, extra = '') => { const d0 = HF.per === 'rango' ? HF.d0 : iniPer(HF.per), d1 = HF.per === 'rango' ? HF.d1 : HF.per === 'pasada' ? new Date(iniPer('lunes')).setDate(new Date(iniPer('lunes')).getDate() - 1) : (HF.per === 'todo' ? 0 : new Date().setHours(0, 0, 0, 0));
  const opt = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`, cv = ic('abajo', 14);
  const fc = t => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '');
  const perT = HF.per !== 'rango' ? (PERS.find(p => p[0] === HF.per) || [, ''])[1] : `${fc(HF.d0)} – ${fc(HF.d1 || Date.now())} ${new Date(HF.d1 || Date.now()).getFullYear()}`;
  const ina = u => u.activo === false, col = colabsHist().sort((a, b) => ina(a) - ina(b) || String(a.nombre).localeCompare(String(b.nombre))), colN = HF.col ? ((col.find(u => u.uid === HF.col) || {}).nombre || 'Uno').split(' ')[0] : 'Todos';
  // Píldoras: cada filtro muestra su valor; el select va encima (transparente) para que se abra al tocar
  const pil = (lab, val, sel) => `<label class="hpil"><span>${lab}</span><b>${esc(val)}</b>${cv}${sel}</label>`;
  return `<div class="thead"><div><h1>Historial</h1></div></div>
  <div class="gtabs hvis" role="tablist" aria-label="Historial">${[['f', '#finalizadas', 'Terminadas'], ['r', '#reportes', 'Por colaborador'], ['d', '#productividad', 'Por día']].map(([x, h, t]) => `<button type="button" role="tab" data-hist="${h}" aria-selected="${k === x}">${t}</button>`).join('')}</div>
  <div class="hbar" role="group" aria-label="Filtros"><div class="hpils">
    ${k === 'd' ? '' : pil('Proceso', (HPROC.find(p => p[0] === HF.pro) || [, ''])[1], `<select data-hf="pro" aria-label="Proceso">${HPROC.map(([x, t]) => opt(x, t, HF.pro === x)).join('')}</select>`)}
    <details class="hpop"><summary class="hpil">${ic('cal', 15)}<b>${esc(perT)}</b>${cv}</summary><div class="hpopc">
      <div class="hper">${PERS.map(([x, t]) => `<button type="button" class="chip" data-hper="${x}" aria-pressed="${HF.per === x}">${t}</button>`).join('')}</div>
      <div class="hfec"><label><span>Desde</span><input type="date" data-hf="d0" value="${fISO(d0)}" max="${fISO(Date.now())}"></label><label><span>Hasta</span><input type="date" data-hf="d1" value="${fISO(d1)}" max="${fISO(Date.now())}"></label></div></div></details>
    ${pil('Colaborador', colN, `<select data-hf="col" aria-label="Colaborador">${opt('', 'Todos', !HF.col)}${col.map(u => opt(u.uid, u.nombre + (ina(u) ? ' · Inactivo' : ''), HF.col === u.uid)).join('')}</select>`)}
  </div><div class="hacc">${extra}<button class="btn" type="button" data-hprint title="Imprimir" aria-label="Imprimir">${ic('imprimir', 18)}</button></div></div>`; };
document.addEventListener('click', e => { document.querySelectorAll('.hpop[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }); });   // el panel del periodo se cierra al tocar fuera
document.addEventListener('click', e => { const s = e.target.closest('[data-son]'); if (s) { sonido(s.dataset.son); return; }
  const r = e.target.closest('[data-rhoy]'); if (r) { HF.per = 'hoy'; HF.pro = GT === 'dev' ? GS : GT; syncHF(); } });
const reHist = () => { if (vista === 'finalizadas') { vFinalizadas(); dFinalizadas(); } else if (vista === 'reportes') vReportes(); else vProductividad(); };
main.addEventListener('click', e => { const b = e.target.closest('[data-hist]'); if (b) { location.hash = b.dataset.hist; return; } if (e.target.closest('[data-hprint]')) window.print();
  const pr = e.target.closest('[data-hper]'); if (pr && ['finalizadas', 'reportes', 'productividad'].includes(vista)) { HF.per = pr.dataset.hper; syncHF(); reHist(); } });
main.addEventListener('change', e => { const f = e.target.closest('[data-hf]'); if (!f || !['finalizadas', 'reportes', 'productividad'].includes(vista)) return; const k = f.dataset.hf, v = f.value;
  if (k === 'pro' || k === 'col') HF[k] = v;
  else if (k === 'per') { HF.per = v; if (v === 'rango' && !HF.d0) { HF.d0 = iniPer('semana'); HF.d1 = new Date().setHours(0, 0, 0, 0); } }
  else { const t = dISO(v); if (!t) return; if (HF.per !== 'rango') { HF.d0 = iniPer(HF.per); HF.d1 = new Date().setHours(0, 0, 0, 0); } HF.per = 'rango'; HF[k] = t; if (HF.d1 && HF.d0 > HF.d1) { [HF.d0, HF.d1] = [HF.d1, HF.d0]; toast('«Desde» era posterior a «Hasta». Acomodé las fechas al revés.'); } }
  syncHF(); reHist(); });
// Sesiones de ropa del periodo (consulta por fecha, sin el límite de la vista en vivo)
let HR = null, HRD = -1;
async function ropaHist(forzar) { const d = Math.max(0, iniPer(HF.per) - 14 * 864e5); if (!forzar && HR && HRD <= d) return HR; if (!api.ropaDesde) return (HR = RSES || []); HR = (await api.ropaDesde(d)) || []; HRD = d; return HR; }
function vFinalizadas() {
  main.innerHTML = `<section class="wrap"><div id="terr2"></div>
    ${histHead('f', `<div class="gtabs fvis" role="radiogroup" aria-label="Ver como"><button type="button" role="tab" data-fv="t" aria-selected="${FVIS === 't'}">Tarjetas</button><button type="button" role="tab" data-fv="l" aria-selected="${FVIS === 'l'}">Tabla</button></div>`)}
    <div id="fsum"></div>
    <div id="cons" class="cons"></div><div id="tlist" class="grid"></div>
    </section>`; cargaHViejas();
  syncHF(); if (['ropa', 'gen'].includes(HF.pro)) ropaHist().then(() => { if (vista === 'finalizadas') dFinalizadas(); }).catch(() => {});
  document.querySelector('.fvis').onclick = e => { const b = e.target.closest('[data-fv]'); if (!b) return; FVIS = b.dataset.fv; try { localStorage.setItem('tc:fvis', FVIS); } catch (x) {} document.querySelectorAll('.fvis [data-fv]').forEach(x => x.setAttribute('aria-selected', x === b)); dFinalizadas(); };
  $('cons').onclick = e => {
    const pk = e.target.closest('[data-pick]'); if (pk && CONS && CONS.estado === 'elegir') { elegirPersona(CONS.para, pk, v => { CONS.para = v; dFinalizadas(); }); return; }
    const c = e.target.closest('[data-pa]'); if (c && CONS && CONS.estado === 'elegir') { CONS.para = c.dataset.pa; dFinalizadas(); return; }
    if (e.target.closest('#cbtn')) { CONS = { estado: 'elegir', para: '', sel: null }; dFinalizadas(); return; }
    if (e.target.closest('#csel')) { CONS = { estado: 'sel', sel: new Set() }; dFinalizadas(); return; }
    if (e.target.closest('#cubi')) { CONS = { estado: 'sel', modo: 'ubi', sel: new Set((TERM || []).filter(l => l.porConsolidar).map(l => l.id)) }; dFinalizadas(); return; }
    if (e.target.closest('#cubi2')) { confirmaUbicadas(); return; }
    if (e.target.closest('#cnext')) { CONS = { estado: 'elegir', para: '', sel: CONS.sel }; dFinalizadas(); return; }
    if (e.target.closest('#ctodas')) { const PC = (TERM || []).filter(l => l.porConsolidar); CONS.sel = CONS.sel.size === PC.length ? new Set() : new Set(PC.map(l => l.id)); dFinalizadas(); return; }
    if (e.target.closest('#ccan')) { CONS = null; dFinalizadas(); return; }
    if (e.target.closest('#cgo')) consolidarYa();
    if (e.target.closest('#cok')) { CONS = null; dFinalizadas(); }
  };
  $('tlist').onchange = e => {
    const k = e.target.closest('[data-sel]'); if (!k || !CONS || CONS.estado !== 'sel') return;
    if (k.checked) CONS.sel.add(k.dataset.sel); else CONS.sel.delete(k.dataset.sel);
    dFinalizadas();
  };
  $('tlist').onclick = async e => {
    const m = e.target.closest('[data-regm]');
    if (m) { const l = (TERM || []).find(x => x.id === m.dataset.regm); if (!l) return; const d = $('dlg');
      d.innerHTML = `<div class="dh"><h2>${esc(titulo(l))}</h2><p class="sub">${esc(l.asignadoNombre || '')}</p></div><div class="db">
        <button class="btn" type="button" data-reg="${esc(l.id)}" style="width:100%">Reabrir para corregir</button>
        <p class="nota">La lista vuelve a Mis listas de ${esc((l.asignadoNombre || 'el colaborador').split(' ')[0])} para que corrija sus marcas; después la termina otra vez.</p>
        <div class="sep"></div><button class="btn" type="button" id="rgc" style="width:100%">Cerrar</button></div>`;
      d.showModal(); $('rgc').onclick = () => d.close();
      d.querySelector('[data-reg]').onclick = async () => { d.close(); try { await api.regresarActiva(l.id); toast(`La lista regresó a Mis listas de ${(l.asignadoNombre || '').split(' ')[0] || 'el colaborador'} para que la corrija.`); } catch (err) { toast(err.message); } };
      return; }
    const b = e.target.closest('[data-reg]'); if (!b) return;
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Sí, reabrirla'; setTimeout(() => { if (b.isConnected) { b.dataset.ok = ''; b.textContent = 'Reabrir para corregir'; } }, 5000); return; }
    const l = (TERM || []).find(x => x.id === b.dataset.reg);
    try { await api.regresarActiva(b.dataset.reg); toast(`La lista regresó a Mis listas de ${l ? (l.asignadoNombre || '').split(' ')[0] : 'el colaborador'} para que la corrija.`); } catch (err) { toast(err.message); }
  };
}
// Listas que entran a la consolidación: todas las que tienen bodegas pendientes, o solo las elegidas.
const fuentesCons = () => { const PC = (TERM || []).filter(l => l.porConsolidar); return CONS && CONS.sel ? PC.filter(l => CONS.sel.has(l.id)) : PC; };
// Orden de la tabla de Terminadas (se cambia tocando el encabezado, como en Por colaborador)
let TORD = { k: 't', d: -1 };
const VORD = { l: l => titulo(l).toLowerCase(), c: l => (l.asignadoNombre || '').toLowerCase(), p: l => hechasL(l), U: l => l.res?.U || 0, B: l => l.res?.B || 0, N: l => l.res?.N || 0, i: l => ms(l.t0) || 0, t: l => ms(l.terminada) || 0, d: l => ms(l.t0) ? (ms(l.t1) || ms(l.terminada)) - ms(l.t0) : 0 };
const ordT = (a, b) => { const o = FVIS === 'l' ? TORD : { k: 't', d: -1 }, x = VORD[o.k](a), y = VORD[o.k](b); return (x > y ? 1 : x < y ? -1 : 0) * o.d; };
// En vivo solo están las terminadas de los últimos 60 días: si el periodo pide más, se consultan aparte para que el total cuadre con Por colaborador.
let HVIEJAS = null, HVD = Infinity;
async function cargaHViejas() { const d = iniPer(HF.per); if (d >= Date.now() - 59 * 864e5 || d >= HVD) return; const L = await api.todasListas(d || 0).catch(() => null); if (!L) return; HVIEJAS = L; HVD = d; if (vista === 'finalizadas') dFinalizadas(); }
function dFinalizadas() {
  $('terr2').innerHTML = errBox();
  const box = $('tlist'), cb = $('cons'); if (!box) return;
  if (!TERM) { box.innerHTML = SKEL(); return; }
  const TT = [...TERM].sort((a, b) => (ms(b.terminada) || 0) - (ms(a.terminada) || 0)), T = TT.filter(l => !porRev(l));   // las procesadas por revisar también se ven aquí, para que cuadre con Por colaborador
  const PC = T.filter(l => l.porConsolidar);
  if (api.quitarFotos) T.forEach(l => { if (l.nf && !l.porConsolidar && Date.now() - ms(l.terminada) > 3 * 86400e3 && !RELL.has('f' + l.id)) { RELL.add('f' + l.id); api.quitarFotos(l.id); } });
  if (CONS && CONS.sel) for (const id of [...CONS.sel]) if (!PC.some(l => l.id === id)) CONS.sel.delete(id);
  const F = fuentesCons(), pzs = L => L.reduce((x, l) => x + (l.res?.B || 0), 0), bod = pzs(F);
  const duenos = [...new Map(F.map(l => [l.asignado, l.asignadoNombre || ''])).entries()];
  const sel = CONS && CONS.estado === 'sel';
  if (CONS && CONS.estado === 'hecha') {
    const r = CONS.res;
    cb.innerHTML = `<div class="okc">${ic('ok', 22)}<span>Se creó <b>${esc(r.nombre)}</b> (${nf(r.ids)} ${pl(r.ids, 'ID', 'IDs')}, ${nf(r.piezas)} ${pl(r.piezas, 'pieza', 'piezas')}) y se mandó a <b>${esc(r.a)}</b>${r.apoyo ? ' como <b>apoyo</b>' : ''}.</span></div>
      <div class="bts"><a class="btn sm" href="#">Ver en Monitor</a><button class="btn sm" type="button" id="cok">Listo</button></div>`;
  } else if (CONS && CONS.estado === 'creando') {
    cb.innerHTML = `<p class="q">${esc(CONS.msg || 'Procesando…')}</p><div class="prg"><i style="width:${Math.round((CONS.av || 0) * 100)}%"></i></div>`;
  } else if (sel && PC.length) {
    const n = CONS.sel.size;
    const ubi = CONS.modo === 'ubi';
    cb.innerHTML = `<h2>${ubi ? 'Bodegas que ya están ubicadas' : 'Elige las listas'}</h2><p class="sub">${ubi ? 'Marca abajo las listas cuyas piezas de bodega ya se ubicaron. Esas piezas pasan a Ubicado y la lista deja de estar por consolidar (no se crea lista de bodegas). ' : 'Marca abajo las listas cuyas bodegas quieres juntar. '}${n ? `<b>${n} ${pl(n, 'lista', 'listas')} · ${nf(bod)} ${pl(bod, 'pieza', 'piezas')} en bodega.</b>` : 'Todavía no eliges ninguna.'}</p>
      <div class="bts">${ubi ? `<button class="btn pri" type="button" id="cubi2"${n ? '' : ' disabled'}>Pasar ${n ? nf(bod) + ' ' + pl(bod, 'pieza', 'piezas') + ' ' : ''}a ubicadas</button>` : `<button class="btn pri" type="button" id="cnext"${n ? '' : ' disabled'}>Continuar${n ? ` con ${n} ${pl(n, 'lista', 'listas')}` : ''}</button>`}<button class="btn" type="button" id="ctodas">${n === PC.length ? 'Quitar todas' : 'Marcar todas'}</button></div>
      <p style="margin:10px 0 0"><button class="lk" type="button" id="ccan">Cancelar</button></p>`;
  } else if (CONS && CONS.estado === 'elegir' && F.length) {
    const P = (USU || []).filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre));
    const p = P.find(u => u.uid === CONS.para), ap = p && !duenos.some(([u]) => u === p.uid);
    cb.innerHTML = `<h2>Consolidar bodegas</h2><p class="sub">${nf(bod)} ${pl(bod, 'pieza', 'piezas')} en bodega de ${F.length} ${pl(F.length, 'lista', 'listas')}${CONS.sel ? pl(F.length, ' elegida', ' elegidas') : ''}: ${esc(F.map(titulo).join(', '))}. Se creará una lista nueva con todas.</p>
      <div class="q">¿A quién se la mandas?</div>
      ${campoPersona(CONS.para)}
      ${p ? `<p class="nota">${ap ? `<span class="tg apoyo">Apoyo</span> ${esc(p.nombre.split(' ')[0])} no hizo estas listas: se marcará como apoyo con las bodegas de ${esc(duenos.map(([, n]) => n.split(' ')[0]).join(', '))}.` : `${esc(p.nombre.split(' ')[0])} hizo alguna de estas listas.`}</p>` : ''}
      ${CONS.msg ? `<p class="err">${esc(CONS.msg)}</p>` : ''}
      <button class="btn pri big" type="button" id="cgo"${p ? '' : ' disabled'}>${p ? `Crear lista y mandarla a ${esc(p.nombre)}` : 'Elige a quién'}</button>
      <p style="margin:10px 0 0"><button class="lk" type="button" id="ccan">Cancelar</button></p>`;
  } else if (PC.length) {
    if (CONS && CONS.estado !== 'hecha') CONS = null;
    const tb = pzs(PC);
    cb.innerHTML = `<div class="crow"><div><h2>${nf(tb)} ${pl(tb, 'pieza', 'piezas')} en bodega por consolidar</h2><p class="sub">De ${PC.length} ${pl(PC.length, 'lista finalizada', 'listas finalizadas')}.</p></div>
      <div class="cbts"><button class="btn pri" type="button" id="cbtn">${ic('sub', 18)}Consolidar todas</button>${PC.length > 1 ? '<button class="btn" type="button" id="csel">Elegir listas</button>' : ''}<button class="btn" type="button" id="cubi">Ya están ubicadas</button></div></div>`;
  } else {
    if (CONS) CONS = null;
    cb.innerHTML = T.length ? '<p class="sub" style="margin:0">No hay bodegas pendientes por consolidar.</p>' : '';
  }
  cb.hidden = !cb.innerHTML || !['cal', 'gen'].includes(HF.pro);   // consolidar bodegas: solo calzado
  const d0 = iniPer(HF.per), enPro = l => HF.pro === 'gen' ? tipoL(l) === 'dev' : ['bou', 'ped'].includes(HF.pro) ? tipoL(l) === HF.pro : tipoL(l) === 'dev' && modDe(l) === HF.pro;
  // TP = lo terminado en el periodo (es lo que suma el resumen, igual que Por colaborador). Las que tienen bodegas por consolidar van
  // en su propio bloque, abajo y de cualquier fecha, para que el periodo muestre solo lo suyo.
  const TP = HF.pro === 'ropa' ? [] : [...new Map([...(HVIEJAS || []), ...TT].map(l => [l.id, l])).values()].filter(l => enPro(l) && enHist(l)).sort((a, b) => ms(b.terminada) - ms(a.terminada));
  const TV = TP.filter(l => !l.porConsolidar).sort(ordT), TB = HF.pro === 'ropa' ? [] : PC.filter(l => enPro(l) && enHF(0, l.asignado)).sort(ordT);
  const RT = ['ropa', 'gen'].includes(HF.pro) ? ropasHist() : [];
  // resumen de los últimos 7 días (tarjetas que se deslizan)
  { const sem = TP, rv = sem.filter(porRev).length, rn = RT.reduce((x, s) => x + (s.ok || 0), 0), E = ETQ(FTJ), s = k => sem.reduce((x, l) => x + (l.res?.[k] || 0), 0), pz = sem.reduce((x, l) => x + hechasL(l), 0), pe = sem.reduce((x, l) => x + pendL(l), 0), base = FTJ === 'dev' ? pz : s('tot');
    const quien = new Map(); sem.forEach(l => { const k = (USU || []).find(u => u.uid === l.asignado)?.nombre || l.asignadoNombre || '—', q = quien.get(k) || [0, 0]; quien.set(k, [q[0] + hechasL(l), q[1] + 1]); });
    RT.forEach(s => { const k = (USU || []).find(u => u.uid === s.de)?.nombre || s.deNombre || '—', q = quien.get(k) || [0, 0]; quien.set(k, [q[0] + (s.ok || 0), q[1] + 1]); });
    const top = [...quien.entries()].sort((x, y) => y[1][0] - x[1][0])[0], pc = k => base ? Math.round(s(k) / base * 100) : 0, nT = sem.length + RT.length, tx = [rn && HF.pro === 'gen' ? `Calzado ${nf(pz)} · Ropa ${nf(rn)}` : '', rv ? `${nf(rv)} por revisar` : '', pe ? `${nf(pe)} ${pl(pe, 'pieza quedó pendiente', 'piezas quedaron pendientes')}` : ''].filter(Boolean).join(' · ');
    const C = nT ? [`<article class="rsc r1"><small>${esc((PERS.find(p => p[0] === HF.per) || [, ''])[1])}</small><b>${nf(nT)}</b><span>${pl(nT, 'lista finalizada', 'listas finalizadas')} · ${nf(pz + rn)} ${pl(pz + rn, 'pieza procesada', 'piezas procesadas')}</span>${tx ? `<em>${tx}</em>` : ''}</article>`,
      top ? `<article class="rsc r2"><small>Colaborador con más piezas</small><b>${esc(nomCorto(top[0]))}</b><span>${nf(top[1][0])} ${pl(top[1][0], 'pieza', 'piezas')} en ${nf(top[1][1])} ${pl(top[1][1], 'lista terminada', 'listas terminadas')}</span></article>` : '',
      base ? `<article class="rsc r4"><small>Cómo quedaron las piezas</small><div class="rscd"><i style="--u:${pc('U')};--b:${pc('B')}"></i><ul><li class="u">${E[0]} <b>${pc('U')}%</b></li><li class="b">${E[1]} <b>${pc('B')}%</b></li><li class="n">${E[2]} <b>${pc('N')}%</b></li></ul></div></article>` : ''].filter(Boolean) : [];
    const fs = $('fsum'); const h = C.length ? `<div class="rsum" id="fsc">${C.join('')}</div><div class="rdots" id="fdots">${C.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : '';
    if (fs.dataset.h !== h) { fs.innerHTML = h; fs.dataset.h = h; const sc = $('fsc'); if (sc) sc.onscroll = () => { const k = Math.round(sc.scrollLeft / (sc.firstElementChild.offsetWidth + 12)); $('fdots').querySelectorAll('i').forEach((x, i) => x.classList.toggle('on', i === k)); }; } }
  box.classList.toggle('grid', FVIS !== 'l');
  const ropaCards = () => RT.map(s => { const pu = (USU || []).find(u => u.uid === s.de) || { nombre: s.deNombre || '?' };
    return `<article class="li lc2 lcard est-ok"><button type="button" class="cov" data-rses="${esc(s.id)}" aria-label="Ver devolución de ropa de ${esc(pu.nombre)}"></button>
      <div class="lt" style="flex-wrap:wrap">${avatar(pu, 30)}<b style="flex:1 1 55%">Ropa · ${esc(String(pu.nombre).split(' ')[0])}</b><span class="fe">${fh(ms(s.creada))} – ${fh(ms(s.fin || s.act))}</span></div>
      ${barra({ tot: s.n, pend: s.n - (s.ok || 0), U: s.ok || 0 })}<div class="ln2"><span class="fal"><b>${nf(s.n)}</b> ${pl(s.n, 'pieza', 'piezas')}</span><span class="fe">${nf(s.ok || 0)} procesadas</span></div></article>`; }).join('');
  if (!box.dataset.rr) { box.dataset.rr = '1'; box.addEventListener('click', e => { const r = e.target.closest('[data-rses]'); if (r) hojaRopa(r.dataset.rses); }); }
  if (HF.pro === 'ropa') { box.innerHTML = HR ? (RT.length ? ropaCards() : '<div class="vacio"><b>No hay devoluciones de ropa terminadas en este periodo.</b>Elige otro periodo arriba.</div>') : SKEL(); return; }
  const bloque = TB.length ? `<h2 class="h2s hcons">Bodegas por consolidar <small>${nf(TB.length)} ${pl(TB.length, 'lista', 'listas')} de cualquier fecha</small></h2>` : '', nada = '<div class="vacio"><b>No hay nada terminado en este periodo.</b>Elige otro proceso o periodo arriba.</div>';
  if (FVIS === 'l' && (TV.length || TB.length) && !sel) {
    const E = ETQ(FTJ), th = (k, t) => `<th><button type="button" data-ordt="${k}" aria-sort="${TORD.k === k ? (TORD.d > 0 ? 'ascending' : 'descending') : 'none'}">${t}${TORD.k === k ? (TORD.d > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
    const tabla = L => `<div class="rtw"><table class="rtb"><thead><tr>${th('l', 'Lista')}${th('c', 'Colaborador')}${th('p', 'Piezas')}${th('U', E[0])}${th('B', E[1])}${th('N', E[2])}${th('i', 'Inicio')}${th('t', 'Terminó')}${th('d', 'Tiempo')}</tr></thead><tbody>
      ${L.map(l => { const r = l.res || {}; return `<tr data-href="${linkLista(l.id)}"><td><b>${esc(titulo(l))}</b>${l.porConsolidar ? ' <span class="tg pc">Bodegas</span>' : ''}${porRev(l) ? ' <span class="tg pc">Por revisar</span>' : ''}</td><td>${esc(nomCorto(l.asignadoNombre || ''))}</td><td class="num">${nf(hechasL(l))}${tdPend(l)}</td><td class="num u">${nf(r.U)}</td><td class="num b">${nf(r.B)}</td><td class="num n">${nf(r.N)}</td><td class="num" title="${esc(hace(ms(l.terminada)) || '')}">${fh(ms(l.t0))}</td><td class="num" title="${esc(hace(ms(l.terminada)) || '')}">${fh(ms(l.t1) || ms(l.terminada))}</td><td class="num">${ms(l.t0) ? dur((ms(l.t1) || ms(l.terminada)) - ms(l.t0)) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
    box.innerHTML = (TV.length ? tabla(TV) : RT.length ? '' : nada) + (RT.length ? `<div class="grid" style="margin-top:14px">${ropaCards()}</div>` : '') + (TB.length ? bloque + tabla(TB) : '');
    box.querySelectorAll('[data-ordt]').forEach(b => b.onclick = () => { const k = b.dataset.ordt; TORD = { k, d: TORD.k === k ? -TORD.d : (k === 'l' || k === 'c' ? 1 : -1) }; dFinalizadas(); });
    box.querySelectorAll('tr[data-href]').forEach(t => t.onclick = () => { location.href = t.dataset.href; });
    return;
  }
  const estadoB = l => tipoL(l) !== 'dev' ? (porRev(l) ? ' <span class="tg pc">Por revisar</span>' : '') : l.porConsolidar ? '<span class="tg pc">Bodegas por consolidar</span>'
    : l.consolidadaNombre ? `<span class="tg hc">Bodegas en ${esc(l.consolidadaNombre)}</span>` : '<span class="tg hc">Sin bodegas</span>';
  const tarj = l => { const r = l.res || {}, puede = sel && l.porConsolidar, on = puede && CONS.sel.has(l.id); return `<article class="li lc2 lcard est-${l.porConsolidar ? 'para' : 'ok'}${puede ? ' selc' : ''}${on ? ' on' : ''}">${puede ? '' : `<a class="cov" href="${linkLista(l.id)}" aria-label="Abrir ${esc(titulo(l))}"></a>`}
      ${puede ? `<label class="selk"><input type="checkbox" data-sel="${esc(l.id)}"${on ? ' checked' : ''}> Juntar sus ${nf(r.B)} ${pl(r.B, 'pieza', 'piezas')} de bodega</label>` : ''}
      <div class="lt"><b>${esc(titulo(l))}</b><span class="fe">${esc((l.asignadoNombre || '').split(' ')[0])} · ${hace(ms(l.terminada)) || ''}</span>${l.consolidada ? '' : `<button class="mas" type="button" data-regm="${esc(l.id)}" aria-label="Más opciones" title="Más opciones">⋯</button>`}</div>${tagApoyo(l)}${estadoB(l)}
      ${barra(r)}<div class="ln2"><span class="fal"><b>${nf(hechasL(l))}</b> ${pendL(l) ? `procesadas · <b class="tpe">${nf(pendL(l))}</b> ${pl(pendL(l), 'pendiente', 'pendientes')}` : pl(r.tot, 'pieza', 'piezas')}</span>${tiempo(l, true)}</div>${cifrasDe(r, l.id, l.tipo)}</article>`; };
  box.innerHTML = (TV.map(tarj).join('') + ropaCards() || nada) + (TB.length ? bloque + TB.map(tarj).join('') : '');
}
function confirmaUbicadas() {
  const F = fuentesCons(), pz = F.reduce((x, l) => x + (l.res?.B || 0), 0); if (!F.length) return;
  const d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>Pasar ${nf(pz)} ${pl(pz, 'pieza', 'piezas')} a ubicadas</h2><p class="sub">${F.length} ${pl(F.length, 'lista', 'listas')}: ${esc(F.map(titulo).join(' · '))}</p></div><div class="db">
    <p class="nota">Las piezas que siguen en Bodega de estas listas se marcan como Ubicado (queda en la bitácora de cada renglón) y las listas dejan de estar por consolidar. No se crea lista de bodegas.</p>
    <div class="sep"></div><button class="btn pri" type="button" id="ubi-si" style="width:100%">Sí, pasar a ubicadas</button><button class="btn sec" type="button" id="ubi-no" style="width:100%;margin-top:8px">Volver</button></div>`;
  d.showModal(); $('ubi-no').onclick = () => d.close();
  $('ubi-si').onclick = async () => { $('ubi-si').disabled = true; d.close();
    try { const r = await api.ubicarBodegas(F); CONS = null; toast(`${nf(r.piezas)} ${pl(r.piezas, 'pieza pasada', 'piezas pasadas')} a ubicadas en ${r.listas} ${pl(r.listas, 'lista', 'listas')}.`); } catch (e) { toast(e.message); }
    dFinalizadas(); };
}
async function consolidarYa() {
  const p = (USU || []).find(u => u.uid === CONS.para); if (!p) return;
  if (!enLinea()) { CONS.msg = 'Sin internet: conéctate para consolidar.'; dFinalizadas(); return; }
  const fuentes = fuentesCons(), sel = CONS.sel;
  if (!fuentes.length) return;
  CONS = { estado: 'creando', av: 0, msg: 'Leyendo listas…' }; dFinalizadas();
  try {
    const r = await api.consolidarBodegas(fuentes, { uid: p.uid, nombre: p.nombre }, (msg, av) => { if (CONS) { CONS.msg = msg; CONS.av = av; dFinalizadas(); } });
    api.avisarPush(p.uid, 'Lista nueva', `${r.nombre} · ${nf(r.ids)} IDs`, 'nueva-' + r.id);
    CONS = { estado: 'hecha', res: { ...r, a: p.nombre } };
  } catch (e) { CONS = { estado: 'elegir', para: p.uid, sel, msg: e.message }; }
  dFinalizadas();
}

// ---------- finalizadas (colaborador) ----------
function vMisTerm() {
  main.innerHTML = `<section class="wrap">${errBox()}<h1>Mis Procesos</h1><div class="gtabs" id="mtt" role="tablist" aria-label="Tipo de lista"></div><div id="mt" class="grid" style="margin-top:14px"></div></section>`;
  $('mtt').onclick = e => { const b = e.target.closest('[data-tt]'); if (!b) return; FTC = b.dataset.tt; dMisTerm(); };
}
function dMisTerm() {
  const box = $('mt'); if (!box) return;
  if (!MIST) { box.innerHTML = SKEL(); return; }
  const L0 = [...MIST].sort((a, b) => (ms(b.terminada) || 0) - (ms(a.terminada) || 0)), cnt = k => L0.filter(l => tipoL(l) === k).length;
  if (!FTC) FTC = (TIPOS.find(([k]) => cnt(k)) || TIPOS[0])[0];
  $('mtt').innerHTML = TIPOS.map(([k, t]) => `<button type="button" role="tab" data-tt="${k}" aria-selected="${FTC === k}" aria-label="${k === 'dev' ? t : 'Recolección ' + t}">${k === 'dev' ? '' : '<small>Recolección</small>'}${t}${cnt(k) ? ` <span class="mtn">${cnt(k)}</span>` : ''}</button>`).join('');
  const L = L0.filter(l => tipoL(l) === FTC);
  box.innerHTML = L.length ? L.map(l => `<a class="li" href="${linkLista(l.id)}">
      <div class="lt"><b>${esc(titulo(l))}</b><span class="tg fin">${l.tipo === 'rec' || l.tipo === 'ped' ? 'Procesada' : 'Finalizada'}</span></div>${tagApoyo(l)}
      <div class="ln">Terminada ${hace(ms(l.terminada)) || ''} · ${nf(l.res?.tot)} ${pl(l.res?.tot, 'pieza', 'piezas')}</div>
      ${barra(l.res)}${cifrasDe(l.res || {}, '', l.tipo)}</a>`).join('')
    : `<div class="vacio"><b>${L0.length ? 'No tienes listas en Mis Procesos de este tipo.' : 'Todavía no procesas ninguna lista.'}</b>Cuando finalices una, aparece aquí.</div>`;
}

// ---------- personas (encargado) ----------
// Equipo: lista corta (toca a una persona para ver su ficha). Agregar va en su propia pantalla.
function vPersonas() {
  main.innerHTML = `<section class="wrap narrow"><div id="perr"></div>
    <div class="thead"><div><h1>Equipo</h1></div>
    <div class="acc"><a class="btn pri" href="#agregar">+ Agregar</a></div></div>
    <div class="srch" style="margin:0 0 14px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="pq" type="search" placeholder="Buscar persona" aria-label="Buscar colaborador" autocomplete="off"></div>
    <nav class="menu clavr" id="clavr" aria-label="Solicitudes de contraseña"></nav><div id="pl"></div></section>`;
  $('pq').oninput = dPersonas;
  $('pl').onclick = e => { const b = e.target.closest('[data-msg]'); if (b) { e.preventDefault(); chat.escribirA(b.dataset.msg).catch(err => toast(err.message)); } };
}
function dPersonas() {
  $('perr').innerHTML = errBox(); dClavR();
  if (!USU) { $('pl').innerHTML = SKEL(); return; }
  const n = uid => (LISTAS || []).filter(l => l.asignado === uid).length;
  const q = buscable($('pq') && $('pq').value);
  const P = [...USU].filter(u => !q || [u.nombre, u.nomina, u.puesto, u.usuario].some(x => buscable(x).includes(q))).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const fila = u => { const k = n(u.uid); return `<a class="mrow prow${u.activo ? '' : ' off'}" href="#persona=${esc(u.uid)}">${avatar(u, 44)}<span class="mt"><b>${esc(u.nombre)}</b><small>${esc(u.puesto || 'Colaborador')}${u.nomina ? ' · ' + esc(u.nomina) : ''}</small>${ADM.includes(u.uid) ? '<span class="adm">Administrador</span>' : ''}</span>${u.activo ? (k ? `<span class="mval"><span class="cnt">${k}</span>${pl(k, 'lista', 'listas')}</span>` : '') : '<span class="mval">Desactivado</span>'}<span class="chev" aria-hidden="true">›</span></a>`; };
  const A = P.filter(u => u.activo), I = P.filter(u => !u.activo);
  // tarjeta de cada quien: foto grande (punto verde si está en línea), su avance de hoy y botón para escribirle
  const hoy0 = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; })();
  const tarjeta = u => {
    const act = (LISTAS || []).filter(l => l.asignado === u.uid), tot = act.reduce((s, l) => s + (l.res?.tot || 0), 0), pend = act.reduce((s, l) => s + faltan(l), 0);
    const hechasHoy = (TERM || []).filter(l => l.asignado === u.uid && ms(l.terminada) >= hoy0).reduce((s, l) => s + (l.res?.tot || 0), 0);
    const hoy = hechasHoy + act.filter(l => ms(l.ult) >= hoy0).reduce((s, l) => s + ((l.res?.tot || 0) - faltan(l)), 0);
    const p = tot ? Math.round((tot - pend) / tot * 100) : 0, el = chat.enLinea ? chat.enLinea(u.uid) : '', on = el === 'en línea', marc = act.some(vivo);
    return `<article class="eqc${marc ? ' marca' : ''}"><a class="cov" href="#persona=${esc(u.uid)}" aria-label="Ver a ${esc(u.nombre)}"></a>
      <div class="eqa">${avatar(u, 66)}${on ? '<i class="eqon" title="En línea"></i>' : ''}</div><b>${esc(nomCorto(u.nombre, u))}</b><small>${esc(u.puesto || 'Colaborador')}</small>
      ${ADM.includes(u.uid) ? '<span class="adm">Administrador</span>' : ''}
      <div class="eqh"><span class="eqr" style="--p:${p}" title="Avance de sus listas"><em>${act.length ? p + '%' : '—'}</em></span><span><b>${nf(hoy)}</b><small>piezas en sus listas</small></span><span><b>${act.length}</b><small>${pl(act.length, 'lista', 'listas')}</small></span></div>
      ${marc ? '<span class="eqm">● En proceso ahora</span>' : ''}<button type="button" class="btn sm eqmsg" data-msg="${esc(u.uid)}">${fig('mensaje')} Mensaje</button></article>`;
  };
  $('pl').innerHTML = !USU.length ? '<div class="vacio"><b>Todavía no hay colaboradores.</b>Toca + Agregar para dar de alta a quienes van a llenar listas.</div>'
    : !P.length ? '<div class="vacio"><b>Nadie coincide.</b>Prueba con otro nombre o nómina.</div>'
    : (A.length ? `<div class="q2">Activos · ${A.length}</div><div class="eqg">${A.map(tarjeta).join('')}</div>` : '')
      + (I.length ? `<details class="desact"${q ? ' open' : ''}><summary>Desactivados · ${I.length}</summary><nav class="menu">${I.map(fila).join('')}</nav></details>` : '');
}
// Agregar colaborador (pantalla propia)
function vAgregar() {
  main.innerHTML = `<section class="wrap narrow"><a class="atras" href="#personas">‹ Equipo</a><h1>Agregar colaborador</h1>
    <form class="alta" id="fa" novalidate>
      <div class="row"><h3 class="alsec">Datos de la persona</h3><label class="f">Nombre(s)<input id="an" autocomplete="off" placeholder="Juan Carlos"></label>
      <label class="f">Apellidos<input id="aa" autocomplete="off" placeholder="Pérez López"></label>
      <label class="f">Puesto<input id="ap" autocomplete="off" list="puestos" placeholder="Auxiliar de devoluciones"></label>
      <label class="f">Nómina<input id="anm" autocomplete="off" inputmode="numeric" placeholder="124179"></label>
      <h3 class="alsec">Acceso a la app</h3><label class="f">Usuario<input id="au" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="PLJ124179"></label>
      <label class="f">Contraseña<input id="ac" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></label></div>
      <datalist id="puestos">${puestosSug().map(p => `<option value="${esc(p)}">`).join('')}</datalist>
      <p class="nota" style="margin-top:0">El usuario se arma solo: iniciales + nómina. Dale el usuario y la contraseña a la persona para que entre.</p>
      <p class="err" id="ae" role="alert"></p><p><button class="btn pri big" id="ab">Agregar colaborador</button></p></form></section>`;
  const sug = () => { if (!$('au').dataset.toc) $('au').value = sugerir($('an').value, $('aa').value, $('anm').value); };
  $('an').oninput = sug; $('aa').oninput = sug; $('anm').oninput = sug;
  $('au').oninput = () => { $('au').dataset.toc = '1'; };
  $('fa').onsubmit = async e => {
    e.preventDefault();
    const nombres = $('an').value.trim(), apellidos = $('aa').value.trim(), puesto = $('ap').value.trim(), nombre = (nombres + ' ' + apellidos).trim();
    const nomina = $('anm').value.trim(), usuario = $('au').value.trim().toLowerCase(), clave = $('ac').value;
    if (!nombres || !apellidos || !nomina || !usuario || !clave) { $('ae').textContent = 'Llena nombre(s), apellidos, nómina, usuario y contraseña.'; return; }
    if (!/^\d{3,10}$/.test(nomina)) { $('ae').textContent = 'La nómina solo lleva números.'; return; }
    if ((USU || []).some(x => x.nomina === nomina)) { $('ae').textContent = 'Ya hay un colaborador con esa nómina.'; return; }
    if (!/^[a-z0-9._-]+$/.test(usuario)) { $('ae').textContent = 'El usuario solo lleva letras sin acento, números o punto, sin espacios.'; return; }
    if (clave.length < 6) { $('ae').textContent = 'La contraseña debe tener al menos 6 caracteres.'; return; }
    { const n = x => buscable(x).replace(/\s+/g, ' ').trim(), ya = (USU || []).find(x => n(x.nombre) === n(nombre));
      if (ya && !(await confirmarApp(`Ya hay una persona llamada ${ya.nombre}`, `Su nómina es ${ya.nomina || 'desconocida'}${ya.puesto ? ` y su puesto ${ya.puesto}` : ''}${ya.activo === false ? '. Está inactiva' : ''}. ¿${nombre} con nómina ${nomina} es otra persona?`, 'Sí, es otra persona', false))) return; }
    $('ab').disabled = true; $('ab').textContent = 'Agregando…'; $('ae').textContent = '';
    try {
      await api.crearUsuario({ nombre, nombres, apellidos, puesto, nomina, usuario, clave });
      toast(`Listo: ${nombre} entra con el usuario «${usuario.toUpperCase()}».`);
      location.hash = 'personas';
    } catch (err) { $('ae').textContent = err.message; $('ab').disabled = false; $('ab').textContent = 'Agregar colaborador'; }
  };
}
// Ficha de una persona: datos arriba y acciones en renglones (como Mi perfil)
function vPersona(uid) {
  main.innerHTML = `<section class="wrap narrow"><a class="atras" href="#personas">‹ Equipo</a><div id="pfi"></div></section>`;
}
function dPersona(uid) {
  const box = $('pfi'); if (!box) return;
  if (!USU) { box.innerHTML = SKEL(); return; }
  const u = USU.find(x => x.uid === uid);
  if (!u) { box.innerHTML = '<div class="vacio"><b>No encontré a esta persona.</b><a href="#personas">Regresar a Equipo</a></div>'; return; }
  const k = (LISTAS || []).filter(l => l.asignado === uid).length, adm = ADM.includes(uid);
  const html = `<div class="perf"><button class="avb big" type="button" id="xf" aria-label="Cambiar foto de ${esc(u.nombre)}">${avatar(u, 80)}<span class="cam" aria-hidden="true">+</span></button>
      <div><b>${esc(u.nombre)}</b>${u.puesto ? `<span class="pto">${esc(u.puesto)}</span>` : ''}${adm ? '<span class="adm">Administrador</span>' : ''}<small>${u.nomina ? `Nómina ${esc(u.nomina)} · ` : ''}Usuario: ${esc(verUsu(u))}${u.activo ? '' : ' · desactivado'}</small></div></div>
    <nav class="menu" aria-label="Acciones">
      ${mrow('#est=' + esc(uid), 'stats', 'Estadísticas', 'Piezas, tiempos y récords', k ? `<span class="mval">${k} ${pl(k, 'lista activa', 'listas activas')}</span>` : '')}
      <button class="mrow" type="button" id="xed"><span class="mi">${pic('datos')}</span><span class="mt"><b>Editar datos</b><small>Nombre, apellidos, puesto y nómina</small></span><span class="chev" aria-hidden="true">›</span></button>
      <button class="mrow" type="button" id="xcl"><span class="mi">${pic('clave')}</span><span class="mt"><b>Restablecer contraseña</b><small>Si la olvidó, ponle una nueva</small></span><span class="chev" aria-hidden="true">›</span></button>
      ${ME.delegado || !u.activo ? '' : `<button class="mrow" type="button" id="xad"><span class="mi">${pic('seguridad')}</span><span class="mt"><b>${adm ? 'Quitar permisos de administrador' : 'Hacer administrador'}</b><small>${adm ? 'Vuelve a ser colaborador normal' : 'Podrá gestionar todo cuando tú no estés'}</small></span><span class="chev" aria-hidden="true">›</span></button>`}
    </nav>
    <button class="btn ${u.activo ? 'dan' : 'pri'} salirb" type="button" id="xon">${u.activo ? 'Desactivar' : 'Activar de nuevo'}</button>
    <p class="nota">${u.activo ? 'Desactivar le quita el acceso; sus listas y estadísticas se guardan.' : 'Al activarla puede volver a entrar con su usuario.'}</p>`;
  if (box.dataset.h === html) return; box.dataset.h = html; box.innerHTML = html;
  $('xf').onclick = () => elegirFoto(async url => { await api.fotoUsuario(uid, url); toast(`Foto de ${u.nombre} guardada.`); }, u.foto ? async () => { await api.fotoUsuario(uid, ''); toast('Foto quitada.'); } : null, u.nombre);
  $('xed').onclick = () => editarColab(u);
  $('xcl').onclick = () => claveColab(u);
  if ($('xad')) $('xad').onclick = () => permisoAdmin(u);
  $('xon').onclick = async () => {
    const b = $('xon');
    if (u.activo && b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = `Sí, desactivar a ${u.nombre.split(' ')[0]}`; setTimeout(() => { if (b.isConnected) { b.dataset.ok = ''; b.textContent = 'Desactivar'; } }, 5000); return; }
    b.disabled = true;
    try { if (u.activo && adm && !ME.delegado) await api.hacerAdmin({ uid }, false); await api.activarUsuario(uid, !u.activo); toast(u.activo ? `${u.nombre} quedó desactivado.` : `${u.nombre} está activo otra vez.`); }
    catch (err) { toast(err.message); b.disabled = false; }
  };
}
// Usuario = inicial del 1er apellido + inicial del 2º apellido + inicial del primer nombre + nómina.
// Gloria Yazmin / Trujillo Catalan / 130775 → TCG130775 · Marcelo / de la Cruz García / 148191 → DGM148191
const limpio = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().split(/\s+/).filter(w => w && !/^(DE|DEL|LA|LAS|LOS|Y|MC|VAN|VON)$/.test(w));
// Apellidos compuestos: "de la Cruz García" → ["DE LA CRUZ", "GARCIA"] (la partícula va con el apellido y cuenta su inicial: D)
const apellidos = t => { const W = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().split(/\s+/).filter(Boolean), G = []; let p = '';
  for (const w of W) { if (/^(DE|DEL|LA|LAS|LOS|Y|MC|VAN|VON|SAN|SANTA)$/.test(w)) { p += w + ' '; continue; } G.push(p + w); p = ''; } if (p) G.push(p.trim()); return G; };
const sugerir = (nom, ape, nomina) => { const A = apellidos(ape), N = limpio(nom); return ((A[0] || '').slice(0, 1) + (A[1] || '').slice(0, 1) + (N[0] || '').slice(0, 1) + String(nomina || '').replace(/\D/g, '')).replace(/[^A-Z0-9]/g, ''); };
const verUsu = u => u && u.nomina ? String(u.usuario || '').toUpperCase() : (u && u.usuario) || '';
const puestosSug = () => [...new Set(['Auxiliar de devoluciones', 'Auxiliar de bodega', 'Almacenista', 'Supervisor', ...(USU || []).map(u => u.puesto).filter(Boolean)])];
// Dar o quitar permisos de administrador (lo mismo que el jefe, menos dar o quitar este permiso).
function permisoAdmin(u) {
  if (!u) return;
  const si = !ADM.includes(u.uid), d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>${si ? 'Hacer administrador' : 'Quitar administrador'}</h2><p class="sub">${esc(u.nombre)}</p></div><div class="db">
    ${si ? `<p>Va a poder hacer todo lo que tú haces: asignar y reasignar listas, ver el Monitor, Finalizadas, Reportes y tiempos, consolidar, agregar y editar colaboradores y restablecer contraseñas.</p>
    <p class="nota">Lo único que no puede es dar o quitar permisos de administrador. Ya no verá la pantalla de colaborador; le aparece la vista de jefe la próxima vez que abra la app.</p>`
    : `<p>Vuelve a ser colaborador normal: solo verá las listas que le mandes.</p><p class="nota">El cambio se aplica la próxima vez que abra la app.</p>`}
    <p class="err" id="ade" role="alert"></p>
    <div class="acc"><button class="btn" type="button" id="adc">Cancelar</button><button class="btn ${si ? 'pri' : 'dan'}" type="button" id="ado">${si ? 'Hacer administrador' : 'Quitar permisos'}</button></div></div>`;
  d.showModal();
  $('adc').onclick = () => d.close();
  $('ado').onclick = async () => {
    $('ado').disabled = true;
    try { await api.hacerAdmin(u, si); d.close(); toast(si ? `${u.nombre} ya es administrador.` : `${u.nombre} ya no es administrador.`); }
    catch (err) { $('ade').textContent = err.message; $('ado').disabled = false; }
  };
}
// Restablecer la contraseña de un colaborador que la olvidó
function claveColab(u) {
  const d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>Restablecer contraseña</h2><p class="sub">${esc(u.nombre)} · Usuario: ${esc(verUsu(u))}</p></div><div class="db">
    <p class="nota" style="margin-top:0">Escribe una contraseña nueva y dásela. Después la puede cambiar en Mi perfil.</p>
    <label class="f">Contraseña nueva<input id="ecl" type="text" autocomplete="off" placeholder="Mínimo 6 caracteres"></label>
    <p class="err" id="ece" role="alert"></p>
    <div class="acc"><button class="btn" type="button" id="ecc">Cancelar</button><button class="btn pri" type="button" id="ecb">Restablecer</button></div></div>`;
  d.showModal();
  $('ecc').onclick = () => d.close();
  $('ecb').onclick = async () => {
    const c = $('ecl').value.trim();
    if (c.length < 6) { $('ece').textContent = 'La contraseña debe tener al menos 6 caracteres.'; return; }
    $('ecb').disabled = true; $('ece').textContent = '';
    try { await api.restablecerClave(u.uid, c); d.close(); toast(`Listo: ${u.nombre} ya puede entrar con la contraseña nueva.`);
      const V = clavVenc().filter(x => x.uid === u.uid); if (V.length) Promise.all(V.map(x => api.cerrarSol(x.id, 'puesta').catch(() => {}))).then(() => revisarSols()); }   // sus solicitudes vencidas quedan atendidas
    catch (err) { $('ece').textContent = err.message; $('ecb').disabled = false; }
  };
}
// Editar nombre(s), apellidos y puesto de un colaborador (el usuario para entrar no se cambia)
// El jefe (o un administrador) cambia su propio usuario para entrar; la contraseña sigue igual.
function cambiarMiUsuario(listo) {
  const d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>Cambiar mi usuario</h2><p class="sub">Ahora entras con: ${esc(verUsu(ME))}</p></div><form class="db" id="fmu" novalidate>
    <label class="f">Nuevo usuario para entrar<input id="mus" value="${esc(sugerir(ME.nombres || '', ME.apellidos || '', ME.nomina || '') || verUsu(ME))}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
    <p class="nota">Solo letras sin acento, números o punto, sin espacios. Tu contraseña no cambia. Desde este momento entras con el usuario nuevo en todos tus aparatos.</p>
    <p class="err" id="mue" role="alert"></p>
    <div class="acc"><button class="btn" type="button" id="mcan">Cancelar</button><button class="btn pri" id="mok">Cambiar</button></div></form>`;
  d.showModal(); $('mcan').onclick = () => d.close();
  $('fmu').onsubmit = async e => {
    e.preventDefault();
    const usu = $('mus').value.trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,40}$/.test(usu)) { $('mue').textContent = 'El usuario solo lleva letras sin acento, números o punto, sin espacios.'; return; }
    if (usu === String(ME.usuario || '').toLowerCase()) { d.close(); return; }
    $('mok').disabled = true;
    try { await api.cambiarUsuario(ME.uid, usu); d.close(); try { sessionStorage.setItem('tc:lu', usu.toUpperCase()); } catch (x) {} toast(`Listo. Ahora entras con el usuario «${usu.toUpperCase()}» y la misma contraseña.`); if (listo) listo(); } catch (err) { $('mue').textContent = err.message; $('mok').disabled = false; }
  };
}
function editarColab(u) {
  if (!u) return;
  const p = String(u.nombre || '').trim().split(/\s+/), nom = u.nombres || p[0] || '', ape = u.apellidos || p.slice(1).join(' ');
  const d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>Editar colaborador</h2><p class="sub">Usuario: ${esc(verUsu(u))}</p></div><form class="db" id="fe" novalidate>
    <label class="f">Nombre(s)<input id="en" value="${esc(nom)}" autocomplete="off"></label>
    <label class="f">Apellidos<input id="ea" value="${esc(ape)}" autocomplete="off"></label>
    <label class="f">Puesto<input id="ep" value="${esc(u.puesto || '')}" list="puestos2" autocomplete="off" placeholder="Auxiliar de devoluciones"></label>
    <label class="f">Nombre corto (como se ve en el Monitor)<input id="eco" value="${esc(u.corto || '')}" autocomplete="off" placeholder="${esc(nomCorto(u.nombre || '', {}))}"></label>
    <label class="f">Nómina<input id="enm" value="${esc(u.nomina || '')}" inputmode="numeric" autocomplete="off" placeholder="124179"></label>
    <label class="f">Usuario para entrar<input id="eus" value="${esc(verUsu(u))}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
    <p class="nota" style="margin:-8px 0 12px" id="esug"></p>
    <datalist id="puestos2">${puestosSug().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <p class="nota">Si cambias el usuario, dile a la persona: desde ese momento entra con el nuevo y la misma contraseña.</p>
    <p class="err" id="ee" role="alert"></p>
    <div class="acc"><button class="btn" type="button" id="ecan">Cancelar</button><button class="btn pri" id="eok">Guardar</button></div>
</form>`;
  d.showModal();
  $('ecan').onclick = () => d.close();
  const sug = () => { const x = sugerir($('en').value, $('ea').value, $('enm').value); $('esug').innerHTML = x && x.toLowerCase() !== $('eus').value.trim().toLowerCase() ? `Con la regla (apellidos + nombre + nómina) sería <button type="button" class="lk" id="esb" style="padding:2px 4px">${esc(x)}</button>` : ''; if ($('esb')) $('esb').onclick = () => { $('eus').value = x; sug(); }; };
  ['en', 'ea', 'enm', 'eus'].forEach(k => { $(k).oninput = sug; }); sug();
  $('fe').onsubmit = async e => {
    e.preventDefault();
    const nombres = $('en').value.trim(), apellidos = $('ea').value.trim(), puesto = $('ep').value.trim(), nomina = $('enm').value.trim();
    const usu = $('eus').value.trim().toLowerCase(), cambiaUsu = usu !== String(u.usuario || '').toLowerCase();
    if (cambiaUsu && !/^[a-z0-9._-]{2,40}$/.test(usu)) { $('ee').textContent = 'El usuario solo lleva letras sin acento, números o punto, sin espacios.'; return; }
    if (cambiaUsu && (USU || []).some(x => x.uid !== u.uid && String(x.usuario || '').toLowerCase() === usu)) { $('ee').textContent = 'Ese usuario ya lo tiene otra persona.'; return; }
    if (!nombres || !apellidos) { $('ee').textContent = 'Llena nombre(s) y apellidos.'; return; }
    if (nomina && !/^\d{3,10}$/.test(nomina)) { $('ee').textContent = 'La nómina solo lleva números.'; return; }
    if (nomina && (USU || []).some(x => x.uid !== u.uid && x.nomina === nomina)) { $('ee').textContent = 'Ya hay un colaborador con esa nómina.'; return; }
    $('eok').disabled = true;
    try { if (cambiaUsu) await api.cambiarUsuario(u.uid, usu); await api.editarUsuario(u.uid, { nombres, apellidos, puesto, nomina, corto: $('eco').value }); d.close(); toast(cambiaUsu ? `Datos guardados. Ahora entra con el usuario «${usu.toUpperCase()}».` : 'Datos guardados.'); } catch (err) { $('ee').textContent = err.message; $('eok').disabled = false; }
  };
}
// ---------- recibir listas (encargado) ----------
function vRecibir() {
  // Pestañas: Devolución (calzado), Recolección Boutique y Recolección Pedidos. Las Bases sirven para todas.
  main.innerHTML = `<section class="wrap narrow gen3"><div class="gcab"><h1>Generación</h1>
    <div class="gtabs" role="tablist" aria-label="Tipo de lista">
      <button type="button" role="tab" data-gt="dev">Devolución</button><button type="button" role="tab" data-gt="bou">Recolección Boutique</button><button type="button" role="tab" data-gt="ped">Recolección Pedidos</button></div></div>
    <div class="gpan" id="gp-dev" role="tabpanel">
      <div id="gs-cal">
        <p class="sub">Crea las listas de devolución de calzado y mándalas a tu equipo.</p>
        <div id="genA"></div>
        <details class="gmas"><summary>Más: subir una lista HTML ya hecha</summary>
        <p class="sub" id="rmsg" style="margin-top:8px">Si tienes el HTML de una lista que ya descargaste, súbelo aquí.</p>
        <label class="drop" id="drop"><input type="file" id="rf" accept=".html,.htm,text/html" multiple hidden>${ic('sub', 26)}<b>Subir lista (HTML)</b><span>o arrástrala aquí</span></label></details></div>
</div>
    <div class="gpan" id="gp-bou" role="tabpanel" hidden><p class="sub">Listas de surtido de Boutique: del folio se toma el ID, la talla y las piezas; lo demás sale del DOMMY, el portal y el inventario.</p><div id="genR"></div></div>
    <div class="gpan" id="gp-ped" role="tabpanel" hidden><p class="sub">Listas de recolección de Pedidos: del archivo se toma la tienda, el pedido, el ID, la talla y las piezas; lo demás sale del DOMMY, el portal y el inventario.</p><div id="genP"></div></div>
    <div id="rl"></div>
    <div class="ghoy" id="ghoy"></div>
    <details class="gbx" id="gbx"><summary><span>${fig('ajustes')} Bases</span><small>DOMMY, ubicaciones, curvas, fotos e inventario · sirven para todas las pestañas</small><div class="gfec" id="gfec"></div></summary>
    <div id="genB"></div>
    <div class="invc gb"><div class="gbtit"><b>${fig('tienda')} Existencia en bodegas</b><span id="invf">Revisando…</span></div>
      <p class="nota" style="margin:6px 0 10px">Sube el archivo de inventario del sistema (.txt). En cada pieza de las listas sale el botón <b>Existencia en bodegas</b> con Piso de venta, Inventario en riesgo, Tapanco, Bodega ropa y Recepción.</p>
      <label class="btn" style="width:100%"><input type="file" id="invi" accept=".txt,.tsv,.csv,text/plain" hidden>${ic('sub', 18)}Cargar inventario</label><p class="err" id="inve" role="alert"></p></div>
    <div class="invc gb" id="codc"><div class="gbtit"><b>${fig('ropa')} Códigos de etiquetas de ropa</b><span id="codf">Los que se registraron a mano al escanear</span></div>
      <p class="nota" style="margin:6px 0 10px">Revisa que cada código tenga un ID que exista y una talla de ese ID, y descarga el respaldo en Excel.</p>
      <button class="btn" type="button" id="codb" style="width:100%">Revisar y respaldar códigos</button><div id="codr"></div></div></details></section>`;
  const lsT = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } };
  const tab = (attr, pref, k) => { main.querySelectorAll(`[data-${attr}]`).forEach(b => { const on = b.dataset[attr === 'gt' ? 'gt' : 'gs'] === k; b.setAttribute('aria-selected', on); $(pref + b.dataset[attr === 'gt' ? 'gt' : 'gs']).hidden = !on; }); };
  const ponT = k => { GTAB = k; tab('gt', 'gp-', k); lsT('tc:gen:tab', k); lugarRl(); pintaHoy(); };
  main.querySelector('.gtabs:not(.sub2)').onclick = e => { const b = e.target.closest('[data-gt]'); if (b) ponT(b.dataset.gt); };
  ponT(['dev', 'bou', 'ped'].includes(lsT('tc:gen:tab')) ? lsT('tc:gen:tab') : 'dev');
  // Las bases se abren solas si todavía falta el DOMMY
  api.infoBase('dommy').then(m => { if (!m && $('gbx')) $('gbx').open = true; }).catch(() => {});
  const pintaInv = async () => { const m = await api.infoInventario(); if ($('invf')) $('invf').textContent = m ? `Corte ${m.fecha || '—'} · ${nf(m.n)} IDs${m.por ? ' · subió ' + m.por.split(' ')[0] : ''}` : 'Todavía no se carga ninguno'; };
  pintaInv();
  $('invi').onchange = async () => {
    const file = $('invi').files[0]; $('invi').value = ''; if (!file) return;
    $('inve').textContent = ''; $('invf').textContent = 'Leyendo el archivo…';
    try { const x = leerInventario(new TextDecoder('utf-8').decode(await file.arrayBuffer())); $('invf').textContent = `Guardando ${nf(x.n)} IDs…`;
      await api.guardarInventario(x); toast(`Inventario cargado: ${nf(x.n)} IDs con existencia (corte ${x.fecha}).`); }
    catch (e) { $('inve').textContent = e.message; }
    pintaInv(); pintaFechas();
  };
  $('codb').onclick = revisarCodigos;
  GEN.montar($('genA'), $('genB'));
  GEN.montarRec($('genR'));
  GEN.montarRec($('genP'), 'ped');
  lugarRl(); pintaFechas();
  $('genB').appendChild(main.querySelector('.invc')); $('genB').appendChild($('codc'));
  soltarArchivos($('gbx'));
  const f = $('rf'), d = $('drop');
  f.onchange = () => { leerArchivos(f.files); f.value = ''; };
  d.ondragover = e => { e.preventDefault(); d.classList.add('sobre'); };
  d.ondragleave = () => d.classList.remove('sobre');
  d.ondrop = e => { e.preventDefault(); d.classList.remove('sobre'); leerArchivos(e.dataTransfer.files); };
  $('rl').onclick = e => {
    const pk = e.target.closest('[data-pick]'); if (pk) { const it = RECIB.find(x => x.k === pk.dataset.k); if (it && it.estado !== 'enviando') elegirPersona(it.para, pk, v => { it.para = v; dRecibir(); }); return; }
    const c = e.target.closest('[data-pa]'); if (c) { const it = RECIB.find(x => x.k === c.dataset.k); if (it && it.estado !== 'enviando') { it.para = c.dataset.pa; dRecibir(); } return; }
    const s = e.target.closest('[data-env]'); if (s) enviar(RECIB.find(x => x.k === s.dataset.env));
    const q = e.target.closest('[data-qu]'); if (q) { const i = RECIB.findIndex(x => x.k === q.dataset.qu); if (i >= 0) RECIB.splice(i, 1); dRecibir(); }
  };
  escucharArtefacto();
  leerHash();
}
// En PC, Generación va en tres columnas: subir y Bases, el trabajo, y a quién se le manda. En el celular sigue en una sola.
const PC3 = matchMedia('(min-width:1240px)'); let GTAB = 'dev';
// Las listas por mandar se ven arriba de la revisión en Devolución; en las otras pestañas, abajo
function lugarRl() { const r = $('rl'), c = $('gcwd'); if (!r || !c) return; if (PC3.matches && GTAB === 'dev') { if (c.firstChild !== r) c.prepend(r); } else if (r.nextElementSibling !== $('ghoy')) $('ghoy').before(r); }
PC3.addEventListener('change', lugarRl);
// Lo que ya se mandó hoy en esta pestaña (o el último día que se mandó algo): se ve en PC mientras no hay archivos cargados
function pintaHoy() {
  const o = $('ghoy'); if (!o) return;
  const T = [...new Map([...(TERM || []), ...(LISTAS || [])].map(l => [l.id, l])).values()].filter(l => tipoL(l) === GTAB && !l.cancelada && ms(l.creada)).sort((a, b) => ms(b.creada) - ms(a.creada));
  const dia = t => new Date(ms(t)).toDateString(), hoy = !T.length || hoyR(T[0].creada), L = T.filter(l => dia(l.creada) === dia(T[0].creada));
  const pz = L.reduce((a, l) => a + (l.res?.tot || 0), 0), g = new Set(L.map(l => l.asignado)).size, ti = GTAB === 'bou', hr = t => new Date(ms(t)).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  const html = `<div class="gtit"><div><h2>${hoy ? 'Mandado hoy' : 'Mandado el ' + new Date(ms(T[0].creada)).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}</h2><p class="sub">${hoy ? '' : 'Hoy todavía no se manda nada de aquí. Ese día: '}${L.length ? `${nf(L.length)} ${pl(L.length, 'lista', 'listas')} · ${nf(pz)} ${pl(pz, 'pieza', 'piezas')} · ${nf(g)} ${pl(g, 'persona', 'personas')}` : 'Todavía no se manda ninguna lista de aquí.'}</p></div>${L.length ? '<a class="btn sm" href="#">Ver en Monitor</a>' : ''}</div>
    ${L.length ? `<div class="gtw"><table class="gt"><thead><tr><th>Hora</th><th>${ti ? 'Folio' : 'Lista'}</th>${ti ? '<th>Tienda</th><th>Categoría</th>' : ''}<th>A quién</th><th class="n">Piezas</th></tr></thead><tbody>${L.map(l => `<tr><td>${hr(l.creada)}</td><td><b>${esc(folioMon(l).join(', '))}</b></td>${ti ? `<td>${esc(l.tienda || '')}</td><td>${esc(l.cat || '')}</td>` : ''}<td>${esc((USU || []).find(u => u.uid === l.asignado)?.nombre || l.asignadoNombre || '')}</td><td class="n"><b>${nf(l.res?.tot || 0)}</b></td></tr>`).join('')}</tbody></table></div>` : ''}`;
  if (o.dataset.h !== html) { o.innerHTML = html; o.dataset.h = html; }
}
// De qué fecha es cada base, sin tener que abrir Bases
async function pintaFechas() {
  const [F, inv] = await Promise.all([GEN.fechas(), api.infoInventario().catch(() => null)]), o = $('gfec'); if (!o) return;
  o.innerHTML = [...F, ['Existencia en bodegas', inv && (inv.fecha || 'cargada')]].map(([t, v]) => `<div><b>${t}</b><i${v ? '' : ' class="no"'}>${esc(v || 'falta')}</i></div>`).join('');
}
async function leerArchivos(files) {
  for (const file of files) {
    try { agregar(leerListaHTML(await file.text()), file.name); }
    catch (e) { toast(`${file.name}: ${e.message}`); }
  }
}
let kk = 0;
function agregar(D, origen, id) {
  validarLista(D);
  if (id) { if (vistos.has(id)) return; vistos.add(id); }
  RECIB.unshift({ k: 'r' + (++kk), D, origen, id, estado: 'nueva', para: '', nfo: Object.keys(D.im || {}).length });
  if (ruta() !== 'recibir') location.hash = 'recibir';
  pintar();
}
// Pasos de Generación con su línea de avance: 1 Subir, 2 Revisar, 3 Mandar
function pasoGen(n) { const o = $('gpasos'); if (!o) return; o.dataset.p = n; o.querySelectorAll('li').forEach(li => { li.classList.toggle('hecho', +li.dataset.n < n); li.classList.toggle('ahora', +li.dataset.n === n); }); }
// Arrastrar un archivo a la ventana: las zonas para soltar se iluminan
addEventListener('dragenter', e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) document.body.classList.add('arrastra'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('arrastra'); });
addEventListener('drop', () => document.body.classList.remove('arrastra')); addEventListener('dragend', () => document.body.classList.remove('arrastra'));
function dRecibir() {
  pintaHoy(); GEN.quien();
  if (RECIB.some(x => x.estado !== 'enviada')) pasoGen(3);
  const box = $('rl'); if (!box) return;
  const P = (USU || []).filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const tot = D => { let t = 0; const qi = D.c.findIndex(c => String(c).trim().toLowerCase() === 'piezas'); D.r.forEach(r => { t += qi >= 0 ? parseFloat(r[qi]) || 0 : 1; }); return Math.round(t * 100) / 100; };
  const html = RECIB.map(it => {
    const D = it.D, nfo = it.nfo, p = P.find(u => u.uid === it.para);
    const cab = `<div class="lt"><b>${esc(D.b || D.t || 'Lista')}</b><span class="fe">${esc(fechaCorta(D.d))}</span></div>
      <div class="ln">${nf(D.r.length)} ${pl(D.r.length, 'ID', 'IDs')} · ${nf(tot(D))} piezas · ${nfo ? `${nf(nfo)} fotos` : 'sin fotos'} · ${it.origen === 'artefacto' ? 'desde el artefacto' : esc(it.origen)}</div>`;
    if (it.estado === 'enviada') return `<div class="rc">${cab}<div class="okc">${ic('ok', 22)}<span>Enviada a ${esc(it.a)}. Ya le aparece en su celular.</span></div>
      <div class="bts"><a class="btn sm" href="#">Ver en Monitor</a><button class="btn sm" type="button" data-qu="${it.k}">Quitar de aquí</button></div></div>`;
    if (it.estado === 'enviando') return `<div class="rc">${cab}<div class="prg"><i style="width:${Math.round((it.av || 0) * 100)}%"></i></div><p class="nota">Mandando a ${esc(p?.nombre || '')}…</p></div>`;
    // vista previa: así le llega a la persona elegida (sus pasillos y su tarjeta)
    const pi = D.c.findIndex(c => /^pasillo$/i.test(String(c).trim())), pas = pi >= 0 ? [...new Set(D.r.map(r => String(r[pi] ?? '').trim()).filter(Boolean))].sort(comparaPasillo) : [];
    const prev = p ? `<div class="rprev"><div class="rpq">Así le llega a ${esc(p.nombre.split(' ')[0])}</div><div class="rpm"><div class="rpmh">${avatar(p, 34)}<b>${esc(D.b || D.t || 'Lista')}</b><span class="pct">0<small>%</small></span></div>
      <div class="barra"><i style="width:0"></i></div><div class="ln2"><span class="fal">Faltan <b>${nf(tot(D))}</b> piezas</span><span class="fe">${nf(D.r.length)} IDs</span></div>
      ${pas.length ? `<div class="rpp">Recorre ${pas.length} ${pl(pas.length, 'pasillo', 'pasillos')}: ${pas.slice(0, 8).map(x => `<i>${esc(x)}</i>`).join('')}${pas.length > 8 ? '<i>…</i>' : ''}</div>` : ''}</div></div>` : '';
    return `<div class="rc">${cab}<div class="q">¿A quién se la mandas?</div>
      ${P.length ? campoPersona(it.para, it.k) : '<span class="nota">Primero agrega colaboradores en <a href="#personas">Colaboradores</a>.</span>'}${prev}
      ${it.estado === 'error' ? `<p class="err">${esc(it.msg)}</p>` : ''}
      <button class="btn pri big" type="button" data-env="${it.k}"${p ? '' : ' disabled'}>${p ? `Enviar a ${esc(p.nombre)}` : 'Elige a quién'}</button>
      <p style="margin:10px 0 0"><button class="lk" type="button" data-qu="${it.k}">Descartar</button></p></div>`;
  }).join('');
  // solo se vuelve a pintar si algo cambió (si no, la vista previa parpadea con su animación cada vez que llegan datos)
  if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; }
  $('rmsg').hidden = RECIB.length > 0 && !RECIB.every(x => x.estado === 'enviada');
}
async function enviar(it) {
  if (!it) return;
  const p = (USU || []).find(u => u.uid === it.para); if (!p) return;
  if (!enLinea()) { toast('Sin internet: conéctate para mandar la lista.'); return; }
  it.estado = 'enviando'; it.av = 0; dRecibir();
  try {
    const e = await mandaLista(it.D, p, (n, t) => { it.av = n / t; dRecibir(); }); if (e.fin) throw new Error(`Esta lista ya se le había mandado a ${p.nombre} y ya la terminó. Si hay que repetirla, regrésala a su celular desde Historial.`); if (e.ya) toast(`Esa lista ya estaba en el celular de ${p.nombre}: no se mandó otra vez.`);
    it.estado = 'enviada'; it.a = p.nombre; it.D = { ...it.D, im: {} }; pasoGen(4);   // los tres pasos quedan hechos
    if (it.origen === 'artefacto' && window.opener) { try { window.opener.postMessage({ t: 'tc-enviada', id: it.id, a: p.nombre }, '*'); } catch (e) {} }
  } catch (e) { it.estado = 'error'; it.msg = e.message; }
  dRecibir();
}

// Devoluciones TC abre esta página con #recibir y le pasa la lista por mensaje (window.postMessage).
let escuchando = false;
function escucharArtefacto() {
  if (escuchando || !window.opener) return;
  escuchando = true;
  const ping = () => { try { window.opener.postMessage({ t: 'tc-listo', v: 1 }, '*'); } catch (e) {} };
  ping(); const iv = setInterval(ping, 700); setTimeout(() => clearInterval(iv), 120000);
  addEventListener('message', e => {
    if (e.source !== window.opener) return;
    const x = e.data || {};
    if (x.t === 'tc-lista' && x.D) {
      try { agregar(x.D, 'artefacto', x.id || ''); e.source.postMessage({ t: 'tc-ok', id: x.id }, '*'); } catch (err) { toast(err.message); }
    }
  });
}
// También acepta la lista en la dirección: #recibir=<datos comprimidos>
async function leerHash() {
  const h = location.hash.slice(1); if (!h.startsWith('recibir=')) return;
  try {
    const b = h.slice(8).replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(b), c => c.charCodeAt(0));
    const txt = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    const x = JSON.parse(txt);
    history.replaceState(null, '', location.pathname + location.search + '#recibir');
    agregar(x.D || x, 'artefacto', x.id || '');
  } catch (e) { toast('No se pudo leer la lista que llegó en la dirección.'); }
}

// ---------- cambiar contraseña ----------
// ---------- Buscar: personas, folios, listas e IDs (encargado) ----------
let INDEXADO = false;
// Personas, folios y listas salen mientras se escribe, con lo que la app ya tiene (activas y terminadas en 60 días); las más viejas se piden aparte
// para no leer toda la historia en cada búsqueda. El ID de una pieza se busca al tocar Buscar o al escanear.
const BUS = { q: '', id: null, viejas: null, n: 20 };
function vBuscar() {
  main.innerHTML = `<section class="wrap narrow"><h1>Buscar</h1><p class="sub">Los resultados salen mientras escribes.</p>
    <form class="bus" id="bf"><div class="srch" style="margin:0;flex:1">${ic('buscar', 18)}<input id="bi" type="search" inputmode="search" placeholder="ID, folio, tienda o persona" aria-label="ID, folio, tienda o persona" autocomplete="off"></div>
    <button class="btn pri" type="submit">Buscar</button><button class="btn" type="button" id="besc" aria-label="Escanear código de barras">${ICONO_ESCANER}</button></form>
    <div id="bprep" class="nota"></div><div id="br"></div></section>`;
  const buscar = async q => {
    BUS.q = q = String(q || '').trim(); $('bi').value = q; if (!q) { BUS.id = null; $('br').innerHTML = '<div class="aviso err">Escribe qué buscas o escanea la etiqueta de la pieza.</div>'; return; }
    if (!/^\d{4,}$/.test(q)) { dBuscar(); return; }
    BUS.id = { q, car: true }; dBuscar();
    const r = await api.buscarID(q).then(R => ({ q, R }), e => ({ q, err: e.message })); if (BUS.id && BUS.id.q === q) { BUS.id = r; dBuscar(); }
  };
  $('bi').value = BUS.q; $('bi').oninput = () => { BUS.q = $('bi').value.trim(); BUS.n = 20; if (BUS.id && BUS.id.q !== BUS.q) BUS.id = null; dBuscar(); };
  $('bf').onsubmit = e => { e.preventDefault(); buscar($('bi').value); };
  $('besc').onclick = async () => { const c = await escanear('Apunta al código de barras de la pieza'); if (c) buscar(c); };
  $('br').onclick = async e => {
    if (e.target.closest('[data-bid]')) { buscar(BUS.q); return; }
    if (e.target.closest('[data-bmas]')) { BUS.n += 30; dBuscar(); return; }
    if (e.target.closest('[data-bvie]') && BUS.viejas !== 'car') { BUS.viejas = 'car'; dBuscar(); try { BUS.viejas = (await api.todasListas()) || []; } catch (err) { BUS.viejas = null; toast('No se pudo buscar en las anteriores: ' + err.message); } if (vista === 'buscar') dBuscar(); }
  };
  dBuscar();
  if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => $('bi').focus(), 50);   // en el celular el teclado nunca se abre solo
  // Las listas creadas antes de esta función no tenían índice de IDs: se arma una vez.
  try { if (localStorage.getItem('tc:indexado') === '1') INDEXADO = true; } catch (e) {}
  if (!INDEXADO) (async () => {
    try {
      const L = (await api.todasListas()).filter(l => !l.idx);
      for (let k = 0; k < L.length; k++) { if ($('bprep')) $('bprep').textContent = `Preparando la búsqueda en listas anteriores (${k + 1} de ${L.length})…`; try { await api.indexar(L[k].id); } catch (e) {} }
      INDEXADO = true; try { localStorage.setItem('tc:indexado', '1'); } catch (e) {} if ($('bprep')) $('bprep').textContent = '';
    } catch (e) { if ($('bprep')) $('bprep').textContent = ''; }
  })();
}
function dBuscar() {
  const box = $('br'); if (!box) return; const q = buscable(BUS.q), num = /^\d+$/.test(q); if (!q) { box.innerHTML = ''; return; }
  const tiene = X => X.some(x => buscable(x).includes(q)), vj = Array.isArray(BUS.viejas) ? BUS.viejas : [];
  const P = (USU || []).filter(u => tiene([u.nombre, u.nomina, u.usuario])).sort((x, y) => (y.activo !== false) - (x.activo !== false) || x.nombre.localeCompare(y.nombre));
  const orden = l => l.estado === 'activa' ? (sinMov(l) ? 0 : 1) : 2, fin = l => ms(l.terminada) || ms(l.archivada) || ms(l.creada) || 0;
  const L = [...new Map([...vj, ...(TERM || []), ...(LISTAS || [])].map(l => [l.id, l])).values()].filter(l => tiene([...(l.folios || []), l.tienda, l.mov, l.titulo, l.key, l.asignadoNombre])).sort((x, y) => orden(x) - orden(y) || fin(y) - fin(x));
  const persona = u => { const A = (LISTAS || []).filter(l => l.asignado === u.uid), s = A.filter(sinMov).length;
    return `<a class="bfi" href="#persona=${esc(u.uid)}">${avatar(u, 36)}<span><b>${esc(u.nombre)}</b><small>${u.activo === false ? 'Inactivo' : A.length ? `${nf(A.length)} ${pl(A.length, 'lista activa', 'listas activas')}${s ? `, ${nf(s)} sin avance` : ''}` : esc(u.puesto || 'Sin listas activas')}</small></span><em>Ver ›</em></a>`; };
  const lista = l => { const F = [...new Set((l.folios || []).map(String))].sort((x, y) => y.includes(q) - x.includes(q)), fol = F.length ? F.slice(0, 2).join(', ') + (F.length > 2 ? ` +${F.length - 2}` : '') : '', dev = tipoL(l) === 'dev';
    const n = dev ? titulo(l) : [l.tipo === 'ped' ? titulo(l) : l.tienda || titulo(l), fol].filter(Boolean).join(' · '), u = ms(l.ult);
    const e = l.estado === 'archivada' ? 'cancelada o archivada' : l.estado === 'finalizada' ? 'terminó ' + hace(ms(l.terminada)) : porRev(l) ? 'procesada, por revisar' : sinMov(l) ? 'activa, sin avance ' + dur(Date.now() - u) : u ? 'activa' : 'sin empezar';
    return `<a class="bfi" href="${linkLista(l.id)}"><span><b>${esc(n)}</b><small>${esc(l.asignadoNombre || 'Sin asignar')}, ${esc(e)}${dev ? ' · devolución' : ''}</small></span><em>${dev ? pctL(l) : cifras(l).p}% ›</em></a>`; };
  const I = BUS.id && buscable(BUS.id.q) === q ? BUS.id : null;
  const ids = I ? (I.car ? '<div class="cargando"><span class="spin"></span>Buscando…</div>' : I.err ? `<div class="aviso err">${esc(I.err)}</div>` : `<div class="grid1 bid">${htmlBusqueda(I.q, I.R)}</div>`)
    : num && q.length >= 4 ? `<button type="button" class="bfi" data-bid><span><b>Buscar el ID ${esc(q)}</b><small>En todas las listas: activas, finalizadas y archivadas</small></span><em>›</em></button>` : '<p class="bno">Para buscar una pieza, escribe su ID completo o escanéala.</p>';
  const mas = L.length > BUS.n ? `<button type="button" class="bfi bmas" data-bmas>Ver más (${nf(L.length - BUS.n)})</button>` : '';
  const vie = Array.isArray(BUS.viejas) ? '' : BUS.viejas === 'car' ? '<p class="bno">Buscando en las anteriores…</p>' : '<button type="button" class="bfi bmas" data-bvie>Buscar en las de hace más de 60 días</button>';
  const gFol = `<h2>Folios y listas${L.length ? ' · ' + nf(L.length) : ''}</h2>${!LISTAS || !TERM ? '<p class="bno">Cargando…</p>' : L.length ? L.slice(0, BUS.n).map(lista).join('') : '<p class="bno">Ninguno coincide.</p>'}${mas}${vie}`;
  const gPer = P.length ? `<h2>Personas</h2>${P.slice(0, 8).map(persona).join('')}${P.length > 8 ? `<a class="bfi bmas" href="#personas">Ver todas en Equipo</a>` : ''}` : '', gId = `<h2>IDs</h2>${ids}`;
  const h = `<div class="bgr">${I ? gId + gPer + gFol : gPer + gFol + gId}</div>`; if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; }
}
function htmlBusqueda(q, R) {
  const est = l => l.estado === 'finalizada' ? '<span class="tg hc">Finalizada</span>' : l.estado === 'archivada' ? '<span class="tg hc">Archivada</span>' : '<span class="tg bod">Activa</span>';
  const marca = (m, l) => { const E = ETQ(tipoL(l || {})); const p = [['U', 'u', E[0]], ['B', 'b', E[1]], ['N', 'n', E[2]]].filter(([k]) => m[k] > 0).map(([k, c, n]) => `<span class="${c}"><i></i>${n} <b>${nf(m[k])}</b></span>`); return p.length ? p.join('') : '<span class="pd">Sin marcar</span>'; };
  return R.length ? `<p class="nota">${R.length} ${pl(R.length, 'lista tiene', 'listas tienen')} el ID <b>${esc(q)}</b>.</p>` + R.map(({ l, filas }) => `<article class="li">
      <div class="lt"><b>${esc(titulo(l))}</b><span class="fe">${esc(fechaCorta(l.fecha))}</span></div>${est(l)}
      <div class="ln">${esc(l.asignadoNombre || '')}${l.terminada ? ' · terminó ' + hace(ms(l.terminada)) : ''}</div>
      ${filas.map(f => `<div class="cifras bres">${marca(f.m, l)}${f.pn ? `<span class="pn2">${esc(f.pn)}${f.t ? ' · ' + hace(f.t) : ''}</span>` : ''}</div>`).join('')}
      <div class="bts"><a class="btn sm" href="${linkLista(l.id)}&q=${encodeURIComponent(q)}">${ic('ver', 18)}Ver en la lista</a></div></article>`).join('')
    : `<div class="vacio"><b>No encontré el ID ${esc(q)}.</b>Revisa el número o prueba escaneando la etiqueta.</div>`;
}

// ---------- Historial · Productividad por día (con la meta que tenía cada día) ----------
let PRD = { per: 'semana', D: null, M: null, ab: new Set() };
const claveDia = t => { const d = new Date(t); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
const metaEnDia = (M, dia, uid) => { const k = Object.keys(M).filter(x => x.startsWith('metas_') && x.slice(6) <= dia).sort().pop(), m = (k && M[k]) || M.metas || {}; const v = (m.por || {})[uid]; return +v > 0 ? +v : +m.general || 0; };
function vProductividad() {
  syncHF(); main.innerHTML = `<section class="wrap reps">${histHead('d')}
    <div id="pbody" style="margin-top:14px">${SKEL()}</div></section>`;
  const cargar = async () => { $('pbody').innerHTML = SKEL(); try { const d = iniPer(PRD.per); [PRD.D, PRD.M, PRD.L] = await Promise.all([api.prodRango(d ? claveDia(d) : '0'), api.metasHistorial(), api.todasListas(d || 0).catch(() => [])]); PRD.H = new Map();
    (PRD.L || []).forEach(l => { const a0 = ms(l.t0) || ms(l.creada), a1 = ms(l.t1) || ms(l.terminada); if (!l.asignado || !a1) return; const k = l.asignado + '_' + claveDia(a1), h = PRD.H.get(k) || { i: 0, f: 0 }; if (a0 && (!h.i || a0 < h.i)) h.i = a0; if (a1 > h.f) h.f = a1; PRD.H.set(k, h); });
    pintaPrd(); } catch (e) { $('pbody').innerHTML = `<div class="aviso err">${esc(e.message)}</div>`; } };
  $('pbody').addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.dia; if (k) e.target.open ? PRD.ab.add(k) : PRD.ab.delete(k); }, true);
  cargar();
}
function pintaPrd() {
  const box = $('pbody'); if (!box || !PRD.D) return;
  if (!USU) { box.innerHTML = SKEL(); return; }
  const U = new Map(colabsHist().map(u => [u.uid, u])), P = new Map();
  const fd = finPer() === Infinity ? '99999999' : claveDia(finPer() - 1);
  PRD.D.filter(x => U.has(x.uid) && x.d <= fd && (!HF.col || x.uid === HF.col)).forEach(x => { const a = P.get(x.d) || []; a.push(x); P.set(x.d, a); });
  const dias = [...P.keys()].sort().reverse();
  box.innerHTML = dias.length ? dias.map(d => {
    const F = P.get(d).map(x => ({ u: U.get(x.uid), h: (PRD.H && PRD.H.get(x.uid + '_' + d)) || null, pz: Math.max(0, +x.pz || 0), meta: metaEnDia(PRD.M || {}, d, x.uid) })).sort((a, b) => b.pz - a.pz);
    const tot = F.reduce((a, f) => a + f.pz, 0), metaT = F.reduce((a, f) => a + f.meta, 0), ok = F.filter(f => f.meta && f.pz >= f.meta).length, nm = F.filter(f => f.meta).length;
    const f0 = new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)), tt0 = f0.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' }), tt = tt0.charAt(0).toUpperCase() + tt0.slice(1);
    return `<details class="prom" data-dia="${d}"${PRD.ab.has(d) ? ' open' : ''}><summary><span class="prmt"><b>${esc(tt)}</b><small>${nm ? `${ok} de ${nm} ${pl(nm, 'cumplió su meta', 'cumplieron su meta')}` : 'Sin meta ese día'}</small></span><span class="prmv">${nf(tot)}<small>${metaT ? 'de ' + nf(metaT) : 'pz'}</small></span><span class="chev" aria-hidden="true">›</span></summary>
      <div class="prl">${F.map(({ u, pz, meta, h }) => `<div class="prr"><span class="pra">${avatar(u, 30)}</span><span class="prn"><b>${esc(String(u.nombre).split(' ')[0])}${tagIna(u)}</b>${barraMeta(pz, meta)}${h ? `<small class="prh">Inicio ${fh(h.i)} · Fin ${fh(h.f)}</small>` : ''}</span><span class="prv"><b>${nf(pz)}</b><small>${meta ? Math.round(pz / meta * 100) + '% de ' + nf(meta) : 'pz'}</small></span></div>`).join('')}</div></details>`; }).join('')
    : `<div class="vacio"><b>No hay productividad registrada en este periodo.</b>Elige otro periodo arriba.</div>`;
}
// ---------- Reportes (encargado) ----------
let REP = { per: 'hoy', L: null, tipo: 'dev', sub: 'cal' };
// Un solo cálculo para Terminadas, Por colaborador, Estadísticas y Excel: procesadas es lo que sí se trabajó; lo que la lista
// dejó sin trabajar (o sin resolver en bodega) va aparte como pendiente y no cuenta.
const hechasL = l => { const r = l.res || {}; return Math.round(trabajadas(r, tipoL(l) !== 'dev') * 100) / 100; };
const pendL = l => Math.max(0, Math.round(((l.res?.tot || 0) - hechasL(l)) * 100) / 100);
// Listas del Historial en el periodo y con el colaborador elegido. Las canceladas y las que regresaron al celular no cuentan.
const enHist = l => ms(l.terminada) && (l.estado === 'finalizada' || (l.estado === 'archivada' && !l.cancelada)) && ms(l.terminada) >= iniPer(HF.per) && enHF(ms(l.terminada), l.asignado);
const okRep = l => REP.tipo === 'dev' ? (REP.sub === 'gen' || modDe(l) === REP.sub) : tipoL(l) === REP.tipo;
const esRopaRep = () => REP.tipo === 'dev' && REP.sub === 'ropa';
const esGenRep = () => REP.tipo === 'dev' && REP.sub === 'gen';
const iniPer = p => { if (p === 'rango') return HF.d0 || 0; const d = new Date(); d.setHours(0, 0, 0, 0); if (p === 'semana') d.setDate(d.getDate() - 6); if (p === 'lunes' || p === 'pasada') d.setDate(d.getDate() - (d.getDay() + 6) % 7 - (p === 'pasada' ? 7 : 0)); if (p === 'mes') d.setDate(1); return p === 'todo' ? 0 : d.getTime(); };
const PERS = [['hoy', 'Hoy'], ['semana', 'Últimos 7 días'], ['lunes', 'Esta semana'], ['pasada', 'Semana pasada'], ['mes', 'Este mes'], ['todo', 'Todo']];
// Tipos de lista (para separar Mis listas, Estadísticas y Reportes)
const TIPOS = [['dev', 'Devolución'], ['bou', 'Boutique'], ['ped', 'Pedidos']];
const tipoL = l => l.tipo === 'rec' ? 'bou' : l.tipo === 'ped' ? 'ped' : 'dev';
const tipoC = k => k === 'bou' ? 'rec' : k === 'ped' ? 'ped' : '';   // para los nombres Surtido / Solicitado / No encontrado
const ETQ = k => k === 'dev' ? ['Ubicado', 'Bodega', 'No ubicado'] : ['Surtido', 'Solicitado', 'Negado'];
const tabsTipo = (id, sel) => `<div class="gtabs" id="${id}" role="tablist" aria-label="Tipo de lista">${TIPOS.map(([k, t]) => `<button type="button" role="tab" data-tt="${k}" aria-selected="${sel === k}" aria-label="${k === 'dev' ? t : 'Recolección ' + t}">${k === 'dev' ? '' : '<small>Recolección</small>'}${t}</button>`).join('')}</div>`;
function vReportes() {
  syncHF(); main.innerHTML = `<section class="wrap reps">${histHead('r', `<button class="btn" type="button" id="rxl">${ic('baja', 18)}Excel</button>`)}
    <div id="rbody" style="margin-top:14px">${SKEL()}</div>
    </section>`;
  const cargar = async () => { $('rbody').innerHTML = SKEL(); try { const ya = REP.L && REP.cargD !== undefined && iniPer(REP.per) >= REP.cargD;
    const [L] = await Promise.all([ya ? REP.L : api.todasListas(REP.per === 'todo' ? 0 : iniPer(REP.per)), ['ropa', 'gen'].includes(HF.pro) ? ropaHist() : null]); REP.L = L; if (!ya) { REP.cargado = REP.per; REP.cargD = iniPer(REP.per); } pintaRep(); } catch (e) { $('rbody').innerHTML = `<div class="aviso err">${esc(e.message)}</div>`; } };
  ropaWatch();
  $('rxl').onclick = excel;
  cargar();
}
function datosRep() {
  const T = (REP.L || []).filter(l => okRep(l) && enHist(l)).sort((a, b) => ms(b.terminada) - ms(a.terminada));
  const P = new Map();
  T.forEach(l => {
    const k = l.asignado || '?', p = P.get(k) || { uid: k, nombre: l.asignadoNombre || '—', n: 0, pz: 0, pe: 0, ped: 0, U: 0, B: 0, N: 0, act: 0, tot: 0, conT: 0 };
    const r = l.res || {}; p.n++; p.pz += hechasL(l); p.pe += pendL(l); p.ped += r.tot || 0; p.U += r.U || 0; p.B += r.B || 0; p.N += r.N || 0;
    const a0 = ms(l.t0) || ms(l.creada), a1 = ms(l.t1) || ms(l.terminada); if (a0 && (!p.ini || a0 < p.ini)) p.ini = a0; if (a1 && a1 > (p.fin || 0)) p.fin = a1;
    if (ms(l.t0) && l.act > 0) { p.act += l.act; p.tot += Math.max(0, ms(l.t1) - ms(l.t0)); p.conT++; p.pzT = (p.pzT || 0) + hechasL(l); p.suT = (p.suT || 0) + (r.U || 0); }
    P.set(k, p);
  });
  const per = [...P.values()].map(p => ({ ...p, pzh: p.act > 60000 ? (p.pzT || 0) / (p.act / 3600000) : 0, suh: p.act > 60000 ? (p.suT || 0) / (p.act / 3600000) : 0, prom: p.conT ? p.tot / p.conT : 0 })).sort((a, b) => b.pz - a.pz);
  const sum = k => per.reduce((s, p) => s + (p[k] || 0), 0);
  const act = sum('act'), pzT = sum('pzT'), suT = sum('suT'), conT = sum('conT');
  return { T, per, tot: { n: T.length, pz: sum('pz'), pe: sum('pe'), ped: sum('ped'), suh: act > 60000 ? suT / (act / 3600000) : 0, U: sum('U'), B: sum('B'), N: sum('N'), pzh: act > 60000 ? pzT / (act / 3600000) : 0, prom: conT ? sum('tot') / conT : 0 },
    act: (LISTAS || []).filter(okRep) };
}
// Reporte general de devolución: calzado + ropa juntos, por colaborador
function datosGenRep() {
  const C = datosRep(), R = datosRopaRep(), M = new Map();
  C.per.forEach(p => M.set(p.uid, { uid: p.uid, nombre: p.nombre, cal: p.pz, ropa: 0 }));
  R.per.forEach(p => { const x = M.get(p.uid) || { uid: p.uid, nombre: p.nombre, cal: 0, ropa: 0 }; x.ropa += p.ok; M.set(p.uid, x); });
  const per = [...M.values()].map(p => ({ ...p, tot: p.cal + p.ropa })).sort((a, b) => b.tot - a.tot);
  return { per, cal: per.reduce((a, p) => a + p.cal, 0), ropa: per.reduce((a, p) => a + p.ropa, 0) };
}
function pintaGenRep(box) {
  if (!HR && !RSES) { box.innerHTML = SKEL(); return; }
  const { per, cal, ropa } = datosGenRep(), tot = cal + ropa, usu = uid => (USU || []).find(u => u.uid === uid), mx = Math.max(1, ...per.map(p => p.tot)), mejor = per[0];
  box.innerHTML = tot ? `<div class="rsum"><article class="rsc r1"><small>Resumen del periodo</small><b>${nf(tot)}</b><span>piezas procesadas de devolución</span><em>Calzado ${nf(cal)} · Ropa ${nf(ropa)}</em></article>
    ${mejor ? `<article class="rsc r2"><small>Quién procesó más</small><div class="rscp">${avatar(usu(mejor.uid) || { nombre: mejor.nombre }, 54)}<div><b>${esc(String(mejor.nombre).split(' ')[0])}</b><span>${nf(mejor.tot)} piezas</span></div></div><em>Calzado ${nf(mejor.cal)} · Ropa ${nf(mejor.ropa)}</em></article>` : ''}</div>
    <h2 class="h2s" style="margin-top:22px">Por colaborador</h2><div class="rtab">${per.map((p, i) => `<article class="rcol" style="--d:${i * 60}ms">
      <header>${avatar(usu(p.uid) || { nombre: p.nombre }, 40)}<div><b>${esc(p.nombre)}${tagIna(usu(p.uid))}</b><small>${nf(p.tot)} piezas procesadas</small></div></header>
      <div class="rbar"><i style="width:${Math.round(p.tot / mx * 100)}%"></i></div>
      <dl><div><dt>Calzado</dt><dd>${nf(p.cal)}</dd></div><div><dt>Ropa</dt><dd>${nf(p.ropa)}</dd></div><div><dt>Total</dt><dd class="u">${nf(p.tot)}</dd></div></dl></article>`).join('')}</div>`
    : `<div class="vacio"><b>No hay piezas procesadas en este periodo.</b>Elige otro periodo arriba.</div>`;
}
// Sesiones de ropa terminadas en el periodo: las mismas en Terminadas y en Por colaborador
const ropasHist = () => { const t = s => ms(s.fin || s.act || s.creada), d0 = iniPer(HF.per); return (HR || RSES || []).filter(s => s.n > 0 && !s.cancelada && ropaFin(s) && t(s) >= d0 && enHF(t(s), s.de)); };
// Reporte de ropa: sesiones de escaneo del periodo (las más recientes, hasta 60)
function datosRopaRep() {
  const S = ropasHist().sort((a, b) => ms(b.creada) - ms(a.creada)), P = new Map();
  S.forEach(s => { const p = P.get(s.de) || { uid: s.de, nombre: s.deNombre || '—', ses: 0, n: 0, ok: 0 }; p.ses++; p.n += s.n; p.ok += s.ok || 0; P.set(s.de, p); });
  const per = [...P.values()].sort((a, b) => b.ok - a.ok), n = S.reduce((a, s) => a + s.n, 0), ok = S.reduce((a, s) => a + (s.ok || 0), 0);
  return { S, per, n, ok };
}
function pintaRopaRep(box) {
  if (!HR && !RSES) { box.innerHTML = SKEL(); return; }
  const { S, per, n, ok } = datosRopaRep(), usu = uid => (USU || []).find(u => u.uid === uid), mx = Math.max(1, ...per.map(p => p.ok)), pc = n ? Math.round(ok / n * 100) : 0;
  box.innerHTML = S.length ? `<div class="rsum"><article class="rsc r1"><small>Resumen del periodo</small><b>${nf(ok)}</b><span>piezas procesadas en ${nf(S.length)} ${pl(S.length, 'sesión', 'sesiones')}</span><em>${nf(n)} escaneadas · ${pc}% procesado</em></article></div>
    <h2 class="h2s" style="margin-top:22px">Por colaborador</h2><div class="rtab">${per.map((p, i) => `<article class="rcol" style="--d:${i * 60}ms">
      <header>${avatar(usu(p.uid) || { nombre: p.nombre }, 40)}<div><b>${esc(p.nombre)}${tagIna(usu(p.uid))}</b><small>${nf(p.ses)} ${pl(p.ses, 'sesión', 'sesiones')} · ${nf(p.ok)} procesadas</small></div></header>
      <div class="rbar"><i style="width:${Math.round(p.ok / mx * 100)}%"></i></div>
      <dl><div><dt>Escaneadas</dt><dd>${nf(p.n)}</dd></div><div><dt>Procesadas</dt><dd class="u">${nf(p.ok)}</dd></div><div><dt>Por procesar</dt><dd class="b">${nf(p.n - p.ok)}</dd></div></dl></article>`).join('')}</div>
    <h2 class="h2s" style="margin-top:22px">Sesiones del periodo</h2><div class="rtw"><table class="rtb"><thead><tr><th>Colaborador</th><th>Piezas</th><th>Procesadas</th><th>Estado</th><th>Inicio</th><th>Fin</th></tr></thead><tbody>
      ${S.map(s => `<tr data-href="#ropa=${esc(s.id)}"><td><b>${esc(nomCorto(s.deNombre || ''))}</b></td><td class="num">${nf(s.n)}</td><td class="num">${nf(s.ok || 0)}</td><td>${ropaFin(s) ? 'Terminada' : 'En curso'}</td><td class="num">${fh(ms(s.creada))}</td><td class="num">${ropaFin(s) ? fh(ms(s.fin || s.act)) : '—'}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="vacio"><b>No hay sesiones de ropa en este periodo.</b>Elige otro periodo arriba.</div>`;
  box.querySelectorAll('tr[data-href]').forEach(t => t.onclick = () => { location.href = t.dataset.href; });
}
let REPORD = { k: 't', d: -1 };
const tdPend = l => pendL(l) ? `<br><small class="tpe">${nf(pendL(l))} pend.</small>` : '';
function pintaRep() {
  const box = $('rbody'); if (!box) return;
  if (esRopaRep()) return pintaRopaRep(box);
  if (!REP.L) return;
  if (esGenRep()) return pintaGenRep(box);
  const { T, per, tot, act } = datosRep(), mx = Math.max(1, ...per.map(p => p.pz));
  const n1 = x => x ? (Math.round(x * 10) / 10).toLocaleString('es-MX') : '—';
  const usu = uid => (USU || []).find(u => u.uid === uid);
  const E = ETQ(REP.tipo), rec = REP.tipo !== 'dev', base = rec ? tot.ped : tot.pz, pc = x => base ? Math.round(x / base * 100) : 0;
  // --- B: resumen en tarjetas que se deslizan ---
  const mejor = per[0], dias = new Map();
  T.forEach(l => { const d = new Date(ms(l.terminada)); d.setHours(0, 0, 0, 0); dias.set(+d, (dias.get(+d) || 0) + hechasL(l)); });
  const fuerte = [...dias.entries()].sort((x, y) => y[1] - x[1])[0];
  const cards = [
    `<article class="rsc r1"><small>Resumen del periodo</small><b>${nf(tot.pz)}</b><span>piezas procesadas en ${nf(tot.n)} ${pl(tot.n, 'lista', 'listas')}${tot.pe ? ` · ${nf(tot.pe)} ${pl(tot.pe, 'quedó pendiente', 'quedaron pendientes')}` : ''}</span><em>${n1(tot.pzh)} procesadas por hora${rec ? ` · ${n1(tot.suh)} surtidas por hora` : ` · ${tot.prom ? dur(tot.prom) : '—'} por lista`}</em></article>`,
    mejor ? `<article class="rsc r2"><small>Quién procesó más</small><div class="rscp">${avatar(usu(mejor.uid) || { nombre: mejor.nombre }, 54)}<div><b>${esc(String(mejor.nombre).split(' ')[0])}</b><span>${nf(mejor.pz)} piezas · ${nf(mejor.n)} ${pl(mejor.n, 'lista', 'listas')}</span></div></div><em>${n1(mejor.pzh)} procesadas por hora</em></article>` : '',
    fuerte ? `<article class="rsc r3"><small>El día más fuerte</small><b>${new Date(fuerte[0]).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' })}</b><span>${nf(fuerte[1])} piezas procesadas</span></article>` : '',
    tot.pz ? `<article class="rsc r4"><small>Resultado</small><div class="rscd"><i style="--u:${pc(tot.U)};--b:${pc(tot.B)}"></i><ul><li class="u">${E[0]} <b>${pc(tot.U)}%</b></li><li class="b">${E[1]} <b>${pc(tot.B)}%</b></li><li class="n">${E[2]} <b>${pc(tot.N)}%</b></li></ul></div></article>` : '',
  ].filter(Boolean);
  // --- A: gráfica por día (o por hora si es "Hoy") ---
  let ini = iniPer(REP.per) || (T.length ? Math.min(...T.map(l => ms(l.terminada))) : Date.now());
  const porHora = REP.per === 'hoy' || Date.now() - ini < 864e5; if (porHora) { const d0 = new Date(); d0.setHours(0, 0, 0, 0); ini = +d0; } else { const d0 = new Date(ini); d0.setHours(0, 0, 0, 0); ini = +d0; }
  const nB = porHora ? 24 : Math.max(2, Math.min(62, Math.ceil((Date.now() - ini) / 864e5)));
  const B = Array(nB).fill(0);
  T.forEach(l => { const t = ms(l.terminada); const k = porHora ? new Date(t).getHours() : Math.floor((t - ini) / 864e5); if (k >= 0 && k < nB) B[k] += hechasL(l); });
  const mB = Math.max(1, ...B), W = 320, H = 120, px = i => (i / (nB - 1)) * W, py = v => H - 8 - (v / mB) * (H - 20);
  const lin = B.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
  const etq = i => porHora ? i + ':00' : new Date(ini + i * 864e5).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  const graf = tot.pz ? `<div class="rgraf"><div class="rgt"><b>Piezas ${porHora ? 'por hora' : 'por día'}</b><small>máximo ${nf(mB)}</small></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rgg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--ac)" stop-opacity=".35"/><stop offset="1" stop-color="var(--ac)" stop-opacity="0"/></linearGradient></defs>
    <path class="rga" d="${lin} L${W},${H} L0,${H} Z" fill="url(#rgg)"/><path class="rgl" d="${lin}" pathLength="100"/></svg>
    <div class="rgx"><span>${etq(0)}</span><span>${etq(Math.floor((nB - 1) / 2))}</span><span>${etq(nB - 1)}</span></div></div>` : '';
  // --- C: tabla limpia de las listas, se ordena tocando el encabezado ---
  const val = { l: l => titulo(l).toLowerCase(), c: l => (l.asignadoNombre || '').toLowerCase(), p: hechasL, d: l => ms(l.t0) ? ms(l.t1) - ms(l.t0) : 0, t: l => ms(l.terminada), i: l => ms(l.t0) };
  const TO = [...T].sort((x, y) => { const a1 = val[REPORD.k](x), b1 = val[REPORD.k](y); return (a1 > b1 ? 1 : a1 < b1 ? -1 : 0) * REPORD.d; });
  const th = (k, t) => `<th><button type="button" data-ord="${k}" aria-sort="${REPORD.k === k ? (REPORD.d > 0 ? 'ascending' : 'descending') : 'none'}">${t}${REPORD.k === k ? (REPORD.d > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
  box.innerHTML = (cards.length ? `<div class="rsum" id="rsum">${cards.join('')}</div><div class="rdots" id="rdots">${cards.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : '')
    + graf
    + `<h2 class="h2s" style="margin-top:22px">Por colaborador</h2>`
    + (per.length ? `<div class="rtab">${per.map((p, i) => `<article class="rcol" style="--d:${i * 60}ms">
      <header>${avatar(usu(p.uid) || { nombre: p.nombre }, 40)}<div><b>${esc(p.nombre)}${tagIna(usu(p.uid))}</b><small>${nf(p.n)} ${pl(p.n, 'lista', 'listas')} · ${nf(p.pz)} piezas</small></div></header>
      <div class="rbar"><i style="width:${Math.round(p.pz / mx * 100)}%"></i></div>
      <dl><div><dt>Procesadas por hora</dt><dd>${n1(p.pzh)}</dd></div>${rec ? `<div><dt>Surtidas por hora</dt><dd>${n1(p.suh)}</dd></div>` : `<div><dt>Promedio por lista</dt><dd>${p.prom ? dur(p.prom) : '—'}</dd></div>`}<div><dt>Tiempo activo</dt><dd>${p.act ? dur(p.act) : '—'}</dd></div>
      ${rec ? `<div><dt>% Surtido</dt><dd>${pctPed(p.U, p.ped)}%</dd></div><div><dt>Promedio por lista</dt><dd>${p.prom ? dur(p.prom) : '—'}</dd></div><div><dt>Pedidas</dt><dd>${nf(p.ped)}</dd></div>` : ''}
      <div><dt>Inicio</dt><dd class="hf">${fh(p.ini)}</dd></div><div><dt>Fin</dt><dd class="hf">${fh(p.fin)}</dd></div><div><dt>Pendientes</dt><dd>${nf(p.pe)}</dd></div>
      <div><dt>${E[0]}</dt><dd class="u">${nf(p.U)}</dd></div><div><dt>${E[1]}</dt><dd class="b">${nf(p.B)}</dd></div><div><dt>${E[2]}</dt><dd class="n">${nf(p.N)}</dd></div></dl></article>`).join('')}</div>`
    : `<div class="vacio"><b>No hay listas terminadas en este periodo.</b>Elige otro periodo arriba.</div>`)
    + (act.length ? `<p class="nota mas">En curso ahora: ${act.length} ${pl(act.length, 'lista activa', 'listas activas')} con ${nf(act.reduce((s, l) => s + faltan(l), 0))} piezas por procesar (se cuentan cuando las terminen).</p>` : '')
    + (T.length ? `<h2 class="h2s" style="margin-top:22px">Listas del periodo</h2><div class="rtw"><table class="rtb"><thead><tr>${th('l', 'Lista')}${th('c', 'Colaborador')}${th('p', 'Piezas')}${th('d', 'Tiempo')}${th('i', 'Inicio')}${th('t', 'Terminó')}</tr></thead><tbody>
      ${TO.map(l => `<tr data-href="${linkLista(l.id)}"><td><b>${esc(titulo(l))}</b></td><td>${esc(nomCorto(l.asignadoNombre || ''))}</td><td class="num">${nf(hechasL(l))}${tdPend(l)}</td><td class="num">${ms(l.t0) ? dur(ms(l.t1) - ms(l.t0)) : '—'}</td><td class="num">${fh(ms(l.t0))}</td><td class="num">${fh(ms(l.t1) || ms(l.terminada))}</td></tr>`).join('')}</tbody></table></div>` : '');
  const rs = $('rsum'); if (rs) rs.onscroll = () => { const k = Math.round(rs.scrollLeft / (rs.firstElementChild.offsetWidth + 12)); $('rdots').querySelectorAll('i').forEach((x, i) => x.classList.toggle('on', i === k)); };
  box.querySelectorAll('[data-ord]').forEach(b => b.onclick = () => { const k = b.dataset.ord; REPORD = { k, d: REPORD.k === k ? -REPORD.d : (k === 'l' || k === 'c' ? 1 : -1) }; pintaRep(); });
  box.querySelectorAll('tr[data-href]').forEach(t => t.onclick = () => { location.href = t.dataset.href; });
}
// Arrastrar y soltar archivos en cualquier botón de carga (label con input file) dentro de "caja"
function soltarArchivos(caja) {
  if (!caja || caja.dataset.drop) return; caja.dataset.drop = '1';
  const zona = e => { const l = e.target.closest && e.target.closest('label'); return l && caja.contains(l) && l.querySelector('input[type=file]') ? l : null; };
  caja.addEventListener('dragover', e => { const l = zona(e); if (!l) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; caja.querySelectorAll('.soltando').forEach(x => x !== l && x.classList.remove('soltando')); l.classList.add('soltando'); });
  caja.addEventListener('dragleave', e => { const l = zona(e); if (l && !l.contains(e.relatedTarget)) l.classList.remove('soltando'); });
  caja.addEventListener('drop', e => { const l = zona(e); if (!l) return; e.preventDefault(); l.classList.remove('soltando');
    const inp = l.querySelector('input[type=file]'), fs = [...(e.dataTransfer.files || [])]; if (!fs.length || inp.disabled) return;
    const dt = new DataTransfer(); (inp.multiple ? fs : fs.slice(0, 1)).forEach(f => dt.items.add(f)); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); });
}
// Códigos de etiquetas registrados a mano: validar ID y talla, y descargar respaldo
async function revisarCodigos() {
  const b = $('codb'), out = $('codr'); b.disabled = true; b.textContent = 'Revisando…'; out.innerHTML = '';
  try {
    const [C, inv, EQ, R] = await Promise.all([api.listarCodigos(), api.inventario ? api.inventario().catch(() => null) : null, api.tallasEq ? api.tallasEq() : {}, api.leerBase ? api.leerBase('ropa').catch(() => null) : null]);
    const txt = (inv && inv.txt) || '', IX = (R && R.M) || {}, nT = v => String(parseFloat(v));
    const nom = uid => ((USU || []).find(u => u.uid === uid) || {}).nombre || '';
    const F = (C || []).map(x => { const TS = tallasDe(txt, x.id, EQ), existe = !!IX[x.id] || TS.length > 0 || (txt && existenciaDe(txt, x.id).hay);
      const tal = TS.find(([t]) => nT(t) === nT(x.ta)), eq = tal && tal[1] !== tal[0] ? tal[1] : '';
      const est = !/^\d{5,8}$/.test(String(x.id)) ? 'ID mal escrito' : !existe ? 'El ID no existe' : !isFinite(parseFloat(x.ta)) ? 'Talla con letra' : TS.length && !tal ? 'Talla que el ID no tiene' : !TS.length ? 'Sin tallas para comparar' : 'Correcto';
      return { 'Código de etiqueta': x.c, ID: x.id, 'Talla sistema': x.ta, 'Talla eq': eq, 'Código en TXT': isFinite(parseFloat(x.ta)) ? x.id + String(Math.round(parseFloat(x.ta) * 2)).padStart(2, '0') + '$' : '', 'Descripción': (IX[x.id] && IX[x.id][1]) || '', 'Tallas del ID': TS.map(([t, e]) => e !== t ? `${e} (${t})` : t).join(', '), Estado: est, 'Registró': nom(x.por), Fecha: x.t ? new Date(ms(x.t)).toLocaleString('es-MX') : '' }; });
    const mal = F.filter(f => !['Correcto', 'Sin tallas para comparar'].includes(f.Estado)), dud = F.filter(f => f.Estado === 'Sin tallas para comparar');
    out.innerHTML = `<p class="nota" style="margin:10px 0 6px"><b>${nf(F.length)}</b> códigos · <b style="color:var(--ok)">${nf(F.length - mal.length - dud.length)}</b> correctos · <b style="color:var(--err)">${nf(mal.length)}</b> con error · ${nf(dud.length)} sin tallas para comparar (el ID existe, pero no hay inventario de sus tallas)</p>
      ${mal.length ? `<div class="tblw"><table class="tbl"><thead><tr><th>Código</th><th>ID</th><th>Talla</th><th>Problema</th><th>Registró</th><th></th></tr></thead><tbody>${mal.map(f => `<tr><td>${esc(f['Código de etiqueta'])}</td><td><b>${esc(f.ID)}</b></td><td>${esc(f['Talla sistema'])}</td><td>${esc(f.Estado)}${f['Tallas del ID'] ? `<br><small>Tallas: ${esc(f['Tallas del ID'])}</small>` : ''}</td><td>${esc(f['Registró'])}</td><td><button class="btn" type="button" data-codfix="${esc(f['Código de etiqueta'])}">Corregir</button></td></tr>`).join('')}</tbody></table></div>` : (F.length ? '<p class="aviso ok" style="margin:6px 0">Todos los códigos revisables están bien.</p>' : '')}
      ${F.length ? '<button class="btn" type="button" id="codx" style="width:100%;margin-top:8px">Descargar respaldo (Excel)</button>' : ''}`;
    out.querySelectorAll('[data-codfix]').forEach(bt => bt.onclick = () => { const c = bt.dataset.codfix, f = F.find(x => x['Código de etiqueta'] === c), d = $('dlg');
      d.innerHTML = `<div class="dh"><h2>Corregir código</h2></div><form class="db" id="cfx" autocomplete="off"><p class="nota" style="margin:0 0 8px">Etiqueta ${esc(c)}</p>
        <label class="fld">ID<input id="cfi" inputmode="numeric" value="${esc(f.ID)}" required></label><label class="fld">Talla (número o letra)<input id="cft" value="${esc(f['Talla sistema'])}" required maxlength="6"></label><p class="err" id="cfe" role="alert"></p>
        <div class="acc rnacc"><button class="btn" type="button" id="cfn">Cancelar</button><button class="btn pri" type="submit">Guardar</button></div></form>`;
      d.showModal(); $('cfn').onclick = () => d.close();
      $('cfx').onsubmit = async ev => { ev.preventDefault(); const id = $('cfi').value.replace(/\D/g, ''), t0 = $('cft').value.trim().replace(',', '.').toUpperCase(), TS = tallasDe(txt, id, EQ);
        if (!/^\d{5,8}$/.test(id)) { $('cfe').textContent = 'El ID son 7 números.'; return; }
        if (!IX[id] && !TS.length && !(txt && existenciaDe(txt, id).hay)) { $('cfe').textContent = `El ID ${id} no existe en la base de ropa ni en el inventario.`; return; }
        let ta = /^\d+(\.\d)?$/.test(t0) ? t0 : (TS.filter(([, e]) => String(e).toUpperCase() === t0).map(([t]) => t)[0] || null);
        if (!ta) { $('cfe').textContent = TS.length ? `El ID ${id} no tiene talla ${t0}. Sus tallas: ${TS.map(([t, e]) => e !== t ? `${e} (${t})` : t).join(', ')}.` : 'Escribe la talla en número.'; return; }
        const n = parseFloat(ta); ta = Number.isInteger(n) ? String(n).padStart(2, '0') : n.toFixed(1);
        try { await api.guardarCodigo(c, { id, ta }); d.close(); toast('Código corregido.'); revisarCodigos(); } catch (e) { $('cfe').textContent = e.message; } }; });
    if ($('codx')) $('codx').onclick = async () => { try { if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'libs/xlsx-0.20.3.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('No se pudo cargar Excel.')); document.head.appendChild(s); });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(F), 'Códigos'); const d = new Date(), p2 = n => String(n).padStart(2, '0'), nArch = `Respaldo códigos ropa ${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()}.xlsx`;
      if (window.tcNativa && window.tcGuardar) window.tcGuardar(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nArch); else XLSX.writeFile(wb, nArch); } catch (e) { toast(e.message); } };
  } catch (e) { out.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  b.disabled = false; b.textContent = 'Revisar y respaldar códigos';
}
async function excel() {
  if (!REP.L && !esRopaRep()) return;
  if (esGenRep() && !HR && !RSES) return;
  const b = $('rxl'); b.disabled = true; const t0 = b.innerHTML; b.textContent = 'Preparando…';
  try {
    if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'libs/xlsx-0.20.3.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('No se pudo cargar el generador de Excel. Revisa el internet.')); document.head.appendChild(s); });
    const GG = esGenRep() ? datosGenRep() : null, RR = esRopaRep() ? datosRopaRep() : null, { T, per } = RR || GG ? { T: [], per: [] } : datosRep(), mn = x => x ? Math.round(x / 60000) : '', f = t => t ? new Date(t).toLocaleString('es-MX') : '';
    const E = ETQ(REP.tipo);
    const per1 = per.map(p => ({ Colaborador: p.nombre, Listas: p.n, Procesadas: p.pz, Pendientes: p.pe, [E[0]]: p.U, [E[1]]: p.B, [E[2]]: p.N, 'Procesadas por hora': p.pzh ? Math.round(p.pzh * 10) / 10 : '', ...(REP.tipo !== 'dev' ? { 'Surtidas por hora': p.suh ? Math.round(p.suh * 10) / 10 : '', '% Surtido': pctPed(p.U, p.ped) } : {}), 'Promedio por lista (min)': mn(p.prom), 'Tiempo activo (min)': mn(p.act) }));
    const lis = T.map(l => { const r = l.res || {}; return { Lista: titulo(l), Colaborador: l.asignadoNombre || '', 'Terminó': f(ms(l.terminada)), 'Inicio (1a pieza)': f(ms(l.t0)), 'Fin (última pieza)': f(ms(l.t1)), 'Total (min)': ms(l.t0) ? mn(ms(l.t1) - ms(l.t0)) : '', 'Activo (min)': mn(l.act), IDs: l.ids || '', Procesadas: hechasL(l), Pendientes: pendL(l), [E[0]]: r.U || 0, [E[1]]: r.B || 0, [E[2]]: r.N || 0, Apoyo: l.apoyo ? 'Sí' : '', 'Bodegas en': l.consolidadaNombre || (r.B ? 'Pendiente' : '') }; });
    const wb = XLSX.utils.book_new();
    if (GG) {
      const g1 = GG.per.map(p => ({ Colaborador: p.nombre, Calzado: p.cal, Ropa: p.ropa, Total: p.tot })), T1 = window.tcT || (x => x);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(g1.length ? g1 : [{ Colaborador: 'Sin piezas en el periodo' }]), T1('Por colaborador'));
    } else if (RR) {
      const f2 = t => t ? new Date(t).toLocaleString('es-MX') : '', T1 = window.tcT || (x => x);
      const a1 = RR.per.map(p => ({ Colaborador: p.nombre, Sesiones: p.ses, Escaneadas: p.n, Procesadas: p.ok, 'Por procesar': p.n - p.ok })), a2 = RR.S.map(s => ({ Colaborador: s.deNombre || '', Inicio: f2(ms(s.creada)), Estado: ropaFin(s) ? 'Terminada' : 'En curso', Escaneadas: s.n, Procesadas: s.ok || 0 }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(a1.length ? a1 : [{ Colaborador: 'Sin sesiones en el periodo' }]), T1('Por colaborador')); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(a2.length ? a2 : [{ Colaborador: 'Sin sesiones en el periodo' }]), T1('Sesiones'));
    } else {
    const T0 = window.tcT || (x => x), trf = R => R.map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [T0(k), typeof v === 'string' ? T0(v) : v])));
    const h1 = XLSX.utils.json_to_sheet(trf(per1.length ? per1 : [{ Colaborador: 'Sin listas en el periodo' }])), h2 = XLSX.utils.json_to_sheet(trf(lis.length ? lis : [{ Lista: 'Sin listas en el periodo' }]));
    h1['!cols'] = [{ wch: 24 }, ...Array(11).fill({ wch: 14 })]; h2['!cols'] = [{ wch: 28 }, { wch: 22 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, ...Array(10).fill({ wch: 12 })];
    XLSX.utils.book_append_sheet(wb, h1, T0('Por colaborador')); XLSX.utils.book_append_sheet(wb, h2, T0('Listas'));
    }
    const d = new Date(), p2 = n => String(n).padStart(2, '0'), nom = (PERS.find(x => x[0] === REP.per) || [, ''])[1];
    const nArch = `Reporte ${({ dev: REP.sub === 'ropa' ? 'Devolución Ropa' : REP.sub === 'gen' ? 'Devolución General' : 'Devolución Calzado', bou: 'Recolección Boutique', ped: 'Recolección Pedidos' }[REP.tipo] || 'devoluciones')} ${nom} ${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()}.xlsx`;
    if (window.tcNativa && window.tcGuardar) window.tcGuardar(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nArch);
    else XLSX.writeFile(wb, nArch);
  } catch (e) { toast(e.message); }
  b.disabled = false; b.innerHTML = t0;
}

// ---------- Mi perfil: color y foto ----------
// Abre el selector de foto (galería o cámara); con quitar, ofrece también quitarla.
function elegirFoto(guardar, quitar, quien) {
  const d = $('dlg');
  d.innerHTML = `<div class="dh"><h2>Foto de perfil</h2>${quien ? `<p class="sub">${esc(quien)}</p>` : ''}</div><div class="db">
    <label class="btn pri" style="width:100%">Elegir foto<input type="file" accept="image/*" id="ff" hidden></label>
    ${quitar ? '<button class="btn dan" type="button" id="fq" style="width:100%;margin-top:8px">Quitar foto</button>' : ''}
    <p class="err" id="fe" role="alert"></p>
    <div class="sep"></div><button class="btn" type="button" id="fc0" style="width:100%">Cancelar</button></div>`;
  d.showModal();
  $('fc0').onclick = () => d.close();
  $('ff').onchange = async () => {
    const file = $('ff').files[0]; if (!file) return;
    if (!enLinea()) { $('fe').textContent = 'Sin internet: conéctate para guardar la foto.'; return; }
    $('fe').textContent = 'Guardando…';
    try { await guardar(await fotoChica(file)); d.close(); } catch (e) { $('fe').textContent = e.message || 'No se pudo guardar la foto.'; }
  };
  if (quitar) $('fq').onclick = async () => { try { await quitar(); d.close(); } catch (e) { $('fe').textContent = e.message; } };
}
// ---------- Estadísticas de un colaborador (las ve él en Mi perfil y el jefe desde Equipo) ----------
// Solo sus propios números: piezas por día/semana/mes, tiempos y récords. No se compara con nadie más.
const EST = { per: 'semana', tipo: 'dev' };
const PERS_E = [['hoy', 'Hoy'], ['semana', 'Últimos 7 días'], ['mes', 'Este mes'], ['todo', 'Todo']];
function vEstColab(uid) {
  const u = (USU || []).find(x => x.uid === uid);
  main.innerHTML = `<section class="wrap narrow"><a class="atras" href="#persona=${esc(uid)}">‹ ${esc(u ? u.nombre.split(' ')[0] : 'Equipo')}</a><h1>Estadísticas</h1>
    <div class="perf">${avatar(u || { nombre: '?' }, 56)}<div><b>${esc(u ? u.nombre : 'Colaborador')}</b>${u && u.puesto ? `<span class="pto">${esc(u.puesto)}</span>` : ''}</div></div>
    <div id="estb">${SKEL()}</div></section>`;
  estadisticas($('estb'), async () => api.listasDe ? api.listasDe(uid) : (await api.todasListas()).filter(l => l.asignado === uid), 'sus');
}
const diaK = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const SEMD = ['D', 'L', 'M', 'M', 'J', 'V', 'S'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
async function estadisticas(box, cargar, quien) {
  let L;
  try { L = await cargar(); } catch (e) { box.innerHTML = `<div class="aviso err">${esc(e.message)}</div>`; return; }
  const n1 = x => (Math.round(x * 10) / 10).toLocaleString('es-MX');
  const pinta = () => {
    const desde = iniPer(EST.per);
    const T = L.filter(l => tipoL(l) === EST.tipo && ms(l.terminada) && l.res && ms(l.terminada) >= desde);
    const pz = T.reduce((s, l) => s + hechasL(l), 0), pe = T.reduce((s, l) => s + pendL(l), 0), U = T.reduce((s, l) => s + (l.res.U || 0), 0), B = T.reduce((s, l) => s + (l.res.B || 0), 0), N = T.reduce((s, l) => s + (l.res.N || 0), 0);
    const CT = T.filter(l => ms(l.t0) && ms(l.t1) > ms(l.t0) && l.act > 0).map(l => ({ l, d: ms(l.t1) - ms(l.t0), r: l.act > 120000 ? hechasL(l) / (l.act / 3600000) : 0 }));
    const act = CT.reduce((s, x) => s + x.l.act, 0), pzT = CT.reduce((s, x) => s + hechasL(x.l), 0), suT = CT.reduce((s, x) => s + (x.l.res.U || 0), 0);
    const prom = CT.length ? CT.reduce((s, x) => s + x.d, 0) / CT.length : 0, pzh = act > 60000 ? pzT / (act / 3600000) : 0;
    // piezas por día (o por mes en "Todo")
    let barras = [];
    if (EST.per !== 'hoy') {
      const porMes = EST.per === 'todo';
      const M = new Map(); T.forEach(l => { const d = new Date(ms(l.terminada)), k = porMes ? d.getFullYear() + '-' + d.getMonth() : diaK(ms(l.terminada)); M.set(k, (M.get(k) || 0) + hechasL(l)); });
      const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
      if (porMes) for (let k = 11; k >= 0; k--) { const d = new Date(hoy.getFullYear(), hoy.getMonth() - k, 1); barras.push({ v: M.get(d.getFullYear() + '-' + d.getMonth()) || 0, x: MESES[d.getMonth()], t: `${MESES[d.getMonth()]} ${d.getFullYear()}` }); }
      else { const ini = new Date(desde); for (let d = new Date(ini); d <= hoy; d.setDate(d.getDate() + 1)) barras.push({ v: M.get(diaK(d)) || 0, x: EST.per === 'semana' ? SEMD[d.getDay()] : String(d.getDate()), t: d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) }); }
    }
    const mx = Math.max(1, ...barras.map(b => b.v)), iMx = barras.findIndex(b => b.v === mx && b.v > 0);
    const graf = barras.length && barras.some(b => b.v) ? `<div class="pset"><div class="q" style="margin-top:0">Piezas ${EST.per === 'todo' ? 'por mes' : 'por día'}</div>
      <div class="ebars" role="img" aria-label="Piezas ${EST.per === 'todo' ? 'por mes' : 'por día'}">${barras.map((b, k) => `<button type="button" class="eb" data-tip="${esc(b.t)}: ${nf(b.v)} ${pl(b.v, 'pieza', 'piezas')}" title="${esc(b.t)}: ${nf(b.v)} ${pl(b.v, 'pieza', 'piezas')}">
        ${k === iMx ? `<em>${nf(b.v)}</em>` : ''}<i style="height:${b.v ? Math.max(3, b.v / mx * 100) : 0}%"></i><span>${(barras.length <= 14 || k % 3 === 0 || k === barras.length - 1) ? esc(b.x) : ''}</span></button>`).join('')}</div>
      <p class="nota" style="margin:8px 0 0">Toca una barra para ver el número.</p></div>` : '';
    // récords del periodo
    const by = (A, f, mayor) => A.length ? A.reduce((a, b) => (mayor ? f(b) > f(a) : f(b) < f(a)) ? b : a) : null;
    const rap = by(CT, x => x.d, false), lar = by(CT, x => x.d, true), mas = by(T, hechasL, true), rit = by(CT.filter(x => x.r), x => x.r, true);
    const DIA = new Map(); T.forEach(l => { const k = diaK(ms(l.terminada)); const e = DIA.get(k) || { v: 0, t: ms(l.terminada) }; e.v += hechasL(l); DIA.set(k, e); });
    const mdia = by([...DIA.values()], e => e.v, true);
    const rec = (ic, tt, val, sub) => `<div class="rec"><span class="ri">${ic}</span><div><small>${tt}</small><b>${val}</b><span>${sub}</span></div></div>`;
    const recs = [
      rap && rec(fig('rayo'), 'Lista más rápida', dur(rap.d), `${esc(titulo(rap.l))} · ${nf(hechasL(rap.l))} pz`),
      lar && CT.length > 1 && rec(fig('reloj'), 'Lista más larga', dur(lar.d), `${esc(titulo(lar.l))} · ${nf(hechasL(lar.l))} pz`),
      mas && rec(fig('caja'), 'Más piezas en una lista', `${nf(hechasL(mas))} pz`, `${esc(titulo(mas))} · ${hora(ms(mas.terminada))}`),
      rit && rec(fig('subida'), 'Mejor ritmo', `${n1(rit.r)} procesadas/h`, `${esc(titulo(rit.l))}`),
      mdia && DIA.size > 1 && rec(fig('trofeo'), 'Mejor día', `${nf(mdia.v)} pz`, new Date(mdia.t).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })),
    ].filter(Boolean).join('');
    box.innerHTML = tabsTipo('etip', EST.tipo) + `<div class="chips scr" id="eper" role="radiogroup" aria-label="Periodo" style="margin-top:10px">${PERS_E.map(([k, n]) => `<button class="chip" type="button" data-p="${k}" aria-pressed="${EST.per === k}">${n}</button>`).join('')}</div>
      ${T.length ? `<div class="stats st4" style="margin-top:14px">
        <div><b>${nf(pz)}</b><span>piezas procesadas${pe ? ` · ${nf(pe)} ${pl(pe, 'pendiente', 'pendientes')}` : ''}</span></div>
        <div><b>${nf(T.length)}</b><span>${pl(T.length, 'lista terminada', 'listas terminadas')}</span></div>
        <div><b>${pzh ? n1(pzh) : '—'}</b><span>procesadas por hora${EST.tipo !== 'dev' && pzh ? ` · ${n1(suT / (act / 3600000))} surtidas` : ''}</span></div>
        <div><b>${prom ? dur(prom) : '—'}</b><span>tiempo promedio por lista</span></div></div>
      <div class="rres" style="margin:0 0 16px">${barra({ tot: pz + pe, U, B, N, pend: Math.max(0, pz + pe - U - B - N) })}${cifrasDe({ U, B, N }, '', tipoC(EST.tipo))}</div>
      ${graf}
      ${recs ? `<div class="pset"><div class="q" style="margin-top:0">Récords ${EST.per === 'todo' ? '' : 'del periodo'}</div><div class="recs">${recs}</div></div>` : ''}
      <p class="nota">Los tiempos van de la primera a la última pieza marcada de cada lista. "Procesadas por hora" usa solo el tiempo activo (sin pausas).</p>`
      : `<div class="vacio" style="margin-top:14px"><b>Sin listas terminadas en este periodo.</b>${quien === 'tus' ? 'Cuando termines una lista, aquí verás tus números.' : 'Elige otro periodo arriba.'}</div>`}`;
    $('eper').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { EST.per = b.dataset.p; pinta(); } };
    $('etip').onclick = e => { const b = e.target.closest('[data-tt]'); if (b) { EST.tipo = b.dataset.tt; pinta(); } };
    box.querySelectorAll('.eb').forEach(b => b.onclick = () => toast(b.dataset.tip));
  };
  pinta();
}

// Mi perfil por secciones (como los ajustes del celular): menú principal → Mis datos / Configuración / Seguridad.
const PI = {
  datos: '<circle cx="12" cy="8.5" r="4"/><path d="M4 20.5c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5"/>',
  config: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/>',
  seguridad: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3"/>',
  apariencia: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.8 2-1.8 0-1.3-1.1-1.7-1.1-2.9 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.3 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.2" r="1.2"/>',
  pantalla: '<path d="M4 19 9 5l5 14M5.8 14h6.4"/><path d="M15 19l3-8 3 8M15.9 16.6h4.2"/>',
  idioma: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  avisos: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  chat: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 15.5z"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-8M21.5 20h-19"/>',
  clave: '<circle cx="8" cy="14" r="4"/><path d="m11 11 8.5-8.5M16.5 5.5l2.5 2.5M14.5 7.5l2 2"/>',
};
const pic = k => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[k]}</svg>`;
const mrow = (href, k, t, d, extra = '') => `<a class="mrow" href="${href}"><span class="mi">${pic(k)}</span><span class="mt"><b>${t}</b><small>${d}</small></span>${extra}<span class="chev" aria-hidden="true">›</span></a>`;
const SECP = { estadisticas: ['Mis estadísticas', ''], datos: ['Mis datos', ''], config: ['Configuración', ''], seguridad: ['Seguridad', ''], apariencia: ['Apariencia', 'config'], pantalla: ['Pantalla', 'config'], idioma: ['Idioma · Language', 'config'], chats: ['Chats', 'config'], avisos: ['Avisos', 'config'] };
// Mi 'Info' del chat (frase con emoji): sale del directorio del equipo
// Íconos para la Info: [carácter con que se guarda, figura propia, nombre]. En pantalla siempre se ve la figura.
const INFIC = [['✅', 'ok', 'Disponible'], ['🏬', 'tienda', 'Tienda'], ['📦', 'caja', 'Bodega'], ['👟', 'calzado', 'Calzado'], ['👕', 'ropa', 'Ropa'], ['🕘', 'reloj', 'Horario'], ['⏳', 'espera', 'Espera'], ['🚫', 'prohibido', 'Ocupado'], ['☀️', 'sol', 'Descanso'], ['🌙', 'luna', 'Turno de noche'], ['🩺', 'salud', 'Salud'], ['🎯', 'meta', 'Meta'], ['⚡', 'rayo', 'Con prisa'], ['⭐', 'estrella', 'Estrella'], ['🏆', 'trofeo', 'Trofeo'], ['🎉', 'fiesta', 'Fiesta'], ['📞', 'llamada', 'Llamada'], ['💬', 'mensaje', 'Mensaje']];
const infoFig = t => (INFIC.find(x => String(t || '').startsWith(x[0])) || [])[1] || '';
const miInfo = () => (ME && ME.info) || ((chat.persona ? chat.persona(ME.uid) : {}) || {}).info || '';
function vPerfil(sec) {
  if (!SECP[sec]) sec = '';
  const pinta = () => {
    const sel = ME.color || 'azul', libre = /^#/.test(sel);
    const op = (grupo, val, items) => `<div class="temas seg2" role="radiogroup" data-g="${grupo}">${items.map(([k, n]) => `<button type="button" role="radio" class="tema" data-v="${k}" aria-checked="${val === k}">${n}</button>`).join('')}</div>`;
    const mes0 = (() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return +d; })();
    const TM = (ME.jefe ? (TERM || []) : (MIST || [])).filter(l => ms(l.terminada) >= mes0), pzM = TM.reduce((s, l) => s + (l.res?.tot || 0), 0), ubM = TM.reduce((s, l) => s + (l.res?.U || 0), 0);
    const portada = !sec ? `<div class="pport"><div class="ppc" aria-hidden="true"></div><button class="avb ppav" type="button" id="pf" aria-label="Cambiar mi foto">${avatar(ME, 112)}<span class="cam" aria-hidden="true">+</span></button>
      <h2>${esc(ME.nombre)}</h2>${ME.puesto || ME.jefe ? `<span class="pto">${esc(ME.puesto || (ME.delegado ? 'Administrador' : 'Jefe Operativo'))}</span>` : ''}<small class="ppu">${ME.nomina ? `Nómina ${esc(ME.nomina)} · ` : ''}Usuario: ${esc(verUsu(ME))}</small>
      <div class="ppn"><div><b>${nf(TM.length)}</b><span>${ME.jefe ? 'listas terminadas' : pl(TM.length, 'lista terminada', 'listas terminadas')}</span></div><div><b>${nf(pzM)}</b><span>piezas</span></div><div><b>${pzM ? Math.round(ubM / pzM * 100) + '%' : '—'}</b><span>${ME.jefe ? 'ubicado' : 'ubicadas'}</span></div></div>
      <p class="ppm">En ${new Date().toLocaleDateString('es-MX', { month: 'long' })}${ME.jefe ? ', de todo el equipo' : ''}</p></div>` : '';
    const cab = sec ? `<div class="perf"><button class="avb big" type="button" id="pf" aria-label="Cambiar mi foto">${avatar(ME, 64)}<span class="cam" aria-hidden="true">+</span></button>
        <div><b>${esc(ME.nombre)}</b>${ME.puesto || ME.jefe ? `<span class="pto">${esc(ME.puesto || (ME.delegado ? 'Administrador' : 'Jefe Operativo'))}</span>` : ''}<small>${ME.nomina ? `Nómina ${esc(ME.nomina)} · ` : ''}Usuario: ${esc(verUsu(ME))}</small>
        ${sec === 'datos' ? `<button class="btn sm" type="button" id="pf2">${ME.foto ? 'Cambiar foto' : 'Agregar foto'}</button>` : ''}</div></div>` : portada;
    const idi = window.tcIdioma && window.tcIdioma() === 'en' ? 'English' : 'Español';
    const modoTxt = { claro: 'Claro', oscuro: 'Oscuro' }[window.tcModo ? window.tcModo() : ''] || 'Automático';
    const notTxt = !('Notification' in window) ? 'No disponibles' : Notification.permission === 'granted' ? 'Activados' : Notification.permission === 'denied' ? 'Bloqueados' : 'Desactivados';
    let cuerpo = '';
    if (!sec) cuerpo = cab + `<nav class="menu" aria-label="Secciones de mi perfil">
        ${ME.jefe ? '' : mrow('#perfil=estadisticas', 'stats', 'Mis estadísticas', 'Tus piezas, tiempos y récords')}
        ${mrow('#perfil=datos', 'datos', 'Mis datos', ME.jefe ? 'Nombre, apellidos, puesto, nómina y foto' : 'Tu nombre, puesto, nómina y foto')}
        ${mrow('#perfil=config', 'config', 'Configuración', 'Apariencia, pantalla, idioma y avisos')}
        ${mrow('#perfil=seguridad', 'seguridad', 'Seguridad', 'Contraseña y acceso')}</nav>
      <button class="btn dan salirb" type="button" id="psal">${nic('salir')}Cerrar sesión</button>`;
    else if (sec === 'datos') cuerpo = cab + `<div class="pset"><form id="finf" novalidate><label class="f">Info (la ven tus compañeros en el chat)<span class="infw"><button type="button" class="infe" id="infe" aria-label="Elegir ícono" aria-expanded="false">${fig(infoFig(miInfo()) || 'sticker')}</button><input id="iinf" value="${esc(sinEmoji(miInfo()))}" maxlength="140" autocomplete="off" placeholder="Disponible"><button type="button" class="infx" id="infx" aria-label="Borrar info">✕</button></span></label>
        <div class="infem" id="infem" hidden>${INFIC.map(([e, f, t]) => `<button type="button" data-e="${e}" aria-label="${t}" title="${t}">${fig(f)}</button>`).join('')}</div>
        <div class="infs"><small>Sugerencias</small>${[['ok', 'Disponible'], ['tienda', 'En el trabajo'], ['caja', 'En bodega'], ['reloj', 'Comiendo, regreso pronto'], ['prohibido', 'Ocupado, solo urgencias'], ['sol', 'De descanso'], ['salud', 'Incapacidad']].map(([f, x]) => `<button type="button" data-s="${x}" data-i="${(INFIC.find(y => y[1] === f) || [''])[0]}">${fig(f)}${x}</button>`).join('')}</div>
        <p class="err" id="infer" role="alert"></p><p><button class="btn pri" id="binf">Guardar info</button></p></form></div>
      <div class="pset"><form id="fap" novalidate><label class="f">¿Cómo quieres que te llame la app?<input id="iapo" value="${esc(ME.apodo || '')}" maxlength="30" autocomplete="off" placeholder="${esc(String(ME.nombre || '').split(' ')[0])}"></label>
        <p class="nota">Tu apodo o el nombre que prefieras. Se usa en el saludo de la app; en el equipo y en el chat sigues apareciendo con tu nombre. Déjalo vacío para usar tu primer nombre.</p><p class="err" id="iape" role="alert"></p><p><button class="btn pri" id="bap">Guardar</button></p></form></div>` + (ME.jefe ? ((() => { const p = String(ME.nombre || '').trim().split(/\s+/), nom = ME.nombres || (ME.apellidos ? '' : p.slice(0, Math.max(1, p.length - 2)).join(' ')), ape = ME.apellidos || (ME.nombres ? '' : p.slice(Math.max(1, p.length - 2)).join(' '));
        return `<div class="pset"><form id="fpu" novalidate><div class="row">
        <label class="f">Nombre(s)<input id="inm" value="${esc(nom)}" autocomplete="off"></label>
        <label class="f">Apellidos<input id="iap" value="${esc(ape)}" autocomplete="off"></label>
        <label class="f">Puesto<input id="ipu" value="${esc(ME.puesto || '')}" placeholder="Jefe Operativo" autocomplete="off"></label>
        <label class="f">Nómina<input id="ino" value="${esc(ME.nomina || '')}" inputmode="numeric" autocomplete="off" placeholder="124179"></label></div>
        <p class="nota">Tu usuario para entrar se cambia en Mi perfil → Seguridad.</p><p class="err" id="ipe" role="alert"></p><p><button class="btn pri" id="bpu">Guardar mis datos</button></p></form></div>`; })()) : `<div class="pset"><dl class="dl"><div><dt>Nombre</dt><dd>${esc(ME.nombre)}</dd></div><div><dt>Puesto</dt><dd>${esc(ME.puesto || 'Colaborador')}</dd></div><div><dt>Nómina</dt><dd>${esc(ME.nomina || '—')}</dd></div><div><dt>Usuario</dt><dd>${esc(verUsu(ME))}</dd></div></dl><p class="nota">Si algún dato está mal, pídele a tu jefe que lo corrija.</p></div>`);
    else if (sec === 'config') cuerpo = `<nav class="menu" aria-label="Configuración">
        ${mrow('#perfil=apariencia', 'apariencia', 'Apariencia', 'Color de la app y modo claro u oscuro', `<span class="mval"><i class="pt" style="background:var(--blk)"></i>${modoTxt}</span>`)}
        ${mrow('#perfil=pantalla', 'pantalla', 'Pantalla', 'Tamaño de letra, vista de listas y vibración')}
        ${mrow('#perfil=idioma', 'idioma', 'Idioma · Language', 'Idioma de la app', `<span class="mval">${idi}</span>`)}
        ${mrow('#perfil=chats', 'chat', 'Chats', 'Sonido, vibración, letra y fondo')}
        ${mrow('#perfil=avisos', 'avisos', 'Avisos', ME.jefe ? 'Listas sin avance' : 'Listas nuevas', `<span class="mval">${notTxt}</span>`)}</nav>
      <div class="pset"><div class="q" style="margin-top:0">Sonidos del escáner</div><p class="nota" style="margin:0 0 10px">Toca cada uno para oírlo (sube el volumen del celular).</p>
        <div class="sonb">${[['ok', 'Correcto'], ['ya', 'Repetido'], ['nuevo', 'Código nuevo'], ['des', 'Deshacer'], ['no', 'Error']].map(([k, t]) => `<button class="btn" type="button" data-son="${k}">${t}</button>`).join('')}</div></div>
      <p class="nota">Apariencia, pantalla e idioma se guardan en este celular o computadora (el color también en tu cuenta).</p>`;
    else if (sec === 'apariencia') cuerpo = `<div class="pset"><div class="q" style="margin-top:4px">Modo</div>${op('modo', window.tcModo ? window.tcModo() : '', [['claro', SOL + 'Claro'], ['oscuro', LUNA + 'Oscuro'], ['', '<span class="au" aria-hidden="true">A</span>Automático']])}<div class="q">Color de la app</div><p class="sub">Los colores de Ubicado, Bodega y No ubicado no cambian.</p>
      <div class="sws" role="radiogroup" aria-label="Color de la app">${TEMAS.map(([k, n, c]) => `<button type="button" role="radio" class="sw" data-t="${k}" aria-checked="${k === sel}" title="${n}" aria-label="${n}"><i style="background:${c}"></i><span>${n}</span></button>`).join('')}
        <label class="sw libre" title="Color libre" aria-checked="${libre}"><i style="background:${libre ? sel : 'conic-gradient(#e53935,#fdd835,#43a047,#1e88e5,#8e24aa,#e53935)'}"></i><span>Color libre</span><input type="color" id="clib" value="${libre ? sel : '#B42A6E'}"></label></div></div>`;
    else if (sec === 'pantalla') cuerpo = `<div class="pset">
      <div class="q" style="margin-top:4px">Tamaño de letra</div>${op('letra', window.tcLetra ? window.tcLetra() : '', [['', '<span style="font-size:15px">Aa</span> Normal'], ['g', '<span style="font-size:18px">Aa</span> Grande'], ['mg', '<span style="font-size:21px">Aa</span> Muy grande']])}
      <div class="q">Vista de las listas</div>${op('vista', window.tcVista ? window.tcVista() : '', [['', 'Tarjetas grandes'], ['compacta', 'Compacta (más piezas)']])}
      <label class="tog"><input type="checkbox" id="vib"${window.tcVibrar && window.tcVibrar() ? ' checked' : ''}><span><b>Vibrar al marcar una pieza</b><small>Solo en celulares que lo permiten (Android).</small></span></label>
      <p class="nota">Modo, letra, vista y vibración se guardan en este celular o computadora.</p></div>`;
    else if (sec === 'idioma') cuerpo = `<div class="pset">${op('idioma', window.tcIdioma ? window.tcIdioma() : 'es', [['es', 'Español'], ['en', 'English']])}</div>`;
    else if (sec === 'avisos') cuerpo = `<div class="pset">
      <p class="sub"><span>${ME.jefe ? 'Te avisa cuando una lista se queda sin avance.' : 'Te avisa cuando te llega una lista nueva.'}</span> <span>${api.pushListo() ? 'Te llegan aunque tengas la app cerrada. En iPhone, primero agrega la app a la pantalla de inicio.' : 'Funcionan mientras la app esté abierta, aunque estés en otra app.'}</span></p>
      <div class="bts"><button class="btn" type="button" id="pnot">${!('Notification' in window) ? 'Este navegador no permite avisos' : Notification.permission === 'granted' ? '✓ Avisos activados' : Notification.permission === 'denied' ? 'Avisos bloqueados (actívalos en el navegador)' : 'Activar avisos en este aparato'}</button></div>
      ${ME.jefe ? `<div class="q">Avisarme si una lista lleva sin avance</div>${op('sinav', String(minSinAvance()), [['10', '10 min'], ['20', '20 min'], ['30', '30 min'], ['60', '1 hora']])}` : ''}</div>`;
    else if (sec === 'chats') cuerpo = chat.ajustesHTML();
    else if (sec === 'estadisticas') cuerpo = '<div id="estb">' + SKEL(2) + '</div>';
    else if (sec === 'seguridad') cuerpo = `<nav class="menu" aria-label="Seguridad">
        ${mrow('#clave', 'clave', 'Cambiar contraseña', 'Escribe tu contraseña actual y una nueva')}${ME.jefe ? mrow('#perfil=seguridad', 'datos', 'Cambiar mi usuario para entrar', 'Ahora: ' + esc(verUsu(ME))).replace('<a class="mrow"', '<a class="mrow" id="pcu"') : ''}</nav>
      <div class="pset"><dl class="dl"><div><dt>Usuario para entrar</dt><dd>${esc(verUsu(ME))}</dd></div><div><dt>Tipo de cuenta</dt><dd>${ME.jefe ? (ME.delegado ? 'Administrador' : 'Jefe (todos los permisos)') : 'Colaborador'}</dd></div></dl>
      <p class="nota">${ME.jefe ? 'Si alguien de tu equipo olvida su contraseña, la puede pedir desde la pantalla de entrar (te llega un aviso para autorizar) o tú le pones una en Equipo → su nombre → Restablecer contraseña.' : 'Si la olvidas, en la pantalla de entrar toca «¿Olvidaste tu contraseña?» y tu jefe la autoriza.'}</p></div>`;
    const [tit, padre] = SECP[sec] || ['Mi perfil', ''];
    main.innerHTML = `<section class="wrap narrow">${sec ? `<a class="atras" href="#perfil${padre ? '=' + padre : ''}">‹ ${padre ? 'Configuración' : 'Mi perfil'}</a>` : ''}<h1>${sec ? tit : 'Mi perfil'}</h1>${cuerpo}${sec ? '' : `<p style="text-align:center;margin-top:14px"><button class="btn" type="button" id="pact">Buscar actualización</button></p><p class="pver" id="pactr" role="status" hidden></p><p class="pver">Versión ${APPV}${window.tcNativa ? ' · app' : ''}</p>`}</section>`;
    if (sec === 'chats') chat.ajustesBind(main);
    if (sec === 'estadisticas') estadisticas($('estb'), () => api.misListasTodas(), 'tus');
    const foto = () => elegirFoto(async url => { await api.guardarPerfil({ foto: url }); toast('Foto guardada.'); pinta(); top(); },
      ME.foto ? async () => { await api.guardarPerfil({ foto: '' }); toast('Foto quitada.'); pinta(); top(); } : null);
    if ($('pf')) $('pf').onclick = foto; if ($('pf2')) $('pf2').onclick = foto; if ($('psal')) $('psal').onclick = salir;
    if ($('pact')) $('pact').onclick = async () => {
      const b = $('pact'), m = $('pactr'); b.disabled = true; b.textContent = 'Buscando…'; m.hidden = true;
      const r = await buscarActualizacion(p => { b.textContent = `Descargando ${p}%`; });
      b.disabled = false; b.textContent = 'Buscar actualización'; m.hidden = false; m.textContent = r === 'igual' ? 'Ya tienes la versión más nueva.' : 'Sin señal: intenta otra vez.';
    };
    if ($('finf')) {
      const ii = $('iinf'), emo = () => { $('infe').innerHTML = fig(infoFig(EM) || 'sticker'); };
      let EM = (INFIC.find(x => miInfo().startsWith(x[0])) || [''])[0];   // el ícono se guarda como el primer carácter del texto
      $('infe').onclick = () => { $('infem').hidden = !$('infem').hidden; $('infe').setAttribute('aria-expanded', String(!$('infem').hidden)); };
      $('infem').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; EM = b.dataset.e; $('infem').hidden = true; $('infe').setAttribute('aria-expanded', 'false'); emo(); };
      $('finf').querySelector('.infs').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { ii.value = b.dataset.s; EM = b.dataset.i || ''; emo(); } };
      $('infx').onclick = () => { ii.value = ''; EM = ''; emo(); ii.focus(); };
      $('finf').onsubmit = async e => { e.preventDefault(); $('infer').textContent = ''; const v = [EM, ii.value.trim()].filter(Boolean).join(' '); try { await api.guardarInfo(v); ME.info = v; toast('Info guardada.'); } catch (x) { $('infer').textContent = x.message; } };
    }
    if ($('fap')) $('fap').onsubmit = async e => {
      e.preventDefault(); const a = $('iapo').value.trim();
      try { await api.guardarPerfil({ apodo: a }); toast(a ? `Listo, la app te dirá «${a}».` : 'Listo, la app usará tu primer nombre.'); } catch (err) { $('iape').textContent = err.message; }
    };
    if ($('pcu')) $('pcu').onclick = e => { e.preventDefault(); cambiarMiUsuario(() => vPerfil('seguridad')); };
    if ($('fpu')) $('fpu').onsubmit = async e => {
      e.preventDefault();
      const nombres = $('inm').value.trim(), apellidos = $('iap').value.trim(), nomina = $('ino').value.trim();
      if (!nombres || !apellidos) { $('ipe').textContent = 'Llena nombre(s) y apellidos.'; return; }
      if (nomina && !/^\d{3,10}$/.test(nomina)) { $('ipe').textContent = 'La nómina solo lleva números.'; return; }
      try { await api.guardarPerfil({ nombres, apellidos, puesto: $('ipu').value, nomina }); toast('Datos guardados.'); pinta(); top(); } catch (err) { $('ipe').textContent = err.message; }
    };
    if ($('pnot')) $('pnot').onclick = async () => {
      if (!('Notification' in window)) return;
      if (Notification.permission === 'default') await Notification.requestPermission();
      if (Notification.permission === 'granted') {
        try { if (api.pushListo()) await api.activarPush(minSinAvance()); } catch (e) { toast('No se pudieron activar los avisos con la app cerrada: ' + e.message); }
        notificar('Avisos activados', 'Así se verán los avisos de Tiendas Comunidad.', '');
      }
      pinta();
    };
    const color = async t => {
      const antes = ME.color || 'azul'; if (t === antes) return;
      aplicarTema(t); ME.color = t;
      try { await api.guardarPerfil({ color: t }); } catch (err) { aplicarTema(antes); ME.color = antes; toast(err.message); }
      pinta(); top();
    };
    if (main.querySelector('.sws')) main.querySelector('.sws').onclick = e => { const b = e.target.closest('[data-t]'); if (b) color(b.dataset.t); };
    if ($('clib')) $('clib').oninput = e => { if (window.tcTema) window.tcTema(e.target.value); };
    if ($('clib')) $('clib').onchange = e => color(e.target.value.toUpperCase());
    main.querySelectorAll('[data-g]').forEach(g => g.onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      const v = b.dataset.v, k = g.dataset.g;
      if (k === 'modo') return cambiarModo(v);
      if (k === 'idioma') { if (window.tcIdioma) window.tcIdioma(v); return; }
      if (k === 'sinav') { try { localStorage.setItem('tc:sinav', v); } catch (e) {} top(); if (avisosOn()) api.activarPush(parseInt(v, 10)).catch(() => {}); }
      if (k === 'letra' && window.tcLetra) window.tcLetra(v);
      if (k === 'vista' && window.tcVista) { window.tcVista(v); toast(v ? 'Las listas se verán compactas.' : 'Las listas se verán con tarjetas grandes.'); }
      g.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-checked', x.dataset.v === v));
    });
    if ($('vib')) $('vib').onchange = e => { if (window.tcVibrar) window.tcVibrar(e.target.checked); if (e.target.checked && navigator.vibrate) navigator.vibrate(30); };
  };
  pinta();
}

function vClave() {
  main.innerHTML = `<section class="wrap narrow"><a class="atras" href="#perfil=seguridad">‹ Seguridad</a><h1>Cambiar contraseña</h1><form class="alta" id="fc" novalidate style="margin-top:18px">
    <label class="f">Contraseña actual<input id="c0" type="password" autocomplete="current-password"></label>
    <label class="f">Contraseña nueva<input id="c1" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></label>
    <label class="f">Repite la nueva<input id="c2" type="password" autocomplete="new-password"></label>
    <p class="err" id="ce" role="alert"></p><p><button class="btn pri" id="cb">Guardar contraseña</button> <a class="lk" href="#">Cancelar</a></p></form></section>`;
  $('fc').onsubmit = async e => {
    e.preventDefault();
    const a = $('c0').value, n = $('c1').value;
    if (n.length < 6) { $('ce').textContent = 'La contraseña nueva debe tener al menos 6 caracteres.'; return; }
    if (n !== $('c2').value) { $('ce').textContent = 'Las contraseñas nuevas no coinciden.'; return; }
    $('cb').disabled = true;
    try { await api.cambiarClave(a, n); toast('Contraseña cambiada.'); location.hash = ''; } catch (err) { $('ce').textContent = err.message; $('cb').disabled = false; }
  };
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // La app abre con lo guardado en el teléfono (rápido aunque los datos móviles estén lentos); la versión nueva baja en
  // segundo plano y aquí se avisa para recargar cuando conviene.
  let habia = !!navigator.serviceWorker.controller;
  let pendienteVer = false;
  const cargando = () => location.hash.startsWith('#recibir');   // Generación: los archivos cargados sin mandar se perderían
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pendienteVer && !document.getElementById('lemb') && !cargando()) location.reload(); });   // con una lista abierta no: el escáner y la cámara de Android también ocultan la app
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (!habia) { habia = true; return; }
    // si el que entró es de esta misma versión (solo cambió su dirección) no hay nada que recargar
    const sw = navigator.serviceWorker, v = await new Promise(ok => {
      const oye = e => { if (e.data && e.data.v) { sw.removeEventListener('message', oye); ok(e.data.v); } };
      sw.addEventListener('message', oye); setTimeout(ok, 3000); if (sw.controller) sw.controller.postMessage('version');
    });
    if (v === 'tc-v' + APPV) return;
    entra();
  });
  addEventListener('tc:nueva', () => entra());
  function entra() {
    if (pendienteVer) return;
    // recién abierta y sin nada escrito: se actualiza sola; si ya la estás usando, solo avisa
    const tx = document.querySelector('textarea,input[type=text],input[type=search]');
    if (performance.now() < 20000 && !(tx && tx.value) && !document.getElementById('lemb')) { location.reload(); return; }
    // si no la actualizan, se actualiza sola en cuanto salen de la app (al volver ya está la nueva)
    pendienteVer = true;
    document.querySelectorAll('.nver').forEach(x => x.remove());
    const t = document.createElement('button'); t.type = 'button'; t.className = 'nver'; t.innerHTML = '<b>Hay una versión nueva</b><span>Actualizar</span>';
    t.onclick = () => location.reload(); document.body.appendChild(t);
    // y si dejan la app abierta sin tocarla 2 minutos, también se actualiza sola
    setInterval(async () => { if (ocupado(120000) || cargando()) return; await subirPend(10000); if (!ocupado(120000) && !cargando()) location.reload(); }, 15000);
  }
  // Si la descarga se corta (instalación fallida) se reintenta sola; lo ya bajado se conserva.
  navigator.serviceWorker.register('./sw.js?v=' + APPV).then(r => {
    let n = 0; const busca = () => r.update().catch(() => {});
    const sigue = w => w && w.addEventListener('statechange', () => { if (w.state === 'redundant' && !r.installing && !r.waiting && n++ < 20) setTimeout(busca, Math.min(120000, 15000 * n)); });
    sigue(r.installing); r.addEventListener('updatefound', () => sigue(r.installing));
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') busca(); }); addEventListener('online', busca);
    setInterval(busca, 20 * 60e3);
  }).catch(() => {});
}
