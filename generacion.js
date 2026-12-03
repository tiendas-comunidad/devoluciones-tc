// Generación de listas (lo que hacía el artefacto Devoluciones TC, ahora dentro de la app; solo jefe y administradores).
// Bases (en la nube, para todos los administradores): DOMMY, ubicaciones del portal (respaldo) y curvas por talla.
// Fotos: paquete .dat que se carga en cada aparato (como en el artefacto; se guarda en este navegador).
// Flujo: archivo de la devolución (IDs + piezas) → cruce por ID o sustituto → ubicación (portal o deducida) → lista.
import { esc, nf, pl } from './comun.js';

const norm = v => String(v ?? '').trim().toLowerCase();
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
const QCBDY = 'Suma de columnas CB–DY';
const WANT = ['marca price', 'marca', 'price', 'modelo', 'color', 'subcategoria', 'catalogo', 'pasillo', 'cara', 'nivel', 'tramo'];
export async function cargarXLSX() {
  if (window.XLSX) return window.XLSX;
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = XLSX_URL; s.onload = ok; s.onerror = () => no(new Error('No se pudo cargar el lector de Excel. Revisa el internet.')); document.head.appendChild(s); });
  return window.XLSX;
}
async function leerArchivo(f) {
  const X = await cargarXLSX();
  const wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = X.utils.sheet_to_json(ws, { defval: '', raw: false });
  const headers = (X.utils.sheet_to_json(ws, { header: 1 })[0] || []).map(String);
  return { headers, rows };
}
const lsG = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

// ---------- Ubicaciones (misma lógica que el artefacto) ----------
const lsp = v => String(v ?? '').split(',').map(x => x.trim()).filter(Boolean);
const pad2 = v => { v = String(v ?? '').trim(); return /^\d$/.test(v) ? '0' + v : v.replace(/(\s)(\d)$/, '$10$2'); };
const lgrp = p => /^\d+$/.test(p) ? '#' : (p.replace(/\s*\d+$/, '') || p);
const LSEC = /^(PASILLO PRINCIPAL|OFERTA CALZADO|OUTLET)$/i;
const lrank = p => /^\d+$/.test(p) ? 0 : (LSEC.test(p) ? 2 : 1);
const ltok = v => { const m = String(v).toUpperCase().match(/^[A-ZÁÉÍÓÚÑ]{4,}/), t = m ? m[0] : ''; return /^(CARA|TRAMO|NIVEL)$/.test(t) ? '' : t; };
const lco = (a, b) => { if (!a || !b) return 0; const x = ltok(a), y = ltok(b); return x && y ? ((x.startsWith(y) || y.startsWith(x)) ? 4 : -4) : 0; };
function lsurj(n, m) {
  if (!m) return [Array(n).fill(-1)];
  const out = [], f = Array(n).fill(0);
  (function rec(k) { if (k === n) { if (new Set(f).size === m) out.push(f.slice()); return; } for (let x = 0; x < m; x++) { f[k] = x; rec(k + 1); } })(0);
  return out;
}
const LPRE = ['cara', 'tramo', 'nivel'];
const lclean = (v, j) => { const re = new RegExp('^' + LPRE[j] + '\\s+', 'i'); return re.test(v) ? v.replace(re, '') : pad2(v); };
const lnat = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

