// Circuito de recolección Boutique: junta las listas activas de todas las tiendas del colaborador y las acomoda por pasillo.
// Cada pieza dice de qué tienda y folio es. Si varias tiendas piden el mismo ID y talla, el colaborador reparte las que sí
// encontró con el "+" de cada tienda. Las marcas se guardan en la lista de cada tienda con el mismo api.marcar de siempre,
// así que la tarjeta por tienda y el Circuito siempre muestran lo mismo (también sin señal).
import { resumen, limpio, trabajadas, esc, nf, pl, rd, tallaVer, ratoActivo, tallaEtiqueta, mismaTalla, guardado, hace, sumaEspera, conEspera } from './comun.js';
import { escanear, sonido, ICONO_ESCANER } from './escaner.js';
import { comparaUbic, lugarNave, lugarSurt, lugarMarca } from './orden.js';
import { codigosDeProveedor, leerCodigo } from './etiqueta.js';
import { bodegasCon, fechaInv, ventanaBodega, solicitar, pedirDefecto, ventanaNegar, cuerpoAviso } from './solbod.js';

const nat = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
const norm = s => String(s ?? '').trim().toLowerCase();
const pad2 = v => { v = String(v ?? '').trim(); return /^\d$/.test(v) ? '0' + v : v.replace(/(\s)(\d)$/, '$10$2'); };
const nvc = v => String(v || '').replace(/^nave\s*/i, '').trim();
const plab = k => { const [n, p] = String(k || '').includes('|') ? String(k).split('|') : ['', k]; const base = !p ? 'Sin pasillo' : /^\d+$/.test(p) ? 'Pasillo ' + p : p; return n ? `Nave ${nvc(n)} · ${base}` : base; };
const pcorto = k => { const [n, p] = String(k || '').includes('|') ? String(k).split('|') : ['', k]; return (n ? nvc(n) + '·' : '') + (p || '—'); };
const ms = t => (t && t.toMillis ? t.toMillis() : +t || 0);

