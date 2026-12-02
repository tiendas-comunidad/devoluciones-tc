// Abre una lista en la app: carga los datos, muestra la lista (misma pantalla que las listas HTML) y guarda las
// marcas en la nube en cuanto se tocan. Sin señal se guardan en el teléfono y se suben solas al volver.
import { api, DEMO } from './api.js';
import { resumen, canon, limpio, esc } from './comun.js';

const $ = id => document.getElementById(id);
const lid = new URLSearchParams(location.search).get('id');
const inicio = './index.html' + (DEMO ? '?demo=1' : '');
$('aback').href = inicio;

let ME = null, D = null, SY = null, last = {}, listo = false, pend = 0;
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

// Guarda solo los renglones que cambiaron, más el resumen de avance para el tablero.
function guardar(S) {
  const now = limpio(S), cambios = {};
  for (const k of new Set([...Object.keys(now), ...Object.keys(last)])) if (canon(now[k] || {}) !== canon(last[k] || {})) cambios[k] = now[k] || {};
  if (!Object.keys(cambios).length) return;
  last = now; pend++;
  estado('sync');
  api.marcar(lid, cambios, resumen(D, now)).catch(e => { estado('err', e.message); aviso('No se guardó la última marca: ' + e.message); });
  api.sincronizado().then(() => { if (--pend <= 0) { pend = 0; estado(navigator.onLine === false ? 'off' : 'ok'); } });
}

addEventListener('offline', () => estado('off'));
addEventListener('online', () => { estado(pend ? 'sync' : 'ok'); if (pend) api.sincronizado().then(() => { pend = 0; estado('ok'); }); });

api.onAuth(async me => {
  if (!me) { location.replace('./index.html?next=' + encodeURIComponent('lista.html?id=' + (lid || '')) + (DEMO ? '&demo=1' : '')); return; }
  if (ME) return;
  ME = me;
  document.body.classList.toggle('jefe', !!me.jefe);
  $('abl').textContent = me.jefe ? 'Tablero' : 'Mis listas';
  if (!lid) { falla('Falta el número de la lista.'); return; }
  // Marcas y datos se piden al mismo tiempo; la lista se muestra cuando llegan los dos.
  let M0 = null, avisar = null;
  const primeras = new Promise(r => { avisar = r; });
  let meta = null;
  api.watchMarcas(lid, M => {
    const M2 = limpio(M);
    if (!listo) { M0 = M2; avisar(); return; }
    // cambios que vienen de otro teléfono o del tablero
    if (canon(M2) !== canon(last)) { last = M2; if (SY.remoto) SY.remoto(clon(M2)); }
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
  SY = { S: clon(M0), save: guardar, remoto: null };
  window.__IMGS = {};
  try { window.__runLista(SY); } catch (e) { falla('Error al mostrar la lista: ' + e.message); return; }
  $('carga').hidden = true;
  estado(navigator.onLine === false ? 'off' : 'ok');
  // Las fotos llegan después, sin detener la lista.
  if (meta.nfotos || meta.nf) api.cargarFotos(lid, meta.nf).then(im => Object.assign(window.__IMGS, im)).catch(() => {});

  api.watchLista(lid, m => {
    if (!m) aviso('Esta lista se borró.');
    else if (!me.jefe && (m.asignado !== me.uid || m.estado !== 'activa')) aviso('El encargado quitó esta lista de tu celular. Lo que marcaste ya está guardado.');
    else aviso('');
  }, () => { if (!me.jefe) aviso('Esta lista ya no está asignada a ti. Lo que marcaste ya está guardado.'); });
});