export function crearMotor(DB, UBP) {
  const f = n => DB.headers.find(h => norm(h) === n);
  const hP = f('pasillo'), hC = [f('cara'), f('tramo'), f('nivel')];
  const P = new Map(), inc = (m, v, w) => m.set(v, (m.get(v) || 0) + w);
  const get = k => { let e = P.get(k); if (!e) { e = { n: 0, c: [new Map(), new Map(), new Map()] }; P.set(k, e); } return e; };
  const seen = [new Set(), new Set(), new Set()], U = new Map(), T = new Map();
  if (hP) {
    DB.rows.forEach(r => {
      const ps = lsp(r[hP]); if (ps.length !== 1) return;
      const vv = hC.map(h => h ? lsp(r[h]) : []); if (vv.some(a => a.length > 1)) return;
      const k = pad2(ps[0]);
      [k, 'g:' + lgrp(k)].forEach(key => { const e = get(key); e.n++; vv.forEach((a, j) => { if (a[0]) { inc(e.c[j], a[0], 1); seen[j].add(a[0]); } }); });
    });
    DB.rows.forEach(r => {
      const ps = lsp(r[hP]).map(pad2); if (ps.length < 2) return;
      hC.forEach((h, j) => { if (h) lsp(r[h]).forEach(v => { if (seen[j].has(v)) return;
        ps.forEach(k => { const key = k + '|' + j; let u = U.get(key); if (!u) U.set(key, u = new Map()); inc(u, v, 1 / ps.length); }); inc(T, j + '|' + v, 1); }); });
    });
  }
  const L = { P, seen, U, T, hP, hC };
  function lpr(p, j, v) {
    if (!L.seen[j].has(v)) { const u = L.U.get(p + '|' + j); return ((u && u.get(v) || 0) + 0.01) / ((L.T.get(j + '|' + v) || 0) + 0.1); }
    const g = L.P.get('g:' + lgrp(p)); let x = ((g && g.c[j].get(v) || 0) + 0.01) / ((g ? g.n : 0) + 1);
    const e = L.P.get(p); if (e) x = ((e.c[j].get(v) || 0) + 2 * x) / (e.n + 2);
    return x;
  }
  function inferLoc(r) {
    const ps = lsp(r[L.hP]).map(pad2), V = L.hC.map(h => h ? lsp(r[h]) : []);
    const n = Math.max(ps.length, ...V.map(a => a.length));
    let out;
    if (!n) out = [];
    else if (!ps.length || n === 1 || n > 4) {
      const vals = V.map((a, j) => a.map(v => lclean(v, j)).sort(lnat.compare).join(' o '));
      out = (ps.length ? ps : ['']).map(p => [p, ...vals]).sort((a, b) => lrank(a[0]) - lrank(b[0]));
    } else {
      const PA = lsurj(n, ps.length).filter(f => f.every((x, i) => !i || f[i - 1] <= x)), CA = V.map(a => lsurj(n, a.length));
      let sols = [], best = -Infinity; const D = 6;
      for (const pa of PA) {
        const pk = pa.map(x => ps[x]);
        const sc = V.map((a, j) => CA[j].map(f => { const vals = f.map(x => x < 0 ? '' : a[x]); let s = 0; vals.forEach((v, k) => { if (v) s += Math.log(lpr(pk[k], j, v)); }); return [s, vals]; }).sort((x, y) => y[0] - x[0]));
        const mB = sc[1][0][0], mC = sc[2][0][0], cm = 12 * n;
        for (const A of sc[0]) { if (A[0] + mB + mC + cm < best - D) break;
          for (const B of sc[1]) { if (A[0] + B[0] + mC + cm < best - D) break;
            for (const C of sc[2]) { if (A[0] + B[0] + C[0] + cm < best - D) break;
              let s = A[0] + B[0] + C[0];
              for (let k = 0; k < n; k++) s += lco(A[1][k], B[1][k]) + lco(A[1][k], C[1][k]) + lco(B[1][k], C[1][k]);
              if (s < best - D) continue;
              if (s > best) best = s;
              sols.push([s, pk.map((p, k) => [p, A[1][k], B[1][k], C[1][k]])]);
            } } }
      }
      sols = sols.filter(x => x[0] >= best - D).sort((a, b) => b[0] - a[0]);
      const B0 = sols[0][1].map((x, k) => [x, k]).sort((a, b) => lrank(a[0][0]) - lrank(b[0][0]) || lnat.compare(a[0][0], b[0][0]) || lnat.compare(a[0].join('|'), b[0].join('|'))).map(o => o[0]);
      const opt = B0.map(x => [new Set([x[1]]), new Set([x[2]]), new Set([x[3]])]);
      sols.forEach(([, S]) => B0.forEach((x, k) => {
        let y = null, m = -1; S.forEach(z => { if (z[0] !== x[0]) return; const c = (z[1] === x[1]) + (z[2] === x[2]) + (z[3] === x[3]); if (c > m) { m = c; y = z; } });
        if (y) [0, 1, 2].forEach(j => opt[k][j].add(y[j + 1]));
      }));
      out = B0.map((x, k) => [x[0], ...opt[k].map((s, j) => [...s].filter(Boolean).map(v => lclean(v, j)).sort(lnat.compare).join(' o '))]);
      const seenK = new Set(); out = out.filter(x => { const k = x.join('|'); if (seenK.has(k)) return false; seenK.add(k); return true; });
    }
    return out;
  }
  function portalLoc(r) {
    const Pp = UBP && UBP.get(String(r[DB.idCol] ?? '').trim()); if (!Pp || !Pp.length) return null;
    const fmt = x => [pad2(x[1]), lclean(x[2], 0), lclean(x[4], 1), lclean(x[3], 2)];
    const sn = new Set();
    return Pp.map((x, k) => [k, fmt(x)]).sort((a, b) => lrank(a[1][0]) - lrank(b[1][0]) || a[0] - b[0]).map(o => o[1])
      .filter(x => { const k = x.join('|'); if (sn.has(k)) return false; sn.add(k); return true; });
  }
  const memo = new WeakMap();
  return { resolveLoc: r => { if (!L.hP) return null; if (memo.has(r)) return memo.get(r); const o = portalLoc(r) || inferLoc(r); memo.set(r, o); return o; } };
}