// quiere = qué listas junta (por omisión, las de Boutique). avisa = sin pantalla propia: solo lleva la cuenta de lo que espera a bodega y avisa cuando cambia
export function crearCircuito({ api, $, toast, yo, listas, linkLista, quiere = l => l.tipo === 'rec', avisa = null, visible = () => true }) {
  const S = new Map();            // id de lista -> { meta, D, M (marcas), c (columnas), TM, un (cancelar escucha), listo }
  let host = null, psel = null, qtxt = '';
  let modo = 'pen';               // pestaña: 'pen' (pendientes), 'lis' (ya listo), 'tda' (tiendas)
  const fijas = new Map();        // renglones recién tocados: se quedan en su sección hasta que salen de la vista, para que la lista no brinque bajo el dedo

  const misListas = () => (listas() || []).filter(l => (quiere(l) || (avisa && S.has(l.id))) && (l.estado || 'activa') === 'activa');
  const colsDe = D => { const nm = n => (D.c || []).findIndex(c => norm(c) === n); return { id: nm('id'), ta: nm('talla'), q: nm('piezas'), pe: nm('pedido'), ma: nm('marca'), mo: nm('modelo'), co: nm('color'), pa: nm('pasillo'), ca: nm('cara'), tr: nm('tramo'), ni: nm('nivel') }; };
  const qty = (s, i) => (s.c.q >= 0 ? parseFloat(s.D.r[i][s.c.q]) || 0 : 1);
  const cel = (s, i, k) => (s.c[k] >= 0 ? String(s.D.r[i][s.c[k]] ?? '').trim() : '');
  // ubicación principal de un renglón: [pasillo, cara, tramo, nivel, nave]
  function loc(s, i) {
    const L = Array.isArray(s.D.l) && s.D.l.length === s.D.r.length ? s.D.l[i] : null;
    if (L && L[0]) { const x = L[0]; return [pad2(String(x[0] ?? '').split(',')[0]), x[1] || '', x[2] || '', x[3] || '', x[4] || '']; }
    const p = k => cel(s, i, k).split(',')[0].trim();
    return [pad2(p('pa')), p('ca'), p('tr'), p('ni'), ''];
  }

  // otras ubicaciones de la misma pieza (la primera es la principal)
  function otras(s, i) {
    const L = Array.isArray(s.D.l) && s.D.l.length === s.D.r.length ? s.D.l[i] : null; if (!L || L.length < 2) return '';
    return L.slice(1).map(x => [x[0] && (p => /^\d+$/.test(p) ? 'Pasillo ' + pad2(p) : /principal/i.test(p) ? 'P.P.' : p)(String(x[0]).split(',')[0].trim()), x[1] && 'Cara ' + x[1], x[2] && 'Tramo ' + x[2], x[3] && 'Nivel ' + x[3], x[4] && (/^nave\b/i.test(x[4]) ? x[4] : 'Nave ' + x[4])].filter(Boolean).join(' · ')).filter(Boolean).join('  |  ');
  }
  // ---- escuchar las listas activas del colaborador (se suman y se quitan solas) ----
  function sincroniza() {
    const act = new Map(misListas().map(l => [l.id, l]));
    for (const [id, s] of S) if (!act.has(id)) { if (s.un) s.un(); S.delete(id); GU.olvida(k => k.replace(/^s/, '').split('|')[0] === id || k.split('|')[0] === id); }
    for (const [id, meta] of act) {
      const s = S.get(id);
      if (s) { s.meta = meta; continue; }
      const n = { meta, D: null, M: {}, SOL: {}, DEF: {}, c: null, TM: null, un: null, listo: false, gone: false }; S.set(id, n);
      api.cargarLista(id).then(({ meta: m2, D }) => {
        if (n.gone || !S.has(id)) return;
        n.D = D; n.c = colsDe(D); n.meta = { ...n.meta, ...m2 };
        const m = n.meta; n.TM = m.t0 ? { t0: ms(m.t0), t1: ms(m.t1) || ms(m.t0), act: m.act || 0, esp: (m.res || {}).esp || 0 } : null;
        n.un = api.watchMarcas(id, (M, info) => { if (!n.listo) GU.previos((info && info.porSubir) || 0, api.sincronizado()); n.M = M || {}; n.SOL = (info && info.sol) || {}; n.DEF = (info && info.def) || {}; n.listo = true; pinta(); }, () => { n.listo = true; pinta(); });
      }).catch(() => { n.listo = true; n.err = true; pinta(); });
    }
  }
  const tic = (s, pendAntes) => {
    const now = Date.now(), rato = ratoActivo((yo() || {}).uid, now);
    if (!s.TM || !s.TM.t0) s.TM = { t0: now, t1: now, act: 0 };
    else { s.TM.esp = sumaEspera(Math.max(s.TM.esp || 0, (s.meta.res || {}).esp || 0), Math.max(s.TM.t1 || 0, ms(s.meta.t1) || 0), pendAntes, now); s.TM.act += Math.min(rato, Math.max(0, now - (s.TM.t1 || now))); s.TM.t1 = Math.max(now, s.TM.t1 || 0); }
    return { ...s.TM, rato };
  };

  // ---- marcar: mismo guardado que la pantalla de la lista ----
  function marca(lid, i, a, ex) {
    const s = S.get(lid); if (!s || !s.D || (yo() || {}).jefe) return;
    const q = qty(s, i), m0 = { U: +(s.M[i] || {}).U || 0, B: +(s.M[i] || {}).B || 0, N: +(s.M[i] || {}).N || 0 };
    const pend = Math.max(0, rd(q - m0.U - m0.B - m0.N)), m = { ...m0 };
    if (a === 'u+') { if (pend < 1) return; m.U += 1; }
    else if (a === 'u-') { if (m.U < 1) return; m.U -= 1; }
    else if (a === 'n+') { if (pend <= 0) return; m.N = rd(m.N + pend); }
    else if (a === 'n0') { if (!m.N) return; m.N = 0; }
    else if (a === 'b2u') { if (m.B < 1) return; m.U = rd(m.U + m.B); m.B = 0; }   // la bodega ya lo entregó -> surtido
    else if (a === 'b2n') { if (m.B < 1) return; m.N = rd(m.N + m.B); m.B = 0; }   // la bodega no lo tiene -> no encontrado
    else if (a === 'n2b') { const c = Math.min(+ex || 0, m.N); if (c <= 0) return; m.N = rd(m.N - c); m.B = rd(m.B + c); }   // no encontrado -> solicitado a bodega
    else return;
    pon(lid, i, m);
    if (a === 'n+') { const mk = lid + '|' + i, mo = MOT.get(mk); MOT.delete(mk); if (mo !== 'ex0' && mo !== 'def') ofreceBodega(lid, i, pend); }
    if ((a === 'b2u' || a === 'b2n') && api.extraMarca) api.extraMarca(lid, i, 'sol', null).catch(() => {});
  }
  // Deja el renglón en m y lo manda; si el servidor no lo acepta, la pieza vuelve a como estaba y la barra roja ofrece mandarla otra vez
  function pon(lid, i, m) {
    const s = S.get(lid); if (!s || !s.D) return;
    const x = s.M[i] || {}, m0 = { U: +x.U || 0, B: +x.B || 0, N: +x.N || 0 }, ig = (a, b) => ['U', 'B', 'N'].every(k => (+(a || {})[k] || 0) === (+(b || {})[k] || 0));
    const now = limpio({ ...s.M, [i]: m }), suma = o => trabajadas(o, true), pa = resumen(s.D, s.M).pend; s.M = now;
    try { if (navigator.vibrate && (!window.tcVibrar || window.tcVibrar())) navigator.vibrate(18); } catch (e) {}
    const tm = tic(s, pa);
    GU.sube([lid + '|' + i], api.marcar(lid, { [i]: now[i] || {} }, conEspera(resumen(s.D, now), tm.esp), tm, { pz: suma(m) - suma(m0), act: tm.rato, tipo: s.meta.tipo === 'ped' ? 'ped' : 'bou' })
      .catch(e => { if (ig(s.M[i], m)) s.M = limpio({ ...s.M, [i]: m0 }); throw e; }), () => cuando(lid, () => pon(lid, i, m)));
  }
  // Al reintentar, la lista puede venir cargando apenas (se entró otra vez al Circuito): se espera a que esté
  const cuando = (lid, f, n = 0) => { const s = S.get(lid); if (s && s.D) f(); else if (s && n < 40) setTimeout(() => cuando(lid, f, n + 1), 250); };
  const GU = guardado(() => pinta());
  function pide(lid, i, b, q) {
    const s = S.get(lid); if (!s || !s.D || !(+(s.M[i] || {}).B > 0)) return;
    const p = solicitar(api, { lid, i, b, q, id: cel(s, i, 'id'), talla: cel(s, i, 'ta') || String((s.D.ta || [])[i] ?? '').trim(), tienda: s.meta.tienda || '', folio: cel(s, i, 'pe'), pn: (yo() || {}).nombre, marca: cel(s, i, 'ma'), modelo: cel(s, i, 'mo'), color: cel(s, i, 'co'), ref: s.meta.tipo === 'ped' ? 'Pedido' : 'Folio' });
    GU.sube(['s' + lid + '|' + i], p, () => cuando(lid, () => pide(lid, i, b, q)));
    Promise.race([p, new Promise(r => setTimeout(r, 1500))]).then(() => toast('Solicitado a ' + b), () => {});
  }
  const nomPieza = k => { const [lid, i] = k.split('|'), s = S.get(lid) || S.get(lid.slice(1)); return s && s.D ? `el ID ${cel(s, +i, 'id')} (${s.meta.tienda || '—'})` : 'un cambio'; };
  const SIN_SENAL = [], MOT = new Map();   // MOT: motivo elegido al negar (existencia 0 y defecto no ofrecen bodega)
  addEventListener('online', () => SIN_SENAL.splice(0).forEach(([l, i, q]) => ofreceBodega(l, i, q).catch(() => {})));
  // Al marcar No encontrado: si el inventario dice que una bodega tiene esa talla, se ofrece solicitarla (y se avisa al encargado)
  async function ofreceBodega(lid, i, q) {
    const s = S.get(lid); if (!s || !s.D) return;
    const id = cel(s, i, 'id'), ta = cel(s, i, 'ta') || String((s.D.ta || [])[i] ?? '').trim(), tienda = s.meta.tienda || '', folio = cel(s, i, 'pe');
    const bod = await bodegasCon(api, id, String((s.D.ta || [])[i] ?? ''), ta);
    if (!bod.length) { if (navigator.onLine === false) SIN_SENAL.push([lid, i, q]); return; }   // sin señal no se puede consultar el inventario: se vuelve a intentar al regresar la señal
    { const m = (S.get(lid) || { M: {} }).M[i] || {}; if (!(+m.N > 0)) return; }
    const b = await ventanaBodega({ id, talla: ta, q, tienda, folio, bodegas: bod, fecha: await fechaInv(api) }); if (!b) return;
    marca(lid, i, 'n2b', q);
    pide(lid, i, b, q);
  }
  // Reportar defecto (foto + motivo): igual que en la pantalla de la pieza
  async function defecto(lid, i) {
    const s = S.get(lid); if (!s || !s.D || (yo() || {}).jefe) return;
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const nota = await pedirDefecto(); if (nota === null) return;
      try {
        toast('Subiendo foto…');
        const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
        c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
        const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)), id = cel(s, i, 'id'), ta = cel(s, i, 'ta'), tienda = s.meta.tienda || '', folio = cel(s, i, 'pe'), pn = (yo() || {}).nombre || '';
        const r = await api.reportarDefecto(lid, i, blob, { pn, nota, titulo: 'Pieza con defecto', cuerpo: cuerpoAviso({ id, talla: ta, marca: cel(s, i, 'ma'), modelo: cel(s, i, 'mo'), color: cel(s, i, 'co'), defecto: nota, tienda, folio, ref: s.meta.tipo === 'ped' ? 'Pedido' : 'Folio', nombre: pn, quien: 'Reporta' }) });
        toast(r && r.enCola ? 'Sin señal: el defecto quedó guardado y se manda solo' : 'Defecto reportado');
      } catch (e) { toast('No se pudo reportar: ' + e.message); }
    };
    window.tcAbrirCamara ? window.tcAbrirCamara(inp) : inp.click();
  }
  // ---- buscar y escanear ----
  const SEGK = 'tc:escseg', esSeg = () => { try { return localStorage.getItem(SEGK) === '1'; } catch (e) { return false; } };
  const alternar = () => { const v = !esSeg(); try { localStorage.setItem(SEGK, v ? '1' : ''); } catch (e) {} return v; };
  const idDeCodigo = c => {
    c = String(c || '').trim(); const L = new Set();
    for (const s of S.values()) if (s.D) s.D.r.forEach((_, i) => { const x = cel(s, i, 'id'); if (x) L.add(x); });
    const A = [...L]; return A.find(x => x === c) || A.filter(x => x.length >= 4 && c.includes(x)).sort((a, b) => b.length - a.length)[0] || '';
  };
  // Con te (talla de la etiqueta) solo cuentan los renglones que piden esa talla
  const pendientesDe = (id, te) => { const R = []; for (const [lid, s] of S) if (s.D) s.D.r.forEach((_, i) => { if (cel(s, i, 'id') !== id || (te && !mismaTalla(cel(s, i, 'ta'), te, (s.D.ta || [])[i]))) return; const m = s.M[i] || {}; if (qty(s, i) - (+m.U || 0) - (+m.B || 0) - (+m.N || 0) > 0) R.push({ lid, i, tienda: s.meta.tienda || '' }); }); return R; };
  const filtraPor = txt => { qtxt = txt; const q = $('cq'); if (q) q.value = txt; pinta(); };
  // Tallas que piden las listas de un ID; mal = ninguna es la de la etiqueta
  const malTalla = (id, te) => { if (!te) return ''; const T = new Set(); let bien = false; for (const s of S.values()) if (s.D) s.D.r.forEach((_, i) => { if (cel(s, i, 'id') !== id) return; const t = cel(s, i, 'ta'); T.add(t); bien = bien || mismaTalla(t, te, (s.D.ta || [])[i]); });
    return bien ? '' : `${id}: pide ${[...T].map(tallaVer).join(' o ')}, escaneaste ${tallaVer(te)}`; };
  // Código de barras del proveedor (no trae el ID): se cambia por el de Price y sigue igual que los demás. El jefe solo consulta, no captura
  const PROV = codigosDeProveedor({ api, toast, filas: () => [...S.values()].flatMap(s => s.D ? s.D.r.map((_, i) => ({ id: cel(s, i, 'id'), ta: (s.D.ta || [])[i], eq: cel(s, i, 'ta'), d: ['ma', 'mo', 'co'].map(k => cel(s, i, k)).filter(Boolean).join(' ') })) : []) });
  const traduce = (c, H) => idDeCodigo(c) ? c : PROV.traduce(c, H, !!(yo() || {}).jefe);
  const dice = c => (leerCodigo(c) || {}).id || c;
  const enSeguido = (c, H) => { const x = traduce(c, H); if (!x || !x.then) return marcaSeg(x);
    return x.then(y => { if (!y) return { tipo: 'ya', txt: 'Etiqueta omitida' }; if (H && !H.viva()) { toast(`${dice(y)} no se contó: cerraste la cámara antes. Escanéala otra vez.`); return {}; } return marcaSeg(y); }); };
  const marcaSeg = c => {
    const id = idDeCodigo(c); if (!id) { sonido('no'); return { tipo: 'no', txt: `${dice(c)} no está en tus listas` }; }
    const te = tallaEtiqueta(c.trim(), id), mal = malTalla(id, te); if (mal) { sonido('no'); return { tipo: 'no', txt: mal }; }
    const P = pendientesDe(id, te);
    if (!P.length) { sonido('ya'); return { tipo: 'ya', txt: `${id} ya estaba completo` }; }
    if (P.length > 1) { sonido('ya'); filtraPor(id); return { tipo: 'ya', txt: `${id}: lo piden ${P.length} renglones. Elige a cuál con el +`, fin: true }; }
    marca(P[0].lid, P[0].i, 'u+'); sonido('ok');
    return { tipo: 'ok', txt: `✓ ${id} · ${P[0].tienda}`, fin: [...S.keys()].every(l => pendientesDe2(l) === 0) };
  };
  const enBodega = lid => { const s = S.get(lid); return !s || !s.D ? 0 : s.D.r.reduce((a, _, i) => a + (+(s.M[i] || {}).B || 0), 0); };
  const pendientesDe2 = lid => { const s = S.get(lid); if (!s || !s.D) return 0; return s.D.r.reduce((a, _, i) => { const m = s.M[i] || {}; return a + Math.max(0, qty(s, i) - (+m.U || 0) - (+m.B || 0) - (+m.N || 0)); }, 0); };
  async function escaneo() {
    const jefe = (yo() || {}).jefe;
    const c = await escanear('Apunta al código de barras de la pieza', jefe ? { traduce } : { traduce, seguido: esSeg, onSeguido: enSeguido, alternar, segTxt: 'Cada pieza se marca como surtida', aviso: r => toast(r.txt) });
    if (!c) return;
    const id = idDeCodigo(c); if (!id) { sonido('no'); toast(`${dice(c)} no está en tus listas`); return; }
    const mal = malTalla(id, tallaEtiqueta(c.trim(), id)); sonido(mal ? 'no' : 'ok'); if (mal) toast(mal); filtraPor(id); scrollTo(0, 0);
  }

  // ---- armar el circuito: pasillo -> ID+talla -> una fila por tienda ----
  function armar(vale = () => true) {
    const P = new Map(), SS = [...S].filter(([, s]) => s.D && vale(s.meta)); let tiendas = new Set(), pendT = 0, totT = 0;
    const naves = new Set(); for (const [, s] of SS) s.D.r.forEach((_, i) => { const nv = loc(s, i)[4]; if (nv) naves.add(nvc(nv).toLowerCase()); });
    const varias = naves.size > 1;   // si hay más de una nave, el pasillo 07 de una nave no es el 07 de otra
    // una pieza sin nave en su ubicación va con la nave de ese mismo pasillo (si solo hay una): así el pasillo 10 no sale partido en dos
    const navesDe = new Map(); if (varias) for (const [, s] of SS) s.D.r.forEach((_, i) => { const L = loc(s, i); if (L[4]) { const a = navesDe.get(L[0]) || new Set(); a.add(nvc(L[4]).toUpperCase()); navesDe.set(L[0], a); } });
    const naveDe = L => L[4] ? nvc(L[4]).toUpperCase() : (navesDe.get(L[0]) && navesDe.get(L[0]).size === 1 ? [...navesDe.get(L[0])][0] : '');
    for (const [lid, s] of SS) {
      tiendas.add(s.meta.tienda || '—');
      s.D.r.forEach((_, i) => {
        const q = qty(s, i); if (q <= 0) return;
        const m = s.M[i] || {}, u = +m.U || 0, b = +m.B || 0, n = +m.N || 0, pend = Math.max(0, rd(q - u - b - n));
        const L = loc(s, i), pk = varias ? naveDe(L) + '|' + L[0] : L[0], k = norm(cel(s, i, 'id')) + '|' + norm(cel(s, i, 'ta'));
        let g = P.get(pk); if (!g) P.set(pk, g = new Map());
        let it = g.get(k); if (!it) g.set(k, it = { key: pk + '|' + k, pk, id: cel(s, i, 'id'), ta: cel(s, i, 'ta'), desc: [cel(s, i, 'ma'), cel(s, i, 'mo')].filter(Boolean).join(' ') + (cel(s, i, 'co') ? ', ' + cel(s, i, 'co') : ''), L, more: otras(s, i), rows: [] });
        it.rows.push({ def: s.DEF[i] || null, sol: (s.SOL[i] || {}).b || '', st: ms((s.SOL[i] || {}).t), lid, i, tienda: s.meta.tienda || '—', cat: s.meta.cat || '', pe: cel(s, i, 'pe'), q, u, b, n, pend }); pendT += pend; totT += q;
      });
    }
    // Primero la secuencia de surtido de ropa (mesas, ropa colgada, jeans, lencería…), luego los pasillos por nave (01 a 31, BEBES, 32 a 45, IMP), Pasillo Principal, barcos, islas y al final lo demás
    const pasDe = pk => pk.includes('|') ? pk.split('|')[1] : pk;
    const pas = [...P.keys()].sort((a, b) => (!a ? 1 : !b ? -1 : lugarSurt(pasDe(a)) - lugarSurt(pasDe(b)) || lugarNave(pasDe(a)) - lugarNave(pasDe(b)) || (lugarNave(pasDe(a)) < 4 ? nat.compare(pasDe(a), pasDe(b)) : 0) || nat.compare(a, b))).map(pk => {
      const items = [...P.get(pk).values()].sort((x, y) => lugarMarca(x.L[0], x.desc) - lugarMarca(y.L[0], y.desc) || comparaUbic(x.L, y.L) || nat.compare(x.id, y.id) || nat.compare(x.ta, y.ta));
      return { pk, items, pend: items.reduce((a, it) => a + it.rows.reduce((z, r) => z + r.pend, 0), 0) };
    });
    return { pas, tiendas: tiendas.size, pendT: rd(pendT), totT: rd(totT) };
  }
  // Sección de cada tarjeta: 'pas' le falta algo, 'bod' solo espera a la bodega, 'lis' ya quedó
  const natural = it => it.rows.some(r => r.pend > 0) ? 'pas' : it.rows.some(r => r.b > 0) ? 'bod' : 'lis';
  const seccion = it => fijas.get(it.key) || natural(it);

  const fila = r => `<div class="crw${r.pend === 0 ? ' lis' : ''}"><a class="cn" href="${linkLista(r.lid)}#${r.i}"><b>${esc(r.tienda)}</b><small>${esc(r.cat)}${r.cat ? ' · ' : ''}${r.pe ? esc(r.pe) + ' · ' : ''}pide ${nf(r.q)}</small></a>
    <div class="csp"><button type="button" data-a="u-" data-l="${esc(r.lid)}" data-i="${r.i}" aria-label="Quitar una surtida de ${esc(r.tienda)}"${r.u < 1 ? ' disabled' : ''}>−</button><span class="cv"><b>${nf(r.u)}</b><small>${pl(r.u, 'surtida', 'surtidas')}</small></span><button type="button" data-a="u+" data-l="${esc(r.lid)}" data-i="${r.i}" aria-label="Surtir una a ${esc(r.tienda)}"${r.pend < 1 ? ' disabled' : ''}>+</button></div>
    ${r.b || r.n || r.pend > 0 || r.def ? `<div class="cex">${r.def ? `<span class="cnn">Defecto${r.def.nota ? ': ' + esc(r.def.nota) : ''} <button type="button" data-a="qdef" data-l="${esc(r.lid)}" data-i="${r.i}">Quitar</button></span>` : `<button type="button" class="cbb no" data-a="def" data-l="${esc(r.lid)}" data-i="${r.i}">Defecto</button>`}${r.b ? `<span class="cb">Solicitado a ${esc(r.sol || 'bodega')} ${nf(r.b)}${r.st ? ' · ' + hace(r.st) : ''}</span><button type="button" class="cbb" data-a="b2u" data-l="${esc(r.lid)}" data-i="${r.i}">Ya llegó</button><button type="button" class="cbb no" data-a="b2n" data-l="${esc(r.lid)}" data-i="${r.i}">No lo tiene</button>` : ''}${r.n ? `<span class="cnn">Negado ${nf(r.n)} <button type="button" data-a="n0" data-l="${esc(r.lid)}" data-i="${r.i}">Quitar</button></span>` : ''}${r.pend > 0 ? `<button type="button" class="cnb" data-a="n+" data-l="${esc(r.lid)}" data-i="${r.i}">${r.u ? 'El resto' : 'Todas'}, negar${r.pend > 1 ? ' (' + nf(r.pend) + ')' : ''}</button>` : ''}</div>` : ''}</div>`;
  const carta = (it, conPas) => { const tot = it.rows.reduce((a, r) => a + r.q, 0), pen = it.rows.reduce((a, r) => a + r.pend, 0), su = it.rows.reduce((a, r) => a + r.u, 0), [, ca, tr, ni, nv] = it.L;
    const ub = [conPas === true && plab(it.pk).split(' · ').pop(), ca && 'Cara ' + ca, tr && 'Tramo ' + tr, ni && 'Nivel ' + ni, nv && (/^nave\b/i.test(nv) ? nv : 'Nave ' + nv)].filter(Boolean).join(' · ');
    const r0 = it.rows.find(r => r.pend > 0) || it.rows[0];
    return `<article class="cc${pen === 0 ? ' ok' : ''}" data-k="${esc(it.key)}"><a class="cdet" href="${linkLista(r0.lid)}#${r0.i}" aria-label="Ver la tarjeta completa del ID ${esc(it.id)}"><div class="cch"><b class="cid">${esc(it.id)}</b>${it.ta ? `<span class="ctl">T ${esc(tallaVer(it.ta))}</span>` : ''}<span class="cqt">${it.rows.length > 1 ? `${nf(tot)} pz en ${it.rows.length} tiendas` : `${nf(tot)} ${pl(tot, 'pz', 'pz')}`}${su ? ` · surtidas ${nf(su)}` : ''}</span></div>
      ${it.desc ? `<div class="cds">${esc(it.desc)}</div>` : ''}${ub ? `<div class="cub">${esc(ub)}</div>` : ''}${it.more ? `<div class="cub otra">También en: ${esc(it.more)}</div>` : ''}</a>${it.rows.map(fila).join('')}</article>`; };

  // Pie: cada tienda con lo que le falta; cuando ya no falta nada, entrar a su lista para finalizarla
  const tiendasPie = () => { const T = [...S].filter(([, s]) => s.D).map(([lid, s]) => ({ lid, t: s.meta.tienda || '—', p: rd(pendientesDe2(lid)), b: rd(enBodega(lid)) })).sort((a, b) => !a.p - !b.p || !a.b - !b.b || nat.compare(a.t, b.t)); if (!T.length) return '';
    return `<section class="ctp"><b>Tus tiendas</b>${T.map(x => `<a href="${esc(linkLista(x.lid))}" class="${x.p || x.b ? '' : 'ok'}"><span>${esc(x.t)}</span><small>${x.p ? `faltan ${nf(x.p)} ${pl(x.p, 'pieza', 'piezas')}` : x.b ? `${nf(x.b)} ${pl(x.b, 'espera', 'esperan')} a bodega` : 'lista · Finalizar'} ›</small></a>`).join('')}</section>`; };
  function pinta() {
    if (avisa) { if (visible()) { sincroniza(); avisa(); } return; }
    if (!host || !host.isConnected) return;
    sincroniza();
    const g = $('cgr'); if (!g) return;
    const cargando = [...S.values()].some(s => !s.listo), A = armar();
    const f = norm(qtxt), filtro = f ? null : modo === 'lis' ? 'lis' : 'pas';   // al buscar se muestra todo, pendiente o no
    // Las tarjetas ya resueltas que quedaron arriba de la pantalla se retiran; la que se está viendo conserva su lugar
    const cartas = [...g.querySelectorAll('.cc')], ancla = cartas.find(c => c.dataset.k === tocada && enVista(c)) || cartas.find(enVista);
    const ak = ancla && ancla.dataset.k, ay = ancla && ancla.getBoundingClientRect().top;
    cartas.forEach(c => { if (c.getBoundingClientRect().bottom < 0) fijas.delete(c.dataset.k); });
    const bod = filtro === 'pas' ? A.pas.flatMap(p => p.items.filter(it => seccion(it) === 'bod')) : [];
    A.pas.forEach(p => { p.items = p.items.filter(it => filtro ? seccion(it) === filtro : norm(it.id).includes(f) || norm(it.ta) === f || it.rows.some(r => norm(r.tienda).includes(f) || norm(r.pe).includes(f))); });
    const conAlgo = A.pas.filter(p => p.items.length), pasF = A.pas.filter(p => p.pend > 0).length;
    if (!cargando && psel !== null && !conAlgo.some(p => p.pk === psel) && !f) psel = null;
    const T = [...S.keys()].filter(l => pendientesDe2(l) > 0).length, hay = A.pas.length > 0, bodT = rd([...S.keys()].reduce((a, l) => a + enBodega(l), 0));
    $('cfal').textContent = !hay ? '' : A.pendT ? `Faltan ${nf(A.pendT)} ${pl(A.pendT, 'pieza', 'piezas')}` : cargando ? '' : bodT ? 'Ya recorriste todo' : 'Ya no falta nada';
    $('cres').textContent = !hay ? '' : (!A.pendT && bodT ? `${nf(bodT)} ${pl(bodT, 'pieza espera', 'piezas esperan')} a bodega` : (A.pendT ? `en ${pasF} ${pl(pasF, 'pasillo', 'pasillos')} · ${T} ${pl(T, 'tienda', 'tiendas')} · ` : '') + `ya van ${nf(rd(A.totT - A.pendT))} de ${nf(A.totT)}`);
    $('cbar').hidden = !hay; $('cbar').firstElementChild.style.width = (A.totT ? Math.floor((A.totT - A.pendT) / A.totT * 100) : 0) + '%';
    $('ctab').hidden = !hay || !!f;
    $('ctab').querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === modo));
    $('ctn').textContent = A.pendT ? nf(A.pendT) : '';
    $('crt').innerHTML = !f && modo !== 'tda' && conAlgo.length > 1 ? `<button type="button" class="crp${psel === null ? ' cur' : ''}" data-p="">Todos</button>` + conAlgo.map(p => `<button type="button" class="crp${p.pend === 0 ? ' ok' : ''}${psel === p.pk ? ' cur' : ''}" data-p="${esc(p.pk)}" aria-label="${esc(plab(p.pk))}${p.pend ? `, faltan ${nf(p.pend)}` : ''}">${esc(pcorto(p.pk))}${p.pend ? `<i>${nf(p.pend)}</i>` : ''}</button>`).join('') : '';
    $('csy').textContent = GU.txt; { const n = $('cnog'), h = GU.barra(nomPieza); n.hidden = !h; if (n.innerHTML !== h) n.innerHTML = h; }
    if (!S.size) { g.innerHTML = '<div class="vacio"><b>No tienes listas de Boutique por ahora.</b>Cuando el encargado te mande una, aparece aquí sola.</div>'; return; }
    if (!hay) { g.innerHTML = cargando ? '<div class="vacio"><b>Cargando tus listas…</b></div>' : '<div class="vacio"><b>No hay piezas pendientes.</b>Ya terminaste lo de tus listas de Boutique.</div>'; return; }
    const mas = cargando ? '<p class="sub">Cargando más listas…</p>' : '';
    if (!f && modo === 'tda') { g.innerHTML = tiendasPie() + mas; return; }
    const vis = conAlgo.filter(p => f || psel === null || p.pk === psel);
    if (f && !vis.length) { g.innerHTML = '<div class="vacio"><b>Nada coincide.</b>Prueba con otro ID, tienda o folio.</div>'; return; }
    const nada = vis.length || cargando ? '' : modo === 'lis' ? '<div class="vacio"><b>Todavía no hay piezas listas.</b>Aquí aparecen las que vayas completando.</div>' : `<div class="vacio"><b>Ya no te falta nada por recolectar.</b>${bod.length ? 'Solo faltan las piezas que esperan a bodega.' : 'Finaliza cada tienda aquí abajo.'}</div>`;
    g.innerHTML = nada + vis.map(p => `<section class="cp" data-s="${filtro || ''}"><div class="cph"><b>${esc(plab(p.pk))}</b><span class="${p.pend ? '' : 'ok'}">${p.pend ? `faltan ${nf(p.pend)}` : '✓ listo'}</span></div>${p.items.map(carta).join('')}</section>`).join('')
      + (bod.length && psel === null ? `<section class="cp" data-s="bod"><div class="cph"><b>Esperan a bodega</b><span>${nf(bod.length)}</span></div>${bod.map(it => carta(it, true)).join('')}</section>` : '')
      + mas + (f || modo === 'lis' ? '' : tiendasPie());
    const n = ak && [...g.querySelectorAll('.cc')].find(c => c.dataset.k === ak), dy = n ? n.getBoundingClientRect().top - ay : 0;
    if (Math.abs(dy) > 1) { window.tcAjuste = true; scrollBy({ top: dy, behavior: 'instant' }); }
  }
  let tocada = '';
  const enVista = c => { const q = c.getBoundingClientRect(); return q.bottom > 0 && q.top < innerHeight; };
  // Cambiar de pestaña o pasillo empieza limpio: solo lo que de verdad corresponde a esa vista
  const cambia = () => { fijas.clear(); tocada = ''; scrollTo(0, 0); pinta(); };

  function montar(main) {
    host = main;
    main.innerHTML = `<section class="wrap circ"><a class="lk" href="#recoleccion">‹ Recolección</a><h1>Circuito</h1><p class="cfal" id="cfal"></p><p class="sub" id="cres"></p><div class="cbar" id="cbar" hidden><i></i></div><div class="nog" id="cnog" role="alert" hidden></div>
      <div class="csr"><input id="cq" type="search" placeholder="Buscar ID, tienda o folio" aria-label="Buscar ID, tienda o folio" autocomplete="off" inputmode="search"><button type="button" class="cscan" id="cesc" aria-label="Escanear código de barras">${ICONO_ESCANER}</button></div>
      <div class="ctab" id="ctab" role="group" aria-label="Qué mostrar" hidden><button type="button" data-m="pen"><span>Pendientes</span><i id="ctn"></i></button><button type="button" data-m="lis">Listo</button><button type="button" data-m="tda">Tiendas</button></div>
      <div class="cruta" id="crt" role="navigation" aria-label="Pasillos"></div><div id="cgr" class="cgr"></div><p class="mas" id="csy" role="status"></p></section>`;
    $('cq').oninput = () => { qtxt = $('cq').value; pinta(); };
    $('cesc').onclick = escaneo; $('cnog').onclick = e => { if (e.target.closest('[data-otra]')) GU.otraVez(); };
    $('crt').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; psel = b.dataset.p === '' ? null : b.dataset.p; cambia(); };
    $('ctab').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; modo = b.dataset.m; psel = null; cambia(); };
    $('cgr').onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
      const c = b.closest('.cc'), sec = b.closest('.cp').dataset.s; if (c && sec) { tocada = c.dataset.k; fijas.set(tocada, sec); }
      if (a === 'def') return defecto(b.dataset.l, +b.dataset.i);
      if (a === 'qdef') { if (api.extraMarca) api.extraMarca(b.dataset.l, +b.dataset.i, 'def', null).catch(() => {}); return; }
      if (a === 'n+') { const lid = b.dataset.l, i = +b.dataset.i; return ventanaNegar().then(m => { if (!m) return; MOT.set(lid + '|' + i, m); marca(lid, i, 'n+'); if (m === 'def') defecto(lid, i); }); }
      marca(b.dataset.l, +b.dataset.i, a); };
    pinta();
  }
  function salir() { for (const s of S.values()) { s.gone = true; if (s.un) s.un(); } S.clear(); host = null; psel = null; qtxt = ''; modo = 'pen'; tocada = ''; fijas.clear(); }
  // ---- lo que espera a bodega, de la más vieja a la más nueva ----
  const HEC = new Map();          // recién contestadas: se quedan en su lugar, con «Deshacer», hasta que se cierra la ventana
  function esperan() {
    const R = [];
    for (const [lid, s] of S) if (s.D) s.D.r.forEach((_, i) => { const k = lid + '|' + i, b = +(s.M[i] || {}).B || 0; if (b) HEC.delete(k); const h = HEC.get(k); if (!b && !h) return; const so = (h && h.sol) || s.SOL[i] || {};
      R.push({ k, lid, i, tipo: s.meta.tipo, tienda: s.meta.tienda || '', pe: cel(s, i, 'pe'), id: cel(s, i, 'id'), ta: cel(s, i, 'ta') || String((s.D.ta || [])[i] ?? '').trim(), q: h ? h.q : b, b: so.b || '', t: ms(so.t), jefe: so.est === 'sol', hecho: h ? h.a : '' }); });
    return R.sort((a, b) => (a.t || Infinity) - (b.t || Infinity) || nat.compare(a.id, b.id));
  }
  function contesta(k, a) {
    const [lid, i] = k.split('|'), s = S.get(lid); if (!s || !s.D) return; const h = HEC.get(k);
    if (a === 'des') { if (!h) return; HEC.delete(k); const m = s.M[i] || {}, c = h.a === 'b2u' ? 'U' : 'N', q = Math.min(h.q, +m[c] || 0); if (!q) { pinta(); return; }
      pon(lid, +i, { U: +m.U || 0, N: +m.N || 0, [c]: rd((+m[c] || 0) - q), B: rd((+m.B || 0) + q) }); if (h.sol && api.extraMarca) api.extraMarca(lid, +i, 'sol', h.sol).catch(() => {}); return; }
    const q = +(s.M[i] || {}).B || 0; if (!q || h) return;
    HEC.set(k, { a, q, sol: s.SOL[i] || null }); marca(lid, +i, a);
  }
  // En cuántos pasillos falta algo; null mientras alguna lista no termina de abrir
  const pasillos = vale => [...S.values()].some(s => vale(s.meta) && (!s.listo || !s.D)) ? null : armar(vale).pas.filter(p => p.pend > 0).length;
  return { montar, pintar: pinta, salir, pasillos, esperan, contesta, olvidaHechas: () => HEC.clear(), cargando: () => [...S.values()].some(s => !s.listo), barra: () => GU.barra(nomPieza), otraVez: () => GU.otraVez() };
}
