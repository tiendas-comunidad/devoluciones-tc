// Generación de listas (lo que hacía el artefacto Devoluciones TC, ahora dentro de la app; solo jefe y administradores).
// Bases (en la nube, para todos los administradores): DOMMY, ubicaciones del portal (respaldo) y curvas por talla.
// Fotos: paquetes .dat del portal; se suben una vez a la nube de la app (colección fotosart).
// «Actualizar con los archivos de la tarea diaria» (#gall) recibe de golpe base_ubp.json, base_curvas.json, el inventario .txt y los .dat.
// Flujo: archivo de la devolución (IDs + piezas) → cruce por ID o sustituto → ubicación (portal o deducida) → lista.
import { fig } from './figuras.js';
import { comparaPasillo, comparaUbic, lugarNave, lugarSurt, lugarMarca, menuOrden, tocaOrden, ordenDe, comparaListas } from './orden.js';
import { esc, nf, pl, leePiezas, tallaVer, tallaEq, leerInventario, existenciaDe, BODEGAS_INV } from './comun.js';

const norm = v => String(v ?? '').trim().toLowerCase();
const XLSX_URL = 'libs/xlsx-0.20.3.full.min.js';
const QCBDY = 'Suma de columnas CB–DY';
const WANT = ['marca price', 'marca', 'price', 'modelo', 'color', 'subcategoria', 'catalogo', 'pasillo', 'cara', 'nivel', 'tramo'];
export async function cargarXLSX() {
  if (window.XLSX) return window.XLSX;
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = XLSX_URL; s.onload = ok; s.onerror = () => no(new Error('No se pudo cargar el lector de Excel. Revisa el internet.')); document.head.appendChild(s); });
  return window.XLSX;
}
async function leerArchivo(f) {
  const X = await cargarXLSX();
  let wb; try { wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: true }); } catch (e) { throw new Error(`«${f.name}» está dañado o no es un archivo de Excel, Calc o CSV. Vuelve a descargarlo y súbelo otra vez.`); }
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = ws ? X.utils.sheet_to_json(ws, { defval: '', raw: false }) : [];
  const headers = ((ws ? X.utils.sheet_to_json(ws, { header: 1 })[0] : null) || []).map(String);
  if (!headers.length || headers.some(h => /[\u0000-\u0008\uFFFD]/.test(h))) throw new Error(`«${f.name}» está dañado o viene vacío. Vuelve a descargarlo y súbelo otra vez.`);
  if (!rows.length) throw new Error(`«${f.name}» solo trae encabezados: no tiene renglones.`);
  return { headers, rows };
}
const lsG = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

// ---------- Ubicaciones (misma lógica que el artefacto) ----------
const lsp = v => String(v ?? '').split(',').map(x => x.trim()).filter(Boolean);
const pad2 = v => { v = String(v ?? '').trim(); return /^\d$/.test(v) ? '0' + v : v.replace(/(\s)(\d)$/, '$10$2'); };
const lgrp = p => /^\d+$/.test(p) ? '#' : (p.replace(/\s*\d+$/, '') || p);
const LSEC = /^(PASILLO PRINCIPAL|OFERTA CALZADO|OUTLET)$/i;
// Ubicación principal: primero un pasillo con número (en calzado, luego BEBES o IMP); Pasillo Principal, Oferta Calzado y Outlet solo si no hay otra
const lrank = (p, cal) => /^\d+$/.test(p) ? 0 : LSEC.test(p) ? 3 : cal && lugarNave(p) < 4 ? 1 : 2;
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

export function crearMotor(DB, UBP, NAV) {
  const f = n => DB.headers.find(h => norm(h) === n);
  const hP = f('pasillo'), hC = [f('cara'), f('tramo'), f('nivel')], hD = f('division'), esCal = r => !!hD && norm(r[hD]) === 'calzado';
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
    const cal = esCal(r), ps = lsp(r[L.hP]).map(pad2), V = L.hC.map(h => h ? lsp(r[h]) : []);
    const n = Math.max(ps.length, ...V.map(a => a.length));
    let out;
    if (!n) out = [];
    else if (!ps.length || n === 1 || n > 4) {
      const vals = V.map((a, j) => a.map(v => lclean(v, j)).sort(lnat.compare).join(' o '));
      out = (ps.length ? ps : ['']).map(p => [p, ...vals]).sort((a, b) => lrank(a[0], cal) - lrank(b[0], cal));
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
      const B0 = sols[0][1].map((x, k) => [x, k]).sort((a, b) => lrank(a[0][0], cal) - lrank(b[0][0], cal) || lnat.compare(a[0][0], b[0][0]) || lnat.compare(a[0].join('|'), b[0].join('|'))).map(o => o[0]);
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
    const fmt = x => [pad2(x[1]), lclean(x[2], 0), lclean(x[4], 1), lclean(x[3], 2), String(x[0] || '').trim()];
    const sn = new Set(), cal = esCal(r);
    return Pp.map((x, k) => [k, fmt(x)]).sort((a, b) => lrank(a[1][0], cal) - lrank(b[1][0], cal) || a[0] - b[0]).map(o => o[1])
      .filter(x => { const k = x.join('|'); if (sn.has(k)) return false; sn.add(k); return true; });
  }
  // La ubicación que sale del DOMMY no trae nave. Se completa con la nave que guardó el portal (NAV: id → nave) y, si ese ID no está,
  // con la nave del pasillo cuando ese número de pasillo existe en una sola nave del respaldo.
  const pasNave = new Map();
  if (UBP) UBP.forEach(Ls => Ls.forEach(x => { const nv = String(x[0] || '').trim(), p = pad2(x[1]); if (nv && /^\d+$/.test(p)) { let a = pasNave.get(p); if (!a) pasNave.set(p, a = new Set()); a.add(nv); } }));
  function conNave(out, r) {
    const id = String(r[DB.idCol] ?? '').trim(), nid = NAV && NAV.get(id);
    out.forEach(x => { if (x.length > 4) return; const a = /^\d+$/.test(x[0]) ? pasNave.get(x[0]) : null, nv = nid || (a && a.size === 1 ? [...a][0] : ''); if (nv) x[4] = nv; });
    return out;
  }
  const memo = new WeakMap();
  return { resolveLoc: r => { if (!L.hP) return null; if (memo.has(r)) return memo.get(r); const o = portalLoc(r) || conNave(inferLoc(r), r); memo.set(r, o); return o; } };
}

// Respaldo del portal: {f, V:[valores], T:"id:a.b.c.d.e;… id:…"} → Map id → [[nave, pasillo, cara, nivel, tramo], …]
export function mapaUBP(J) {
  const m = new Map(); if (!J || !J.T) return m;
  J.T.split(' ').forEach(s => { const k = s.indexOf(':'); if (k < 0) return;
    m.set(s.slice(0, k), s.slice(k + 1) ? s.slice(k + 1).split(';').map(l => l.split('.').map(x => String(J.V[parseInt(x, 36)] ?? '').trim())) : []); });
  return m;
}
// Naves de los IDs cuya ubicación del portal es igual a la del DOMMY (no vienen en T): N = {nave: "IDs en diferencias base 36"} → Map id → nave
export function mapaNaves(J) {
  const m = new Map(); if (!J || !J.N) return m;
  Object.keys(J.N).forEach(nv => { let p = 0; String(J.N[nv]).split(',').forEach(x => { if (x) { p += parseInt(x, 36); m.set(String(p), nv); } }); });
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

// ---------- Lista para descargar (HTML que funciona solo, sin la app) ----------
// Se arma con la MISMA plantilla de la app (lista.html): así un arreglo en la lista sirve para las dos.
// Fuera de la app las marcas se guardan en el navegador de quien la abre.
export async function listaSuelta(D) {
  let t = await (await fetch('lista.html', { cache: 'no-cache' })).text();
  const quita = re => { t = t.replace(re, ''); };
  quita(/<link rel="manifest"[^>]*>\n?/); quita(/<link rel="icon"[^>]*>\n?/); quita(/<link rel="apple-touch-icon"[^>]*>\n?/); quita(/<meta name="apple-mobile-web-app-capable"[^>]*>\n?/);
  quita(/<script src="modo\.js"><\/script>\n?/); quita(/<script src="i18n\.js"><\/script>\n?/); quita(/<link rel="stylesheet" href="letras\.css">\n?/);
  quita(/<script type="module" src="lista\.js"><\/script>\n?/);
  t = t.replace('<body class="app">', '<body>').replace('</head>', '<style>.carga,.aviso,.abar,.sync{display:none!important}</style>\n</head>');
  const datos = JSON.stringify(D).replace(/</g, '\\u003c');
  t = t.replace('<script type="application/json" id="d">{}</script>', () => '<script type="application/json" id="d">' + datos + '</script>');
  const run = `<script>(()=>{const D=JSON.parse(document.getElementById('d').textContent),R=D.r||[],qi=(D.c||[]).findIndex(c=>String(c).trim().toLowerCase()==='piezas'),qty=i=>qi>=0?(parseFloat(R[i][qi])||0):1;
const K='lista:'+(D.key||D.t||'')+':'+R.length+':'+(R[0]?R[0][0]:''),K2=K+':v2';let S={};
try{const r=localStorage.getItem(K2);if(r)S=JSON.parse(r)||{};else{const o=JSON.parse(localStorage.getItem(K)||'{}');for(const i in o)if(typeof o[i]==='string')S[i]={[o[i]]:qty(+i)}}}catch(e){S={}}
window.__runLista({S,save:x=>{try{localStorage.setItem(K2,JSON.stringify(x))}catch(e){}}});})();<\/script>`;
  if (!t.includes('</body>')) throw new Error('La plantilla de la lista no se pudo leer.');
  t = t.replace('</body>', () => run + '\n</body>');
  return t;
}

// ---------- Fotos en la nube ----------
// Los paquetes .dat (formato PSF1 del portal: "PSF1" + largo del encabezado + encabezado JSON + fotos JPEG seguidas)
// se leen aquí y cada foto se sube una sola vez a la nube de la app; desde ahí las usan todos los administradores.
async function cabecera(f) {
  const pre = new Uint8Array(await f.slice(0, 8).arrayBuffer());
  if (new TextDecoder().decode(pre.slice(0, 4)) !== 'PSF1') return null;
  const hl = new DataView(pre.buffer).getUint32(4, true);
  return { h: JSON.parse(await f.slice(8, 8 + hl).text()), hl };
}
const aB64 = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => res(''); r.readAsDataURL(blob); });
// files: paquetes .dat. Primero los de fotos nuevas (del más nuevo al más viejo) y al final el completo: gana la foto más reciente.
export async function subirPaquetes(api, files, avance) {
  const P = [];
  for (const f of files) { const c = await cabecera(f).catch(() => null); if (!c) throw new Error(f.name + ' no es un paquete de fotos'); const d = String(c.h.f || '').split('/'); P.push({ f, c, k: (d[2] || '') + (d[1] || '') + (d[0] || '') }); }
  P.sort((a, b) => (b.c.h.inc ? 1 : 0) - (a.c.h.inc ? 1 : 0) || b.k.localeCompare(a.k));
  const vistos = new Set(), lista = [];
  for (const { f, c } of P) {
    const body = f.slice(8 + c.hl);
    for (const [id, [o, n]] of Object.entries(c.h.idx || {})) { const k = String(id).trim().toLowerCase(); if (vistos.has(k)) continue; vistos.add(k); lista.push({ id: k, blob: body.slice(o, o + n, 'image/jpeg'), f: c.h.f || '' }); }
  }
  const out = { subidas: 0, ya: 0, total: 0 };
  for (let k = 0; k < lista.length; k += 900) {   // por tandas: se convierten a texto y se suben
    const t = await Promise.all(lista.slice(k, k + 900).map(async x => ({ id: x.id, f: x.f, b: await aB64(x.blob) })));
    const r = await api.subirFotosNube(t);
    out.subidas += r.subidas; out.ya += r.ya; out.total = r.total;
    if (avance) avance(Math.min(k + 900, lista.length), lista.length);
  }
  return out;
}
async function fotosPara(api, rows) {
  const cand = rows.map(r => { const id = String(r['ID'] ?? '').trim().toLowerCase(), base = id.length > 4 && /[a-z]/i.test(id.slice(-2)) ? id.slice(0, -2) : id;
    return [id, base, ...String(r.__sid || '').split(',').map(x => x.trim().toLowerCase())].filter(Boolean); });
  const F = await api.fotosArt(cand.flat()), im = {};
  cand.forEach(C => { for (const c of C) { if (im[c]) break; if (F[c]) { im[c] = F[c]; break; } } });
  return im;
}

