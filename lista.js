// Abre una lista en la app: carga los datos, muestra la lista (misma pantalla que las listas HTML) y guarda las
// marcas en la nube en cuanto se tocan. Sin señal se guardan en el teléfono y se suben solas al volver.
import { fig } from './figuras.js';
import { api, DEMO } from './api.js';
import { escanear, sonido, ICONO_ESCANER } from './escaner.js';
import { codigosDeProveedor, leerCodigo } from './etiqueta.js';
import { ventanaBodega, solicitar, bodegasCon as bodegasConT, bodegasEn, fechaInv, ventanaSinExistencia, ventanaNegar, defectoFoto, cuerpoAviso } from './solbod.js';
import { resumen, canon, limpio, trabajadas, esc, ms, tiempoDe, existenciaDe, sumaEspera, conEspera } from './comun.js';
import { iniciarSalud, reportar } from './salud.js';
import { ratoActivo, PAUSA, tallaEtiqueta, mismaTalla, tallaVer, guardado } from './comun.js';

const $ = id => document.getElementById(id);
// Página preparada: la app la carga escondida desde antes (con Firebase ya encendido) y aquí espera a que le digan qué lista abrir
if (new URLSearchParams(location.search).get('espera') === '1' && window.parent !== window) {
  if (api.calentar) api.calentar();
  const ajuste = e => { if (/^tc:(modo|tema|letra|vista|idioma)$/.test(e.key || '')) location.reload(); };   // cambió el color, la letra o el idioma: se prepara otra vez
  addEventListener('storage', ajuste);
  const u = await new Promise(ok => {
    const oye = e => { if (e.source !== window.parent || e.origin !== location.origin || !e.data || e.data.t !== 'tc-lista-abre') return; removeEventListener('message', oye); ok(e.data.u); };
    addEventListener('message', oye); window.parent.postMessage({ t: 'tc-lista-espera' }, location.origin);
  });
  removeEventListener('storage', ajuste); history.replaceState(null, '', u);
  const c = $('carga'); c.hidden = true; void c.offsetWidth; c.hidden = false;   // el "Abriendo…" vuelve a empezar su espera
}
const lid = new URLSearchParams(location.search).get('id');
const inicio = './index.html' + (DEMO ? '?demo=1' : '');
$('aback').href = inicio;
// "Mis listas": si se llegó desde la app, se regresa en el historial (vuelve a la misma pantalla, sin cargar todo otra vez)
const H0 = history.length, DESDE_APP = (() => { try { const r = new URL(document.referrer); return r.origin === location.origin && !/lista\.html/.test(r.pathname); } catch (e) { return false; } })();
// Abierta encima de la app (emb=1): regresar y salir hacia la app se le piden a la app de abajo
const EMB = new URLSearchParams(location.search).get('emb') === '1' && window.parent !== window;
if (EMB) { try { window.parent.postMessage({ t: 'tc-lista-viva' }, location.origin); } catch {} addEventListener('error', () => { try { window.parent.postMessage({ t: 'tc-lista-falla' }, location.origin); } catch {} }); addEventListener('unhandledrejection', () => { try { window.parent.postMessage({ t: 'tc-lista-falla' }, location.origin); } catch {} }); }
const irApp = u => { if (EMB) { const h = new URL(u, location.href); if (/index\.html$/.test(h.pathname) && (!h.hash || h.hash === '#recoleccion' || h.hash === '#')) window.parent.postMessage({ t: 'tc-lista-cerrar' }, location.origin); else window.parent.postMessage({ t: 'tc-lista-ir', u: h.href }, location.origin); return true; } return false; };
if (EMB) document.addEventListener('click', e => { const a = e.target.closest('a[href]'); if (!a || a.target === '_blank') return; const h = new URL(a.getAttribute('href'), location.href); if (h.origin === location.origin && /index\.html$|\/$/.test(h.pathname) && irApp(h.href)) e.preventDefault(); }, true);
$('aback').addEventListener('click', e => { if (EMB || !DESDE_APP) return; e.preventDefault(); history.go(-(history.length - H0 + 1)); });

// En el celular la página nunca puede ser más ancha que la pantalla. Si algo (un texto, una fila) la ensancha,
// Chrome agranda todo el lienzo y la lista se ve estirada y movida. Se fija el ancho al de la pantalla y se avisa
// al encargado cuál elemento no cabía (para corregirlo de raíz).
let ANCHO_AV = false;
function guardaAncho() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const port = matchMedia('(orientation: portrait)').matches, W = Math.round((port ? Math.min : Math.max)(screen.width || 0, screen.height || 0));
  if (!W || W >= 900) return;
  const de = document.documentElement;
  if (innerWidth > W + 2 || de.scrollWidth > W + 2) {
    de.style.width = W + 'px'; de.style.maxWidth = W + 'px'; document.body.style.maxWidth = W + 'px';
    if (scrollX) window.scrollTo(0, scrollY);
    // si sigue más ancha, se esconde la fila de la ruta de pasillos (lo único que crece con la lista)
    if (de.scrollWidth > W + 2 && !de.classList.contains('sinruta')) { de.classList.add('sinruta'); if (scrollX) window.scrollTo(0, scrollY); }
    if (!ANCHO_AV) {
      ANCHO_AV = true;
      setTimeout(() => { try {
        const malos = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > W + 2 && ![...e.children].some(c => c.getBoundingClientRect().width > W + 2); }).slice(0, 4);
        reportar(`Lista más ancha que el celular (pantalla ${W}, lienzo ${innerWidth}/${de.scrollWidth}${de.classList.contains('sinruta') ? ', sin ruta' : ''}): ` + malos.map(e => e.tagName.toLowerCase() + '.' + [...e.classList].join('.') + ' ' + Math.round(e.getBoundingClientRect().width) + ' «' + String(e.textContent || '').trim().slice(0, 30) + '»').join(' | '));
      } catch (e) {} }, 400);
    }
  }
}
// Zoom del celular (pellizcar con "Forzar zoom" o Ampliación): la lista queda agrandada y cortada de los dos lados.
// Se regresa sola a tamaño normal y se avisa al encargado.
let ZOOM_AV = false;
function quitaZoom() {
  const vv = window.visualViewport; if (!vv || vv.scale <= 1.02 || !matchMedia('(pointer: coarse)').matches) return;
  const m = document.querySelector('meta[name=viewport]'); if (m) { const c = m.content; m.content = c.replace(/,?maximum-scale=[\d.]+/, '') + ',maximum-scale=1.0001'; setTimeout(() => { m.content = c; }, 120); }
  if (!ZOOM_AV) { ZOOM_AV = true; reportar(`Lista con zoom del celular (x${vv.scale.toFixed(2)}): se regresó a tamaño normal`); }
}
if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(quitaZoom, 400));
[500, 2000].forEach(t => setTimeout(quitaZoom, t));
addEventListener('resize', () => { const de = document.documentElement; de.style.width = de.style.maxWidth = document.body.style.maxWidth = ''; setTimeout(guardaAncho, 60); });
[300, 1200, 3000, 6000].forEach(t => setTimeout(guardaAncho, t));

