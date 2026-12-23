// Códigos de las prendas. El de Price trae el ID y la talla (131258006$ = ID 1312580, talla 3). El de barras del proveedor no:
// se captura una sola vez, leyendo la etiqueta con la cámara o a mano, y queda para todos en codigos/<código>. Lo usan Ropa y Recolección.
import { esc, tallaEq, tallaDeEq, tallasDe, existenciaDe } from './comun.js';
import { escanear, sonido } from './escaner.js';
import { leerEtiqueta } from './ocr.js';

const RX = /^(\d{5,8})(\d{2})\$$/;
// Talla de código: número del sistema con 2 dígitos (3 → 03, 3.5 → 3.5)
export const taCod = v => { const n = parseFloat(v); return Number.isInteger(n) ? String(n).padStart(2, '0') : n.toFixed(1); };
export const ES_BARRAS = c => /^\d{8,14}\$?$/.test(c);   // código de barras de la etiqueta (ej. 2939724423207): no trae el ID
export function leerCodigo(c) {
  c = String(c || '').trim().replace(/\s+/g, '');
  const m = c.match(RX); if (!m) return null;
  const n = +m[2], ta = n % 2 ? (n / 2).toFixed(1) : String(n / 2).padStart(2, '0');
  return { c, id: m[1], tc: m[2], ta };
}
const nTaL = v => { const x = String(v ?? '').trim().toUpperCase(); return /^\d+(\.\d+)?$/.test(x) ? String(parseFloat(x)) : x; };

const css = `.etq-t{margin:0;font-size:19px;color:var(--ink)}
.etq-s{margin:2px 0 10px;color:var(--mu);font-size:13.5px}
.etq-dat,.etq-in{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:10px;margin:0 0 10px}
.etq-dat div{background:var(--hd);border-radius:14px;padding:10px 12px}
.etq-dat small{display:block;color:var(--mu);font-size:12.5px;font-weight:700}
.etq-dat b{font:800 26px/1.1 var(--lab);color:var(--ink)}
.etq-ok{display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:12px;background:var(--St);color:var(--S);font-weight:700;font-size:14px;margin:0 0 12px}
.etq-ok.warn{background:var(--Bt);color:var(--Bk)}
.etq-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.etq-chips .btn{min-height:44px;min-width:64px;font-weight:800}
.etq-acc{display:flex;gap:10px}.etq-acc .btn{flex:1 1 0;min-width:0}
.etq-in label{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:700;color:var(--mu)}
.etq-in input{min-height:48px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);font:800 20px var(--lab);padding:0 12px;width:100%;box-sizing:border-box}
.etq-err{margin:0 0 10px;padding:8px 12px;border-radius:12px;background:var(--Nt);color:var(--N);font-weight:700;font-size:13.5px}
.etq-pie{margin:10px 0 0;text-align:center}.etq-pie .lk{min-height:44px;padding:8px 12px;border:0;background:none;color:var(--mu);font:600 15px system-ui,sans-serif;text-decoration:underline}
.esc .tarj .btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 14px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--tx);font:700 16px system-ui,sans-serif}
.esc .tarj .btn.pri{background:var(--blk,#011B51);border-color:var(--blk,#011B51);color:#fff}.esc .tarj .btn:disabled{opacity:.55}`;

