// Abre una lista en la app: carga los datos, muestra la lista (misma pantalla que las listas HTML) y guarda las
// marcas en la nube en cuanto se tocan. Sin señal se guardan en el teléfono y se suben solas al volver.
import { api, DEMO } from './api.js';
import { escanear, ICONO_ESCANER } from './escaner.js';
import { resumen, canon, limpio, esc, ms, tiempoDe } from './comun.js';

const $ = id => document.getElementById(id);
const lid = new URLSearchParams(location.search).get('id');
const inicio = './index.html' + (DEMO ? '?demo=1' : '');
$('aback').href = inicio;

let ME = null, D = null, SY = null, last = {}, listo = false, pend = 0, soloVer = false, estado0 = '';
const st = document.createElement('style');
st.textContent = `.escfab{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:40;display:flex;align-items:center;gap:8px;min-height:54px;padding:0 20px 0 16px;border:0;border-radius:18px;background:var(--blk);color:#fff;font:700 16px var(--txt,system-ui);box-shadow:0 8px 22px rgba(1,27,81,.35)}
.escfab:active{transform:scale(.97)}
body.ro .bt button,body.ro .dact .big,body.ro .dact .pm button,body.ro td.bx button,body.ro #rs{pointer-events:none;opacity:.45}
.share .term{grid-column:1/-1;min-height:58px;font-size:17px;font-weight:700;background:var(--S);border-color:var(--S);color:#fff}
.share .term:disabled{background:var(--hd);border-color:var(--bd);color:var(--mu);font-weight:600;font-size:15px}
.share .term.ok2{background:var(--blk);border-color:var(--blk)}

.finc .fin1{display:block;width:100%;margin-top:14px;min-height:52px;border-radius:12px;border:0;background:var(--S);color:#fff;font-weight:700;font-size:17px}
.finc .fin2{background:transparent!important;color:var(--ac)!important;border:0!important;box-shadow:none!important;text-decoration:underline;margin-top:6px}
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
    if (!listo) { M0 = M2; T0 = (info && info.tiempos) || []; avisar(); return; }
    // cambios que vienen de otro teléfono o del tablero
    if (canon(M2) !== canon(last)) { last = M2; if (SY.remoto) SY.remoto(clon(M2)); botonTerminar(); }
  }, err => { if (!listo) falla(err); else aviso(err); });
  try {
    const r = await api.cargarLista(lid);
    D = r.D; meta = r.meta;
    $('d').textContent = JSON.stringify(D);
    $('aw').textContent = me.jefe ? `Asignada a ${meta.asignadoNombre || '—'}` : '';
    document.title = (meta.mov || meta.titulo || 'Lista') + ' · Devoluciones TC';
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
      try { await api.terminarLista(lid, r); if (api.finPush) api.finPush(lid); location.replace(inicio + '#finalizadas'); }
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
  window.__IMGS = {};
  try { window.__runLista(SY); } catch (e) { falla('Error al mostrar la lista: ' + e.message); return; }
  // Botón de escanear: lee el código de barras y busca esa pieza en la lista.
  const buscarEn = txt => { const q = $('q'); if (!q) return; q.value = txt; q.dispatchEvent(new Event('input')); window.scrollTo({ top: Math.max(0, q.getBoundingClientRect().top + scrollY - 70), behavior: 'smooth' }); };
  const ids = (D.r || []).map(r => String(r[0] ?? '').trim());
  const fab = document.createElement('button'); fab.type = 'button'; fab.className = 'escfab'; fab.innerHTML = ICONO_ESCANER + '<span>Escanear</span>'; fab.setAttribute('aria-label', 'Escanear código de barras');
  document.body.appendChild(fab);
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