let ME = null, D = null, SY = null, last = {}, listo = false, soloVer = false, estado0 = '', EVM = {}, SOLM = {}, DEFM = {}, META = null, HM = {};
const st = document.createElement('style');
st.textContent = `.escfab{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:40;display:grid;place-items:center;width:62px;height:62px;padding:0;border:0;border-radius:50%;background:var(--blk);color:#fff;box-shadow:0 10px 26px rgba(1,27,81,.38);transition:transform .18s cubic-bezier(.34,1.56,.64,1),background .25s;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.escfab svg{width:26px;height:26px}.escfab span{display:none}
.escfab:active{transform:scale(.9)}
.escfab.seg{background:var(--S)}
.escfab.seg::after{content:"";position:absolute;inset:-6px;border-radius:50%;border:2.5px solid var(--S);animation:escAro 1.8s ease-out infinite;pointer-events:none}
.escfab.seg::before{content:"⟳";position:absolute;top:-4px;right:-4px;width:22px;height:22px;border-radius:50%;background:#fff;color:var(--S);font:800 14px/22px system-ui;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.25)}
@keyframes escAro{0%{transform:scale(.92);opacity:.9}100%{transform:scale(1.25);opacity:0}}
@media(prefers-reduced-motion:reduce){.escfab.seg::after{animation:none}}
.escfab.hd{position:relative;right:auto;bottom:auto;width:46px;height:40px;align-self:center;border-radius:10px;box-shadow:none}.escfab.hd svg{width:22px;height:22px}.escfab.hd::after{display:none}.escfab.hd::before{top:-6px;right:-6px;width:18px;height:18px;font-size:12px;line-height:18px}
/* 8C revisión final */
.rvt{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0 12px}
.rvt div{border-radius:12px;padding:9px 4px 8px;background:var(--hd);text-align:center}
.rvt b{display:block;font:700 26px/1 var(--lab,inherit);color:var(--c)}
.rvt small{display:block;margin-top:3px;font-size:11.5px;font-weight:600;color:var(--mu)}
.rvs{border:1.5px solid var(--bd);border-radius:14px;margin-top:8px;overflow:hidden}
.rvs h4{display:flex;align-items:center;gap:8px;margin:0;padding:9px 12px;font-size:14.5px;background:var(--hd)}
.rvs h4 i{width:10px;height:10px;border-radius:50%;background:var(--c);flex:none}
.rvs ul{list-style:none;margin:0;padding:2px 0;max-height:30vh;overflow:auto}
.rvs li{display:flex;align-items:center;gap:8px;padding:7px 12px;border-top:1px solid var(--bd2);font-size:14px}
.rvs li b{font:700 17px/1 var(--lab,inherit);letter-spacing:.02em}
.rvs li span{margin-left:auto;color:var(--mu);font-size:12.5px;font-weight:600;text-align:right}
.rvok{display:flex;align-items:center;gap:10px;padding:12px;border-radius:14px;background:var(--St);color:var(--S);font-weight:700;margin-top:8px}
body.app .dhr{grid-template-columns:1fr auto 1fr auto}
body.app #v1 main{padding-bottom:calc(100px + env(safe-area-inset-bottom))}
.tcd{position:fixed;inset:0;z-index:320;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}
.tcd>div{width:min(520px,100%);max-height:90vh;overflow:auto;background:var(--card);color:var(--tx);border-radius:20px 20px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.35)}
@media(min-width:700px){.tcd{align-items:center}.tcd>div{border-radius:20px}}
@keyframes tcHoja{from{opacity:0;transform:translateY(28px)}}@keyframes tcHojaOut{to{opacity:0;transform:translateY(28px)}}
.tcd,.exv{animation:tcFade .2s ease-out}.tcd>div,.exc{animation:tcHoja .28s cubic-bezier(.22,1,.36,1)}
.tcd.sale,.exv.sale{animation:tcFade .16s reverse both;pointer-events:none}.tcd.sale>div,.exv.sale .exc{animation:tcHojaOut .16s ease-in both}
.tcenv{align-items:center;justify-content:center}.tcenv p{margin-bottom:4px}
@media(prefers-reduced-motion:reduce){.tcd,.exv,.tcd>div,.exc{animation:none!important}}
.tcd h3{margin:0 0 4px;font-size:20px;text-align:center}.tcd p{margin:4px 0 12px;color:var(--mu);font-size:14px;text-align:center}
.tcd input,.tcd textarea{width:100%;box-sizing:border-box;border:1.5px solid var(--bd);border-radius:10px;background:var(--bg);padding:10px 12px;font:inherit;font-size:16px;color:var(--tx)}
.tcd .tcb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;position:sticky;bottom:calc(-16px - env(safe-area-inset-bottom));background:var(--card);padding:8px 0 calc(4px + env(safe-area-inset-bottom))}
.tcd .tcb button{min-height:50px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;text-align:center}
.tcd .tcb .si{background:var(--blk);border-color:var(--blk);color:#fff}.tcd .tcb .dan{background:var(--N);border-color:var(--N);color:#fff}
.tcd .tcb button:disabled{opacity:.45}
.tcd .chs{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:4px 0 10px}
.tcd .chs button{min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center}
.tcd .chs button[aria-pressed=true]{background:var(--N);border-color:var(--N);color:#fff}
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
.rbit{padding:8px 12px;border-radius:12px;border:1px solid var(--bd);background:var(--card);font-size:13.5px}.rbit summary{cursor:pointer;font-weight:700;padding:4px 0}
.rbit div{display:grid;grid-template-columns:auto auto 1fr;gap:8px;padding:5px 0;border-top:1px solid var(--bd)}.rbit em{font-style:normal;color:var(--mu);text-align:right}
.rsol,.rsel,.rdef{border-radius:14px;padding:10px 12px;border:1.5px solid var(--B);background:var(--Bt)}
.rdef{border-color:var(--N);background:var(--Nt)}
.rsol b,.rsel b,.rdef b{font-size:15px}.rsol small,.rsel small,.rdef small{display:block;color:var(--mu);font-size:13px;margin-top:2px}
.rsol button,.rdef button{margin-top:8px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);border-radius:9px;padding:6px 10px;font-weight:700;font-size:13px}
.rdef img{display:block;width:100%;max-height:45vh;object-fit:contain;margin-top:8px;border-radius:10px;background:#000}
.rchips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.rchips button{min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid var(--Bk);background:var(--card);color:var(--tx);font-weight:700;font-size:14.5px}
.rchips button b{margin-left:4px;color:var(--Bk)}.rchips button.z{border-color:var(--bd);color:var(--mu);font-weight:600}
body.modo-rec .bt button{white-space:normal;line-height:1.1;font-size:14px}body.modo-rec .bt button span{white-space:normal}
.rdb{display:flex;align-items:center;justify-content:center;width:100%;min-height:46px;border-radius:12px;border:1.5px dashed var(--N);background:var(--card);color:var(--N);font-weight:700;font-size:15px}
.ronote{max-width:1400px;margin:8px auto 0;padding:10px 14px;border-radius:10px;background:var(--hd);border:1px solid var(--bd);font-size:14px;font-weight:600;color:var(--tx)}
.quitada{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;border:2px solid var(--N);padding:14px}.quitada b{font-size:16px}.quitada span{font-weight:500}.quitada .btn{min-height:44px;display:inline-flex;align-items:center;justify-content:center;padding:0 18px;border-radius:10px;background:var(--blk);color:#fff;text-decoration:none;font-weight:700}`;
document.head.appendChild(st);
// Cuadro de la app: html del contenido; botones [{t, cls, v}]. Regresa el valor del botón tocado (o null).
// Salida suave de los diálogos: se desvanecen y se quitan; con movimiento reducido se quitan al instante.
function salir(v) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { v.remove(); return; } v.classList.add('sale'); setTimeout(() => v.remove(), 170); }
// Un toque doble (el dedo rebota) no debe caer en lo que queda debajo de una ventana que se acaba de abrir o cerrar.
let sordoHasta = 0;
const sordo = (t = 400) => { sordoHasta = Math.max(sordoHasta, Date.now() + t); };
for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'])
  addEventListener(ev, e => { if (Date.now() < sordoHasta && e.isTrusted) { e.stopImmediatePropagation(); if (ev === 'click') e.preventDefault(); } }, { capture: true, passive: ev !== 'click' });