// Respaldo del portal: {f, V:[valores], T:"id:a.b.c.d.e;… id:…"} → Map id → [[nave, pasillo, cara, nivel, tramo], …]
export function mapaUBP(J) {
  const m = new Map(); if (!J || !J.T) return m;
  J.T.split(' ').forEach(s => { const k = s.indexOf(':'); if (k < 0) return;
    m.set(s.slice(0, k), s.slice(k + 1) ? s.slice(k + 1).split(';').map(l => l.split('.').map(x => String(J.V[parseInt(x, 36)] ?? '').trim())) : []); });
  return m;
}
// Curvas: {f, n, t:[juegos de tallas], d: gzip+base64 de "difId:k:c1,c2,…;"} → Map id → "tallas~cantidades"
export async function mapaCurvas(J) {
  const M = new Map(); if (!J || !J.d) return M;
  const b = Uint8Array.from(atob(J.d), c => c.charCodeAt(0));
  const txt = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  let p = 0; txt.split(';').forEach(e => { if (!e) return; const a = e.split(':'); p += parseInt(a[0], 36); M.set(String(p), (J.t[parseInt(a[1], 36)] || '') + '~' + a[2]); });
  return M;
}

// ---------- Paquete de fotos (en este aparato, IndexedDB; mismo formato PSF1 que el artefacto) ----------
function idb() { return new Promise((res, rej) => { const r = indexedDB.open('tc-generacion', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
export async function kvGet(k) { try { const d = await idb(); return await new Promise(res => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); } catch (e) { return null; } }
export async function kvPut(k, v) { const d = await idb(); await new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function kvDel(k) { try { const d = await idb(); await new Promise(res => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = res; }); } catch (e) {} }
let FOTOS = null, EXTRA = null;
const FOTOS_INIT = Promise.all([kvGet('fotos'), kvGet('fotos_extra')]).then(([a, b]) => { FOTOS = a; EXTRA = b; });
async function fotosSumar(v) {
  const lote = { f: v.f, n: v.n, b: v.data.size }, old = EXTRA;
  if (!old) { v.lotes = [lote]; await kvPut('fotos_extra', v); EXTRA = await kvGet('fotos_extra') || v; return true; }
  const L = old.lotes || [{ f: old.f, n: old.n, b: old.data.size }];
  if (L.some(x => x.f === lote.f && x.n === lote.n && x.b === lote.b)) return false;
  const off = old.data.size, idx = Object.assign({}, old.idx);
  for (const id in v.idx) { const p = v.idx[id]; idx[id] = [p[0] + off, p[1]]; }
  const nv = { f: v.f, n: Object.keys(idx).length, sin: v.sin, idx, data: new Blob([old.data, v.data], { type: 'application/octet-stream' }), lotes: [...L, lote] };
  await kvPut('fotos_extra', nv); EXTRA = await kvGet('fotos_extra') || nv; return true;
}
async function cabecera(f) {
  const pre = new Uint8Array(await f.slice(0, 8).arrayBuffer());
  if (new TextDecoder().decode(pre.slice(0, 4)) !== 'PSF1') return null;
  const hl = new DataView(pre.buffer).getUint32(4, true);
  return { h: JSON.parse(await f.slice(8, 8 + hl).text()), hl };
}
async function fotosLoad(f) {
  const c = await cabecera(f); if (!c) throw new Error(f.name + ' no es un paquete de fotos');
  const v = { f: c.h.f, n: c.h.n, sin: c.h.sin, idx: c.h.idx, data: f.slice(8 + c.hl) };
  if (c.h.inc) return (await fotosSumar(v)) ? 'nuevas' : 'repetido';
  await kvPut('fotos', v); FOTOS = await kvGet('fotos') || v;
  if (EXTRA && Object.keys(EXTRA.idx).every(id => v.idx[id])) { await kvDel('fotos_extra'); EXTRA = null; }
  return 'completo';
}
export async function cargarFotos(files) {
  await FOTOS_INIT;
  const fs = [...files]; const err = []; let rep = 0;
  const rk = async f => { try { const c = await cabecera(f); if (!c) return [2, '']; const d = String(c.h.f || '').split('/'); return [c.h.inc ? 1 : 0, (d[2] || '') + (d[1] || '') + (d[0] || '')]; } catch (e) { return [2, '']; } };
  const ks = await Promise.all(fs.map(rk)), ord = fs.map((f, k) => [f, ks[k]]).sort((a, b) => a[1][0] - b[1][0] || a[1][1].localeCompare(b[1][1])).map(x => x[0]);
  for (const f of ord) { try { if (await fotosLoad(f) === 'repetido') rep++; } catch (e) { err.push(e.message || String(e)); } }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  return { rep, err };
}
export async function infoFotos() {
  await FOTOS_INIT;
  const mb = x => (x.data.size / 1048576).toFixed(x.data.size < 10485760 ? 1 : 0);
  const nv = x => { const L = x.lotes || [{ f: x.f }]; return `${nf(x.n)} ${x.n === 1 ? 'foto nueva' : 'fotos nuevas'} ` + (L.length > 1 ? `de ${L.length} archivos (del ${L[0].f} al ${L[L.length - 1].f})` : `del ${L[0].f}`); };
  const ex = EXTRA ? ` + ${nv(EXTRA)} (${mb(EXTRA)} MB)` : '';
  return FOTOS ? `${nf(FOTOS.n)} fotos del ${FOTOS.f} (${mb(FOTOS)} MB)${ex}. Están en este aparato.`
    : (EXTRA ? `${nv(EXTRA)}. Falta cargar el paquete completo en este aparato.` : 'Aún no se carga en este aparato. Sin el paquete, las listas abren las fotos por internet.');
}
async function fotosPara(rows) {
  await FOTOS_INIT;
  const im = {}; if (!FOTOS && !EXTRA) return im;
  const b64 = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => res(''); r.readAsDataURL(blob); });
  const pick = c => EXTRA && EXTRA.idx[c] ? [EXTRA, EXTRA.idx[c]] : (FOTOS && FOTOS.idx[c] ? [FOTOS, FOTOS.idx[c]] : null);
  for (const r of rows) {
    const id = String(r['ID'] ?? '').trim().toLowerCase(), base = id.length > 4 && /[a-z]/i.test(id.slice(-2)) ? id.slice(0, -2) : id;
    const cand = [id, base, ...String(r.__sid || '').split(',').map(x => x.trim().toLowerCase())].filter(Boolean);
    for (const c of cand) { if (im[c]) break; const p = pick(c); if (p) { im[c] = await b64(p[0].data.slice(p[1][0], p[1][0] + p[1][1], 'image/jpeg')); break; } }
  }
  return im;
}

// DOMMY en la nube: renglones como arreglos (ocupa mucho menos que objetos con nombre de columna)
const empacar = DB => ({ ...DB, rows: DB.rows.map(r => DB.headers.map(h => r[h] ?? '')) });
const desempacar = P => P ? ({ ...P, rows: P.rows.map(a => { const o = {}; P.headers.forEach((h, i) => { o[h] = a[i] ?? ''; }); return o; }) }) : null;
// ---------- Pantalla ----------
// cx: { api, $, toast, ic, agregar(D, origen), linkPlantilla }
export function crearGeneracion(cx) {
  const { api, $, toast } = cx;
  let DB = null, UBPJ = null, UBP = new Map(), CURV = new Map(), CURV_F = '', MOTOR = null, Q = null, OUT = null, HS = ['ID'], CARGA = null;

  async function cargarBases(forzar) {
    if (CARGA && !forzar) return CARGA;
    return (CARGA = (async () => {
      const [dbp, ub, cv] = await Promise.all([api.leerBase('dommy').catch(() => null), api.leerBase('ubp').catch(() => null), api.leerBase('curvas').catch(() => null)]);
      DB = desempacar(dbp); UBPJ = ub; UBP = mapaUBP(ub); CURV_F = (cv && cv.f) || ''; CURV = await mapaCurvas(cv).catch(() => new Map());
      MOTOR = DB ? crearMotor(DB, UBP) : null;
    })());
  }
  const curvaPara = r => {
    const id = String(r['ID'] ?? '').trim().toLowerCase(), base = id.length > 4 && /[a-z]/i.test(id.slice(-2)) ? id.slice(0, -2) : id;
    for (const c of [id, base, ...String(r.__sid || '').split(',').map(x => x.trim().toLowerCase())]) if (c && CURV.has(c)) return CURV.get(c);
    return '';
  };

  // ---- HTML de la página ----
  function html() {
    return `<section class="gcard" id="gnew"><div class="gh"><span class="gn">1</span><div><h2>Nueva lista</h2><p class="sub">Sube el archivo de la devolución (IDs y piezas). La app la cruza con el DOMMY y las ubicaciones del portal.</p></div></div>
      <div id="gest" class="nota"></div>
      <label class="drop" id="gqd"><input type="file" id="gqf" accept=".xlsx,.xls,.ods,.csv" hidden>${cx.ic('sub', 26)}<b>Subir archivo de la devolución</b><span>Excel, Calc o CSV · o arrástralo aquí</span></label>
      <div id="gq" hidden>
        <p class="nota" id="gqi"></p>
        <div class="row"><label class="f">Columna del ID<select id="gqid"></select></label><label class="f">Piezas<select id="gqq"></select></label></div>
        <details class="gcols"><summary>Datos del DOMMY que lleva la lista <span id="gcn"></span></summary><div class="chips" id="gcols"></div></details>
      </div>
      <div id="gres" hidden>
        <div class="stats st4" id="gk"></div>
        <div class="bts gacts"><button class="btn pri" type="button" id="gsend">${cx.ic('sub', 18)}Preparar para asignar</button>
          <button class="btn" type="button" id="gxl">${cx.ic('baja', 18)}Excel</button><button class="btn" type="button" id="gjpg">${cx.ic('baja', 18)}JPG</button><button class="btn" type="button" id="ghtml">${cx.ic('baja', 18)}HTML</button></div>
        <p class="err" id="gerr" role="alert"></p>
        <div class="gtw"><table class="gt" id="gt"></table></div>
        <p class="nota" id="gtr"></p>
        <p class="nota"><span class="gsw sub"></span>Encontrado por sustituto · <span class="gsw nf"></span>No está en el DOMMY</p>
      </div></section>`;
  }
  function htmlBases() {
    return `<section class="gcard" id="gbases"><div class="gh"><span class="gn">⚙</span><div><h2>Bases</h2><p class="sub">Solo jefe y administradores. Se guardan en la nube; las fotos, en cada aparato.</p></div></div>
      <div class="gb"><div class="gbt"><b>📚 DOMMY</b><span id="gdi">Revisando…</span></div>
        <label class="btn" style="width:100%"><input type="file" id="gdf" accept=".xlsx,.xls,.ods,.csv" hidden>${cx.ic('sub', 18)}Cargar DOMMY</label>
        <label class="tog" style="margin-top:10px"><input type="checkbox" id="gmerge" checked><span><b>Combinar con el DOMMY actual</b><small>Actualiza los IDs repetidos, agrega los nuevos y conserva los que ya no vienen. Si lo quitas, se reemplaza completo.</small></span></label>
        <div class="row" id="gdcfg" hidden><label class="f">Columna del ID<select id="gdid"></select></label><label class="f">Columna de sustitutos<select id="gdsub"></select></label></div>
        <p class="err" id="gde" role="alert"></p></div>
      <div class="gb"><div class="gbt"><b>📍 Ubicaciones del portal</b><span id="gui">—</span></div><button class="btn" type="button" id="gudl">${cx.ic('baja', 18)}Descargar respaldo (Excel)</button></div>
      <div class="gb"><div class="gbt"><b>📏 Curvas por talla</b><span id="gci">—</span></div></div>
      <div class="gb"><div class="gbt"><b>📷 Paquete de fotos</b><span id="gfi">—</span></div>
        <label class="btn" style="width:100%"><input type="file" id="gff" multiple hidden>${cx.ic('sub', 18)}Cargar paquete de fotos (.dat)</label>
        <p class="nota">Está en tu carpeta Descargas (fotos_….dat). Puedes elegir varios a la vez: el paquete completo y los de fotos nuevas.</p></div>
    </section>`;
  }

  // ---- pintar estado de bases ----
  async function pintaBases() {
    await cargarBases();
    const m = await api.infoBase('dommy').catch(() => null);
    if ($('gdi')) $('gdi').textContent = DB ? `${DB.name} · ${nf(DB.rows.length)} registros, ${DB.headers.length} columnas · ${m && m.fecha ? 'cargado ' + m.fecha : ''}${m && m.por ? ' por ' + m.por.split(' ')[0] : ''}${DB.note ? ' · ' + DB.note : ''}` : 'Todavía no se carga.';
    if ($('gdcfg') && DB) { $('gdcfg').hidden = false; llenar($('gdid'), DB.headers, DB.idCol); llenar($('gdsub'), ['(ninguna)', ...DB.headers], DB.subCol || '(ninguna)'); }
    const nl = [...UBP.values()].reduce((s, a) => s + a.length, 0);
    if ($('gui')) $('gui').textContent = UBP.size ? `Actualizadas el ${UBPJ.f}. ${nf(UBP.size)} IDs (${nf(nl)} ubicaciones) tienen en el portal varias ubicaciones o una distinta a la del DOMMY; en esos se usa la del portal.` : 'Todavía no hay respaldo del portal.';
    if ($('gci')) $('gci').textContent = CURV.size ? `Actualizadas el ${CURV_F}. ${nf(CURV.size)} IDs tienen curva; cada lista la muestra con el botón Curva.` : 'Todavía no hay curvas.';
    if ($('gfi')) $('gfi').textContent = await infoFotos();
    if ($('gest')) $('gest').innerHTML = DB ? `DOMMY: <b>${esc(DB.name)}</b> (${nf(DB.rows.length)} IDs)${UBP.size ? ` · portal ${esc(UBPJ.f)}` : ''}${CURV.size ? ` · curvas ${esc(CURV_F)}` : ''}` : '<span class="err" style="display:inline">Primero carga el DOMMY en Bases (abajo).</span>';
  }
  const llenar = (sel, opts, v) => { sel.innerHTML = opts.map(o => `<option>${esc(o)}</option>`).join(''); if (v && opts.includes(v)) sel.value = v; };
  const detId = (h, prev) => h.find(x => norm(x) === 'id_art') || (prev && h.includes(prev) ? prev : h[0]);
  const detSub = (h, prev) => prev !== undefined && (prev === '' || h.includes(prev)) ? prev : (h.find(x => /sustituto/i.test(x)) || '');

  // ---- columnas a incluir ----
  function pintaCols() {
    if (!DB || !$('gcols')) return;
    let prev = null; try { prev = JSON.parse(lsG('tc:gen:cols') || 'null'); } catch (e) {}
    const cand = DB.headers.filter(h => h !== DB.idCol), def = cand.filter(h => WANT.includes(norm(h)));
    const on = h => prev ? prev.includes(h) : (def.length ? def.includes(h) : true);
    $('gcols').innerHTML = cand.map(h => `<button type="button" class="chip" data-c="${esc(h)}" aria-pressed="${on(h)}">${esc(h)}</button>`).join('');
    contarCols();
  }
  const colsSel = () => [...document.querySelectorAll('#gcols [aria-pressed="true"]')].map(b => b.dataset.c);
  const contarCols = () => { if ($('gcn')) $('gcn').textContent = `(${colsSel().length})`; };

  // ---- cruce ----
  function correr() {
    if (!DB || !Q) return;
    const idx = new Map(), sidx = new Map(), sall = new Map(); const addAll = (k, r) => { const a = sall.get(k); if (!a) sall.set(k, [r]); else if (!a.includes(r)) a.push(r); };
    DB.rows.forEach(r => { const k = norm(r[DB.idCol]); if (k && !idx.has(k)) idx.set(k, r); });
    if (DB.subCol) {
      const toks = [];
      DB.rows.forEach(r => String(r[DB.subCol] ?? '').split(/[,;|\/\n\s]+/).forEach(t => { t = t.trim(); if (t) toks.push([t, r]); }));
      toks.forEach(([t, r]) => { const k = norm(t); addAll(k, r); if (!sidx.has(k)) sidx.set(k, r); });
      toks.forEach(([t, r]) => { if (t.length > 4 && /[a-z]/i.test(t.slice(-2))) { const k = norm(t.slice(0, -2)); addAll(k, r); if (!sidx.has(k)) sidx.set(k, r); } });
    }
    const cols = colsSel(), qid = $('gqid').value, pas = DB.headers.find(h => norm(h) === 'pasillo');
    const qc = $('gqq').value, qcols = Q.headers.slice(79, 129), num = v => parseFloat(String(v ?? '').replace(/[^\d.\-]/g, '')) || 0;
    const qty = r => qc === QCBDY ? qcols.reduce((a, h) => a + num(r[h]), 0) : (qc && qc !== '(1 pieza por fila)' ? num(r[qc]) : 1);
    let ok = 0, nsub = 0;
    const qrows = Q.rows.filter(r => norm(r[qid])), skip = Q.rows.length - qrows.length;
    $('gqi').textContent = `📄 ${Q.name} — ${qrows.length} filas con ID` + (skip ? ` · ${skip} ${skip === 1 ? 'fila sin ID omitida' : 'filas sin ID omitidas'}` : '');
    OUT = qrows.map(r => {
      const k = norm(r[qid]); let m = idx.get(k), sub = false;
      if (!m) { m = sidx.get(k); sub = !!m; }
      const o = { 'ID': r[qid] };
      cols.forEach(c => o[c] = m ? m[c] : '');
      o.__f = !!m; o.__sub = m && DB.subCol ? String(m[DB.subCol] ?? '').trim() : ''; o.__s = sub;
      o.__sid = sub ? [...new Set((sall.get(k) || [m]).map(x => String(x[DB.idCol] ?? '').trim()).filter(Boolean))].join(', ') : '';
      o.__q = qty(r); o.__l = m ? MOTOR.resolveLoc(m) : [];
      o.__p = o.__l ? (o.__l[0] ? o.__l[0][0] : '') : (m && pas ? String(m[pas] ?? '').split(/[,;]/)[0].trim() : '');
      if (m) ok++; if (sub) nsub++; return o;
    });
    const coll = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
    const rank = r => !r.__f ? 2 : r.__p ? 0 : 1, lk = r => (r.__l && r.__l[0]) || [r.__p, '', '', ''];
    OUT.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? [0, 1, 2, 3].reduce((c, j) => c || coll.compare(String(lk(a)[j] || ''), String(lk(b)[j] || '')), 0) : 0));
    const pz = Math.round(OUT.reduce((a, r) => a + r.__q, 0) * 100) / 100;
    $('gres').hidden = false;
    $('gk').innerHTML = `<div class="gok"><b>${nf(ok - nsub)}</b><span>Encontrados</span></div><div class="gsu"><b>${nf(nsub)}</b><span>Por sustituto</span></div><div class="gnf"><b>${nf(OUT.length - ok)}</b><span>No encontrados</span></div><div><b>${nf(pz)}</b><span>Piezas · ${nf(OUT.length)} IDs</span></div>`;
    HS = ['ID', ...cols]; const N = 200;
    $('gt').innerHTML = `<thead><tr>${HS.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>` +
      OUT.slice(0, N).map(r => `<tr class="${r.__f ? (r.__s ? 'sub' : '') : 'nf'}">${HS.map(h => `<td>${esc(r[h] ?? '')}</td>`).join('')}</tr>`).join('') + '</tbody>';
    $('gtr').textContent = OUT.length > N ? `Mostrando ${N} de ${OUT.length} filas; el Excel incluye todas.` : '';
  }
  function movimiento() {
    const hs = (Q && Q.headers) || [], c = hs.find(h => /^mv_num/i.test(h)) || hs.find(h => /movimiento|^mov$|^no\.?\s*mov/i.test(String(h).trim()));
    if (!c) return '';
    const v = [...new Set(Q.rows.map(r => String(r[c] ?? '').trim().replace(/\.0+$/, '')).filter(Boolean))];
    return v.slice(0, 3).join(', ') + (v.length > 3 ? '…' : '');
  }
  const base = () => movimiento() || (Q.name || 'consulta').replace(/\.[^.]+$/, '');
  function datos(im) {
    const arch = (Q.name || 'consulta').replace(/\.[^.]+$/, ''), b = movimiento() || arch;
    return { t: 'DEVOLUCIÓN', key: 'Lista ' + b, b, arch, c: [...HS, 'PIEZAS'], r: OUT.map(r => [...HS.map(h => String(r[h] ?? '')), String(r.__q)]),
      f: OUT.map(r => r.__f ? (r.__s ? 2 : 1) : 0), s: OUT.map(r => r.__s ? r.__sid : ''), u: OUT.map(r => r.__sub || ''), l: OUT.map(r => r.__l || []),
      cv: OUT.map(curvaPara), cvf: CURV_F, im: im || {}, d: new Date().toISOString() };
  }
  async function descargar(nombre, blob) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  }
  async function excel() {
    const X = await cargarXLSX();
    const data = OUT.map(({ __f, __s, __sid, __p, __q, __sub, __l, ...r }) => r);
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.json_to_sheet(data), 'Resultado');
    await descargar('resultado_' + (Q.name || 'consulta').replace(/\.[^.]+$/, '') + '.xlsx', new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/octet-stream' }));
  }
  async function jpg() {
    const PER = 250, S = 2, pad = 12, rh = 30, font = '14px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
    const m = document.createElement('canvas').getContext('2d'); m.font = 'bold ' + font;
    const w = HS.map(h => Math.ceil(m.measureText(h).width)); m.font = font;
    OUT.forEach(r => HS.forEach((h, i) => { w[i] = Math.max(w[i], Math.ceil(m.measureText(String(r[h] ?? '')).width)); }));
    const cw = w.map(x => x + pad * 2), W = cw.reduce((a, b) => a + b, 0), b0 = (Q.name || 'consulta').replace(/\.[^.]+$/, ''), parts = Math.ceil(OUT.length / PER) || 1;
    for (let p = 0; p < parts; p++) {
      const rows = OUT.slice(p * PER, (p + 1) * PER), H = (rows.length + 1) * rh;
      const c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
      const g = c.getContext('2d'); g.scale(S, S); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
      g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, W, rh); g.font = 'bold ' + font; g.fillStyle = '#fff';
      let x = 0; HS.forEach((h, i) => { g.fillText(h, x + pad, rh / 2); x += cw[i]; }); g.font = font;
      rows.forEach((r, j) => { const y = (j + 1) * rh;
        g.fillStyle = r.__f ? (r.__s ? '#fef9c3' : (j % 2 ? '#f3f4f6' : '#fff')) : '#fee2e2'; g.fillRect(0, y, W, rh);
        g.fillStyle = '#111827'; let xx = 0; HS.forEach((h, i) => { g.fillText(String(r[h] ?? ''), xx + pad, y + rh / 2); xx += cw[i]; });
        g.fillStyle = '#d1d5db'; g.fillRect(0, y + rh - 1, W, 1); });
      await descargar('resultado_' + b0 + (parts > 1 ? '_' + (p + 1) : '') + '.jpg', await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)));
    }
  }
  async function htmlLista() {
    const tpl = await (await fetch('plantilla_lista.html', { cache: 'no-cache' })).text();
    const D = datos(await fotosPara(OUT));
    await descargar('devolucion_' + base() + '.html', new Blob([tpl.replace('__DATA__', () => JSON.stringify(D).replace(/</g, '\\u003c'))], { type: 'text/html' }));
  }

  // ---- montar en la página ----
  function montar(arriba, abajo) {
    arriba.insertAdjacentHTML('beforeend', html());
    abajo.insertAdjacentHTML('beforeend', htmlBases());
    pintaBases().then(pintaCols);
    const qd = $('gqd');
    const tomarQ = async f => {
      await cargarBases();
      if (!DB) { $('gqi').textContent = ''; toast('Primero carga el DOMMY en Bases.'); return; }
      try {
        Q = await leerArchivo(f); Q.name = f.name; $('gq').hidden = false;
        const guess = Q.headers.find(h => norm(h) === norm(DB.idCol)) || Q.headers.find(h => /id/i.test(h)) || Q.headers[0];
        llenar($('gqid'), Q.headers, guess);
        const qg = Q.headers.find(h => /pza|pieza|cant|qty|unid|conteo|cuenta|existencia|^pares?$/i.test(h)) || '';
        llenar($('gqq'), [QCBDY, '(1 pieza por fila)', ...Q.headers], Q.headers.length >= 129 ? QCBDY : (qg || '(1 pieza por fila)'));
        pintaCols(); correr();
      } catch (e) { toast('No se pudo leer el archivo: ' + e.message); }
    };
    $('gqf').onchange = () => { const f = $('gqf').files[0]; $('gqf').value = ''; if (f) tomarQ(f); };
    qd.ondragover = e => { e.preventDefault(); qd.classList.add('sobre'); }; qd.ondragleave = () => qd.classList.remove('sobre');
    qd.ondrop = e => { e.preventDefault(); qd.classList.remove('sobre'); const f = e.dataTransfer.files[0]; if (f) tomarQ(f); };
    $('gqid').onchange = correr; $('gqq').onchange = correr;
    $('gcols').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); lsS('tc:gen:cols', JSON.stringify(colsSel())); contarCols(); correr(); };
    const ocupado = async (b, fn) => { const t = b.innerHTML; b.disabled = true; b.textContent = 'Preparando…'; $('gerr').textContent = ''; try { await fn(); } catch (e) { $('gerr').textContent = e.message; } b.disabled = false; b.innerHTML = t; };
    $('gxl').onclick = () => ocupado($('gxl'), excel);
    $('gjpg').onclick = () => ocupado($('gjpg'), jpg);
    $('ghtml').onclick = () => ocupado($('ghtml'), htmlLista);
    $('gsend').onclick = () => ocupado($('gsend'), async () => { const D = datos(await fotosPara(OUT)); cx.agregar(D, Q.name); toast('Lista lista para asignar: elige a quién se la mandas.'); });
    // bases
    $('gdf').onchange = async () => {
      const f = $('gdf').files[0]; $('gdf').value = ''; if (!f) return;
      $('gde').textContent = ''; $('gdi').textContent = 'Leyendo el archivo…';
      try {
        await cargarBases();
        const { headers, rows } = await leerArchivo(f);
        const idCol = detId(headers, DB && DB.idCol);
        let outRows = rows, outHeaders = headers, note = '';
        if (DB && DB.rows.length && $('gmerge').checked && DB.headers.includes(idCol)) {
          const k = r => norm(r[idCol]);
          const newKeys = new Set(rows.map(k)), oldKeys = new Set(DB.rows.map(k));
          let upd = 0, add = 0; newKeys.forEach(x => { if (!x) return; oldKeys.has(x) ? upd++ : add++; });
          const kept = DB.rows.filter(r => { const x = k(r); return x && !newKeys.has(x); });
          outRows = [...kept, ...rows]; outHeaders = [...new Set([...DB.headers, ...headers])];
          note = `Combinado: ${upd} IDs actualizados, ${add} nuevos, ${new Set(kept.map(k)).size} conservados`;
        }
        const nuevo = { name: f.name, headers: outHeaders, rows: outRows, idCol, subCol: detSub(outHeaders, DB && DB.subCol), updated: Date.now(), note };
        $('gdi').textContent = `Guardando ${nf(outRows.length)} registros…`;
        await api.guardarBase('dommy', empacar(nuevo), { nombre: f.name, n: outRows.length });
        toast(`DOMMY cargado: ${nf(outRows.length)} registros.`); CARGA = null; await pintaBases(); pintaCols(); correr();
      } catch (e) { $('gde').textContent = 'No se pudo cargar: ' + e.message; pintaBases(); }
    };
    const guardarCfg = async () => { if (!DB) return; DB.idCol = $('gdid').value; DB.subCol = $('gdsub').value === '(ninguna)' ? '' : $('gdsub').value;
      try { await api.guardarBase('dommy', empacar(DB), { nombre: DB.name, n: DB.rows.length }); MOTOR = crearMotor(DB, UBP); pintaCols(); correr(); toast('Guardado.'); } catch (e) { toast(e.message); } };
    $('gdid').onchange = guardarCfg; $('gdsub').onchange = guardarCfg;
    $('gudl').onclick = async () => {
      if (!UBP.size) return;
      const X = await cargarXLSX(), rows = [];
      UBP.forEach((L, id) => L.forEach((x, k) => rows.push({ 'ID_ART': id, '#': k + 1, 'NAVE': x[0], 'PASILLO': x[1], 'CARA': x[2], 'NIVEL': x[3], 'TRAMO': x[4], 'FECHA CONSULTA': UBPJ.f })));
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rows), 'Ubicaciones portal');
      await descargar('respaldo_ubicaciones_portal_' + String(UBPJ.f).replace(/\//g, '-') + '.xlsx', new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })]));
    };
    $('gff').onchange = async () => {
      const fs = [...$('gff').files]; $('gff').value = ''; if (!fs.length) return;
      $('gfi').textContent = fs.length > 1 ? `Leyendo ${fs.length} archivos…` : 'Leyendo el paquete…';
      const r = await cargarFotos(fs);
      $('gfi').textContent = await infoFotos() + (r.rep ? ` ${r.rep} ya estaba(n) cargado(s).` : '') + (r.err.length ? ' No se pudo: ' + r.err.join('; ') : '');
    };
  }
  return { montar, cargarBases };
}