// base(): { INV, EQ, IDX, LIS } = inventario, equivalencias de tallas, base de ubicaciones de ropa y { id: { talla: letra } } de las listas (puede no haber).
// LIS solo dice qué tallas se piden, no cuáles existen: sirve para reconocer el ID y traducir letras, nunca para rechazar otra talla.
// otras: acepta una talla en número que no aparece para ese ID, con aviso (v.rara).
// dice(v): [bien, texto] que acompaña a lo leído. titulo y si: encabezado y botón de la tarjeta que confirma.
export function crearEtiqueta({ base, toast, dice, si, titulo = '¿Es esta prenda?', donde = 'la base de ropa ni en el inventario', otras = false }) {
  const conLis = ({ EQ, LIS }, id) => LIS && LIS[id] ? { ...EQ, [id]: { ...LIS[id], ...((EQ || {})[id] || {}) } } : EQ;
  const existe = ({ INV, EQ, IDX, LIS }, id) => !!(IDX && IDX.get(id)) || !!(INV && existenciaDe(INV, id).hay) || !!(LIS && LIS[id]) || tallasDe(INV, id, EQ).length > 0;
  // Todos los IDs conocidos (base de ropa + inventario + equivalencias): para corregir un dígito mal leído
  // Sin base ni inventario no se corrige: el parecido sería siempre uno de los pocos que se conocen, aunque la prenda sea otra
  function* idsConocidos({ INV, EQ, IDX, LIS }) { if (!INV && !IDX) return; if (LIS) yield* Object.keys(LIS); if (IDX) yield* IDX.keys(); if (INV) for (const l of INV.split('\n')) { const k = l.indexOf('|'); if (k > 0) yield l.slice(0, k); } if (EQ) yield* Object.keys(EQ); }
  const tl = (B, id, ta) => { const e = tallaEq(B.INV, id, ta, conLis(B, id)); return e ? `${e} · ${ta}` : String(ta ?? ''); };
  // Revisa ID y talla de una etiqueta contra la base y el inventario (igual que la captura a mano)
  async function valida(id, t0, B) {
    B = B || await base(); const { INV, IDX } = B; id = String(id || '').replace(/\D/g, ''); t0 = String(t0 || '').trim().replace(',', '.').toUpperCase();
    if (!/^\d{5,8}$/.test(id)) return { error: 'El ID son 7 números, como 1213754.' };
    const EQ = conLis(B, id), i0 = IDX && IDX.get(id), info = i0 && (((i0[0] || []).length && (i0[0][0] || [])[0]) || i0[1]) ? i0 : null, TS = tallasDe(INV, id, B.EQ);   // TS = tallas que se sabe que existen
    if (!info && !(INV && existenciaDe(INV, id).hay) && !TS.length && !(B.LIS && B.LIS[id])) return { error: `El ID ${id} no existe en ${donde}.` };
    const lista = TS.map(([t, e]) => e && e !== t ? `${e} (${t})` : t).join(', ');
    if (!t0) return { error: 'Falta la talla.', id, TS };
    let ta = /^\d+(\.\d)?$/.test(t0) ? taCod(t0) : null;
    if (!ta) { const n = tallaDeEq(INV, id, t0, EQ); if (!n) return { error: TS.length ? `El ID ${id} no tiene talla ${t0}. Sus tallas: ${lista}.` : `No conozco las tallas del ID ${id}: escribe la talla en número.`, id, TS }; ta = taCod(n); }
    const rara = TS.length > 0 && !TS.some(([t]) => parseFloat(t) === parseFloat(ta)) && !((B.LIS || {})[id] || {})[nTaL(ta)];
    if (rara && !otras) return { error: `El ID ${id} no tiene talla ${t0}. Sus tallas: ${lista}.`, id, TS };
    return { id, ta, eq: tallaEq(INV, id, ta, EQ), d: (info && info[1]) || '', enBase: !!info, TS, rara };
  }
  // Código sin ID: se lee el texto de la etiqueta ("ID: 1183645" y la talla de MEX) y se confirma en una tarjeta sobre la cámara.
  // nota: texto extra en la tarjeta que confirma. guardar({id, ta}) regresa lo que recibe quien llamó; si falla, la tarjeta sigue abierta. omitida: lo que recibe si se omite.
  // espera: la cámara apenas abrió, primero se enfoca la etiqueta y se toca Leer.
  function camara(cb, H, { guardar: alGuardar, omitida, espera, nota }) {
    if (!document.getElementById('etq-css')) { const s = document.createElement('style'); s.id = 'etq-css'; s.textContent = css; document.head.appendChild(s); }
    return new Promise(resolve => {
      const st = { id: '', t: '', err: '' }; let el = null, turno = 0, BP = null;   // turno: cada paso toma uno; si al terminar de esperar ya hay otro (se escribió a mano, se omitió), lo que llega tarde no pinta nada
      const bases = () => BP = BP || base();   // una sola consulta por tarjeta
      const ocupada = b => { el.querySelectorAll('button').forEach(x => { if (x.dataset.a !== 'no') x.disabled = true; }); if (b) b.textContent = 'Revisando…'; };   // Omitir siempre se puede
      const chk = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
      const tar = html => { el = H.tarjeta(html); el.onclick = clic; el.onsubmit = enviar; };
      const datos = (id, t) => `<div class="etq-dat"><div><small>ID</small><b>${esc(id || '—')}</b></div><div><small>Talla (MEX)</small><b>${esc(t || '—')}</b></div></div>`;
      const omitir = '<p class="etq-pie"><button type="button" class="lk" data-a="no">Omitir esta prenda</button></p>';
      // Se lee una foto fija: la del momento en que se leyó el código, o la de cuando se tocó Leer. Así no se cruza con la prenda que pase después.
      async function leer(foto) {
        const n = ++turno, f = foto || H.frame(); H.msg('Leyendo la etiqueta…'); H.fija(f);
        tar(`<h3 class="etq-t">Leyendo la etiqueta…</h3><p class="etq-s">El código ${esc(cb)} no trae el ID. Se está leyendo esta foto de la etiqueta.</p><div class="etq-acc"><button class="btn" type="button" data-a="man">Escribir a mano</button></div>`);
        st.err = ''; let r = null, err = '';
        try {
          const X = await H.codigos(f), num = c => String(c).replace(/\$$/, '').replace(/^0+/, ''), mio = X.find(x => num(x.v) === num(cb)), otro = !mio && X.find(x => ES_BARRAS(x.v) && !leerCodigo(x.v));
          if (otro) throw new Error(`Esta etiqueta trae otro código (${otro.v}). Enfoca la del ${cb} y lee otra vez.`);
          const B = await bases(); if (n !== turno) return;
          r = await leerEtiqueta(f, { cb, ang: mio && mio.ang, sigue: () => n === turno, ids: () => idsConocidos(B), existe: id => existe(B, id), tallas: id => tallasDe(B.INV, id, B.EQ).length ? tallasDe(B.INV, id, conLis(B, id)) : [] });
        } catch (e) { err = e.message || 'No se pudo leer la etiqueta.'; }
        if (n !== turno) return;
        if (r && r.varias) err = 'Se ven varias etiquetas. Deja solo una frente a la cámara y lee otra vez.';
        st.id = (r && r.id) || ''; st.t = (r && r.talla) || ''; st.err = err; H.msg(''); if (!st.id) H.fija(null); mostrar(null, n);
      }
      async function mostrar(v, n) {
        const B = await bases(); v = v || (st.id && st.t ? await valida(st.id, st.t, B) : null); if (n !== turno) return;
        if (v && !v.error) {
          st.v = v; const [bien, txt] = dice(v);
          tar(`<h3 class="etq-t">${esc(titulo)}</h3><p class="etq-s">Código ${esc(cb)}${nota ? `. ${esc(nota)}` : ''}</p>${datos(v.id, tl(B, v.id, v.ta))}
            <div class="etq-ok${bien ? '' : ' warn'}">${bien ? chk : '!'}<span>${esc(txt)}</span></div>
            <div class="etq-acc"><button class="btn" type="button" data-a="man">Corregir</button><button class="btn pri" type="button" data-a="ok">${esc(si)}</button></div>`);
          return;
        }
        const TS = st.id && tallasDe(B.INV, st.id, B.EQ).length ? tallasDe(B.INV, st.id, conLis(B, st.id)) : [];
        if (st.id && !TS.length && existe(B, st.id)) return manual('Se leyó el ID, falta la talla: escríbela como viene en la columna MEX.');
        if (st.id && TS.length) {   // el ID se leyó, la talla no: se elige con un toque
          tar(`<h3 class="etq-t">Elige la talla</h3><p class="etq-s">Se leyó el ID; la talla MEX no se alcanzó a leer.</p>${datos(st.id, '')}
            <div class="etq-chips">${TS.map(([t, e]) => `<button type="button" class="btn" data-t="${esc(t)}">${esc(e && nTaL(e) !== nTaL(t) ? `${e} · ${taCod(t)}` : taCod(t))}</button>`).join('')}</div>
            <div class="etq-acc"><button class="btn" type="button" data-a="man">Escribir a mano</button><button class="btn" type="button" data-a="otra">Leer otra vez</button></div>`);
          return;
        }
        tar(`<h3 class="etq-t">No se pudo leer la etiqueta</h3><p class="etq-s">${esc(st.err || 'Acerca la cámara y que se vean el ID y la talla MEX.')}</p>
          <div class="etq-acc"><button class="btn" type="button" data-a="man">Escribir a mano</button><button class="btn pri" type="button" data-a="otra">Leer otra vez</button></div>${omitir}`);
      }
      function manual(msg) {
        turno++; H.msg(''); H.fija(null);
        tar(`<form class="etq-f" autocomplete="off"><h3 class="etq-t">Escribe ID y talla</h3><p class="etq-s">Código ${esc(cb)} · talla de la columna MEX</p>
          ${msg ? `<p class="etq-err" role="alert">${esc(msg)}</p>` : ''}
          <div class="etq-in"><label>ID<input name="id" inputmode="numeric" value="${esc(st.id)}" placeholder="1183645"></label><label>Talla<input name="t" value="${esc(st.t)}" placeholder="7" maxlength="6"></label></div>
          <div class="etq-acc"><button class="btn" type="button" data-a="no">Omitir</button><button class="btn pri" type="submit">Guardar y seguir</button></div></form>`);
      }
      async function enviar(ev) {
        ev.preventDefault(); const f = ev.target; st.id = f.id.value.trim(); st.t = f.t.value.trim();
        const n = ++turno; ocupada(f.querySelector('[type=submit]')); const v = await valida(st.id, st.t, await bases()); if (n !== turno) return;
        if (v.error) { sonido('no'); manual(v.error); return; } mostrar(v, n);
      }
      async function guardar(v) {
        const X = [...el.querySelectorAll('button')]; X.forEach(x => { x.disabled = true; });
        try { resolve(await alGuardar(v)); } catch (e) { toast(e.message); X.forEach(x => { x.disabled = false; }); }
      }
      async function clic(e) {
        const t = e.target.closest('[data-t]'); if (t) { const n = ++turno, v = await valida(st.id, t.dataset.t, await bases()); if (n !== turno) return; if (v.error) { sonido('no'); toast(v.error); return; } st.t = t.dataset.t; mostrar(v, n); return; }
        const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
        if (a === 'ok' && st.v) guardar(st.v);
        else if (a === 'man') manual('');
        else if (a === 'otra') leer();
        else if (a === 'no') { turno++; resolve(omitida); }
      }
      if (espera) tar(`<h3 class="etq-t">Código nuevo</h3><p class="etq-s">El código ${esc(cb)} no trae el ID. Enfoca la etiqueta, que se vean el ID y la talla MEX, y toca Leer. Solo se hace una vez.</p>
          <div class="etq-acc"><button class="btn" type="button" data-a="man">Escribir a mano</button><button class="btn pri" type="button" data-a="otra">Leer etiqueta</button></div>${omitir}`);
      else leer(H.foto());
    }).finally(() => H.fija(null));
  }
  return { valida, camara };
}