function cuadro(html, botones, alAbrir) {
  sordo(300);
  return new Promise(ok => {
    const v = document.createElement('div'); v.className = 'tcd'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
    v.innerHTML = `<div>${html}<div class="tcb">${botones.map((b, k) => `<button type="button" data-k="${k}" class="${b.cls || ''}">${esc(b.t)}</button>`).join('')}</div></div>`;
    const fin = x => { if (v.dataset.s) return; v.dataset.s = '1'; sordo(); salir(v); removeEventListener('hashchange', no); ok(x); }, no = () => fin(null);
    v.onclick = e => { if (e.target === v) return fin(null); const b = e.target.closest('[data-k]'); if (b && !b.disabled) fin(botones[+b.dataset.k].v === undefined ? true : botones[+b.dataset.k].v(v)); };
    addEventListener('hashchange', no); document.body.appendChild(v); if (alAbrir) alAbrir(v);
  });
}
// Reiniciar marcas (jefe): hay que escribir BORRAR para que no se borre el trabajo por un toque equivocado.
window.tcConfirmar = async go => {
  const r = await cuadro(`<h3>¿Borrar todas las marcas?</h3><p>Se borra todo lo que se marcó en esta lista, también en el celular del colaborador. No se puede deshacer.</p><input id="tcbor" autocomplete="off" autocapitalize="characters" placeholder="Escribe BORRAR">`,
    [{ t: 'Cancelar', v: () => false }, { t: 'Borrar todo', cls: 'dan', v: () => true }],
    v => { const i = v.querySelector('#tcbor'), b = v.querySelector('[data-k="1"]'); b.disabled = true; i.oninput = () => { b.disabled = i.value.trim().toUpperCase() !== 'BORRAR'; }; if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => i.focus(), 50); });
  if (r) go();
};
const fecha = t => { const d = new Date(t && t.toMillis ? t.toMillis() : t); return isNaN(d) ? '' : d.toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
// Mientras la lista se envía, esta pantalla tapa los botones: nada se puede marcar hasta saber si quedó enviada.
function enviando() {
  const v = document.createElement('div'); v.className = 'tcd tcenv'; v.setAttribute('role', 'status');
  v.innerHTML = '<div><h3>Enviando la lista…</h3><p>No cierres esta pantalla.</p></div>';
  document.body.appendChild(v); return v;
}
// Botón Terminar devolución (colaborador, lista activa): solo se puede cuando ya no faltan piezas.
let term = null, confirmar = false;
const txtTerminar = () => (META && META.tipo === 'ped') || (D && D.modo === 'rec') ? 'Finalizar recolección' : 'Terminar devolución';
function botonTerminar() {
  if (!term || !D) return;
  const r = resumen(D, last), sb = solPend();
  if (r.pend > 0 || sb > 0) { confirmar = false; term.disabled = true; term.classList.remove('ok2'); term.textContent = r.pend > 0 ? `Faltan ${r.pend} ${r.pend === 1 ? 'pieza' : 'piezas'} por marcar para terminar` : `${sb} ${sb === 1 ? 'pieza solicitada' : 'piezas solicitadas'} sin recibir: cámbialas a Surtido o No encontrado`; }
  else { term.disabled = false; term.textContent = confirmar ? 'Toca otra vez para confirmar' : txtTerminar(); term.classList.toggle('ok2', confirmar); }
}
// 8C Revisión final: lo que va a salir antes de terminar (no ubicados y bodega a la vista).
async function revision() {
  const L = window.__lista; if (!L) return true;
  const r = resumen(D, last), t = L.tiempo(), lista = k => (D.r || []).map((_, i) => i).filter(i => Number((last[i] || last[String(i)] || {})[k]) > 0);
  const sec = (k, extra) => { const ids = lista(k); if (!ids.length) return '';
    return `<div class="rvs" style="--c:${L.sc[k]}"><h4><i></i>${esc(L.lab(k))} · ${ids.length} ${ids.length === 1 ? 'ID' : 'IDs'}</h4><ul>${ids.map(i => { const n = Number(last[i][k]), q = L.qty(i);
      return `<li><b>${esc(String(D.r[i][0] ?? ''))}</b>${q > 1 ? `<small>${n} de ${q} pz</small>` : ''}<span>${esc(extra(i))}</span></li>`; }).join('')}</ul></div>`; };
  const nN = sec('N', i => L.pas(i) ? 'Pasillo ' + L.pas(i) : 'Sin pasillo'), nB = sec('B', i => [L.niv(i) ? 'Nivel ' + L.niv(i) : '', evDe(i) ? 'con foto' : ''].filter(Boolean).join(' · '));
  return cuadro(`<h3>Revisa antes de terminar</h3><p>${r.tot} ${r.tot === 1 ? 'pieza' : 'piezas'} · ${r.ids} IDs${t != null ? ' · ' + fig('reloj') + ' ' + L.fmtT(t) : ''}</p>` +
    `<div class="rvt">${L.ord.map(k => `<div style="--c:${L.sc[k]}"><b>${r[k]}</b><small>${esc(L.lab(k))}</small></div>`).join('')}</div>` +
    (nN || nB ? nN + nB : `<div class="rvok">✓ Todo quedó ${esc(L.lab('U').toLowerCase())}</div>`) +
    `<p style="margin-top:12px">Al terminar, la lista se envía a tu jefe y ya no se puede cambiar.</p>`,
    [{ t: 'Volver', v: () => false }, { t: 'Terminar y enviar', cls: 'si', v: () => true }]);
}
// Recolección: piezas que siguen en Solicitado (el colaborador confirma cuando la bodega se las entrega).
const solPend = () => (D && D.modo === 'rec') ? Object.values(last || {}).reduce((a, m) => a + (Number(m && m.B) || 0), 0) : 0;
const clon = o => JSON.parse(JSON.stringify(o || {}));

function falla(m) {
  $('carga').hidden = false;
  $('carga').innerHTML = `<b style="color:var(--tx);font-size:18px">No se pudo abrir la lista</b><span>${esc(m)}</span><a href="${inicio}">Regresar</a>`;
}
// Estado del guardado: cuántos cambios faltan por subir y, si el servidor rechazó algo, una barra que se queda hasta resolverlo.
const GU = guardado(() => {
  const e = $('sync'), b = $('nog'), h = GU.barra(k => 'el ID ' + celda(+k.replace(/^s/, ''), 'id')); if (!e) return;
  e.dataset.s = GU.s; e.textContent = GU.txt; const q = document.querySelector('.quitada span'); b.hidden = !h || !!q; b.innerHTML = h; if (q) q.textContent = txtQuitada();
});
const txtQuitada = () => 'Ya no se puede marcar. ' + (GU.mal.length ? 'Lo último que marcaste no alcanzó a guardarse.' : GU.falta ? 'Lo último que marcaste todavía se está subiendo.' : 'Lo que marcaste antes ya está guardado.');
$('nog').onclick = e => { if (e.target.closest('[data-otra]')) GU.otraVez(); };
function aviso(m) { const a = $('aviso'); a.textContent = m; a.hidden = !m; }

// Tiempo de trabajo (solo lo ve el encargado): t0 = primera pieza marcada, t1 = última, act = tiempo activo
// (suma de los ratos entre marcas de 10 min o menos; si alterna listas, cada rato cuenta solo en la lista donde marcó).
// rato = lo que se suma al tiempo del día de la persona.
let TM = null;
function tic(pendAntes) {
  if (!ME || ME.jefe) return undefined;   // las correcciones del encargado no cuentan
  const now = Date.now(), rato = ratoActivo(ME.uid, now);
  if (!TM || !TM.t0) TM = { t0: now, t1: now, act: 0 };
  else { TM.esp = sumaEspera(TM.esp, TM.t1, pendAntes, now); TM.act += Math.min(rato, Math.max(0, now - (TM.t1 || now))); TM.t1 = Math.max(now, TM.t1 || 0); }
  return { ...TM, rato };
}
// Guarda solo los renglones que cambiaron, más el resumen de avance para el tablero.
function guardar(S) {
  const now = limpio(S), cambios = {};
  for (const k of new Set([...Object.keys(now), ...Object.keys(last)])) if (canon(now[k] || {}) !== canon(last[k] || {})) cambios[k] = now[k] || {};
  if (!Object.keys(cambios).length) return;
  // productividad del día: piezas marcadas (o desmarcadas) en este cambio
  const suma = m => trabajadas(m, !!META && (META.tipo === 'rec' || META.tipo === 'ped'));
  const dPz = Object.keys(cambios).reduce((a, k) => a + suma(now[k]) - suma(last[k]), 0);
  // Recolección: renglones donde subió "No encontrado" en este cambio (para ofrecer la bodega si tiene existencia)
  const subioN = REC() && !soloVer && ME && !ME.jefe ? Object.keys(cambios).map(k => [+k, Math.round(((+(now[k] || {}).N || 0) - (+(last[k] || {}).N || 0)) * 100) / 100]).filter(([, d]) => d > 0) : [];
  const subioB = REC() && !soloVer && ME && !ME.jefe ? Object.keys(cambios).map(k => [+k, Math.round(((+(now[k] || {}).B || 0) - (+(last[k] || {}).B || 0)) * 100) / 100]).filter(([k, d]) => d > 0 && BSEL[k]) : [];
  const antes = last; last = now;
  try { if (navigator.vibrate && (!window.tcVibrar || window.tcVibrar())) navigator.vibrate(18); } catch (e) {}   // se siente que quedó marcada
  botonTerminar();
  const rs = resumen(D, now);
  if (ME && !ME.jefe && api.actividad) api.actividad(lid, document.title.replace(/ · .*$/, ''), ME.nombre, rs.pend);
  const tm = tic(resumen(D, antes).pend), tipoP = META && META.tipo === 'rec' ? 'bou' : META && META.tipo === 'ped' ? 'ped' : 'cal';
  GU.sube(Object.keys(cambios), api.marcar(lid, cambios, conEspera(rs, TM && TM.esp), tm, tm ? { pz: dPz, act: tm.rato, tipo: tipoP } : null).catch(e => { regresa(cambios, antes); throw e; }),
    ks => { const nm = clon(last); ks.forEach(k => { nm[k] = cambios[k]; }); if (SY && SY.remoto) SY.remoto(clon(nm)); guardar(nm); });
  setTimeout(() => { if (window.__vigilar) window.__vigilar(); }, 5000);
  subioN.forEach(([i, q]) => ofreceBodega(i, q).catch(() => {}));
  subioB.forEach(([i, q]) => { const b = BSEL[i]; delete BSEL[i]; pide(i, b, q); });
}
// El servidor no aceptó el cambio: la pieza vuelve a como estaba, para que la pantalla no diga algo que no quedó.
function regresa(cambios, antes) {
  const nm = clon(last), K = Object.keys(cambios).filter(k => canon(last[k] || {}) === canon(cambios[k])); if (!K.length) return;
  K.forEach(k => { nm[k] = antes[k] || {}; }); last = limpio(nm); if (SY && SY.remoto) SY.remoto(clon(last)); botonTerminar();
}
// Solicita a una bodega las piezas del renglón i (solo si siguen en Solicitado); el aviso al jefe va junto.
function pide(i, b, q) {
  if (!(+(last[i] || last[String(i)] || {}).B > 0)) return;
  const p = solicitar(api, { lid, i, b, q, id: celda(i, 'id'), talla: celda(i, 'talla') || String((D.ta || [])[i] ?? '').trim(), tienda: D.tienda || celda(i, 'tienda'), folio: celda(i, 'pedido'), pn: ME ? ME.nombre : '', marca: celda(i, 'marca'), modelo: celda(i, 'modelo'), color: celda(i, 'color'), ref: META && META.tipo === 'ped' ? 'Pedido' : 'Folio' });
  GU.sube(['s' + i], p, () => pide(i, b, q));
  Promise.race([p, new Promise(r => setTimeout(r, 1500))]).then(() => window.__lista.toast('Solicitado a ' + b), () => {});
}
const SIN_SENAL = [];
addEventListener('online', () => SIN_SENAL.splice(0).forEach(([i, q]) => ofreceBodega(i, q).catch(() => {})));
// No encontrado + existencia en bodega: ventana para solicitarla; si la piden, esas piezas pasan de No encontrado a Solicitado a bodega y el encargado recibe el aviso
const MOT = {};   // motivo elegido al negar: existencia 0 y defecto no ofrecen bodega
window.__negar = async i => { if (!(REC() && !soloVer && ME && !ME.jefe)) return 'nf'; const m = await ventanaNegar(); if (m) MOT[i] = m; return m; };
// Solicitado a bodega: la bodega se elige al marcar (obligatoria). Sin bodega con la talla o sin elegir, no se marca.
const BSEL = {};
// Botón Solicitar del colaborador: 'si' = otra bodega tiene la talla, 'no' = ninguna la tiene, 'nd' = no hay inventario cargado o no se pudo leer. Mientras se consulta no se muestra nada.
let EXB = null, EXBN = 0;
const usaB = () => REC() && !soloVer && ME, pideB = () => usaB() && !ME.jefe;
window.__hayB = i => (EXB && pideB() ? EXB[i] : '');
async function revisaB() {
  if (!usaB() || !api.inventario) return;
  const n = ++EXBN; let inv = null; try { inv = await api.inventario(); } catch (e) {}
  if (n !== EXBN) return;   // ya hay una consulta más nueva
  const x = D.r.map((_, i) => !inv ? 'nd' : bodegasEn(inv.txt, celda(i, 'id'), String((D.ta || [])[i] ?? ''), celda(i, 'talla')).length ? 'si' : 'no');
  if (canon(x) !== canon(EXB || [])) { EXB = x; if (window.__lista) window.__lista.repintaB(); }
}
addEventListener('online', () => { if (EXB && EXB.includes('nd')) revisaB(); });
window.__pedirB = async (i, q) => {
  if (!usaB()) return 'jefe';
  await revisaB();
  if (ME.jefe) {   // el encargado puede solicitar aunque no haya existencia, pero se le avisa antes
    if (!EXB || EXB[i] !== 'no') return 'jefe';
    return (await ventanaSinExistencia({ id: celda(i, 'id'), talla: celda(i, 'talla') || String((D.ta || [])[i] ?? '').trim(), q, tienda: D.tienda || celda(i, 'tienda'), folio: celda(i, 'pedido'), fecha: await fechaInv(api) })) ? 'jefe' : null;
  }
  if (window.__hayB(i) === 'nd') { window.__lista.toast(navigator.onLine === false ? 'Sin señal y sin inventario guardado: no se puede saber si otra bodega la tiene.' : 'No hay inventario para consultar. Pídele a tu jefe que lo cargue.'); return null; }
  const id = celda(i, 'id'), ta = celda(i, 'talla') || String((D.ta || [])[i] ?? '').trim();
  const con = await bodegasConT(api, id, String((D.ta || [])[i] ?? ''), ta);
  if (!con.length) { window.__lista.toast('Ninguna bodega tiene esta talla según el inventario. Usa No encontrado.'); return null; }
  const b = await ventanaBodega({ id, talla: ta, q, tienda: D.tienda || celda(i, 'tienda'), folio: celda(i, 'pedido'), bodegas: con, cancelar: 'Cancelar', fecha: await fechaInv(api) });
  if (b) BSEL[i] = b; return b;
};
window.__defecto = i => defectoFoto(api, { lid, i, id: celda(i, 'id'), ta: celda(i, 'talla') || String((D.ta || [])[i] ?? '').trim(), tienda: D.tienda || celda(i, 'tienda'), folio: celda(i, 'pedido'), pn: ME ? ME.nombre : '', marca: celda(i, 'marca'), modelo: celda(i, 'modelo'), color: celda(i, 'color'), ref: META && META.tipo === 'ped' ? 'Pedido' : 'Folio' }, t => window.__lista.toast(t));
async function ofreceBodega(i, q) {
  { const mo = MOT[i]; delete MOT[i]; if (mo === 'ex0' || mo === 'def') return; }
  { const s = SOLM[i] || SOLM[String(i)]; if (s && s.est !== 'ent' && s.est !== 'neg') return; }   // si el jefe ya la resolvió, se puede volver a pedir
  const id = celda(i, 'id'), ta = celda(i, 'talla') || String((D.ta || [])[i] ?? '').trim(), tienda = D.tienda || celda(i, 'tienda'), folio = celda(i, 'pedido');
  const con = await bodegasConT(api, id, String((D.ta || [])[i] ?? ''), ta);
  if (!con.length) { if (navigator.onLine === false) SIN_SENAL.push([i, q]); return; }   // sin señal: se vuelve a intentar cuando regrese
  if (!(+(last[i] || {}).N > 0)) return;
  const b = await ventanaBodega({ id, talla: ta, q, tienda, folio, bodegas: con, fecha: await fechaInv(api) }); if (!b) return;
  const nm = clon(last), m = { ...(nm[i] || {}) }, c = Math.min(q, +m.N || 0); if (c <= 0) return;
  m.N = Math.round((m.N - c) * 100) / 100; m.B = Math.round(((+m.B || 0) + c) * 100) / 100; nm[i] = m;
  if (SY && SY.remoto) SY.remoto(clon(nm)); guardar(nm);
  pide(i, b, c);
}

addEventListener('online', () => { if (api.procesarPendientes) api.procesarPendientes(); });
['offline', 'online'].forEach(ev => addEventListener(ev, () => GU.pinta()));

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
    el.innerHTML = `<div class="evh">${fig('foto')}<b>Foto de evidencia<small>${esc(ev.pn || '')}${hace !== null ? ` · hace ${hace < 1 ? 'menos de 1 h' : hace + ' h'}` : ''} · se borra a los ${DIAS_EV} días</small></b><button type="button" data-ev="min">${min ? 'Mostrar' : 'Minimizar'}</button></div>` +
      (min ? '' : `<img class="evi" alt="Foto de evidencia" src="${esc(api.urlFoto(ev.id))}">`) +
      (puede && !min ? `<div class="evb"><button type="button" data-ev="tomar">Cambiar foto</button><button type="button" data-ev="quitar">Quitar</button></div>` : '');
    const im = el.querySelector('img'); if (im) im.onerror = () => { im.outerHTML = `<div class="evv">La foto de evidencia ya venció (se borran a los ${DIAS_EV} días).</div>`; };
  } else if (enBodega && puede) {
    el = document.createElement('button'); el.type = 'button'; el.className = 'evt'; el.dataset.ev = 'tomar';
    el.innerHTML = subiendoEv === i ? 'Subiendo foto…' : fig('foto') + ' Tomar foto de evidencia (opcional)';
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

// Aviso por pasillo (Recolección Boutique): lo que piden las otras listas del mismo colaborador, por pasillo y por ID+talla.
// Se carga después de mostrar la lista y se actualiza solo cuando esas listas cambian.
const OTR_UN = [];
async function cargarOtras() {
  if (!REC() || soloVer || !api.watchMisListas) return;
  window.__circ = inicio + '#circuito';
  const mias = await new Promise(res => {
    let u = null, ya = false; const cierra = () => { try { u && u(); } catch (e) {} };
    u = api.watchMisListas(v => { if (!v || ya) return; ya = true; res(v); setTimeout(cierra, 0); });
    setTimeout(() => { if (!ya) { ya = true; res([]); cierra(); } }, 8000);
  });
  const otras = mias.filter(l => l.tipo === 'rec' && l.id !== lid && (l.estado || 'activa') === 'activa').slice(0, 12);
  if (!otras.length) return;
  const rd2 = x => Math.round(x * 100) / 100, norm = s => String(s ?? '').trim().toLowerCase();
  const pad2 = v => { v = String(v ?? '').split(',')[0].trim(); return /^\d$/.test(v) ? '0' + v : v.replace(/(\s)(\d)$/, '$10$2'); };
  const E = new Map(); let ultimo = '';
  const publica = () => {
    const p = {}, k = {};
    for (const [, o] of E) for (const r of o.rows) {
      if (r.pend <= 0) continue;
      const a = p[r.pk] || (p[r.pk] = new Map()); a.set(o.tienda, (a.get(o.tienda) || 0) + r.pend);
      const b = k[r.k] || (k[r.k] = new Map()); b.set(o.tienda, (b.get(o.tienda) || 0) + r.pend);
    }
    const out = { p: {}, k: {} };
    for (const x in p) out.p[x] = [...p[x]].map(([t, pz]) => ({ t, pz: rd2(pz) })).sort((a, b) => b.pz - a.pz);
    for (const x in k) out.k[x] = [...k[x]].map(([t, pz]) => ({ t, pz: rd2(pz) }));
    const h = JSON.stringify(out); if (h === ultimo) return; ultimo = h; window.__otras = out;
    try { window.__lista && window.__lista.repaint && window.__lista.repaint(); } catch (e) {}
  };
  addEventListener('pagehide', () => OTR_UN.forEach(f => { try { f(); } catch (e) {} }));
  for (const l of otras) {
    try {
      const { meta, D: D2 } = await api.cargarLista(l.id);
      const nm = n => (D2.c || []).findIndex(c => norm(c) === n), cI = nm('id'), cT = nm('talla'), cQ = nm('piezas'), cP = nm('pasillo');
      const filas = M => D2.r.map((r, i) => {
        const q = cQ >= 0 ? parseFloat(r[cQ]) || 0 : 1, m = (M && M[i]) || {}, L = Array.isArray(D2.l) && D2.l[i] && D2.l[i][0];
        return { pk: pad2(L ? L[0] : cP >= 0 ? r[cP] : ''), k: norm(r[cI]) + '|' + norm(cT >= 0 ? r[cT] : ''), pend: Math.max(0, rd2(q - (m.U || 0) - (m.B || 0) - (m.N || 0))) };
      });
      OTR_UN.push(api.watchMarcas(l.id, M => { E.set(l.id, { tienda: meta.tienda || l.tienda || '—', rows: filas(M) }); publica(); }, () => {}));
    } catch (e) { /* una lista que ya no existe o no se pudo leer no frena a las demás */ }
    await new Promise(r => setTimeout(r, 150));
  }
}
const colIx = n => (D.c || []).findIndex(c => String(c).trim().toLowerCase() === n);
const celda = (i, n) => { const k = colIx(n); return k >= 0 ? String((D.r[i] || [])[k] ?? '').trim() : ''; };
const datoPieza = i => { const id = celda(i, 'id'), q = celda(i, 'piezas');
  const tf = REC() ? `${D.tienda || celda(i, 'tienda')} · ${META && META.tipo === 'ped' ? 'Pedido' : 'Folio'} ${celda(i, 'pedido')}\n` : `${META ? (META.mov || META.titulo || '') : ''}\n`;
  const f = { id: id || String((D.r[i] || [])[0] ?? ''), talla: celda(i, 'talla') || String((D.ta || [])[i] ?? '').trim(), q, marca: celda(i, 'marca'), modelo: celda(i, 'modelo'), color: celda(i, 'color'), tienda: D.tienda || celda(i, 'tienda'), folio: celda(i, 'pedido'), ref: META && META.tipo === 'ped' ? 'Pedido' : 'Folio' };
  return { id, f, txt: `${tf}ID ${id || String((D.r[i] || [])[0] ?? '')} · ${[celda(i, 'marca'), celda(i, 'modelo'), celda(i, 'color')].filter(Boolean).join(' · ')}${celda(i, 'subcategoria') ? ' · ' + celda(i, 'subcategoria') : ''}\nTalla ${celda(i, 'talla')} · ${q} ${q === '1' ? 'pieza' : 'piezas'}` }; };
const hora = t => t ? new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) : '';
let recOcup = -1, recErr = '';
const MOTN = { inv: 'Error de inventario', nf: 'No encontrado', def: 'Defecto' };   // motivo con el que el jefe negó la solicitud
// Si se pide algo a bodega pero el inventario no muestra existencia, no hay a qué bodega elegir: se avisa al encargado de todos modos (una vez por pieza)
const AVSB = new Set();
function avisaSinBodega(i) {
  const k = lid + ':' + i; if (AVSB.has(k) || soloVer) return; AVSB.add(k);
  try { if (sessionStorage.getItem('tc:avsb:' + k)) return; sessionStorage.setItem('tc:avsb:' + k, '1'); } catch (e) {}
  const dp = datoPieza(i), q = Number((last[i] || last[String(i)] || {}).B) || 1;
  api.avisoJefes({ tipo: 'sol', lid, i, titulo: 'Solicitud a bodega (sin bodega elegida)', cuerpo: (REC() ? cuerpoAviso({ ...dp.f, q, nombre: ME ? ME.nombre : '' }) : `${dp.txt}\nSolicita: ${q} pz · ${ME ? ME.nombre : ''}`) + '\nEl inventario no muestra bodega con esta talla.' }).catch(() => {});
}
async function bodegasCon(i) {   // bodegas (no piso) con existencia de esa talla, según el inventario
  try { const inv = await api.inventario(); if (!inv) return []; const x = existenciaDe(inv.txt, celda(i, 'id')), t = String((D.ta || [])[i] ?? '').trim();
    const ft = v => /^\d+(\.\d+)?$/.test(String(v).trim()) ? String(parseFloat(v)) : String(v).trim();
    return x.B.slice(1).map(o => { const y = o.tallas.find(([tt]) => ft(tt) === ft(t)); return [o.nombre, y ? y[1] : (!t && o.tallas.length === 1 ? o.tallas[0][1] : 0)]; }).filter(([, q]) => q > 0); } catch (e) { return []; }
}
async function pintaRec() {
  const box = $('blocks'); if (!box || !D || $('v2').hidden) return;
  const h = location.hash.slice(1), i = /^\d+$/.test(h) ? +h : -1; if (i < 0) return;
  const el = document.createElement('section'); el.className = 'recb';
  const sol = SOLM[i] || SOLM[String(i)], def = DEFM[i] || DEFM[String(i)], enB = Number((last[i] || last[String(i)] || {}).B) > 0;
  let html = '';
  const res = sol && (sol.est === 'ent' || sol.est === 'neg') ? sol.est : '', mk = last[i] || last[String(i)] || {};
  if (REC() && res && !enB) { if (+mk[res === 'ent' ? 'U' : 'N'] > 0) html += `<div class="rsol">${fig('caja')} <b>${res === 'ent' ? `Entregado por ${esc(sol.b || 'bodega')}` : `Negado por ${esc(sol.b || 'bodega')}`}</b><small>${esc(sol.q || '')} pz · ${esc(sol.jn || '')} · ${hora(sol.tj)}${MOTN[sol.mot] ? ' · ' + MOTN[sol.mot] : ''} — ${res === 'ent' ? 'Ya cuenta como surtida.' : 'Ya quedó como negada.'}</small></div>`; }
  else if (REC() && sol && !res && enB) html += `<div class="rsol">${fig('caja')} <b>Solicitado a ${esc(sol.b)}</b><small>${esc(sol.q || '')} pz · ${esc(sol.pn || '')} · ${hora(sol.t)}${sol.est === 'sol' ? ' · Tu jefe ya la pidió' : ''} — Cuando te lo entreguen, cámbialo a Surtido. Si la bodega no lo tiene, cámbialo a No encontrado.</small>${soloVer ? '' : '<button type="button" data-r="cambiar">Cambiar</button>'}</div>`;
  else if (REC() && enB && !soloVer) {
    const con = await bodegasCon(i);
    html += con.length ? `<div class="rsel"><b>${fig('caja')} ${con.length === 1 ? 'Solicítalo a esta bodega' : '¿A qué bodega lo solicitas?'}</b><small>Solo salen las bodegas que tienen la talla, según el inventario.</small>
      <div class="rchips">${con.map(([n, q]) => `<button type="button" data-b="${esc(n)}">${esc(n)} <b>${q} pz</b></button>`).join('')}</div></div>`
      : (avisaSinBodega(i), `<div class="rsel"><b>${fig('caja')} Ninguna bodega tiene esta talla</b><small>Según el inventario no hay existencia en bodegas. Si tampoco está en piso, cámbialo a No encontrado.</small></div>`);
  }
  if (def) html += `<div class="rdef">${fig('alerta')} <b>${REC() ? 'Defecto reportado' : 'Incidencia reportada'}</b><small>${esc(def.pn || '')} · ${hora(def.t)}${def.nota ? ' · ' + esc(def.nota) : ''}</small>${def.id ? `<img src="${esc(api.urlFoto(def.id))}" alt="Foto del defecto">` : ''}${soloVer ? '' : '<button type="button" data-r="qdef">Quitar</button>'}</div>`;
  else if (!soloVer && REC()) html += `<button type="button" class="rdb" data-r="def"${recOcup === i ? ' disabled' : ''}>${recOcup === i ? 'Subiendo foto…' : fig('alerta') + (REC() ? ' Reportar defecto (con foto)' : ' Reportar incidencia (con foto)')}</button>`;
  if (recErr) html += `<div class="evv" style="color:var(--N)">${esc(recErr)}</div>`;
  box.querySelectorAll('.recb').forEach(x => x.remove());
  if (!html) return;
  el.innerHTML = html;
  const hero = box.querySelector('.hero'); if (hero) hero.after(el); else box.prepend(el);
  el.onclick = async e => {
    const b = e.target.closest('[data-b],[data-r]'); if (!b) return; recErr = '';
    const dp = datoPieza(i);
    if (b.dataset.b) {
      b.disabled = true; pide(i, b.dataset.b, Number((last[i] || last[String(i)] || {}).B) || 1);
      if (navigator.onLine === false) { aviso('Sin señal: la solicitud quedó guardada y se manda sola al volver la señal.'); setTimeout(() => aviso(''), 5000); }
      return;
    }
    if (b.dataset.r === 'cambiar') { try { await api.extraMarca(lid, i, 'sol', null); } catch (x) { recErr = x.message; pintaRec(); } return; }
    if (b.dataset.r === 'qdef') { try { await api.extraMarca(lid, i, 'def', null); } catch (x) { recErr = x.message; pintaRec(); } return; }
    if (b.dataset.r === 'def') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        const nota = await pedirDefecto(REC()); if (nota === null) return;
        recOcup = i; pintaRec();
        try {
          const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
          c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
          const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
          const r = await api.reportarDefecto(lid, i, blob, { pn: ME ? ME.nombre : '', nota, titulo: REC() ? 'Pieza con defecto' : 'Incidencia en devolución', cuerpo: REC() ? cuerpoAviso({ ...dp.f, defecto: nota, nombre: ME ? ME.nombre : '', quien: 'Reporta' }) : `${dp.txt}${nota ? '\nIncidencia: ' + nota : ''}\nReporta: ${ME ? ME.nombre : ''}` });
          if (r && r.enCola) { aviso('Sin señal: el defecto y su foto quedaron guardados en el celular y se mandan solos al volver la señal.'); setTimeout(() => aviso(''), 6000); }
        } catch (x) { recErr = 'No se pudo reportar: ' + x.message; }
        recOcup = -1; pintaRec();
      };
      window.tcAbrirCamara ? window.tcAbrirCamara(inp) : inp.click();
    }
  };
}
// Qué defecto tiene: opciones rápidas + texto libre (opcional). null = canceló.
async function pedirDefecto(rec) {
  let sel = '';
  return cuadro(`<h3>${rec ? '¿Qué defecto tiene?' : '¿Qué pasó con esta pieza?'}</h3><p>Elige uno o escribe (opcional).</p><div class="chs">${(rec ? ['Roto', 'Manchado', 'Sin par', 'Descosido', 'Despegado', 'Otro'] : ['Dañado', 'Faltante', 'Etiqueta incorrecta', 'Sin par', 'Manchado', 'Otro']).map(x => `<button type="button" data-d="${x}" aria-pressed="false">${x}</button>`).join('')}</div><textarea id="tcdn" rows="2" maxlength="140" placeholder="Detalle (opcional)"></textarea>`,
    [{ t: 'Cancelar', v: () => null }, { t: 'Reportar', cls: 'si', v: w => [sel, w.querySelector('#tcdn').value.trim()].filter(Boolean).join(': ').slice(0, 140) }],
    v => { v.querySelector('.chs').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; sel = sel === b.dataset.d ? '' : b.dataset.d; v.querySelectorAll('[data-d]').forEach(x => x.setAttribute('aria-pressed', x.dataset.d === sel)); }; });
}
// ---------- Existencia en bodegas (del inventario que sube el jefe) ----------
let INVP = null;
if (api.watchBases) api.watchBases(d => { if (d) { INVP = null; if (listo) revisaB(); } });   // el jefe subió inventario nuevo: la próxima consulta ya lo usa
function pintaExi() {
  const box = $('blocks'); if (!box || !D || $('v2').hidden) return;
  const h = location.hash.slice(1), i = /^\d+$/.test(h) ? +h : -1; if (i < 0 || box.querySelector('.exb')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'exb'; b.innerHTML = fig('tienda') + ' Existencia en bodegas';
  b.onclick = () => verExi(String((D.r[i] || [])[0] ?? '').trim());
  const ref = box.querySelector('.evid,.evt') || box.querySelector('.hero'); if (ref) ref.after(b); else box.prepend(b);
}
async function verExi(id) {
  const v = document.createElement('div'); v.className = 'exv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Existencia en bodegas');
  v.innerHTML = `<div class="exc"><h3>Existencia en bodegas</h3><p class="exsub">ID ${esc(id)} · cargando…</p><div class="exl"></div><button type="button" class="exx">Cerrar</button></div>`;
  const cerrar = () => { if (v.dataset.s) return; v.dataset.s = '1'; salir(v); removeEventListener('hashchange', cerrar); };
  v.onclick = e => { if (e.target === v || e.target.closest('.exx')) cerrar(); };
  addEventListener('hashchange', cerrar); document.body.appendChild(v);
  try {
    if (!INVP) INVP = api.inventario();
    const inv = await INVP; if (!v.isConnected) return;
    if (!inv) { v.querySelector('.exsub').textContent = `ID ${id}`; v.querySelector('.exl').innerHTML = '<p>Todavía no se carga el inventario. Pídele a tu jefe que lo suba en Generación → Bases.</p>'; return; }
    const x = existenciaDe(inv.txt, id), tot = x.B.reduce((a, o) => a + o.total, 0);
    v.querySelector('.exsub').textContent = `ID ${id} · inventario del ${inv.fecha || '—'} · ${tot} ${tot === 1 ? 'pieza' : 'piezas'} en total`;
    v.querySelector('.exl').innerHTML = x.B.map(o => `<div class="exr${o.total ? '' : ' cero'}"><div class="exh"><b>${esc(o.nombre)}</b><span>${o.total ? o.total + ' pz' : '—'}</span></div>${o.tallas.length ? `<div class="ext">${o.tallas.map(([t, q, e]) => `<i>${esc(e && e !== t ? e + ' (' + t + ')' : t)}<b>×${q}</b></i>`).join('')}</div>` : ''}</div>`).join('')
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
  window.tcAbrirCamara ? window.tcAbrirCamara(inp) : inp.click();
}

api.onAuth(async me => {
  if (!me) { location.replace('./index.html?next=' + encodeURIComponent('lista.html?id=' + (lid || '')) + (DEMO ? '&demo=1' : '')); return; }
  if (ME) return;
  ME = me; if (!window.__salud) { window.__salud = 1; iniciarSalud({ api, yo: () => ME, senal: false }); }
  document.body.classList.toggle('jefe', !!me.jefe);
  if (api.procesarPendientes) setTimeout(() => api.procesarPendientes(), 1500);
  $('abl').textContent = me.jefe ? 'Monitor' : 'Mis listas';
  if (!lid) { falla('Falta el número de la lista.'); return; }
  // Marcas y datos se piden al mismo tiempo; la lista se muestra cuando llegan los dos.
  let M0 = null, avisar = null, T0 = [], NP = 0;
  const primeras = new Promise(r => { avisar = r; });
  let meta = null;
  api.watchMarcas(lid, (M, info) => {
    const M2 = limpio(M);
    if (info && info.ev && canon(info.ev) !== canon(EVM)) { EVM = info.ev; if (listo) pintaEv(); }
    if (info && (canon(info.sol || {}) !== canon(SOLM) || canon(info.def || {}) !== canon(DEFM) || canon(info.h || {}) !== canon(HM))) { SOLM = info.sol || {}; DEFM = info.def || {}; HM = info.h || {}; if (listo) pintaRec(); }
    if (!listo) { M0 = M2; T0 = (info && info.tiempos) || []; NP = (info && info.porSubir) || 0; avisar(); return; }
    // cambios que vienen de otro teléfono o del tablero
    if (canon(M2) !== canon(last)) { last = M2; if (SY.remoto) SY.remoto(clon(M2)); botonTerminar(); pintaRec(); }
  }, err => { if (!listo) falla(err); else aviso(err); });
  try {
    const r = await api.cargarLista(lid);
    D = r.D; meta = r.meta;
    $('d').textContent = JSON.stringify(D);
    $('aw').textContent = me.jefe ? `Asignada a ${meta.asignadoNombre || '—'}` : '';
    document.title = (meta.mov || meta.titulo || 'Lista') + ' · Tiendas Comunidad'; META = meta;
    // regresar a la pantalla de donde viene la lista: recolección (boutique y pedidos) o devolución
    if (!me.jefe && (meta.tipo === 'rec' || meta.tipo === 'ped')) $('aback').href = inicio + '#recoleccion';
  } catch (e) { falla(e.message); return; }
  await primeras;
  listo = true; last = M0;
  estado0 = meta.estado || 'activa';
  // listas empezadas antes de medir el tiempo: se calcula con la hora de las marcas que ya tienen
  TM = meta.t0 ? { t0: ms(meta.t0), t1: ms(meta.t1) || ms(meta.t0), act: meta.act || 0, esp: (meta.res || {}).esp || 0 } : tiempoDe(T0);
  soloVer = estado0 !== 'activa';
  SY = { S: clon(M0), save: soloVer ? () => {} : guardar, remoto: null };
  revisaB();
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
      if (solPend() > 0) { aviso('Antes de terminar, cambia las piezas Solicitadas a Surtido (si te las entregaron) o a No encontrado.'); setTimeout(() => aviso(''), 6000); return; }
      term.disabled = true; term.textContent = 'Terminando…'; estado0 = 'finalizada'; const velo = enviando();
      try { await api.terminarLista(lid, conEspera(r, TM && TM.esp), meta.tipo); if (api.finPush) api.finPush(lid);
        if (navigator.onLine === false) try { sessionStorage.setItem('tc:aviso', 'Lista terminada sin señal: se sube sola en cuanto vuelva la señal. No borres la app ni sus datos.'); } catch (x) {}
        // de regreso a donde ven sus listas pendientes (Recolección o Devolución), no a Finalizadas
        const dest = inicio + (meta.tipo === 'rec' || meta.tipo === 'ped' ? '#recoleccion' : '');
        if (!irApp(dest)) location.replace(dest); }
      catch (e) { velo.remove(); estado0 = 'activa'; confirmar = false; botonTerminar(); aviso('No se pudo terminar: ' + e.message); }
    };
    term.onclick = async () => {
      if (resumen(D, last).pend > 0 || solPend() > 0) return;
      if (await revision()) terminarYa();
    };
    // La ventana "¡Lista completa!" de la lista ofrece terminar ahí mismo.
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
      if (!n.classList || !n.classList.contains('fin') || soloVer) return;
      const b = n.querySelector('button'); if (!b) return;
      b.textContent = 'Ahora no'; b.classList.add('fin2');
      const t = document.createElement('button'); t.type = 'button'; t.className = 'fin1'; t.textContent = txtTerminar();
      b.before(t); t.onclick = async () => { n.remove(); if (await revision()) terminarYa(); }; setTimeout(() => t.focus(), 50);
    }))).observe(document.body, { childList: true });
  }
  document.body.classList.toggle('modo-rec', D.modo === 'rec');   // OJO: no usar la clase "rec" en body (es la del renglón de recolección y volvía flex toda la página)
  window.__IMGS = {};
  // Tablero (1C): tiempo de trabajo activo; el rato actual cuenta si la última marca fue hace menos de 10 min.
  window.__tcTiempo = () => { if (!TM || !TM.t0) return null; let a = TM.act || 0; const g = Date.now() - (TM.t1 || 0); if (!soloVer && g > 0 && g <= PAUSA) a += g; return a; };
  try { window.__runLista(SY); } catch (e) { falla('Error al mostrar la lista: ' + e.message); return; }
  cargarOtras().catch(() => {});   // aviso por pasillo: en segundo plano, sin frenar la lista
  // Foto de evidencia (opcional) al marcar Bodega: se ve dentro del ID y pasa a la lista consolidada de bodegas.
  const esEv = n => n.nodeType === 1 && (n.classList.contains('evid') || n.classList.contains('evt') || n.classList.contains('exb') || n.classList.contains('recb'));
  new MutationObserver(ms => { if (ms.every(m => [...m.addedNodes, ...m.removedNodes].every(esEv))) return; pintaEv(); pintaExi(); pintaRec(); }).observe($('blocks'), { childList: true });
  addEventListener('hashchange', () => setTimeout(() => { pintaEv(); pintaExi(); pintaRec(); }, 0));
  pintaExi(); pintaRec();
  // Escanear: botón redondo (7A) y dentro del buscador (2B). Busca la pieza; en "escaneo seguido" (7B) cada
  // código marca una pieza como Ubicado y la cámara sigue abierta. Cada resultado suena distinto (7C).
  const buscarEn = txt => { const q = $('q'); if (!q) return; q.value = txt; q.dispatchEvent(new Event('input')); window.scrollTo({ top: Math.max(0, q.getBoundingClientRect().top + scrollY - 70), behavior: 'smooth' }); };
  const ids = (D.r || []).map(r => String(r[0] ?? '').trim());
  const busca = c => { const exacto = ids.find(x => x === c), dentro = ids.filter(x => x.length >= 4 && c.includes(x)).sort((a, b) => b.length - a.length)[0], parcial = ids.find(x => x.includes(c));
    const id = exacto || dentro, te = id ? tallaEtiqueta(c, id) : ''; let ix = ids.indexOf(id || '\u0000'), mal = '';
    // La etiqueta trae talla: se marca el renglón de esa talla; si la lista pide otra, se avisa y no cuenta
    if (te) { const R = ids.map((x, i) => i).filter(i => ids[i] === id), bien = R.filter(i => mismaTalla(tallaDe(i), te, (D.ta || [])[i]));
      if (bien.length) ix = bien.find(i => window.__lista.rem(i) > 0) ?? bien[0]; else mal = malTalla(R, te); }
    return { ix, q: exacto || dentro || (parcial ? c : ''), te, mal }; };
  const malTalla = (R, te) => `Pide ${[...new Set(R.map(i => tallaVer(tallaDe(i))))].join(' o ')}, escaneaste ${tallaVer(te)}`;
  const SEGK = 'tc:escseg', esSeg = () => { try { return !soloVer && localStorage.getItem(SEGK) === '1'; } catch (e) { return false; } };
  const fab = document.createElement('button'); fab.type = 'button'; fab.className = 'escfab'; fab.innerHTML = ICONO_ESCANER + '<span>Escanear</span>';
  const pintaFab = () => { fab.classList.toggle('seg', esSeg()); fab.setAttribute('aria-label', esSeg() ? 'Escanear (escaneo seguido activado; mantén presionado para quitarlo)' : 'Escanear código de barras (mantén presionado para escaneo seguido)'); };
  const alternar = () => { const v = !esSeg(); try { localStorage.setItem(SEGK, v ? '1' : ''); } catch (e) {} pintaFab(); return v; };
  pintaFab(); document.body.appendChild(fab);
  // En la pantalla de una pieza, el botón sube arriba de Bodega / Ubicado / No ubicado para no taparlos.
  const posFab = () => { const det = !$('v2').hidden, dhr = document.querySelector('#v2 .dhr');
    fab.classList.toggle('hd', det && !!dhr);
    if (det && dhr) { if (fab.parentNode !== dhr) dhr.appendChild(fab); } else if (fab.parentNode !== document.body) document.body.appendChild(fab); };
  addEventListener('hashchange', () => setTimeout(posFab, 30)); addEventListener('resize', posFab); setTimeout(posFab, 50);
  // Recolección: el código de barras del proveedor (no trae el ID) se cambia por el de Price y sigue igual que los demás. Si ya trae un ID de la lista, no se toca
  const cel = (i, n) => { const q = (D.c || []).findIndex(x => String(x ?? '').trim().toLowerCase() === n); return q >= 0 ? String(D.r[i][q] ?? '').trim() : ''; };
  const PROV = codigosDeProveedor({ api, toast: t => window.__lista.toast(t), filas: () => ids.map((id, i) => ({ id, ta: (D.ta || [])[i], eq: tallaDe(i), d: ['marca', 'modelo', 'color'].map(n => cel(i, n)).filter(Boolean).join(' ') })) });
  const traduce = (c, H) => !REC() || ids.some(x => x.length >= 4 && c.includes(x)) ? c : PROV.traduce(c, H, soloVer);
  const dice = c => (leerCodigo(c) || {}).id || c;
  const enSeguido = (c, H) => { const x = traduce(c, H); if (!x || !x.then) return marcaSeg(x);
    return x.then(y => { if (!y) return { tipo: 'ya', txt: 'Etiqueta omitida' }; if (H && !H.viva()) { window.__lista.toast(`${dice(y)} no se contó: cerraste la cámara antes. Escanéala otra vez.`); return {}; } return marcaSeg(y); }); };
  const marcaSeg = c => {
    if (soloVer) { sonido('no'); return { tipo: 'no', txt: 'Tu jefe quitó esta lista: ya no se puede marcar', fin: true }; }
    const L = window.__lista, { ix, mal } = busca(c);
    if (ix < 0) { sonido('no'); return { tipo: 'no', txt: `${dice(c)} no está en esta lista` }; }
    if (mal) { sonido('no'); return { tipo: 'no', txt: `${ids[ix]}: ${mal}` }; }
    if (L.rem(ix) <= 0) { sonido('ya'); return { tipo: 'ya', txt: `${ids[ix]} ya estaba completo` }; }
    L.mark(ix, 'U', '+'); sonido('ok');
    const q = L.qty(ix), n = L.cnt(ix, 'U');
    return { tipo: 'ok', txt: `✓ ${ids[ix]} · ${L.lab('U')}${q > 1 ? ` ${n} de ${q}` : ''}`, fin: L.pend() === 0 };
  };
  // Talla de un renglón (si la lista trae la columna) y pieza abierta en el detalle (#n)
  const cTa = (D.c || []).findIndex(x => String(x ?? '').trim().toLowerCase() === 'talla');
  const tallaDe = i => String((cTa >= 0 ? ((D.r || [])[i] || [])[cTa] : (D.ta || [])[i]) ?? '').trim();
  const enDetalle = () => { if ($('v2').hidden) return -1; const n = parseInt(location.hash.slice(1), 10); return Number.isInteger(n) && n >= 0 && n < ids.length ? n : -1; };
  const escaneo = async () => {
    // En el detalle de una pieza (sin escaneo seguido), escanear confirma ESA pieza, igual que "Ubicar una por una" de ropa
    const i0 = soloVer || esSeg() ? -1 : enDetalle();
    const tit = i0 >= 0 ? `Escanea ${ids[i0]}${tallaDe(i0) ? ' - ' + tallaDe(i0) : ''}` : 'Apunta al código de barras de la pieza';
    const c = await escanear(tit, soloVer ? { traduce } : { traduce, seguido: esSeg, onSeguido: enSeguido, alternar, segTxt: `Cada pieza se marca como ${window.__lista.lab('U')}`, aviso: r => window.__lista.toast(r.txt) });
    if (!c) return;
    const { ix, q, te, mal } = busca(c);
    if (i0 >= 0 && enDetalle() === i0) {
      const L = window.__lista;
      if (ix >= 0 && ids[ix] === ids[i0] && te && !mismaTalla(tallaDe(i0), te, (D.ta || [])[i0])) { sonido('no'); L.toast(`${malTalla([i0], te)}. No se contó.`); return; }
      if (ix >= 0 && ids[ix] === ids[i0]) { if (L.rem(i0) <= 0) { sonido('ya'); L.toast(`${ids[i0]} ya estaba completo`); return; } L.mark(i0, 'U', '+'); sonido('ok'); return; }
      sonido('no'); L.toast(ix >= 0 ? `No es esta pieza: escaneaste ${ids[ix]}. Busca la ${ids[i0]}.` : `El código ${dice(c)} no está en esta lista.`); return;
    }
    sonido(!mal && (ix >= 0 || q) ? 'ok' : 'no');
    if (mal) window.__lista.toast(`${ids[ix]}: ${mal}`);
    if (ix >= 0 && !$('v2').hidden) { location.replace('#' + ix); aviso(''); }
    else if (q) { if (!$('v2').hidden) history.back(); setTimeout(() => buscarEn(q), 60); aviso(''); } else aviso(`El código ${dice(c)} no está en esta lista.`);
  };
  // mantener presionado = activar o quitar el escaneo seguido
  let lpT = 0, lp = false;
  fab.addEventListener('pointerdown', () => { lp = false; clearTimeout(lpT); if (soloVer) return; lpT = setTimeout(() => { lp = true; const v = alternar(); try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
    window.__lista.toast(v ? `Escaneo seguido activado: cada pieza que escanees se marca como ${window.__lista.lab('U')}` : 'Escaneo seguido desactivado'); }, 550); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => fab.addEventListener(ev, () => clearTimeout(lpT)));
  fab.addEventListener('contextmenu', e => e.preventDefault());
  fab.onclick = () => { if (lp) { lp = false; return; } escaneo(); };
  const se = $('sesc'); if (se) { se.innerHTML = ICONO_ESCANER; se.hidden = false; se.onclick = escaneo; }
  // ?q=ID: abre la lista ya buscando ese ID (desde "Buscar ID")
  const qp = new URLSearchParams(location.search).get('q'); if (qp) buscarEn(qp);
  // ?f=U|B|N: abre la lista mostrando solo las piezas marcadas así (desde las cifras del panel)
  const fl = new URLSearchParams(location.search).get('f');
  if (fl && /^[UBN]$/.test(fl)) { const t = document.querySelector(`#chips [data-f="${fl}"]`); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); }
  $('carga').hidden = true; if (window.tcBarras) window.tcBarras();
  GU.previos(NP, api.sincronizado()); GU.pinta();
  botonTerminar(); setTimeout(guardaAncho, 50);
  // Las fotos llegan después, sin detener la lista.
  if (meta.nfotos || meta.nf) api.cargarFotos(lid, meta.nf).then(im => Object.assign(window.__IMGS, im)).catch(() => {});

  // El jefe quitó la lista: se apagan los botones (para que nadie siga trabajando en balde) y se ofrece regresar a las suyas.
  let quitada = false;
  const retirada = () => {
    if (quitada || soloVer) return; quitada = true;
    soloVer = true; SY.save = () => {}; document.body.classList.add('ro'); if (term) term.hidden = true;
    const n = document.createElement('div'); n.className = 'ronote quitada'; n.setAttribute('role', 'alert');
    n.innerHTML = `<b>Tu jefe quitó esta lista de tu celular</b><span>${txtQuitada()}</span><a class="btn pri" href="${esc(inicio)}">Ir a mis listas</a>`;
    document.querySelector('.ctl').after(n); aviso(''); GU.pinta(); sonido('no'); window.scrollTo({ top: 0 }); if (!$('v2').hidden) history.back();
  };
  api.watchLista(lid, m => {
    if (m && m.t0 && ms(m.t1) > ((TM && TM.t1) || 0)) TM = { t0: Math.min(ms(m.t0), (TM && TM.t0) || Infinity), t1: ms(m.t1), act: Math.max(m.act || 0, (TM && TM.act) || 0), esp: Math.max((m.res || {}).esp || 0, (TM && TM.esp) || 0) };   // marcó desde otro teléfono
    if (!m) aviso('Esta lista se borró.');
    else if (estado0 && (m.estado || 'activa') !== estado0 && m.estado !== 'archivada') location.reload();
    else if (!me.jefe && (m.asignado !== me.uid || m.estado === 'archivada')) retirada();
    else if (quitada) location.reload();   // se la volvieron a dar
    else aviso('');
  }, () => { if (!me.jefe) retirada(); });
});