// DOMMY en la nube: renglones como arreglos (ocupa mucho menos que objetos con nombre de columna)
const empacar = DB => ({ ...DB, rows: DB.rows.map(r => DB.headers.map(h => r[h] ?? '')) });
const desempacar = P => P ? ({ ...P, rows: P.rows.map(a => { const o = {}; P.headers.forEach((h, i) => { o[h] = a[i] ?? ''; }); return o; }) }) : null;
// ---------- Pantalla ----------
// cx: { api, $, toast, ic, agregar(D, origen), linkPlantilla }
export function crearGeneracion(cx) {
  const { api, $, toast } = cx;
  let ARR = new Map();   // correcciones hechas en Revisar: renglón del archivo -> piezas (o null = quitarlo)
  let DB = null, UBPJ = null, UBP = new Map(), NAV = new Map(), CURV = new Map(), CURV_F = '', MOTOR = null, Q = null, OUT = null, HS = ['ID'], CARGA = null, COLS = null, tCols = 0;

  async function cargarBases(forzar) {
    if (CARGA && !forzar) return CARGA;
    return (CARGA = (async () => {
      const [dbp, ub, cv, cfg] = await Promise.all([api.leerBase('dommy').catch(() => null), api.leerBase('ubp').catch(() => null), api.leerBase('curvas').catch(() => null), api.cfgGen ? api.cfgGen().catch(() => ({})) : {}]);
      COLS = cfg && Array.isArray(cfg.cols) ? cfg.cols : null;
      DB = desempacar(dbp); UBPJ = ub; UBP = mapaUBP(ub); NAV = mapaNaves(ub); CURV_F = (cv && cv.f) || ''; CURV = await mapaCurvas(cv).catch(() => new Map());
      MOTOR = DB ? crearMotor(DB, UBP, NAV) : null;
    })());
  }
  const curvaPara = r => {
    const id = String(r['ID'] ?? '').trim().toLowerCase(), base = id.length > 4 && /[a-z]/i.test(id.slice(-2)) ? id.slice(0, -2) : id;
    for (const c of [id, base, ...String(r.__sid || '').split(',').map(x => x.trim().toLowerCase())]) if (c && CURV.has(c)) return CURV.get(c);
    return '';
  };

  // ---- HTML de la página ----
  function html() {
    return `<ol class="gpasos" id="gpasos" data-p="1" aria-label="Pasos"><li data-n="1" class="ahora"><i>1</i>Subir</li><li data-n="2"><i>2</i>Revisar</li><li data-n="3"><i>3</i>Mandar</li><span class="gpl" aria-hidden="true"><b></b></span></ol>
      <section class="gcard" id="gnew"><div class="giz"><div class="gh"><span class="gn">1</span><div><h2>Nueva lista</h2><p class="sub">Sube el archivo de la devolución (IDs y piezas). La app la cruza con el DOMMY y las ubicaciones del portal.</p></div></div>
      <div id="gest" class="nota"></div>
      <label class="drop" id="gqd"><input type="file" id="gqf" accept=".xlsx,.xls,.ods,.csv" hidden>${cx.ic('sub', 26)}<b>Subir archivo de la devolución</b><span>Excel, Calc o CSV · o arrástralo aquí</span></label>
      <p class="err" id="gqe" role="alert"></p>
      <div id="gq" hidden>
        <p class="nota" id="gqi"></p>
        <div class="row"><label class="f">Columna del ID<select id="gqid"></select></label><label class="f">Piezas<select id="gqq"></select></label></div>
        <details class="gcols"><summary>Datos del DOMMY que lleva la lista <span id="gcn"></span></summary><div class="chips" id="gcols"></div></details>
      </div></div>
      <div class="gcw" id="gcwd"><div id="gres" class="gcen" hidden>
        <div class="stats st4" id="gk"></div>
        <div id="gmal"></div>
        <div class="bts gacts"><button class="btn pri" type="button" id="gsend">${cx.ic('sub', 18)}Preparar para asignar</button>
          <button class="btn" type="button" id="gxl">${cx.ic('baja', 18)}Excel</button><button class="btn" type="button" id="gjpg">${cx.ic('baja', 18)}JPG</button><button class="btn" type="button" id="ghtml">${cx.ic('baja', 18)}HTML</button></div>
        <p class="err" id="gerr" role="alert"></p>
        <div class="gtw"><table class="gt" id="gt"></table></div>
        <p class="nota" id="gtr"></p>
        <p class="nota"><span class="gsw sub"></span>Encontrado por sustituto · <span class="gsw nf"></span>No está en el DOMMY</p>
      </div></div><div class="gder" id="gder" hidden></div></section>`;
  }
  function htmlBases() {
    return `<section class="gcard" id="gbases"><div class="gh"><span class="gn">${fig('ajustes')}</span><div><h2>Bases</h2><p class="sub">Solo jefe y administradores. Todo se guarda en la nube de la app y lo usan todos.</p></div></div>
      <div class="gb"><div class="gbtit"><b>${fig('actualizar')} Actualización diaria</b><span id="gas">Sube aquí los archivos que deja la tarea diaria.</span></div>
        <label class="btn" style="width:100%"><input type="file" id="gall" multiple accept=".json,.txt,.tsv,.dat" hidden>${cx.ic('sub', 18)}Actualizar con los archivos de la tarea diaria</label>
        <p class="nota">Elige juntos base_ubp.json, base_curvas.json, el inventario (.txt) y los paquetes de fotos (.dat); cada uno se guarda donde va.</p></div>
      <div class="gb"><div class="gbtit"><b>${fig('libro')} DOMMY</b><span id="gdi">Revisando…</span></div>
        <label class="btn" style="width:100%"><input type="file" id="gdf" accept=".xlsx,.xls,.ods,.csv" hidden>${cx.ic('sub', 18)}Cargar DOMMY</label>
        <label class="tog" style="margin-top:10px"><input type="checkbox" id="gmerge" checked><span><b>Combinar con el DOMMY actual</b><small>Actualiza los IDs repetidos, agrega los nuevos y conserva los que ya no vienen. Si lo quitas, se reemplaza completo.</small></span></label>
        <div class="row" id="gdcfg" hidden><label class="f">Columna del ID<select id="gdid"></select></label><label class="f">Columna de sustitutos<select id="gdsub"></select></label></div>
        <p class="err" id="gde" role="alert"></p></div>
      <div class="gb"><div class="gbtit"><b>${fig('ubicacion')} Ubicaciones del portal</b><span id="gui">—</span></div><button class="btn" type="button" id="gudl">${cx.ic('baja', 18)}Descargar respaldo (Excel)</button></div>
      <div class="gb"><div class="gbtit"><b>${fig('regla')} Curvas por talla</b><span id="gci">—</span></div></div>
      <div class="gb"><div class="gbtit"><b>${fig('foto')} Fotos en la nube</b><span id="gfi">—</span></div>
        <label class="btn" style="width:100%"><input type="file" id="gff" multiple hidden>${cx.ic('sub', 18)}Subir paquete de fotos (.dat)</label>
        <p class="nota">Los paquetes están en tu carpeta Descargas (fotos_….dat). Puedes elegir varios a la vez. Cada foto se sube una sola vez y queda para todos; la tarea diaria sube sola las nuevas.</p></div>
    </section>`;
  }

  // ---- pintar estado de bases ----
  async function pintaBases() {
    await cargarBases();
    const m = await api.infoBase('dommy').catch(() => null);
    if ($('gdi')) $('gdi').textContent = DB ? `${DB.name} · ${nf(DB.rows.length)} registros, ${DB.headers.length} columnas · ${m && m.fecha ? 'cargado ' + m.fecha : ''}${m && m.por ? ' por ' + m.por.split(' ')[0] : ''}${DB.note ? ' · ' + DB.note : ''}` : 'Todavía no se carga.';
    if ($('gdcfg') && DB) { $('gdcfg').hidden = false; llenar($('gdid'), DB.headers, DB.idCol); llenar($('gdsub'), ['(ninguna)', ...DB.headers], DB.subCol || '(ninguna)'); }
    const nl = [...UBP.values()].reduce((s, a) => s + a.length, 0);
    if ($('gui')) $('gui').textContent = UBP.size ? `Actualizadas el ${UBPJ.f}. ${nf(UBP.size)} IDs (${nf(nl)} ubicaciones) tienen en el portal varias ubicaciones o una distinta a la del DOMMY; en esos se usa la del portal.${NAV.size ? ` La nave de otros ${nf(NAV.size)} IDs también viene del portal.` : ''}` : 'Todavía no hay respaldo del portal.';
    if ($('gci')) $('gci').textContent = CURV.size ? `Actualizadas el ${CURV_F}. ${nf(CURV.size)} IDs tienen curva; cada lista la muestra con el botón Curva.` : 'Todavía no hay curvas.';
    if ($('gfi')) { const m = await api.infoFotosNube(); $('gfi').textContent = m ? `${nf(m.n)} fotos · última subida ${m.fecha}${m.por ? ' por ' + m.por.split(' ')[0] : ''}` : 'Todavía no hay fotos en la nube. Sin fotos, las listas las abren por internet.'; }
    if ($('gest')) $('gest').innerHTML = DB ? `DOMMY: <b>${esc(DB.name)}</b> (${nf(DB.rows.length)} IDs)${UBP.size ? ` · portal ${esc(UBPJ.f)}` : ''}${CURV.size ? ` · curvas ${esc(CURV_F)}` : ''}` : '<span class="err" style="display:inline">Primero carga el DOMMY en Bases (abajo).</span>';
  }
  // Fecha de cada base, para verla sin abrir Bases
  async function fechas() {
    await cargarBases(); const [m, f] = await Promise.all([api.infoBase('dommy').catch(() => null), api.infoFotosNube().catch(() => null)]);
    return [['DOMMY', DB && [m && String(m.fecha || '').split(',')[0], nf(DB.rows.length) + ' IDs'].filter(Boolean).join(' · ')], ['Ubicaciones del portal', UBP.size > 0 && (UBPJ.f || 'cargadas')], ['Curvas por talla', CURV.size > 0 && (CURV_F || 'cargadas')], ['Fotos en la nube', f && String(f.fecha || 'cargadas').split(',')[0]]];
  }
  // PC: a quién se le manda la devolución, con todo a la vista. En el celular se sigue usando «Preparar para asignar»
  let paraQ = '', malQ = false, mandaQ = false;
  const persona = (u, on) => `<button class="chip" type="button" data-pa="${esc(u.uid)}" aria-pressed="${on}"><i class="gper">${cx.avatar ? cx.avatar(u) : ''}</i>${esc(u.nombre)}</button>`;
  function quien() {
    const o = $('gder'); if (!o || mandaQ) return; o.hidden = $('gres').hidden; if (o.hidden) return;
    const G = cx.usuarios(), p = G.find(u => u.uid === paraQ), pz = Math.round(OUT.reduce((a, r) => a + r.__q, 0) * 100) / 100, no = malQ || !OUT.length ? ' disabled' : '';
    const h = `<div class="q">¿A quién se la mandas?</div><div class="chips">${G.length ? G.map(u => persona(u, u.uid === paraQ)).join('') : '<span class="nota">Primero agrega colaboradores en Equipo.</span>'}</div>
      <div class="gcta"><b>${nf(pz)} ${pl(pz, 'pieza', 'piezas')}</b><small>${nf(OUT.length)} ${pl(OUT.length, 'ID', 'IDs')} · devolución ${esc(base())}</small></div>
      <button class="btn pri big" type="button" id="gmand"${no || (p ? '' : ' disabled')}>${malQ ? 'Corrige los renglones marcados' : p ? `Mandar a ${esc(p.nombre)}` : 'Elige a quién'}</button>
      <div class="gbaj">${[['gxl', 'Excel'], ['gjpg', 'JPG'], ['ghtml', 'HTML']].map(([k, t]) => `<button class="btn sm" type="button" data-baja="${k}"${no}>${t}</button>`).join('')}</div>`;
    if (o.dataset.h === h) return; const y = o.querySelector('.chips')?.scrollTop || 0; o.innerHTML = h; o.dataset.h = h; o.querySelector('.chips').scrollTop = y;
  }
  const llenar = (sel, opts, v) => { sel.innerHTML = opts.map(o => `<option>${esc(o)}</option>`).join(''); if (v && opts.includes(v)) sel.value = v; };
  const detId = (h, prev) => h.find(x => norm(x) === 'id_art') || (prev && h.includes(prev) ? prev : h[0]);
  const detSub = (h, prev) => prev !== undefined && (prev === '' || h.includes(prev)) ? prev : (h.find(x => /sustituto/i.test(x)) || '');

  // ---- columnas a incluir ----
  function pintaCols() {
    if (!DB || !$('gcols')) return;
    let prev = COLS; if (!prev) try { prev = JSON.parse(lsG('tc:gen:cols') || 'null'); } catch (e) {}   // las columnas se guardan en la nube para todos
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
    const qc = $('gqq').value, qcols = Q.headers.slice(79, 129), num = v => leePiezas(v);
    // Piezas de un renglón. Lo negativo, con decimales o en texto no se adivina: se detiene y se corrige aquí mismo.
    const qty = r => { if (ARR.has(r)) return { q: ARR.get(r) || 0, quitar: ARR.get(r) === null };
      if (qc !== QCBDY) return qc && qc !== '(1 pieza por fila)' ? { ...num(r[qc]), v: r[qc] } : { q: 1 };
      const X = qcols.map(h => ({ h, ...num(r[h]) })), m = X.find(x => x.mal); return m ? { q: 0, mal: m.mal, v: r[m.h] } : { q: X.reduce((a, x) => a + x.q, 0) }; };
    let ok = 0, nsub = 0;
    const conId = Q.rows.filter(r => norm(r[qid])), skip = Q.rows.length - conId.length, MAL = [], J = new Map(); let ceros = 0, rep = 0;
    if (!conId.length) { $('gres').hidden = true; quien(); $('gqi').textContent = ''; $('gqe').textContent = `La columna «${qid}» no trae ningún ID. Elige arriba la columna correcta o revisa el archivo.`; return; }
    $('gqe').textContent = '';
    // Un ID repetido queda en un solo renglón con la suma de sus piezas
    conId.forEach(r => { const x = qty(r), k = norm(r[qid]); if (x.quitar) return; if (x.mal) { MAL.push({ r, id: r[qid], n: Q.rows.indexOf(r) + 2, v: x.v, mal: x.mal }); return; } if (!(x.q > 0)) { ceros++; return; }
      const y = J.get(k); if (y) { y.q += x.q; rep++; } else J.set(k, { r, q: x.q }); });
    const qrows = [...J.values()];
    $('gqi').textContent = `${Q.name} — ${conId.length} ${pl(conId.length, 'fila', 'filas')} con ID` + (skip ? ` · ${skip} ${skip === 1 ? 'fila sin ID omitida' : 'filas sin ID omitidas'}` : '') + (rep ? ` · ${rep} ${pl(rep, 'renglón repetido se sumó', 'renglones repetidos se sumaron')} a su ID` : '') + (ceros ? ` · ${ceros} con 0 piezas no ${pl(ceros, 'entra', 'entran')}` : '');
    OUT = qrows.map(({ r, q }) => {
      const k = norm(r[qid]); let m = idx.get(k), sub = false;
      if (!m) { m = sidx.get(k); sub = !!m; }
      const o = { 'ID': r[qid] };
      cols.forEach(c => o[c] = m ? m[c] : '');
      o.__f = !!m; o.__sub = m && DB.subCol ? String(m[DB.subCol] ?? '').trim() : ''; o.__s = sub;
      o.__sid = sub ? [...new Set((sall.get(k) || [m]).map(x => String(x[DB.idCol] ?? '').trim()).filter(Boolean))].join(', ') : '';
      o.__q = q; o.__l = m ? MOTOR.resolveLoc(m) : [];
      o.__p = o.__l ? (o.__l[0] ? o.__l[0][0] : '') : (m && pas ? String(m[pas] ?? '').split(/[,;]/)[0].trim() : '');
      if (m) ok++; if (sub) nsub++; return o;
    });
    const rank = r => !r.__f ? 2 : r.__p ? 0 : 1, lk = r => (r.__l && r.__l[0]) || [r.__p, '', '', ''];
    OUT.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? comparaUbic(lk(a), lk(b)) : 0));
    const pz = Math.round(OUT.reduce((a, r) => a + r.__q, 0) * 100) / 100;
    $('gres').hidden = false; pintaMal(MAL);
    $('gk').innerHTML = `<div class="gok"><b>${nf(ok - nsub)}</b><span>Encontrados</span></div><div class="gsu"><b>${nf(nsub)}</b><span>Por sustituto</span></div><div class="gnf"><b>${nf(OUT.length - ok)}</b><span>No encontrados</span></div><div><b>${nf(pz)}</b><span>Piezas · ${nf(OUT.length)} IDs</span></div>`;
    HS = ['ID', ...cols]; const N = 200;
    $('gt').innerHTML = `<thead><tr>${HS.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>` +
      OUT.slice(0, N).map(r => `<tr class="${r.__f ? (r.__s ? 'sub' : '') : 'nf'}">${HS.map(h => `<td>${esc(r[h] ?? '')}</td>`).join('')}</tr>`).join('') + '</tbody>';
    quien();
    $('gtr').textContent = OUT.length > N ? `Mostrando ${N} de ${OUT.length} filas; el Excel incluye todas.` : '';
  }
  const POR = { negativas: 'piezas negativas', decimales: 'piezas con decimales', texto: 'no es un número' };
  // Renglones que no se pueden mandar así: se corrigen o se quitan aquí. Mientras quede alguno, no se puede preparar ni descargar.
  function pintaMal(MAL) {
    const n = MAL.length, V = MAL.slice(0, 30); malQ = n > 0; ['gsend', 'gxl', 'gjpg', 'ghtml'].forEach(k => { $(k).disabled = n > 0 || !OUT.length; });
    $('gmal').innerHTML = n ? `<div class="gmal" role="alert"><b>Corrige ${nf(n)} ${pl(n, 'renglón', 'renglones')} antes de seguir</b>${V.map((x, i) => `<div class="gmr"><span><b>${esc(x.id)}</b><small>Fila ${x.n} · dice «${esc(String(x.v))}»: ${POR[x.mal]}</small></span><input type="number" min="1" step="1" inputmode="numeric" data-gm="${i}" placeholder="Piezas" aria-label="Piezas del ID ${esc(x.id)}, fila ${x.n}"><button type="button" class="btn sm" data-gq="${i}">Quitar</button></div>`).join('')}${n > V.length ? `<small>Y ${nf(n - V.length)} más.</small>` : ''}
      <button type="button" class="btn pri" id="gmok">Usar estas piezas</button></div>` : '';
    if (!n) return;
    $('gmal').onclick = e => { const q = e.target.closest('[data-gq]'); if (q) { ARR.set(V[+q.dataset.gq].r, null); return correr(); }
      if (!e.target.closest('#gmok')) return; let h = 0;
      $('gmal').querySelectorAll('[data-gm]').forEach(i => { const ok = /^\d+$/.test(i.value) && +i.value >= 1; i.classList.toggle('mal', i.value !== '' && !ok); if (ok) { ARR.set(V[+i.dataset.gm].r, +i.value); h++; } });
      if (h) correr(); else toast('Escribe las piezas correctas o quita el renglón.'); };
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
  // los renglones se toman antes de esperar las fotos: si mientras tanto se sube otro archivo, sale la devolución que se pidió
  async function conFotos() { const D = datos(), im = await fotosPara(api, OUT); D.im = im; return D; }
  async function descargar(nombre, blob) {
    if (window.tcGuardar) return window.tcGuardar(blob, nombre);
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
    const b = base(), D = await conFotos();
    await descargar('devolucion_' + b + '.html', new Blob([await listaSuelta(D)], { type: 'text/html' }));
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
        $('gqe').textContent = ''; Q = await leerArchivo(f); ARR = new Map(); Q.name = f.name; paraQ = ''; $('gq').hidden = false; cx.paso && cx.paso(2);
        const guess = Q.headers.find(h => norm(h) === norm(DB.idCol)) || Q.headers.find(h => /id/i.test(h)) || Q.headers[0];
        llenar($('gqid'), Q.headers, guess);
        const qg = Q.headers.find(h => /pza|pieza|cant|qty|unid|conteo|cuenta|existencia|^pares?$/i.test(h)) || '';
        llenar($('gqq'), [QCBDY, '(1 pieza por fila)', ...Q.headers], Q.headers.length >= 129 ? QCBDY : (qg || '(1 pieza por fila)'));
        pintaCols(); correr();
      } catch (e) { $('gqe').textContent = e.message; toast('No se pudo leer el archivo.'); if (!Q) $('gq').hidden = true; }
    };
    $('gqf').onchange = () => { const f = $('gqf').files[0]; $('gqf').value = ''; if (f) tomarQ(f); };
    qd.ondragover = e => { e.preventDefault(); qd.classList.add('sobre'); }; qd.ondragleave = () => qd.classList.remove('sobre');
    qd.ondrop = e => { e.preventDefault(); qd.classList.remove('sobre'); const f = e.dataTransfer.files[0]; if (f) tomarQ(f); };
    $('gqid').onchange = $('gqq').onchange = () => { ARR = new Map(); correr(); };
    $('gcols').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); COLS = colsSel(); lsS('tc:gen:cols', JSON.stringify(COLS)); clearTimeout(tCols); tCols = setTimeout(() => { if (api.guardarCfgGen) api.guardarCfgGen({ cols: COLS }).catch(e => toast(e.message)); }, 1200); contarCols(); correr(); };
    const ocupado = async (b, fn) => { const t = b.innerHTML; b.disabled = true; b.textContent = 'Preparando…'; $('gerr').textContent = ''; try { await fn(); } catch (e) { $('gerr').textContent = e.message; } b.disabled = false; b.innerHTML = t; };
    $('gder').onclick = async e => {
      const c = e.target.closest('[data-pa]'); if (c && !mandaQ) { paraQ = c.dataset.pa; return quien(); }
      const b = e.target.closest('[data-baja]'); if (b) return $(b.dataset.baja).click();
      if (!e.target.closest('#gmand') || mandaQ) return;
      mandaQ = true; $('gmand').disabled = true; $('gmand').textContent = 'Mandando…'; $('gerr').textContent = ''; const u = paraQ, n = Q.name;
      try { await cx.mandar(conFotos, n, u); } catch (err) { if ($('gerr')) $('gerr').textContent = err.message; toast(err.message); }
      mandaQ = false; if ($('gder')) { delete $('gder').dataset.h; quien(); }
    };
    $('gxl').onclick = () => ocupado($('gxl'), excel);
    $('gjpg').onclick = () => ocupado($('gjpg'), jpg);
    $('ghtml').onclick = () => ocupado($('ghtml'), htmlLista);
    $('gsend').onclick = () => ocupado($('gsend'), async () => { const n = Q.name, D = await conFotos(); cx.agregar(D, n); cx.paso && cx.paso(3); toast('Lista lista para asignar: elige a quién se la mandas.'); setTimeout(() => { const r = document.getElementById('rl'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 150); });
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
        toast(`DOMMY cargado: ${nf(outRows.length)} registros.`); CARGA = null; await pintaBases(); pintaCols(); correr(); cx.fechas && cx.fechas();
      } catch (e) { $('gde').textContent = 'No se pudo cargar: ' + e.message; pintaBases(); }
    };
    const guardarCfg = async () => { if (!DB) return; DB.idCol = $('gdid').value; DB.subCol = $('gdsub').value === '(ninguna)' ? '' : $('gdsub').value;
      try { await api.guardarBase('dommy', empacar(DB), { nombre: DB.name, n: DB.rows.length }); MOTOR = crearMotor(DB, UBP, NAV); pintaCols(); correr(); toast('Guardado.'); } catch (e) { toast(e.message); } };
    $('gdid').onchange = guardarCfg; $('gdsub').onchange = guardarCfg;
    $('gudl').onclick = async () => {
      if (!UBP.size) return;
      const X = await cargarXLSX(), rows = [];
      UBP.forEach((L, id) => L.forEach((x, k) => rows.push({ 'ID_ART': id, '#': k + 1, 'NAVE': x[0], 'PASILLO': x[1], 'CARA': x[2], 'NIVEL': x[3], 'TRAMO': x[4], 'FECHA CONSULTA': UBPJ.f })));
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rows), 'Ubicaciones portal');
      await descargar('respaldo_ubicaciones_portal_' + String(UBPJ.f).replace(/\//g, '-') + '.xlsx', new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })]));
    };
    $('gall').onchange = async () => {
      const fs = [...$('gall').files]; $('gall').value = ''; if (!fs.length) return;
      const st = t => { $('gas').textContent = t; window.__tcImport = { fin: false, t }; };
      const hecho = [], err = [], dats = [];
      for (const f of fs) {
        const n = f.name.toLowerCase();
        try {
          if (n.endsWith('.dat')) { dats.push(f); continue; }
          if (n.endsWith('.json')) {
            st('Leyendo ' + f.name + '…'); const o = JSON.parse(await f.text());
            if (o && o.V && o.T) { await api.guardarBase('ubp', o, { f: o.f || '' }); hecho.push(`ubicaciones del portal ${o.f || ''}`); }
            else if (o && o.t && o.d) { await api.guardarBase('curvas', o, { f: o.f || '', n: o.n || 0 }); hecho.push(`curvas ${o.f || ''} (${nf(o.n || 0)} IDs)`); }
            else throw new Error('no es base de ubicaciones ni de curvas');
            continue;
          }
          st('Leyendo inventario…'); const x = leerInventario(new TextDecoder('utf-8').decode(await f.arrayBuffer()));
          await api.guardarInventario(x); hecho.push(`inventario corte ${x.fecha} (${nf(x.n)} IDs)`);
        } catch (e) { err.push(f.name + ': ' + e.message); }
      }
      if (dats.length) try { const r = await subirPaquetes(api, dats, (a, t) => st(`Subiendo fotos… ${nf(a)} de ${nf(t)}`)); hecho.push(`fotos: ${nf(r.subidas)} nuevas`); } catch (e) { err.push('fotos: ' + e.message); }
      const res = (hecho.length ? 'Actualizado: ' + hecho.join(' · ') : '') + (err.length ? (hecho.length ? '. ' : '') + 'Errores: ' + err.join(' · ') : '');
      $('gas').textContent = res; window.__tcImport = { fin: true, t: res, ok: !err.length };
      toast(err.length ? 'Hubo errores al actualizar.' : 'Bases actualizadas.');
      CARGA = null; pintaBases(); cx.fechas && cx.fechas();
    };
    $('gff').onchange = async () => {
      const fs = [...$('gff').files]; $('gff').value = ''; if (!fs.length) return;
      $('gfi').textContent = fs.length > 1 ? `Leyendo ${fs.length} archivos…` : 'Leyendo el paquete…';
      try { const r = await subirPaquetes(api, fs, (a, t) => { $('gfi').textContent = `Subiendo fotos… ${nf(a)} de ${nf(t)}`; });
        toast(`Fotos: ${nf(r.subidas)} nuevas en la nube${r.ya ? `, ${nf(r.ya)} ya estaban` : ''}.`); }
      catch (e) { toast('No se pudo: ' + e.message); }
      CARGA = null; pintaBases(); cx.fechas && cx.fechas();
    };
  }

  // ================= Recolección Boutique =================
  // Archivos de pedido de surtido (uno por folio; el nombre trae la tienda: CELAYA.2056251.xls). Varias tiendas a la vez:
  // una lista por tienda, juntando sus folios. Cada renglón de la lista = ID + talla, con el folio de donde viene.
  let REC = null;   // { tiendas: Map(tienda -> {folios:Set, filas: Map(clave -> fila)}) }
  const fts = v => { const x = String(v ?? '').trim(); return /^\d+(\.\d+)?$/.test(x) ? String(parseFloat(x)) : x; };
  const sinCodigo = m => String(m || '').trim().replace(/\s+[A-Z]\d{1,2}$/, '');
  async function leerPedido(f) {
    const X = await cargarXLSX();
    const wb = X.read(await f.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = X.utils.sheet_to_json(ws, { defval: '', raw: false });
    if (!rows.length || !('id_art' in rows[0])) throw new Error(f.name + ' no es un pedido de surtido (le falta la columna id_art).');
    const nom = f.name.replace(/\.[^.]+$/, ''), partes = nom.split(/[.\s_-]+/);
    const antes = (nom.match(/^(.*?)[.\s_-]*\d{4,}/) || [, nom])[1].replace(/[_]+/g, ' ').trim(), hoja = String(wb.SheetNames[0]).replace(/_+/g, ' ').trim(), tienda = (antes && !/^\d+$/.test(antes) ? antes : (/^(hoja|sheet)\s*\d*$/i.test(hoja) ? '' : hoja)).toUpperCase();
    return rows.map(r => ({ ...r, __tienda: tienda, __arch: f.name, __folio: String(r.an_pedido || partes.find(x => /^\d{4,}$/.test(x)) || '').trim() }));
  }
  // Lista de recolección de Pedidos (142521.xls): cada fila es UNA pieza pedida por una tienda. ex_cant_n no son piezas: es la existencia en piso de venta al descargar la lista.
  async function leerListaPed(f) {
    const { rows } = await leerArchivo(f), falta = ['ti_desc_str', 'pc_num_n', 'id_art', 'ta_cve_n'].filter(c => !rows.some(r => c in r)), t = v => String(v ?? '').trim();
    if (falta.length) throw new Error(`«${f.name}» no es una lista de Pedidos (${rows.some(r => 'an_di1' in r) ? 'es un folio de Boutique: súbelo en Recolección Boutique' : 'le falta la columna ' + falta.join(', ')}).`);
    const sinId = rows.filter(r => !t(r.id_art) && Object.values(r).some(t)).length; if (sinId) throw new Error(`«${f.name}» no se cargó: ${sinId === 1 ? 'una fila viene' : nf(sinId) + ' filas vienen'} sin ID. Corrige el archivo y súbelo otra vez.`);
    return rows.filter(r => t(r.id_art)).map(r => ({ id: t(r.id_art), talla: t(r.ta_cve_n), tienda: t(r.ti_desc_str).toUpperCase(), ped: t(r.pc_num_n), piso: t(r.ex_cant_n),
      lista: t(r.ls_num_n) || (f.name.match(/\d{4,}/) || [f.name.replace(/\.[^.]+$/, '')])[0], p: { as_marca_prov: r.mp_desc_str, as_marca: r.mar_desc_str, as_modelo: r.ar_estilo_str, as_color: r.col_desc_str } }));
  }
  // Una lista por número: las filas iguales (misma tienda, pedido, ID y talla) son varias piezas del mismo renglón
  function porLista(todas) {
    const M = new Map();
    for (const x of todas) {
      const f = M.get(x.lista) || { tienda: '', folio: x.lista, filas: new Map() }, k = [x.tienda, x.ped, x.id, x.talla].join('|'), y = f.filas.get(k); M.set(x.lista, f);
      if (y) y.q++; else f.filas.set(k, { ...x, eq: x.talla, q: 1 });
    }
    return [...M.values()];
  }
  // Folios: tienda|folio -> renglones (ID + talla + piezas). Solo esto sale del folio.
  function porFolio(todas, MAL = []) {
    const M = new Map(), vistos = new Set();
    for (const r of todas) {
      const id = String(r.id_art ?? '').trim(); if (!id) continue;
      // El mismo ID viene en un renglón por bodega (BODEGA ROPA, PISO DE VENTA…) y cada uno trae sus propias piezas: se suman.
      // Solo se descarta un renglón repetido de la misma bodega.
      const vk = r.__tienda + '|' + r.__folio + '|' + id + '|' + String(r.an_bodega || r.as_bodega || '').trim(); if (vistos.has(vk)) continue; vistos.add(vk);
      const k = r.__tienda + '|' + r.__folio, f = M.get(k) || { tienda: r.__tienda, folio: r.__folio, filas: new Map() }; M.set(k, f);
      for (let n = 1; n <= 35; n++) {
        const { q, mal } = leePiezas(r['an_di' + n]); if (!mal && q <= 0) continue;
        const talla = String(r['adec_ta' + n] ?? '').trim(); if (mal) { MAL.push({ k, tienda: r.__tienda, folio: r.__folio, id, talla, v: r['an_di' + n], mal }); continue; }
        const eq = String(r['equiv_ta' + n] ?? '').trim(), ck = id + '|' + talla;
        const x = f.filas.get(ck) || { id, talla, eq: eq || talla, q: 0, p: r }; x.q += q; f.filas.set(ck, x);
      }
    }
    const malos = new Set(MAL.map(x => x.k)); return [...M.entries()].filter(([k, f]) => f.filas.size && !malos.has(k)).map(([, f]) => f);
  }
  const CATS = ['Calzado', 'Ropa', 'Joyería y accesorios'];
  const catDe = m => { const d = m && DB ? norm(m[DB.headers.find(x => norm(x) === 'division')] || '') : ''; return d === 'calzado' ? 'Calzado' : d === 'ropa' ? 'Ropa' : 'Joyería y accesorios'; };
  const coll = new Intl.Collator('es', { numeric: true, sensitivity: 'base' }), lkE = e => (e.__l && e.__l[0]) || ['', '', '', ''];
  // Primero lo que hay en piso; luego la secuencia de surtido (mesas, ropa colgada, jeans, lencería…) y dentro de cada pasillo su cara, tramo y nivel. Lo que no tiene ubicación, al final
  const ordenE = (a, b) => (b.__piso > 0) - (a.__piso > 0) || !lkE(a)[0] - !lkE(b)[0] || lugarSurt(lkE(a)[0]) - lugarSurt(lkE(b)[0]) || comparaPasillo(lkE(a)[0], lkE(b)[0]) || lugarMarca(lkE(a)[0], a.__mk) - lugarMarca(lkE(b)[0], b.__mk) || comparaUbic(lkE(a), lkE(b)) || coll.compare(a.ID, b.ID);
  // Datos de cada ID + talla: del DOMMY (marca, modelo, color, subcategoría, división), portal (ubicación) e inventario (existencias).
  async function enriquecedor() {
    await cargarBases();
    const inv = await api.inventario().catch(() => null);
    const idx = new Map(); if (DB) DB.rows.forEach(r => { const k = norm(r[DB.idCol]); if (k && !idx.has(k)) idx.set(k, r); });
    const h = n => DB && DB.headers.find(x => norm(x) === n);
    const hMP = h('marca price'), hMPr = h('marca proveedor'), hMo = h('modelo'), hCo = h('color'), hSc = h('subcategoria');
    return (tienda, x) => {
      const m = idx.get(norm(x.id)), p = x.p, ex = inv ? existenciaDe(inv.txt, x.id) : null;
      const deTalla = o => { if (!o) return 0; const y = o.tallas.find(([tt]) => fts(tt) === fts(x.talla)); return y ? y[1] : (o.tallas.length === 1 && !x.talla ? o.tallas[0][1] : 0); };
      const piso = x.piso ? x.piso : ex ? deTalla(ex.B[0]) : '', otras = ex ? ex.B.slice(1).map(o => [o.nombre, deTalla(o)]).filter(([, q]) => q > 0) : [];
      return { ID: x.id, TALLA: x.ped !== undefined && inv ? tallaEq(inv.txt, x.id, x.talla) || x.talla : x.eq, TIENDA: x.tienda || tienda, __ped: x.ped || '',
        // Del folio solo salen ID, talla y piezas; lo demás, del DOMMY. Solo si el ID no está en el DOMMY se usa lo que trae el folio.
        MARCA: m ? ((hMP && String(m[hMP]).trim()) || (hMPr && String(m[hMPr]).trim()) || '') : (sinCodigo(p.as_marca_prov) || String(p.as_marca || '').trim()),
        MODELO: m ? ((hMo && String(m[hMo]).trim()) || '') : String(p.as_modelo_prov || p.as_modelo || '').trim(),
        COLOR: m ? ((hCo && String(m[hCo]).trim()) || '') : String(p.as_color || '').trim(),
        SUBCATEGORIA: m ? ((hSc && String(m[hSc]).trim()) || '') : '',
        'PISO DE VENTA': inv || x.piso ? String(piso) + ' pz' : 'sin inventario',
        'OTRAS BODEGAS': otras.map(([n, q]) => `${n} ${q}`).join(' · ') || (inv ? 'ninguna' : ''),
        __m: m, __l: m && MOTOR ? MOTOR.resolveLoc(m) : [], __piso: +piso || 0, __mk: m ? [m[hMP], m[hMPr]].join(' ') : [p.as_marca, p.as_marca_prov].join(' '), __talla: x.talla, __cat: catDe(m) };
    };
  }
  // Listas para una persona: partes = [{e, folio, q}] de una misma tienda -> una lista por categoría.
  async function construir(tienda, partes, PED) {
    const M = new Map();
    for (const { e, folio, q } of partes) { if (q <= 0) continue; const k = [e.ID, e.__talla, ...(PED ? [e.TIENDA, e.__ped] : [])].join('|'); const x = M.get(k) || { e, q: 0, folios: new Map() }; x.q += q; x.folios.set(folio, (x.folios.get(folio) || 0) + q); M.set(k, x); }
    const filas = [...M.values()].map(x => ({ ...x.e, PIEZAS: Math.round(x.q * 100) / 100, PEDIDO: PED ? x.e.__ped : [...x.folios].map(([f, q]) => x.folios.size > 1 ? `${f} (${q})` : f).join(' · '), __folios: [...x.folios.keys()] })).sort(ordenE);
    const C = ['ID', 'TALLA', 'PIEZAS', 'TIENDA', 'PEDIDO', 'MARCA', 'MODELO', 'COLOR', 'SUBCATEGORIA', 'PISO DE VENTA', 'OTRAS BODEGAS'];
    const im = await fotosPara(api, filas.map(r => ({ ID: r.ID })));
    const out = [];
    for (const cat of PED ? [''] : CATS) {   // Pedidos: una sola lista, con todas sus tiendas y categorías
      const F = PED ? filas : filas.filter(r => r.__cat === cat); if (!F.length) continue;
      const folios = [...new Set(F.flatMap(r => r.__folios))].filter(Boolean), imc = {};
      F.forEach(r => { const id = norm(r.ID); if (im[id]) imc[id] = im[id]; });
      const T = [...new Set(F.map(r => r.TIENDA).filter(Boolean))], nom = PED ? `Lista ${folios.join(', ')}` : `${tienda} · ${cat}`;
      out.push({ t: PED ? 'RECOLECCIÓN PEDIDOS' : 'RECOLECCIÓN BOUTIQUE', modo: 'rec', ...(PED ? { tipo: 'ped' } : {}), tienda: PED ? (T.length === 1 ? T[0] : '') : tienda, cat: PED ? [...new Set(F.map(r => r.__cat))].join(' y ') : cat, folios, key: PED ? 'Pedidos ' + nom : `Recolección ${tienda} · ${cat}`, b: nom, arch: PED ? nom : tienda, c: C,
        r: F.map(r => C.map(c => String(r[c] ?? ''))), f: F.map(r => r.__m ? 1 : 0), s: F.map(() => ''), u: F.map(() => ''),
        l: F.map(r => r.__l || []), cv: F.map(r => curvaPara({ ID: r.ID })), cvf: CURV_F, ta: F.map(r => r.__talla), im: imc, d: new Date().toISOString() });
    }
    return out;
  }
  // Divide un folio (en orden de ubicación) en partes por porcentaje de piezas; un renglón de varias piezas puede quedar repartido.
  function dividir(fo, pcts) {
    const R = fo.rows, tot = R.reduce((a, x) => a + x.q, 0), lim = []; let acc = 0;
    pcts.forEach((p, i) => { acc += p; lim.push(i === pcts.length - 1 ? tot : Math.round(tot * acc / 100)); });
    const partes = pcts.map(() => []); let i = 0, usado = 0;
    for (const x of R) { let q = x.q; while (q > 0) { while (i < pcts.length - 1 && usado >= lim[i]) i++; const toma = Math.min(q, lim[i] - usado) || q; partes[i].push({ e: x.e, folio: fo.folio, q: toma }); usado += toma; q -= toma; } }
    return partes;
  }
  // folios o listas subidos: {k, tienda, folio, rows:[{e, q}], ids, pz, cats, sel, estado, a}
  const FOS = { bou: [], ped: [] };
  function montarRec(el, tipo = 'bou') {
    const FO = FOS[tipo], PED = tipo === 'ped', R = PED ? 'p' : 'r', catK = e => PED ? '' : e.__cat, L1 = PED ? 'lista' : 'folio', LS = L1 + 's', Uno = PED ? 'Lista' : 'Folio';
    const el2 = PED ? 'la' : 'el', compl = n => PED ? pl(n, 'lista completa', 'listas completas') : pl(n, 'folio completo', 'folios completos');
    el.innerHTML = `<section class="gcard giz"><div class="gh"><span class="gn">1</span><div><h2>${PED ? 'Listas de Pedidos' : 'Folios de surtido'}</h2><p class="sub">${PED ? 'Sube uno o varios archivos de lista (por ejemplo 142521.xls).' : 'Sube uno o varios archivos de folio (por ejemplo CELAYA.2056251.xls).'}</p></div></div>
      <label class="drop" id="${R}qd"><input type="file" id="${R}qf" accept=".xls,.xlsx,.csv" multiple hidden>${cx.ic('sub', 26)}<b>Subir ${LS}</b><span>Excel · puedes elegir ${PED ? 'varias' : 'varios'} · o ${PED ? 'arrástralas' : 'arrástralos'} aquí</span></label>
      <p class="err" id="${R}qe" role="alert"></p><p class="nota" id="${R}qi"></p></section>
      <section class="gcard gqs" id="${R}qs" hidden><div class="gcw gcen"><div class="gh"><span class="gn">2</span><div><h2>Asignar ${LS}</h2><p class="sub">${PED ? 'Marca una o varias listas y elige a quién se las mandas (lista completa). Para repartir una lista entre varias personas usa Dividir.' : 'Marca uno o varios folios y elige a quién se los mandas (folio completo). Para repartir un folio entre varias personas usa Dividir. Cada quien recibe sus listas por tienda y por categoría.'}</p></div></div>
      <div id="${R}ql"></div></div><div class="gder" id="${R}qa"></div></section>`;
    const P = () => (cx.usuarios ? cx.usuarios() : []);
    let para = '';
    // Filtros de los folios subidos: por categoría (solo las que traen los archivos) y por tienda. Vacío = todo. Lo marcado y lo enviado solo cuenta lo que se ve.
    const FC = new Set(), FT = new Set();
    const libre = x => !x.estado && !x.div;
    const catsDe = fo => [...new Set(fo.rows.map(x => x.e.__cat).filter(Boolean))];
    const vis = () => FO.filter(x => (!FC.size || catsDe(x).some(c => FC.has(c))) && (!FT.size || FT.has(x.tienda)));
    const resumenCats = fo => CATS.map(c => [c, fo.rows.filter(x => x.e.__cat === c).reduce((a, x) => a + x.q, 0)]).filter(([, q]) => q).map(([c, q]) => `${c} ${nf(q)}`).join(' · ');
    const porTienda = fo => { const T = new Map(); fo.rows.forEach(x => T.set(x.e.TIENDA, (T.get(x.e.TIENDA) || 0) + x.q)); return `${T.size} ${pl(T.size, 'tienda', 'tiendas')}: ` + [...T].sort((a, b) => b[1] - a[1]).map(([t, q]) => `${t || 'sin tienda'} ${nf(q)}`).join(' · '); };
    const pintar = () => {
      $(R + 'qs').hidden = !FO.length; if (!FO.length) return;
      for (const c of [...FC]) if (!FO.some(x => catsDe(x).includes(c))) FC.delete(c);
      for (const t of [...FT]) if (!FO.some(x => x.tienda === t)) FT.delete(t);
      // Por piezas van todos seguidos, sin agrupar por tienda; por tienda, cada una con sus folios
      const donde = 'gen-' + tipo, o = ordenDe(donde), plano = PED || o === 'mas' || o === 'menos', V = vis(); if (o !== 'sub') V.sort(comparaListas(o, x => x));
      const T = [...new Set(V.map(x => x.tienda))];
      const catsAll = [...new Set(FO.flatMap(catsDe))].sort((a, b) => (CATS.indexOf(a) + 1 || 99) - (CATS.indexOf(b) + 1 || 99)), tiendasAll = [...new Set(FO.map(x => x.tienda))];
      const nCat = c => FO.filter(x => catsDe(x).includes(c)).length, nTi = t => FO.filter(x => x.tienda === t).length;
      const filtros = catsAll.length > 1 || tiendasAll.length > 1 ? `<div class="rqfl" role="group" aria-label="Filtrar folios">
        ${catsAll.length > 1 ? `<div class="rqfr"><span>Categoría</span><div class="chips"><button type="button" class="chip" data-fc="" aria-pressed="${!FC.size}">Todas</button>${catsAll.map(c => `<button type="button" class="chip" data-fc="${esc(c)}" aria-pressed="${FC.has(c)}">${esc(c)} <small>${nCat(c)}</small></button>`).join('')}</div></div>` : ''}
        ${tiendasAll.length > 1 ? `<div class="rqfr"><span>Tienda</span><div class="chips"><button type="button" class="chip" data-ft="" aria-pressed="${!FT.size}">Todas</button>${tiendasAll.map(t => `<button type="button" class="chip" data-ft="${esc(t)}" aria-pressed="${FT.has(t)}">${esc(t)} <small>${nTi(t)}</small></button>`).join('')}</div></div>` : ''}</div>` : '';
      const LB = V.filter(libre), SB = LB.filter(x => x.sel), pzB = SB.reduce((a, x) => a + x.pz, 0);
      const todo = LB.length > 1 ? `<div class="rqall"><div><b>${PED ? 'Todas las listas' : 'Todos los folios'}</b><small>${SB.length ? `${SB.length} de ${LB.length} ${PED ? 'marcadas' : 'marcados'} · ${nf(pzB)} ${pl(pzB, 'pieza', 'piezas')}` : `${LB.length} ${LS}${PED ? '' : ` de ${T.length} ${pl(T.length, 'tienda', 'tiendas')}`} · ${nf(LB.reduce((a, x) => a + x.pz, 0))} piezas`}</small></div><button type="button" class="btn sm" data-todos>${SB.length === LB.length ? (PED ? 'Quitar todas' : 'Quitar todos') : (PED ? 'Marcar todas las listas' : 'Marcar todos los folios')}</button></div>` : '';
      const yL = $(R + 'ql').querySelector('.gsc')?.scrollTop || 0, yP = $(R + 'qa').querySelector('.chips')?.scrollTop || 0;
      $(R + 'ql').innerHTML = filtros + '<div class="gord">' + (V.length ? todo : `<p class="nota">${PED ? 'Ninguna lista' : 'Ningún folio'} con esos filtros.</p>`) + (FO.length > 1 ? menuOrden(donde) : '') + '</div><div class="gsc">' + (V.length ? `<div class="rqhd" aria-hidden="true"><span></span><span>${Uno}</span><span>${PED ? 'Tiendas' : 'Tienda'}</span><span class="n">IDs</span><span class="n">Piezas</span><span>Categorías</span></div>` : '') + (plano && V.length ? [''] : T).map(tienda => { const L = plano ? V : V.filter(x => x.tienda === tienda), libres = L.filter(libre);
        return `<div class="rqt"><div class="rqh"><b>${fig(PED ? 'caja' : 'tienda')} ${PED ? 'Pedidos' : plano ? 'Todas las tiendas' : esc(tienda)}</b><small>${L.length} ${pl(L.length, L1, LS)}</small>${libres.length > 1 && (PED || !plano) ? `<button type="button" class="lk" data-todas="${esc(tienda)}">${libres.every(x => x.sel) ? 'Quitar todos' : 'Marcar todos'}</button>` : ''}</div>` +
          L.map(x => `<div class="rqi${x.estado === 'ok' ? ' ok' : ''}"><label><input type="checkbox" data-k="${x.k}"${x.sel ? ' checked' : ''}${libre(x) ? '' : ' disabled'}>
            <span><b>${plano && !PED ? `<span class="rqti">${esc(x.tienda)}<u> · </u></span>` : ''}<span class="rqfo"><u>${Uno} </u>${esc(x.folio)}</span></b>${plano || PED ? '' : `<span class="rqti sg">${esc(x.tienda)}</span>`}<small class="rqd"><span class="rqn1">${nf(x.ids)}<u> ${pl(x.ids, 'ID', 'IDs')}</u></span><u> · </u><span class="rqn2">${nf(x.pz)}<u> ${pl(x.pz, 'pieza', 'piezas')}</u></span><u> · </u><span class="rqca">${esc(resumenCats(x))}</span></small>${PED ? `<small class="rqti">${esc(porTienda(x))}</small>` : ''}
            ${x.estado === 'ok' ? `<em>✓ ${esc(x.a)}</em>` : x.estado === 'env' ? '<em>Mandando…</em>' : x.err ? `<em class="err">${esc(x.err)}</em>` : ''}</span></label>
            ${x.estado ? '' : `<button type="button" class="btn sm" data-div="${x.k}">${fig('tijeras')} ${x.div ? 'Mandar lo que falta' : 'Dividir'}</button>`}</div>`).join('') + '</div>'; }).join('') + '</div>';
      const S = V.filter(x => x.sel && !x.estado), gente = P();
      if (para && !gente.some(u => u.uid === para)) para = '';
      const quien = gente.find(u => u.uid === para);
      $(R + 'qa').innerHTML = `<div class="q">¿A quién le mandas ${S.length === 1 ? el2 + ' ' + L1 : (PED ? 'las ' : 'los ') + LS}?</div>
        <div class="chips">${gente.length ? gente.map(u => persona(u, u.uid === para)).join('') : '<span class="nota">Primero agrega colaboradores en Equipo.</span>'}</div>
        <div class="gcta"><b>${nf(S.length)} ${pl(S.length, L1, LS)}</b><small>${nf(S.reduce((a, x) => a + x.pz, 0))} ${pl(S.reduce((a, x) => a + x.pz, 0), 'pieza marcada', 'piezas marcadas')}</small></div>
        <button class="btn pri big" type="button" id="${R}qgo" style="margin-top:14px"${S.length && quien ? '' : ' disabled'}>${!S.length ? `Marca ${PED ? 'las' : 'los'} ${LS} que vas a mandar` : !quien ? 'Elige a quién' : `Mandar ${S.length} ${compl(S.length)} a ${esc(quien.nombre)}`}</button>`;
      const gs = $(R + 'ql').querySelector('.gsc'), gp = $(R + 'qa').querySelector('.chips'); if (gs) gs.scrollTop = yL; if (gp) gp.scrollTop = yP;
    };
    // Manda a una persona las partes de una o varias tiendas: una lista por tienda y categoría.
    // hecho(D) se llama en cuanto cada una queda creada: si la señal se corta a la mitad, al reintentar solo salen las que faltan.
    const mandar = async (p, partes, hecho) => {
      const T = new Map(); partes.forEach(x => { const t = PED ? x.folio : x.tienda; if (!T.has(t)) T.set(t, []); T.get(t).push(x); });
      let n = 0, ya = 0; const fin = [];   // fin = las que esa persona ya había terminado: no se repiten y sigue con las demás
      for (const [tienda, X] of T) for (const D of await construir(tienda, X, PED)) { const r = await cx.asignar(D, p); if (r && r.fin) fin.push([PED ? '' : D.cat, tienda].filter(Boolean).join(' de ')); else if (r && r.ya) ya++; else n++; hecho && hecho(D, !!(r && r.fin)); }
      return { n, ya, fin };
    };
    const yaTermino = p => `${p.nombre} ya la terminó. Si hay que repetirla, regrésala a su celular desde Historial.`;
    const faltaMandar = x => x.rows.filter(r => !(x.hecho && x.hecho.has(catK(r.e))));
    // El nombre del archivo no trae la tienda (p. ej. 2056251.xls): se pregunta una vez por archivo, con las tiendas ya cargadas a la mano.
    const preguntaTienda = nombre => new Promise(ok => {
      const d = $('dlg'), ya = [...new Set(FO.map(x => x.tienda))]; let v = '';
      const pinta = () => { d.innerHTML = `<div class="dh"><h2>${fig('tienda')} ¿De qué tienda?</h2><p class="sub">${esc(nombre)} no trae la tienda en el nombre.</p></div><div class="db">
        ${ya.length ? `<div class="chips">${ya.map(t => `<button class="chip" type="button" data-t="${esc(t)}" aria-pressed="${v === t}">${esc(t)}</button>`).join('')}</div>` : ''}
        <label class="f">Tienda<input type="text" id="ptn" value="${esc(v)}" placeholder="Ej. CELAYA" autocomplete="off"></label>
        <div class="acc"><button class="btn" type="button" id="ptx">Omitir archivo</button><button class="btn pri" type="button" id="ptok"${v.trim() ? '' : ' disabled'}>Usar esta tienda</button></div></div>`; };
      const fin = r => { d.onclick = d.oninput = d.oncancel = null; if (d.open) d.close(); ok(r); };
      d.onclick = e => { const c = e.target.closest('[data-t]'); if (c) { v = c.dataset.t; pinta(); return; } if (e.target.closest('#ptx')) return fin(''); if (e.target.closest('#ptok') && v.trim()) fin(v.trim().toUpperCase()); };
      d.oninput = e => { if (e.target.id === 'ptn') { v = e.target.value; const b = $('ptok'); if (b) b.disabled = !v.trim(); } };
      d.oncancel = () => fin('');
      pinta(); d.showModal();
    });
    const tomar = async files => {
      $(R + 'qe').textContent = ''; $(R + 'qi').textContent = `Leyendo ${PED ? 'las' : 'los'} ${LS}…`; const todas = [];
      for (const f of files) { try {
        const rs = await (PED ? leerListaPed(f) : leerPedido(f));
        if (!PED && rs.length && !rs[0].__tienda) { const t = await preguntaTienda(f.name); if (!t) { $(R + 'qe').textContent += f.name + ': sin tienda, no se cargó. '; continue; } rs.forEach(r => { r.__tienda = t; }); }
        todas.push(...rs); } catch (e) { $(R + 'qe').textContent += e.message + ' '; } }
      if (!todas.length) { $(R + 'qi').textContent = ''; return; }
      const enr = await enriquecedor(), MAL = []; let n = 0; const FF = PED ? porLista(todas) : porFolio(todas, MAL);
      // Un folio con piezas negativas, en texto o con decimales no se carga: primero se corrige el archivo
      [...new Set(MAL.map(x => x.k))].forEach(k => { const X = MAL.filter(x => x.k === k), x = X[0]; $(R + 'qe').textContent += `El folio ${x.folio} de ${x.tienda} no se cargó: el ID ${x.id}${x.talla ? ` talla ${tallaVer(x.talla)}` : ''} dice «${x.v}» (${POR[x.mal]})${X.length > 1 ? ` y hay ${X.length - 1} más` : ''}. Corrige el archivo y súbelo otra vez. `; });
      for (const fo of FF) {
        if (FO.some(x => x.tienda === fo.tienda && x.folio === fo.folio && !x.estado)) continue;   // ya estaba
        const rows = [...fo.filas.values()].map(x => ({ e: enr(fo.tienda, x), q: x.q })).sort((a, b) => ordenE(a.e, b.e));
        FO.push({ k: 'f' + Date.now().toString(36) + (n++), tienda: fo.tienda, folio: fo.folio, rows, ids: new Set(rows.map(x => x.e.ID)).size, pz: rows.reduce((a, x) => a + x.q, 0), sel: false, estado: '' });
      }
      $(R + 'qi').textContent = `${files.length} ${pl(files.length, 'archivo leído', 'archivos leídos')}. ${PED ? 'Ya puedes elegir a quién mandar cada lista.' : 'Los folios ya están listos para asignar.'}`;
      pintar();
    };
    $(R + 'qf').onchange = () => { const fs = [...$(R + 'qf').files]; $(R + 'qf').value = ''; if (fs.length) tomar(fs); };
    const qd = $(R + 'qd'); qd.ondragover = e => { e.preventDefault(); qd.classList.add('sobre'); }; qd.ondragleave = () => qd.classList.remove('sobre');
    qd.ondrop = e => { e.preventDefault(); qd.classList.remove('sobre'); if (e.dataTransfer.files.length) tomar([...e.dataTransfer.files]); };
    $(R + 'ql').onchange = e => { const c = e.target.closest('[data-k]'); if (!c) return; const x = FO.find(y => y.k === c.dataset.k); if (x) x.sel = c.checked; pintar(); };
    $(R + 'ql').onclick = e => {
      if (tocaOrden(e, pintar)) return;
      const fc = e.target.closest('[data-fc]'); if (fc) { const c = fc.dataset.fc; if (!c) FC.clear(); else if (FC.has(c)) FC.delete(c); else FC.add(c); pintar(); return; }
      const ft = e.target.closest('[data-ft]'); if (ft) { const t = ft.dataset.ft; if (!t) FT.clear(); else if (FT.has(t)) FT.delete(t); else FT.add(t); pintar(); return; }
      const g = e.target.closest('[data-todos]'); if (g) { e.preventDefault(); const L = vis().filter(libre), v = !L.every(x => x.sel); L.forEach(x => { x.sel = v; }); pintar(); return; }
      const b = e.target.closest('[data-todas]'); if (b) { e.preventDefault(); const L = vis().filter(x => x.tienda === b.dataset.todas && libre(x)), v = !L.every(x => x.sel); L.forEach(x => { x.sel = v; }); pintar(); return; }
      const d = e.target.closest('[data-div]'); if (d) dialogoDividir(FO.find(x => x.k === d.dataset.div));
    };
    $(R + 'qa').onclick = async e => {
      const c = e.target.closest('[data-pa]'); if (c) { para = c.dataset.pa; pintar(); return; }
      if (!e.target.closest('#' + R + 'qgo')) return;
      const p = P().find(u => u.uid === para); if (!p) return;
      const S = vis().filter(x => x.sel && !x.estado); if (!S.length) return;
      // Un folio que ya anda en la calle no se manda dos veces sin preguntar
      const otra = (cx.listas ? cx.listas() : []).filter(l => l.tipo === (PED ? 'ped' : 'rec') && !l.cancelada), en = S.filter(x => !x.hecho).map(x => ({ x, l: otra.find(l => (PED || String(l.tienda || '').toUpperCase() === x.tienda) && (l.folios || []).map(String).includes(x.folio)) })).filter(y => y.l);
      if (en.length && cx.confirmar && !(await cx.confirmar(en.length === 1 ? `${PED ? 'La' : 'El'} ${L1} ${en[0].x.folio} ya se mandó` : `${en.length} ${LS} ya se mandaron`, `${en.slice(0, 5).map(y => `${y.x.folio}${PED ? '' : ' de ' + y.x.tienda} ${PED ? 'la' : 'lo'} tiene ${y.l.asignadoNombre || 'otra persona'}${y.l.estado === 'activa' ? '' : (PED ? ' (terminada)' : ' (terminado)')}`).join('; ')}${en.length > 5 ? '…' : ''}. ¿${PED ? 'Mandarla' : 'Mandarlo'} también a ${p.nombre}?`, 'Mandar de todos modos', false))) return;
      S.forEach(x => { x.estado = 'env'; x.err = ''; x.fin = new Set(); }); pintar();
      const cierra = x => { x.sel = false; if (x.fin.size && x.fin.size === x.hecho.size) { x.estado = ''; x.err = 'No se mandó: ' + yaTermino(p); x.hecho = null; return; }   // todo lo suyo ya estaba terminado
        x.estado = 'ok'; x.a = 'Asignado a ' + p.nombre + (x.fin.size ? `. Ya había terminado ${[...x.fin].join(' y ')}: no se repitió` : ''); };
      try { const { n, ya, fin } = await mandar(p, S.flatMap(x => faltaMandar(x).map(r => ({ e: r.e, folio: x.folio, q: r.q, tienda: x.tienda }))), (D, f) => S.forEach(x => { if ((PED || x.tienda === D.tienda) && D.folios.includes(x.folio)) { const c = PED ? '' : D.cat; (x.hecho = x.hecho || new Set()).add(c); if (f) x.fin.add(c); } }));
        S.forEach(cierra); toast(`${n ? `${n} ${pl(n, 'lista mandada', 'listas mandadas')} a ${p.nombre}. Ya le aparecen en su celular.` : ''}${ya ? ` ${ya} ya ${pl(ya, 'estaba mandada', 'estaban mandadas')}: no se ${pl(ya, 'repitió', 'repitieron')}.` : ''}${fin.length ? ` ${p.nombre} ya había terminado ${fin.join(', ')}: no se repitió.` : ''}`.trim()); }
      catch (err) { S.forEach(x => { if (!faltaMandar(x).length) return cierra(x); x.estado = ''; x.err = (x.hecho && !PED ? `${[...x.hecho].join(' y ')} ya se mandó; falta lo demás. ` : 'No se mandó. ') + err.message; }); }
      pintar();
    };
    function dialogoDividir(fo) {
      if (!fo) return;
      const d = $('dlg'), gente = P(), V = fo.div || { sel: [], pct: {}, hechos: new Set() }, fijo = () => V.hechos.size > 0;   // si una parte ya salió, el reparto no se cambia: solo se manda lo que falta
      let sel = V.sel, pct = V.pct;
      const reparte = () => { const n = sel.length; if (!n) return; const base = Math.floor(100 / n); sel.forEach((u, i) => { pct[u] = i === n - 1 ? 100 - base * (n - 1) : base; }); };
      const pinta = () => {
        const suma = sel.reduce((a, u) => a + (+pct[u] || 0), 0), ok = sel.length >= 2 && suma === 100 && sel.every(u => +pct[u] > 0);
        const partes = ok ? dividir(fo, sel.map(u => +pct[u])) : null;
        d.innerHTML = `<div class="dh"><h2>${fig('tijeras')} Dividir ${L1} ${esc(fo.folio)}</h2><p class="sub">${PED ? '' : esc(fo.tienda) + ' · '}${nf(fo.pz)} ${pl(fo.pz, 'pieza', 'piezas')}. Se reparte en orden de ubicación: cada quien recorre su zona.</p></div><div class="db">${fijo() ? `<p class="nota"><b>Parte de ${PED ? 'esta lista' : 'este folio'} ya se mandó.</b> Al tocar el botón solo sale lo que falta.</p>` : ''}
          <div class="q">¿Entre quiénes?</div><div class="chips">${gente.map(u => `<button class="chip" type="button" data-u="${esc(u.uid)}" aria-pressed="${sel.includes(u.uid)}"${fijo() ? ' disabled' : ''}>${esc(u.nombre)}</button>`).join('')}</div>
          ${sel.length ? `<div class="q">Porcentaje para cada uno</div>${sel.map((u, i) => { const g = gente.find(x => x.uid === u), pz = partes ? partes[i].reduce((a, x) => a + x.q, 0) : null;
            return `<div class="dvr"><span>${esc(g ? g.nombre : '')}</span><input type="number" inputmode="numeric" min="1" max="99" data-p="${esc(u)}" value="${pct[u] ?? ''}"${fijo() ? ' disabled' : ''}><b>%</b><small>${pz !== null ? nf(pz) + ' pz' : ''}</small></div>`; }).join('')}
            <p class="nota">Suma: <b style="color:${suma === 100 ? 'var(--S)' : 'var(--N)'}">${suma}%</b>${suma !== 100 ? ' · debe dar 100%' : ''}</p>` : '<p class="nota">Elige al menos a dos personas.</p>'}
          <p class="err" id="dve"></p>
          <div class="acc"><button class="btn" type="button" id="dvx">Cancelar</button><button class="btn pri" type="button" id="dvok"${ok ? '' : ' disabled'}>${fijo() ? 'Mandar lo que falta' : 'Mandar partes'}</button></div></div>`;
      };
      pinta(); d.showModal();
      d.onclick = async e => {
        const u = e.target.closest('[data-u]'); if (u) { const id = u.dataset.u; sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]; reparte(); pinta(); return; }
        if (e.target.closest('#dvx')) { d.close(); d.onclick = null; d.oninput = null; return; }
        if (e.target.closest('#dvok')) {
          const partes = dividir(fo, sel.map(u => +pct[u])); $('dvok').disabled = true; $('dvok').textContent = 'Mandando…';
          try { const nombres = [], F = []; let N = V.hechos.size;
            for (let i = 0; i < sel.length; i++) { const p = gente.find(x => x.uid === sel[i]); if (!partes[i].length) continue; const r = await mandar(p, partes[i].filter(x => !V.hechos.has(i + '|' + catK(x.e))).map(x => ({ ...x, tienda: fo.tienda })), D => { V.sel = sel; V.pct = pct; V.hechos.add(i + '|' + (PED ? '' : D.cat)); fo.div = V; }); N += r.n + r.ya; F.push(...r.fin.map(x => `${p.nombre} ya había terminado ${x}: no se repitió.`)); nombres.push(`${p.nombre.split(' ')[0]} ${pct[sel[i]]}% (${nf(partes[i].reduce((a, x) => a + x.q, 0))} pz)`); }
            if (F.length && !N) { V.hechos.clear(); fo.div = null; throw new Error(`${F.join(' ')} Si hay que repetirla, regrésala a su celular desde Historial.`); }
            fo.estado = 'ok'; fo.sel = false; fo.a = 'Dividido: ' + nombres.join(' · '); d.close(); d.onclick = null; d.oninput = null; toast([PED ? 'Lista dividida y mandada.' : 'Folio dividido y mandado.', ...F].join(' ')); pintar(); }
          catch (err) { pinta(); $('dve').textContent = 'No se terminó de mandar: ' + err.message; if (fijo()) { fo.sel = false; pintar(); } }
        }
      };
      d.oninput = e => { const i = e.target.closest('[data-p]'); if (!i) return; pct[i.dataset.p] = Math.max(0, Math.min(100, parseInt(i.value, 10) || 0));
        const pos = i.selectionStart, k = i.dataset.p; pinta(); const n = d.querySelector(`[data-p="${CSS.escape(k)}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } };
    }
    pintar();
  }
  return { montar, cargarBases, montarRec, fechas, quien };
}