// Recolección (lista y Circuito): el código de barras del proveedor se cambia por el de Price (ID + talla + $) y sigue el mismo camino
// que cualquier otro, con sus mismas revisiones. filas() = renglones de las listas: [{id, ta: talla del sistema, eq: la que enseña, d: descripción}].
export function codigosDeProveedor({ api, toast, filas }) {
  const CODS = new Map(); let INVP = null;
  const base = async () => {
    const p = INVP = INVP || Promise.all([api.inventario ? api.inventario().catch(() => null) : null, api.tallasEq ? api.tallasEq().catch(() => ({})) : {}]).then(r => { if (!r[0] || !r[0].txt) INVP = null; return r; });   // si no bajó, el siguiente código lo vuelve a pedir
    const [x, q] = await Promise.race([p, new Promise(ok => setTimeout(() => ok([null, null]), 4000))]);   // con internet lento sigue sin inventario; si llega después, sirve para el siguiente
    const LIS = {}; filas().forEach(f => { const t = nTaL(f.ta || f.eq); if (f.id) { LIS[f.id] = LIS[f.id] || {}; if (/^\d+(\.\d)?$/.test(t)) LIS[f.id][t] = f.eq || t; } });
    return { INV: (x && x.txt) || '', EQ: q || {}, IDX: null, LIS };
  };
  const pide = v => { const R = filas().filter(f => f.id === v.id); return !R.length ? 'no' : R.some(f => parseFloat(f.ta || f.eq) === parseFloat(v.ta) || !nTaL(f.ta || f.eq)) ? 'si' : 'otra'; };
  const E = crearEtiqueta({ base, toast, si: 'Sí, es esta', donde: 'el inventario ni en tus listas', otras: true, dice: v => { const [bien, t] = v.rara ? [false, 'Esa talla no aparece en el inventario para este ID: revisa la etiqueta'] : { si: [true, 'Está en lo que tienes que surtir'], otra: [false, 'Lo que tienes que surtir pide otra talla'], no: [false, 'No está en lo que tienes que surtir'] }[pide(v)], d = (filas().find(f => f.id === v.id && f.d) || {}).d; return [bien, d ? `${d}. ${t}` : t]; } });
  const deUno = (id, ta) => id + String(Math.round(parseFloat(ta) * 2)).padStart(2, '0') + '$';
  async function busca(cb, H, solo) {
    let m = CODS.get(cb);   // null = nadie lo ha capturado; undefined = sin señal no se pudo saber
    if (!m && api.codigo) { if (H) H.msg('Revisando el código…'); m = await api.codigo(cb).catch(() => undefined); if (H) H.msg(''); if (m && m.id) CODS.set(cb, m); }
    if (m && m.id) return deUno(m.id, m.ta);
    if (solo) return cb;
    if (!H) return escanear('Enfoca la etiqueta de la prenda', { web: true, alAbrir: h => captura(cb, h, true, m === undefined) });   // con el escáner de Google no hay de dónde leer la etiqueta: se abre la cámara de la página
    sonido('nuevo'); return captura(cb, H, false, m === undefined);
  }
  // Si no se pudo saber si ya existe, la pieza cuenta y solo lo recuerda este celular: así no se cambia el que ya haya capturado alguien más
  const captura = (cb, H, espera, sinSaber) => E.camara(cb, H, { espera, omitida: null, nota: sinSaber ? 'Sin señal: por ahora solo lo recuerda este celular' : '', guardar: async v => { if (!sinSaber) await api.guardarCodigo(cb, { id: v.id, ta: v.ta }); CODS.set(cb, { id: v.id, ta: v.ta }); return deUno(v.id, v.ta); } });
  // Regresa el mismo código si no es de proveedor; si lo es, una promesa con el de Price, o null si se omitió. solo: consulta y no captura
  return { traduce: (c, H, solo) => { const x = String(c || '').trim().replace(/\s+/g, ''); return ES_BARRAS(x) && !leerCodigo(x) ? busca(x.replace(/\$$/, ''), H, solo) : c; } };
}
