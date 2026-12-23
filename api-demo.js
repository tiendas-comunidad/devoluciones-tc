// Modo de prueba: mismas funciones que api-firebase.js, con datos de ejemplo guardados en este navegador.
// Las pestañas abiertas se avisan entre sí, así se puede probar "en vivo" (encargado en una, persona en otra).
import { tiempoDe, sumaDia, resumen, canon, marcaCompleta, consolidar, nombreBodegas, diaClave, eqDeTxt, mezclaEq, conEspera } from './comun.js';

export const demo = true;
const K = 'tcdemo:v2';
let ch = null;
try { ch = 'BroadcastChannel' in self ? new BroadcastChannel('tcdemo') : null; } catch (e) {}
const subs = new Set();
let DB = null, ME = null, SES = null;
const espera = (t = 120) => new Promise(r => setTimeout(r, t));
const uid = () => Math.random().toString(36).slice(2, 10);
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const ssGet = k => { try { return sessionStorage.getItem(k); } catch (e) { return SES; } };
const ssSet = (k, v) => { SES = v; try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} };

async function base() {
  if (DB) return DB;
  try { DB = JSON.parse(lsGet(K) || 'null'); } catch (e) {}
  if (!DB) {
    DB = await (await fetch('./demo-datos.json')).json();
    const t = Date.now(), m = x => (x == null ? null : t - x * 60000);
    for (const l of Object.values(DB.listas)) {
      l.ult = m(l.ultMin); l.creada = m(l.creadaMin); delete l.ultMin; delete l.creadaMin;
      for (const x of Object.values(l.marcas)) { x.t = m(x.tMin); delete x.tMin; }
    }
    guardar();
  }
  return DB;
}
function guardar() {
  lsSet(K, JSON.stringify(DB));
  if (ch) ch.postMessage(1);
  avisar();
}
function avisar() { subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
if (ch) ch.onmessage = () => { try { DB = JSON.parse(lsGet(K) || 'null') || DB; } catch (e) {} avisar(); };
function watch(calc, cb) {
  let last = null;
  const f = () => { const v = calc(); const c = canon(v); if (c !== last) { last = c; cb(v); } };
  subs.add(f); base().then(() => setTimeout(f, 80));
  return () => subs.delete(f);
}
const meta = l => { const { D, im, marcas, ...m } = l; return m; };

export const yo = () => ME;
export function onAuth(cb) {
  const run = async () => {
    await base();
    const id = ssGet('tcdemo:uid');
    if (id && DB.jefes[id]) ME = { uid: id, usuario: DB.jefes[id].usuario, nombre: DB.jefes[id].nombre, puesto: DB.jefes[id].puesto || '', nombres: DB.jefes[id].nombres || '', apellidos: DB.jefes[id].apellidos || '', nomina: DB.jefes[id].nomina || '', delegado: !!DB.jefes[id].delegado, jefe: true, activo: true, color: DB.jefes[id].color || '', foto: DB.jefes[id].foto || '', apodo: DB.jefes[id].apodo || '' };
    else if (id && DB.usuarios[id]) ME = { uid: id, usuario: DB.usuarios[id].usuario, nombre: DB.usuarios[id].nombre, puesto: DB.usuarios[id].puesto || '', nomina: DB.usuarios[id].nomina || '', jefe: false, activo: DB.usuarios[id].activo, color: DB.usuarios[id].color || '', foto: DB.usuarios[id].foto || '', apodo: DB.usuarios[id].apodo || '' };
    else ME = null;
    cb(ME);
  };
  addEventListener('tcdemo-auth', run); run();
  return () => removeEventListener('tcdemo-auth', run);
}
export async function login(usuario, clave) {
  await base(); await espera(300);
  const u = String(usuario).trim().toLowerCase();
  const all = [...Object.entries(DB.jefes), ...Object.entries(DB.usuarios)];
  const hit = all.find(([, x]) => x.usuario === u && x.clave === clave);
  if (!hit) throw new Error('Usuario o contraseña incorrectos.');
  ssSet('tcdemo:uid', hit[0]);
  dispatchEvent(new Event('tcdemo-auth'));
}
export async function logout() { ssSet('tcdemo:uid', null); dispatchEvent(new Event('tcdemo-auth')); }
export async function guardarPerfil(cambios) {
  await base(); await espera();
  const x = {}; if ('color' in cambios) x.color = cambios.color || ''; if ('foto' in cambios) x.foto = cambios.foto || ''; if ('apodo' in cambios) x.apodo = String(cambios.apodo || '').trim().slice(0, 30); if (ME.jefe) for (const k of ['puesto', 'nombres', 'apellidos', 'nomina']) if (k in cambios) x[k] = String(cambios[k] || '').trim(); if (ME.jefe && ('nombres' in x || 'apellidos' in x)) x.nombre = ((x.nombres ?? ME.nombres ?? '') + ' ' + (x.apellidos ?? ME.apellidos ?? '')).trim() || ME.nombre; if (ME.delegado && DB.usuarios[ME.uid]) { const y = { ...x }; delete y.color; Object.assign(DB.usuarios[ME.uid], y); }
  Object.assign(DB.jefes[ME.uid] || DB.usuarios[ME.uid], x); Object.assign(ME, x); guardar();
}
export async function fotoUsuario(uid, foto) { await base(); await espera(); DB.usuarios[uid].foto = foto || ''; guardar(); }
export async function cambiarClave(actual, nueva) {
  await base(); await espera();
  const x = DB.jefes[ME.uid] || DB.usuarios[ME.uid];
  if (x.clave !== actual) throw new Error('Usuario o contraseña incorrectos.');
  if (nueva.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
  x.clave = nueva; guardar();
}

export function watchAdmins(cb) { return watch(() => Object.entries(DB.jefes).filter(([, x]) => x.delegado).map(([uid]) => uid), cb); }
export async function hacerAdmin(u, si) {
  await base(); await espera();
  if (si) { const x = DB.usuarios[u.uid]; DB.jefes[u.uid] = { nombre: x.nombre, puesto: x.puesto || '', foto: x.foto || '', nomina: x.nomina || '', usuario: x.usuario, clave: x.clave, delegado: true }; }
  else delete DB.jefes[u.uid];
  guardar();
}
export function watchUsuarios(cb) {
  return watch(() => Object.entries(DB.usuarios).map(([uid, x]) => ({ uid, nombre: x.nombre, nombres: x.nombres || '', apellidos: x.apellidos || '', puesto: x.puesto || '', nomina: x.nomina || '', usuario: x.usuario, activo: x.activo, foto: x.foto || '' })), cb);
}
export async function crearUsuario({ nombre, nombres, apellidos, puesto, nomina, usuario, clave }) {
  await base(); await espera(400);
  const u = String(usuario).trim().toLowerCase();
  if (!/^[a-z0-9._-]+$/.test(u)) throw new Error('Ese nombre de usuario no es válido. Usa letras, números o punto, sin espacios.');
  if ([...Object.values(DB.usuarios), ...Object.values(DB.jefes)].some(x => x.usuario === u)) throw new Error('Ese usuario ya existe. Elige otro nombre de usuario.');
  if (String(clave).length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
  const id = 'u' + uid();
  DB.usuarios[id] = { nombre: nombre.trim(), nombres: nombres || '', apellidos: apellidos || '', puesto: puesto || '', nomina: nomina || '', usuario: u, clave, activo: true };
  guardar(); return id;
}
// Bases de Generación (modo de prueba: en memoria de esta pestaña)
const BASES = {};
export async function guardarBase(nombre, obj, meta) { await espera(200); BASES[nombre] = { obj: JSON.parse(JSON.stringify(obj)), meta: { ...(meta || {}), v: Date.now(), fecha: new Date().toLocaleString('es-MX'), por: ME.nombre } };  avisarBasesD(nombre); }
export async function infoBase(nombre) { if (nombre === 'ropa' && !BASES.ropa) return { fecha: 'datos de prueba', n: 0 }; return BASES[nombre] ? BASES[nombre].meta : null; }
export async function leerBase(nombre) { if (nombre === 'ropa' && !BASES.ropa) return indiceRopaDemo(); return BASES[nombre] ? BASES[nombre].obj : null; }
// Fotos en la nube (modo de prueba: en memoria)
const FOTOSN = {};
export async function infoFotosNube() { const n = Object.keys(FOTOSN).length; return n ? { n, fecha: new Date().toLocaleString('es-MX'), por: ME.nombre } : null; }
export async function subirFotosNube(lista, avance) { let k = 0; const nuevos = lista.filter(x => x.id && x.b && !FOTOSN[x.id]); nuevos.forEach(x => { FOTOSN[x.id] = x.b; }); if (avance) avance(nuevos.length, nuevos.length); return { subidas: nuevos.length, ya: lista.length - nuevos.length, total: Object.keys(FOTOSN).length }; }
let GENCFG = {};
export async function cfgGen() { return { ...GENCFG }; }
export async function guardarCfgGen(x) { GENCFG = { ...GENCFG, ...x }; }
export async function fotosArt(ids) { const o = {}; ids.forEach(i => { if (FOTOSN[i]) o[i] = FOTOSN[i]; }); return o; }
// Inventario (modo de prueba: en este navegador)
export async function guardarInventario(x) { await base(); await espera(300); DB.inventario = { fecha: x.fecha || '', n: x.n, txt: x.txt, por: ME.nombre }; DB.tallaseq = mezclaEq(DB.tallaseq, eqDeTxt(x.txt)); guardar(); avisarBasesD('inventario'); }
function avisarBasesD(que) { try { localStorage.setItem('tc:demo:bases', JSON.stringify({ v: Date.now(), que, uid: ME && ME.uid, por: ME && ME.nombre })); dispatchEvent(new StorageEvent('storage', { key: 'tc:demo:bases', newValue: localStorage.getItem('tc:demo:bases') })); } catch (e) {} }
export function watchBases(cb) { const f = e => { if (e.key === 'tc:demo:bases' && e.newValue) cb(JSON.parse(e.newValue)); }; addEventListener('storage', f); try { const x = localStorage.getItem('tc:demo:bases'); cb(x ? JSON.parse(x) : null); } catch (e) { cb(null); } return () => removeEventListener('storage', f); }
export async function tallasEq() { await base(); return DB.tallaseq || {}; }
export async function listarCodigos() { await base(); return Object.entries(CODD()).map(([c, x]) => ({ c, ...x })); }
export async function infoInventario() { await base(); return DB.inventario ? { fecha: DB.inventario.fecha, n: DB.inventario.n, por: DB.inventario.por } : null; }
export async function inventario() { await base(); await espera(200); return DB.inventario || null; }
// Olvidé mi contraseña (modo de prueba: en este navegador)
const sols = () => { if (!DB.sols) DB.sols = {}; return DB.sols; };
export async function olvide(usuario) {
  await base(); await espera(300); const u = String(usuario).trim().toLowerCase(), hit = Object.entries(DB.usuarios).find(([, x]) => x.usuario === u);
  if (!hit || !hit[1].activo) return { id: '-', tok: '' };
  Object.values(sols()).forEach(s => { if (s.uid === hit[0] && s.estado === 'pendiente') s.estado = 'reemplazada'; });
  const id = 's' + uid(), tok = uid() + uid(); sols()[id] = { tok, uid: hit[0], usuario: u, nombre: hit[1].nombre, estado: 'pendiente', creado: Date.now() }; guardar();
  return { id, tok, nombre: hit[1].nombre };
}
export async function estadoOlvide(id, tok) { await base(); const s = sols()[id]; if (!s || s.tok !== tok) return { estado: 'no existe' }; return { estado: s.estado === 'pendiente' && Date.now() - s.creado > 30 * 60000 ? 'vencida' : s.estado, por: s.por || '', nombre: s.nombre }; }
export async function cambiarOlvide(id, tok, clave) { await base(); await espera(300); const s = sols()[id]; if (!s || s.tok !== tok || s.estado !== 'aprobada') throw new Error('No se pudo cambiar la contraseña.'); DB.usuarios[s.uid].clave = clave; s.estado = 'usada'; guardar(); return { ok: true, usuario: s.usuario }; }
export async function solicitudes() {
  await base(); const lim = Date.now() - 30 * 60000, L = Object.entries(sols()).map(([id, s]) => ({ id, uid: s.uid, nombre: s.nombre, usuario: s.usuario, creado: s.creado, por: s.por || '', estado: s.creado > lim ? s.estado : s.estado === 'pendiente' ? 'vencida' : s.estado === 'aprobada' ? 'sincambio' : s.estado }));
  return { sols: L.filter(s => s.estado === 'pendiente').sort((a, b) => a.creado - b.creado), hist: L.filter(s => !['pendiente', 'reemplazada'].includes(s.estado) && s.creado > Date.now() - 30 * 864e5).sort((a, b) => b.creado - a.creado) };
}
export async function cerrarSol(id, cierre) { await base(); const s = sols()[id]; if (!s || s.estado !== 'pendiente') throw new Error('Esa solicitud ya se atendió.'); s.estado = cierre; s.por = ME.nombre; guardar(); }
export async function responderSol(id, si) { await base(); const s = sols()[id]; if (!s || s.estado !== 'pendiente') throw new Error('Esa solicitud ya no está pendiente.'); s.estado = si ? 'aprobada' : 'rechazada'; s.por = ME.nombre; guardar(); }
export async function cambiarUsuario(id, usuario) { await base(); await espera(300); const u = String(usuario).trim().toLowerCase(); if ([...Object.values(DB.usuarios), ...Object.values(DB.jefes)].some(x => x.usuario === u)) throw new Error('Ese usuario ya lo tiene otra persona.'); if (DB.usuarios[id]) DB.usuarios[id].usuario = u; if (ME && ME.uid === id) ME.usuario = u; if (DB.jefes[id]) DB.jefes[id].usuario = u; guardar(); }
export async function restablecerClave(id, clave) { await base(); await espera(400); DB.usuarios[id].clave = clave; guardar(); }
export async function editarUsuario(id, { nombres, apellidos, puesto, nomina, corto }) { await base(); await espera(); Object.assign(DB.usuarios[id], { corto: String(corto || '').trim(), nombres: nombres.trim(), apellidos: apellidos.trim(), puesto: (puesto || '').trim(), nomina: String(nomina || '').trim(), nombre: (nombres.trim() + ' ' + apellidos.trim()).trim() }); guardar(); }
export async function activarUsuario(id, activo) { await base(); DB.usuarios[id].activo = activo; guardar(); }

export function watchListas(cb) {
  return watch(() => Object.entries(DB.listas).filter(([, l]) => l.estado === 'activa').map(([id, l]) => ({ id, ...meta(l) })), cb);
}
export async function listasArchivadas() {
  await base(); await espera();
  return Object.entries(DB.listas).filter(([, l]) => l.estado === 'archivada').map(([id, l]) => ({ id, ...meta(l) }));
}
export function watchMisListas(cb) {
  return watch(() => Object.entries(DB.listas).filter(([, l]) => l.estado === 'activa' && l.asignado === ME.uid).map(([id, l]) => ({ id, ...meta(l) })), v => cb(v, {}));
}
export function watchLista(id, cb) { return watch(() => (DB.listas[id] ? { id, ...meta(DB.listas[id]) } : null), cb); }

export async function listaEnviada(clave) { await base(); for (let k = 1; ; k++) { const id = k > 1 ? clave + '-' + k : clave, l = DB.listas[id]; if (!l) return { id }; if (l.estado !== 'archivada') return { id, ya: { id, ...meta(l) } }; } }
export async function crearLista(D, persona, avance, extra, idFijo) {
  await base();
  const { im, ...resto } = D;
  for (let k = 1; k <= 3; k++) { await espera(250); if (avance) avance(k, 3); }
  const id = idFijo || 'l' + uid();
  DB.listas[id] = {
    titulo: D.t || 'DEVOLUCIÓN', mov: D.b || '', key: D.key || '', fecha: D.d || '', ids: resto.r.length, idx: resto.r.map(r => String(r[0] ?? '').trim()),
    res: resumen(resto, {}), nfotos: Object.keys(im || {}).length, np: 1, nf: 1, ...(D.modo === 'rec' ? { tipo: D.tipo === 'ped' ? 'ped' : 'rec', tienda: D.tienda || '', cat: D.cat || '', folios: (D.folios || []).map(String).slice(0, 40) } : {}),
    asignado: persona.uid, asignadoNombre: persona.nombre, estado: 'activa', creada: Date.now(), creadaPor: ME.nombre,
    ult: null, ultPor: '', D: resto, im: {}, marcas: {}, ...(extra || {}),
  };
  guardar(); return id;
}
export async function reasignar(id, persona, extra) { await base(); Object.assign(DB.listas[id], { asignado: persona.uid, asignadoNombre: persona.nombre, ...(extra || {}) }); bitD(id, 'Reasignó a ' + persona.nombre); guardar(); }
export async function archivar(id) { await base(); await espera(); Object.assign(DB.listas[id], { estado: 'archivada', archivada: Date.now(), nf: 0, nfotos: 0, im: {} }); bitD(id, 'Archivó'); guardar(); }
export async function reactivar(id) { await base(); DB.listas[id].estado = 'activa'; bitD(id, 'Reactivó'); guardar(); }
export async function cerrarLista(id, tipo, res) { await base(); await espera(); Object.assign(DB.listas[id], { estado: 'finalizada', terminada: Date.now(), terminadaPor: ME.nombre, cerradaPorJefe: true, porConsolidar: !['rec', 'ped'].includes(tipo) && ((res && res.B) || 0) > 0, res: res || {} }); bitD(id, 'Cerró con ' + ((res && res.pend) || 0) + ' pz pendientes'); guardar(); }
export async function cerrarRevisada(id) {
  await base(); await espera(); const l = DB.listas[id], M = {}; for (const [i, x] of Object.entries(l.marcas || {})) if (x.m) M[i] = x.m;
  const res = l.D ? resumen(l.D, M) : null, antes = l.res || {}, dif = !!res && ['tot', 'U', 'B', 'N', 'pend'].some(k => Math.abs((+antes[k] || 0) - res[k]) > 0.01);
  Object.assign(l, { cerradaPorJefe: true, cerradaEl: Date.now(), ...(dif ? { res: conEspera(res, antes.esp) } : {}) }); bitD(id, dif ? 'Cerró tras revisar; el total se corrigió con las marcas' : 'Cerró tras revisar'); guardar();
  return dif ? { antes, res } : null;
}
export async function cancelarLista(id) { await base(); await espera(); Object.assign(DB.listas[id], { estado: 'archivada', cancelada: true, archivada: Date.now() }); bitD(id, 'Canceló'); guardar(); }
export async function borrarLista(id) { await base(); await espera(); delete DB.listas[id]; guardar(); }

export async function cargarLista(id) {
  await base(); await espera(200);
  const l = DB.listas[id];
  if (!l || (!ME.jefe && l.asignado !== ME.uid)) throw new Error('Esta lista ya no existe o no está asignada a ti.');
  return { meta: { id, ...meta(l) }, D: { ...JSON.parse(JSON.stringify(l.D)), im: { ...(l.im || {}) } } };
}
export async function cargarFotos(id) { await base(); return { ...((DB.listas[id] || {}).im || {}) }; }
export function watchMarcas(id, cb) {
  return watch(() => { const l = DB.listas[id], M = {}, EV = {}; const SOL = {}, DEF = {}, H = {}; if (l) for (const [i, x] of Object.entries(l.marcas)) { if (x.ev) EV[i] = x.ev; if (x.sol) SOL[i] = x.sol; if (x.def) DEF[i] = x.def; if (x.h) H[i] = x.h; if (x.m && Object.keys(x.m).length) M[i] = x.m; } return { M, EV, SOL, DEF, H }; }, ({ M, EV, SOL, DEF, H }) => { const l = DB.listas[id]; cb(M, { ev: EV, sol: SOL, def: DEF, h: H, tiempos: l ? Object.values(l.marcas).filter(x => x.m && Object.keys(x.m).length && x.t).map(x => x.t) : [] }); });
}
export async function marcasDe(id) { await base(); const l = DB.listas[id], M = {}, sol = {}; for (const [i, x] of Object.entries((l && l.marcas) || {})) { if (x.m) M[i] = x.m; if (x.sol) sol[i] = x.sol; } return { M, sol, fresca: true }; }
export async function marcar(id, cambios, res, tm, pr) {
  await base();
  const l = DB.listas[id]; if (!l) throw new Error('Esta lista ya no existe.');
  for (const [i, m] of Object.entries(cambios)) { const x = l.marcas[i] || {}; l.marcas[i] = { ...x, m: marcaCompleta(m), t: Date.now(), pn: ME.nombre, h: [...(x.h || []), { m, pn: ME.nombre, t: Date.now() }] }; }
  if (pr && !ME.jefe) sumaProd(pr.pz || 0, pr.act || 0, pr.tipo || 'cal');
  if (res) Object.assign(l, { res, ult: Date.now(), ultPor: ME.nombre, ...(tm ? { t0: tm.t0, t1: tm.t1, act: tm.act } : {}) });
  guardar();
}
export const sincronizado = () => espera(250);
export async function resolverSolicitud(lid, i, accion, motivo) {
  await base(); const l = DB.listas[lid], x = l && l.marcas[i]; if (!x) throw new Error('La pieza ya no existe.');
  const m = x.m || {}, sol = x.sol || {}, b = +m.B || 0, t = Date.now();
  if (accion === 'sol' || accion === 'pen') { if (b <= 0) throw new Error('Esta solicitud ya se resolvió.'); x.sol = { ...sol, est: accion === 'sol' ? 'sol' : '', tj: t, jn: ME.nombre }; guardar(); return; }
  if (b <= 0) throw new Error('Esta solicitud ya se resolvió.');
  const k = accion === 'ent' ? 'U' : 'N'; x.m = { ...m, B: 0, [k]: (+m[k] || 0) + b }; x.sol = { ...sol, est: accion, tj: t, jn: ME.nombre, ...(accion === 'neg' ? { mot: motivo || '' } : {}) };
  x.t = t; x.pn = ME.nombre; x.h = [...(x.h || []), { m: x.m, pn: ME.nombre, t }];
  if (l.asignado) { x.h[x.h.length - 1].s = l.asignado; sumaProd(b, 0, l.tipo === 'ped' ? 'ped' : 'bou', { uid: l.asignado, nombre: l.asignadoNombre || '' }); }
  if (l.res) l.res = { ...l.res, [k]: (+l.res[k] || 0) + b, B: Math.max(0, (+l.res.B || 0) - b) };
  guardar();
}
export async function extraMarca(lid, i, campo, v) { await base(); const l = DB.listas[lid]; l.marcas[i] = { m: {}, ...(l.marcas[i] || {}), [campo]: v || null }; guardar(); }
const avb = () => { if (!DB.avisosbod) DB.avisosbod = {}; return DB.avisosbod; };
export async function avisoJefes(x) { await base(); avb()['a' + uid()] = { ...x, de: ME.uid, deNombre: ME.nombre, t: Date.now(), visto: false }; guardar(); }
export async function extraConAviso(lid, i, campo, v, av) { await extraMarca(lid, i, campo, v); await avisoJefes(av); }
export function watchAvisosVistos(cb) { return watch(() => Object.entries(avb()).filter(([, a]) => a.visto).map(([id, a]) => ({ id, ...a })), cb); }
export function watchAvisosBod(cb) { return watch(() => Object.entries(avb()).filter(([, a]) => !a.visto).map(([id, a]) => ({ id, ...a })), cb); }
export async function vistoAvisoBod(id, est) { await base(); if (avb()[id]) Object.assign(avb()[id], { visto: true, ...(est ? { est } : {}) }); guardar(); }
export async function evidencia(lid, i, ev) { await base(); const l = DB.listas[lid]; l.marcas[i] = { m: {}, ...(l.marcas[i] || {}), ev: ev || null }; guardar(); }
export async function rellenarTiempo(id) {
  await base(); const l = DB.listas[id]; if (!l) return;
  const tm = tiempoDe(Object.values(l.marcas).filter(x => x.m && Object.keys(x.m).length).map(x => x.t)); if (tm) { Object.assign(l, tm); guardar(); }
}

// ---- Terminar listas y bodegas pendientes ----
const conEstado = (...E) => Object.entries(DB.listas).filter(([, l]) => E.includes(l.estado)).map(([id, l]) => ({ id, ...meta(l) }));
export function watchMisTerminadas(cb) { return watch(() => conEstado('finalizada').filter(l => l.asignado === ME.uid), cb); }
export function watchTerminadas(cb) { return watch(() => conEstado('finalizada'), cb); }
export async function terminarLista(id, res, tipo) {
  await base(); await espera(300);
  if (!res || res.pend > 0) throw new Error('Todavía faltan piezas por marcar.');
  Object.assign(DB.listas[id], { estado: 'finalizada', terminada: Date.now(), terminadaPor: ME.nombre, porConsolidar: !['rec', 'ped'].includes(tipo) && (res.B || 0) > 0, res, ult: Date.now(), ultPor: ME.nombre });
  guardar();
}
export async function regresarActiva(id) { await base(); Object.assign(DB.listas[id], { estado: 'activa', porConsolidar: false, cerradaPorJefe: false }); bitD(id, 'Regresó al colaborador para corregir'); guardar(); }
export async function ubicarBodegas(fuentes) {
  await base(); let piezas = 0, listas = 0, t = Date.now();
  for (const f of fuentes) { const l = DB.listas[f.id]; if (!l) continue; let b = 0;
    for (const x of Object.values(l.marcas || {})) { const m = x.m || {}, q = +m.B || 0; if (q > 0) { b += q; x.m = { U: (+m.U || 0) + q, B: 0, N: +m.N || 0 }; x.t = t; x.pn = ME.nombre; x.h = [...(x.h || []), { m: x.m, pn: ME.nombre, t, a: 'Bodega marcada como ubicada' }]; } }
    l.res = { ...(l.res || {}), U: (+(l.res || {}).U || 0) + b, B: 0 }; Object.assign(l, { porConsolidar: false, bodegasUbicadas: true, ubicadasEl: t, ubicadasPor: ME.nombre }); piezas += b; listas++; }
  guardar(); return { piezas, listas };
}
export async function consolidarBodegas(fuentes, persona, avance) {
  await base();
  if (avance) avance('Leyendo listas…', 0.3); await espera(300);
  const F = fuentes.map(l => { const x = DB.listas[l.id], M = {}, EV = {}; for (const [k, v] of Object.entries(x.marcas)) { M[k] = v.m; if (v.ev) EV[k] = v.ev; } return { meta: { id: l.id, ...meta(x) }, D: x.D, M, im: x.im || {}, EV }; });
  const dia = diaClave(), n = Object.values(DB.listas).filter(l => l.tipo === 'bodegas' && l.dia === dia).length + 1;
  const nombre = nombreBodegas(n), r = consolidar(F, nombre);
  if (!r.ids) throw new Error('Las listas finalizadas no tienen piezas en Bodega.');
  const origenes = [...new Map(fuentes.map(l => [l.asignado, { uid: l.asignado, nombre: l.asignadoNombre || '' }])).values()];
  const apoyo = !origenes.some(o => o.uid === persona.uid);
  const id = await crearLista(r.D, persona, (k, t) => avance && avance('Creando ' + nombre + '…', 0.5 + 0.45 * k / t), { tipo: 'bodegas', dia, fuentes: fuentes.map(l => l.id), origenes, apoyo });
  fuentes.forEach(l => Object.assign(DB.listas[l.id], { porConsolidar: false, consolidada: id, consolidadaNombre: nombre, consolidadaEl: Date.now() }));
  guardar();
  if (avance) avance('Listo', 1);
  return { id, nombre, piezas: r.piezas, ids: r.ids, apoyo, origenes };
}

// ---- Reportes y búsqueda (encargado) ----
export async function misListasTodas() { await base(); await espera(); return Object.entries(DB.listas).filter(([, l]) => l.asignado === ME.uid).map(([id, l]) => ({ id, ...meta(l) })); }
export async function todasListas() { await base(); await espera(); return Object.entries(DB.listas).map(([id, l]) => ({ id, ...meta(l) })); }
export async function indexar(id) { await base(); const l = DB.listas[id]; l.idx = l.D.r.map(r => String(r[0] ?? '').trim()); guardar(); return l.idx; }
export async function buscarID(q) {
  await base(); await espera(300); q = String(q).trim(); if (!q) return [];
  const out = [];
  for (const [id, l] of Object.entries(DB.listas)) {
    const filas = []; l.D.r.forEach((r, i) => { if (String(r[0]).trim() === q) { const x = l.marcas[i] || {}; filas.push({ i, m: x.m || {}, pn: x.pn || '', t: x.t || 0 }); } });
    if (filas.length) out.push({ l: { id, ...meta(l) }, filas });
  }
  return out;
}

// Avisos con la app cerrada: en modo de prueba no hay servicio.
export const pushListo = () => false;
export async function activarPush() { return null; }
export async function avisarPush() { return null; }
export function avisoRopaFin() {}
export function actividad() {}
export function finPush() {}

// ---- Chat (modo de prueba: en este navegador) ----
const chats = () => { if (!DB.chats) DB.chats = {}; return DB.chats; };
export function watchDirectorio(cb) {
  return watch(() => [...Object.entries(DB.jefes).map(([uid, x]) => ({ uid, nombre: x.nombre, puesto: x.puesto || '', foto: x.foto || '', info: x.info || '', infoT: x.infoT || 0, jefe: true, activo: true })),
    ...Object.entries(DB.usuarios).map(([uid, x]) => ({ uid, nombre: x.nombre, puesto: x.puesto || '', foto: x.foto || '', info: x.info || '', infoT: x.infoT || 0, jefe: false, activo: x.activo }))], cb);
}
export async function sincronizarDirectorio() {}
const sinMsgs = c => { const { msgs, ...r } = c; return r; };
export function watchChats(cb) { return watch(() => Object.entries(chats()).filter(([, c]) => c.miembros.includes(ME.uid)).map(([id, c]) => ({ id, ...sinMsgs(c) })), cb); }
export async function abrirDM(otro) {
  await base(); const cid = [ME.uid, otro].sort().join('_');
  if (!chats()[cid]) { chats()[cid] = { tipo: 'dm', miembros: [ME.uid, otro].sort(), creado: Date.now(), ult: null, leido: {}, silencio: {}, msgs: {} }; guardar(); }
  return cid;
}
export async function crearGrupo(nombre, miembros) {
  await base(); await espera(); const cid = 'g' + uid();
  chats()[cid] = { tipo: 'grupo', nombre: nombre.trim(), miembros: [...new Set([ME.uid, ...miembros])], admin: ME.uid, creado: Date.now(), ult: { texto: 'Grupo creado', de: ME.uid, deNombre: ME.nombre, t: Date.now() }, leido: {}, silencio: {}, msgs: {} };
  guardar(); return cid;
}
export async function editarGrupo(cid, x) { await base(); const c = chats()[cid];
  if (x.nombre != null) c.nombre = x.nombre.trim(); if (x.miembros) c.miembros = [...new Set([ME.uid, ...x.miembros])];
  for (const k of ['foto', 'desc', 'admins', 'soloAdmins']) if (x[k] !== undefined) c[k] = x[k]; guardar(); }
export async function msgsChat(cid) { await base(); const c = chats()[cid]; return c ? Object.entries(c.msgs || {}).map(([id, m]) => ({ id, ...m })).sort((a, b) => a.t - b.t) : []; }
export async function borrarChat(cid) { await base(); delete chats()[cid]; guardar(); }
export function watchMsgs(cid, cb) { return watch(() => { const c = chats()[cid]; return c ? Object.entries(c.msgs || {}).map(([id, m]) => ({ id, ...m })).sort((a, b) => a.t - b.t) : []; }, cb); }
export async function enviarMsg(cid, m) {
  await base(); const c = chats()[cid]; const id = m.id ? String(m.id) : 'm' + uid(), t = Date.now();
  c.msgs = c.msgs || {}; c.msgs[id] = { de: ME.uid, deNombre: ME.nombre, t, ...(m.texto ? { texto: m.texto } : {}), ...(m.foto ? { foto: m.foto } : {}), ...(m.lista ? { lista: m.lista } : {}), ...(m.video ? { video: m.video } : {}), ...(m.archivo ? { archivo: m.archivo } : {}), ...(m.resp ? { resp: m.resp } : {}), ...(m.audio ? { audio: m.audio } : {}), ...(m.encuesta ? { encuesta: m.encuesta } : {}), ...(m.ubic ? { ubic: m.ubic } : {}), ...(m.contacto ? { contacto: m.contacto } : {}), ...(m.llamada ? { llamada: m.llamada } : {}), ...(m.fwd ? { fwd: true } : {}), ...(m.menc ? { menc: m.menc } : {}), ...(m.unaVez ? { unaVez: true } : {}), ...(m.evento ? { evento: m.evento } : {}), ...(m.sticker ? { sticker: m.sticker } : {}), ...(m.previa ? { previa: m.previa } : {}), ...(m.prog ? { prog: true } : {}), ...(c.temp ? { exp: t + c.temp * 1000 } : {}) };
  if (m.evento) c.eventos = [...(c.eventos || []).filter(e => e.cuando > Date.now()), { mid: id, titulo: m.evento.titulo, cuando: +m.evento.cuando }].sort((a, b) => a.cuando - b.cuando).slice(0, 8);
  c.ult = { ti: m.evento ? 'calendario' : m.sticker ? 'sticker' : m.llamada ? (m.llamada.tipo === 'video' ? 'video' : 'llamada') : m.audio ? 'audio' : m.encuesta ? 'encuesta' : m.ubic ? 'ubicacion' : m.contacto ? 'contacto' : m.foto ? 'foto' : m.video ? 'video' : m.archivo ? 'archivo' : m.lista ? 'lista' : '', texto: m.evento ? m.evento.titulo : m.sticker ? 'Sticker' : m.unaVez ? 'Foto (una vista)' : m.llamada ? (m.llamada.estado === 'ok' ? 'Llamada' : 'Llamada perdida') : m.audio ? 'Nota de voz' : m.encuesta ? 'Encuesta: ' + m.encuesta.p : m.ubic ? 'Ubicación' : m.contacto ? m.contacto.nombre : m.foto ? 'Foto' : m.video ? 'Video' : m.archivo ? m.archivo.nombre : m.lista ? 'Lista ' + m.lista.titulo : m.texto, de: ME.uid, deNombre: ME.nombre, t }; c.leido = c.leido || {}; c.leido[ME.uid] = t; c.n = (c.n || 0) + 1; c.ln = c.ln || {}; c.ln[ME.uid] = c.n;
  guardar(); return id;
}
export async function leerChat(cid) { await base(); const c = chats()[cid]; if (!c) return; c.leido = c.leido || {}; c.leido[ME.uid] = Date.now(); if (c.nl) delete c.nl[ME.uid]; c.ln = c.ln || {}; c.ln[ME.uid] = c.n || 0; guardar(); }
export async function ajusteChat(cid, campo, v) { await base(); const c = chats()[cid]; c[campo] = c[campo] || {}; if (v === undefined) delete c[campo][ME.uid]; else c[campo][ME.uid] = v; guardar(); }
export async function listaChat(cid, campo, mid, si) { await base(); const c = chats()[cid]; c[campo] = c[campo] || {}; const L = new Set(c[campo][ME.uid] || []); if (si) L.add(mid); else L.delete(mid); c[campo][ME.uid] = [...L]; guardar(); }
export async function fijarMsg(cid, m) { await base(); chats()[cid].fijado = m || null; guardar(); }
export async function fijarMsgs(cid, L) { await base(); const c = chats()[cid]; c.fijados = (L || []).slice(0, 3); c.fijado = null; guardar(); }
export async function tempChat(cid, seg) { await base(); chats()[cid].temp = +seg || 0; guardar(); }
export async function asistir(cid, mid, v) { await base(); const m = chats()[cid].msgs[mid]; m.asisten = m.asisten || {}; if (v) m.asisten[ME.uid] = v; else delete m.asisten[ME.uid]; guardar(); }
export async function marcarVisto(cid, mid) { await base(); const m = chats()[cid].msgs[mid]; m.vistos = m.vistos || {}; m.vistos[ME.uid] = true; guardar(); }
const PGK = 'tc:demo:prog', pgG = () => { try { return JSON.parse(localStorage.getItem(PGK) || '[]'); } catch (e) { return []; } };
const pgSubs = new Set(), pgS = v => { localStorage.setItem(PGK, JSON.stringify(v)); pgSubs.forEach(f => f()); };
export function watchProgramados(cb) { const f = () => cb(pgG().filter(p => ME && p.de === ME.uid)); pgSubs.add(f); setTimeout(f, 30); return () => pgSubs.delete(f); }
export async function programar(cid, x) { const id = 'pg' + uid(); pgS([...pgG(), { id, de: ME.uid, deNombre: ME.nombre, cid, texto: x.texto, cuando: +x.cuando, ...(x.resp ? { resp: x.resp } : {}) }]); return id; }
export async function cambiarProgramado(id, x) { pgS(pgG().map(p => p.id === id ? { ...p, ...x } : p)); }
export async function borrarProgramado(id) { pgS(pgG().filter(p => p.id !== id)); }
export async function mandarProgramados(L) { for (const p of L || []) { if (p.cuando > Date.now() || !pgG().some(q => q.id === p.id)) continue; await borrarProgramado(p.id); await enviarMsg(p.cid, { texto: p.texto, ...(p.resp ? { resp: p.resp } : {}), prog: true }); } }
export async function editarMsg(cid, mid, texto) { await base(); Object.assign(chats()[cid].msgs[mid], { texto, editado: Date.now() }); guardar(); }
export async function borrarParaTodos(cid, mid, ultimo) { await base(); const c = chats()[cid], m = c.msgs[mid]; ['texto', 'foto', 'video', 'archivo', 'lista', 'resp', 'audio', 'sticker', 'encuesta', 'ubic', 'contacto', 'evento'].forEach(k => delete m[k]); m.borrado = true; if (ultimo && c.ult) c.ult.texto = 'Se eliminó un mensaje'; guardar(); }
export async function leerMsgs(cid, ids) { await base(); const c = chats()[cid]; return ids.map(id => c.msgs[id] && { id, ...c.msgs[id] }).filter(Boolean); }
export async function silenciarChat(cid, on) { await base(); const c = chats()[cid]; c.silencio = c.silencio || {}; c.silencio[ME.uid] = on === true || typeof on === 'number' ? on : false; guardar(); }
export async function borrarMsg(cid, mid) { await base(); delete chats()[cid].msgs[mid]; guardar(); }
export const urlFoto = id => id;   // en prueba la foto va dentro del mensaje (data URL)
export async function subirFoto(blob) {
  const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  return { id: url, bytes: blob.size };
}
export function latido() {}
export async function entregado(cid) { await base(); const c = chats()[cid]; if (!c) return; c.ent = c.ent || {}; c.ent[ME.uid] = Date.now(); guardar(); }
export async function privacidad(x) { await base(); try { const k = 'tc:demo:priv:' + ME.uid; localStorage.setItem(k, JSON.stringify(x)); } catch (e) {} }
export async function espacioFotos() { return { bytes: 0, n: 0 }; }
// ---- Lo guardado sin señal (en el modo de prueba todo es local) ----
export async function reportarDefecto(lid, i, blob, info) {
  const r = await subirFoto(blob);
  await extraConAviso(lid, i, 'def', { id: r.id, t: Date.now(), pn: info.pn || '', nota: info.nota || '' }, { tipo: 'def', lid, i, foto: r.id, titulo: info.titulo, cuerpo: info.cuerpo });
  return { ok: true };
}
export async function procesarPendientes() {}
export async function pendientesLocales() { return 0; }
export async function precargar() {}
export async function quitarFotos() {}
export async function listasDe(uid) { return (await todasListas()).filter(l => l.asignado === uid); }
export function escribiendo() {}
export async function reaccionar(cid, mid, emoji) { await base(); const m = chats()[cid].msgs[mid]; m.reac = m.reac || {}; if (emoji) m.reac[ME.uid] = emoji; else delete m.reac[ME.uid]; guardar(); }
export async function votar(cid, mid, op) { await base(); const m = chats()[cid].msgs[mid]; m.votos = m.votos || {}; if (op && op.length) m.votos[ME.uid] = op; else delete m.votos[ME.uid]; guardar(); }
export async function salirGrupo(cid) { await base(); const c = chats()[cid]; c.miembros = c.miembros.filter(u => u !== ME.uid); guardar(); }
export async function mandarArchivo(cid, blob, x) {
  const r = await subirFoto(blob), m = { texto: x.unaVez ? '' : x.texto || '' }; if (x.resp) m.resp = x.resp; if (x.unaVez) m.unaVez = true;
  if (x.tipo === 'foto') m.foto = { id: r.id, w: x.w || 0, h: x.h || 0, bytes: blob.size };
  else if (x.tipo === 'video') m.video = { id: r.id, bytes: blob.size, ct: x.ct || '' };
  else if (x.tipo === 'audio') m.audio = { id: r.id, bytes: blob.size, dur: x.dur || 0, ...(x.onda ? { onda: x.onda } : {}) };
  else m.archivo = { id: r.id, nombre: x.nombre || 'archivo', bytes: blob.size, ct: x.ct || '' };
  await enviarMsg(cid, m); return { ok: true };
}
export async function pendientesChat() { return []; }

// ---- Llamadas en modo de prueba: dos pestañas del mismo navegador se pasan los datos por localStorage ----
const LLK = 'tc:demo:llamadas', llG = () => { try { return JSON.parse(localStorage.getItem(LLK) || '{}'); } catch (e) { return {}; } };
const llS = v => { localStorage.setItem(LLK, JSON.stringify(v)); llSubs.forEach(f => f()); };
const llSubs = new Set(); addEventListener('storage', e => { if (e.key === LLK) llSubs.forEach(f => f()); });
const llW = (calc, cb) => { let u = ''; const f = () => { const v = calc(), c = JSON.stringify(v); if (c !== u) { u = c; cb(v); } }; llSubs.add(f); setTimeout(f, 50); return () => llSubs.delete(f); };
export const nuevaLlamadaId = () => 'll' + uid();
export async function ponerLlamada(id, x) { const L = llG(); L[id] = { ...x, t: Date.now(), ice: [] }; llS(L); }
export async function cambiarLlamada(id, x) { const L = llG(); if (!L[id]) return; for (const [k, v] of Object.entries(x)) L[id][k] = v === true && (k === 'inicio' || k === 'fin') ? Date.now() : v; llS(L); }
export function watchLlamada(id, cb) { return llW(() => { const d = llG()[id]; if (!d) return null; const { ice, pares, icg, ...r } = d; return { id, ...r }; }, cb); }
export async function ponerIce(id, c) { const L = llG(); if (!L[id]) return; L[id].ice.push({ id: 'i' + uid(), de: ME.uid, c }); llS(L); }
export function watchIce(id, cb) { return llW(() => (llG()[id] || {}).ice || [], cb); }
export function watchEntrantes(cb) { return llW(() => ME ? Object.entries(llG()).filter(([, d]) => (d.sonando || []).includes(ME.uid)).map(([id, d]) => { const { ice, pares, icg, ...r } = d; return { id, ...r }; }) : [], cb); }
export function avisarLlamada() {}
export async function unirmeLlamada(id) { const L = llG(); const x = L[id]; if (!x) return; x.en = [...new Set([...(x.en || []), ME.uid])]; x.sonando = (x.sonando || []).filter(u => u !== ME.uid); llS(L); }
export async function salirLlamada(id, ultimo) { const L = llG(); const x = L[id]; if (!x) return; x.en = (x.en || []).filter(u => u !== ME.uid); x.sonando = (x.sonando || []).filter(u => u !== ME.uid); if (ultimo) { x.estado = 'terminada'; x.sonando = []; } llS(L); }
export async function leerLlamada(id) { const x = llG()[id]; if (!x) return null; const { ice, ...r } = x; return { id, ...r }; }
export async function ponerPar(id, para, x) { const L = llG(); if (!L[id]) return; L[id].pares = L[id].pares || {}; L[id].pares[ME.uid + '_' + para] = { de: ME.uid, para, ...x }; llS(L); }
export async function responderPar(id, de, answer) { const L = llG(); const p = L[id] && L[id].pares && L[id].pares[de + '_' + ME.uid]; if (!p) return; p.answer = answer; llS(L); }
export function watchPares(id, cb) { return llW(() => Object.entries((llG()[id] || {}).pares || {}).filter(([, p]) => p.para === ME.uid || p.de === ME.uid).map(([k, p]) => ({ k, ...p })), cb); }
export async function ponerIceG(id, para, c) { const L = llG(); if (!L[id]) return; (L[id].icg = L[id].icg || []).push({ id: 'g' + uid(), de: ME.uid, para, c }); llS(L); }
export function watchIceG(id, cb) { return llW(() => ((llG()[id] || {}).icg || []).filter(x => x.para === ME.uid), cb); }
export function finLlamadaAviso() {}
export async function activarNativo() { return null; }
export function quitarAvisosNativos() {}
export function guardarSesionNativa() {}
export function cerrarSesionNativa() {}
export async function borrarLlamada(id) { const L = llG(); delete L[id]; llS(L); }
export async function servidoresLlamada() { return [{ urls: ['stun:stun.l.google.com:19302'] }]; }

// ---- Devolución de ropa (modo de prueba) ----
const ropas = () => (DB.ropa = DB.ropa || {});
export function watchRopa(cb) { return watch(() => Object.entries(ropas()).map(([id, r]) => { const { esc, ...m } = r; return { id, ...m }; }).filter(r => ME.jefe || r.de === ME.uid).sort((a, b) => b.creada - a.creada), cb); }
export async function ropaDesde(desde) { return Object.entries(ropas()).map(([id, r]) => { const { esc, ...m } = r; return { id, ...m }; }).filter(r => (r.creada || 0) >= (desde || 0)).sort((a, b) => b.creada - a.creada); }
export function watchRopaEsc(sid, cb) { return watch(() => { const r = ropas()[sid]; return r ? Object.entries(r.esc || {}).map(([eid, x]) => ({ ...x, eid })).sort((a, b) => a.t - b.t || (a.eid < b.eid ? -1 : 1)) : []; }, cb); }
export async function ropaNueva() { await base(); const id = 'r' + uid(), t = Date.now(); ropas()[id] = { de: ME.uid, deNombre: ME.nombre, creada: t, act: t, estado: 'activa', tanda: 1, n: 0, ok: 0, esc: {} }; guardar(); return id; }
let rsec = 0;
export function ropaEscanear(sid, x) { const r = ropas()[sid]; const id = 'e' + (Date.now() * 100 + (rsec++ % 100)).toString(36); r.esc[id] = { c: x.c, id: x.id, ta: x.ta, tanda: x.tanda, l: JSON.stringify(x.l || []), d: x.d || '', t: Date.now(), por: ME.uid }; r.n++; r.act = Date.now(); guardar(); return id; }
export async function ropaDeshacer(sid, eid, ok) { const r = ropas()[sid]; if (r.esc[eid]) { delete r.esc[eid]; r.n--; if (ok) r.ok--; } guardar(); }
export function ropaTiempo(sid, ms, dia = 0) { const r = ropas()[sid]; if (r) r.tact = (r.tact || 0) + Math.round(ms); if (dia > 0 && !ME.jefe) sumaProd(0, Math.round(dia), 'ropa'); guardar(); }
export async function ropaTanda(sid, n) { ropas()[sid].tanda = n; guardar(); }
export async function ropaAcomodar(sid, eids, si) { const r = ropas()[sid]; if (!ME.jefe) sumaProd(si ? eids.length : -eids.length, 0, 'ropa'); eids.forEach(e => { if (!r.esc[e]) return; r.esc[e].h = [...(r.esc[e].h || []), { a: si ? 'Ubicado' : 'Deshizo', pn: ME.nombre, t: Date.now() }]; if (si) { r.esc[e].ok = Date.now(); r.esc[e].okPor = ME.uid; } else { delete r.esc[e].ok; delete r.esc[e].okPor; } }); r.ok += si ? eids.length : -eids.length; guardar(); }
export async function ropaTxt(sid, f) { const r = ropas()[sid]; if (!r) return; r.txt = { t: Date.now(), f }; delete r.txtPide; guardar(); }
export async function ropaPideTxt(sid, f) { const r = ropas()[sid]; if (!r) return; r.txtPide = { t: Date.now(), f }; guardar(); }
export async function ropaCancelar(sid) { const r = ropas()[sid]; if (!r) return; r.estado = 'terminada'; r.cancelada = true; r.fin = Date.now(); guardar(); }
export async function ropaTerminar(sid, si = true) { const r = ropas()[sid]; r.estado = si ? 'terminada' : 'activa'; if (si) r.fin = Date.now(); else { delete r.fin; delete r.cancelada; } guardar(); }
export async function ropaReasignar(sid, u) { const r = ropas()[sid]; if (!r) return; r.de = u.uid; r.deNombre = u.nombre; r.act = Date.now(); guardar(); }
// Índice de ubicaciones de ropa de prueba: sale de las listas de ejemplo
export async function indiceRopaDemo() {
  await base(); const M = {};
  for (const l of Object.values(DB.listas)) { const D = l.D; if (!D || !D.r) continue; const ci = D.c || [];
    const k = n => ci.findIndex(c => String(c).toUpperCase() === n);
    D.r.forEach((r, i) => { const id = String(r[0] ?? '').trim(); if (!/^\d{5,}$/.test(id) || M[id]) return; const L = (D.l && D.l[i]) || [];
      M[id] = [L, [r[k('MARCA PRICE')] || r[k('MARCA')], r[k('MODELO')], r[k('COLOR')]].filter(Boolean).join(' · ')]; }); }
  return { f: new Date().toLocaleDateString('es-MX'), M };
}

export async function previa(url) { await espera(300); let h = ''; try { h = new URL(url).hostname; } catch (e) {} return { t: 'Página de ejemplo · ' + h, d: 'Así se ve la vista previa de un enlace en el chat.', site: h }; }
export async function transcribir(id) { await espera(700); return { texto: 'Texto de prueba de la nota de voz: ya acomodé las piezas del pasillo 17.' }; }
export async function ropaEscDe(sid) { const r = ropas()[sid]; return r ? Object.entries(r.esc || {}).map(([eid, x]) => ({ ...x, eid })).sort((a, b) => a.t - b.t) : []; }
export async function ropaBorrarSesion(sid) { delete ropas()[sid]; guardar(); }
export async function ropaBorrar(sid) { const r = ropas()[sid]; if (r && !Object.keys(r.esc || {}).length) { delete ropas()[sid]; guardar(); } }
export async function ropaDescartar(sid) { delete ropas()[sid]; guardar(); }
const CODD = () => (DB.codigos = DB.codigos || {});
export async function codigo(c) { await base(); return CODD()[c] || null; }
export async function guardarCodigo(c, x) { await base(); CODD()[c] = { id: x.id, ta: x.ta }; guardar(); }

// ---- Salud de la app, productividad, metas y bitácora (modo de prueba) ----
const diaHoy = () => { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
const col = k => (DB[k] = DB[k] || {});
function sumaProd(pz, act, tipo, q = ME) { const k = q.uid + '_' + diaHoy(), x = col('prod')[k] || { uid: q.uid, n: q.nombre, d: diaHoy(), pz: 0, act: 0 }; x.pz += pz; x.act += act; x[tipo] = (x[tipo] || 0) + pz; x.t = Date.now(); col('prod')[k] = x; }
export async function registrarError(x) { await base(); if (!ME) return; col('errores')['e' + uid()] = { ...x, uid: ME.uid, n: ME.nombre, t: Date.now() }; guardar(); }
export function watchErrores(cb) { return watch(() => Object.entries(col('errores')).map(([id, e]) => ({ id, ...e })).sort((a, b) => b.t - a.t).slice(0, 100), cb); }
export async function borrarErrores(ids) { ids.forEach(i => delete col('errores')[i]); guardar(); }
export async function dispositivo(x) { await base(); if (!ME) return; const o = col('disp')[ME.uid] || {}; col('disp')[ME.uid] = { ...o, ...x, eq: { ...(o.eq || {}), ...(x.eq || {}) }, uid: ME.uid, n: ME.nombre, t: Date.now() }; guardar(); }
export function watchDispositivos(cb) { return watch(() => Object.entries(col('disp')).map(([id, x]) => ({ id, ...x })), cb); }
export function watchProd(dia, cb) { return watch(() => Object.entries(col('prod')).map(([id, x]) => ({ id, ...x })).filter(x => x.d === dia && (ME.jefe || x.uid === ME.uid)), cb); }
export function watchMetas(cb) { return watch(() => DB.metas || {}, cb); }
export async function guardarMetas(x) { await base(); DB.metas = x; guardar(); }
export async function prodRango(desde) { await base(); return Object.entries(col('prod')).map(([id, x]) => ({ id, ...x })).filter(x => String(x.d) >= desde); }
export async function calcularDia({ L, ropaIds, nombres, ini, fin }) { await base(); await espera();
  return sumaDia({ listas: L.map(l => ({ tipo: l.tipo, H: Object.values((DB.listas[l.id] || {}).marcas || {}).map(x => x.h || []) })), ropa: ropaIds.flatMap(s => Object.values((ropas()[s] || {}).esc || {})), nombres, ini, fin }); }
export async function guardarDia(dia, filas) { await base(); const no = []; filas.forEach(f => { const k = f.uid + '_' + dia, x = col('prod')[k] || {}; if (Object.keys(f.antes).some(c => (+x[c] || 0) !== f.antes[c])) { no.push(f.uid); return; } col('prod')[k] = { ...x, ...f.queda, uid: f.uid, n: f.n, d: dia, t: Date.now(), rec: [...(x.rec || []), { t: Date.now(), por: ME.uid, pn: ME.nombre, antes: f.antes }] }; }); guardar(); return no; }
export async function metasHistorial() { await base(); return { metas: DB.metas || {} }; }
export async function bitacora(lid) { await base(); const l = DB.listas[lid], L = [...(l.bit || [])];
  Object.entries(l.marcas || {}).forEach(([i, x]) => (x.h || []).forEach(h => L.push({ ...h, i: +i })));
  return L.sort((a, b) => b.t - a.t); }
function bitD(id, a) { const l = DB.listas[id]; l.bit = [...(l.bit || []), { a, pn: ME.nombre, t: Date.now() }]; }
export async function guardarInfo(info) { await base(); const x = DB.jefes[ME.uid] || DB.usuarios[ME.uid]; x.info = String(info || '').slice(0, 140); x.infoT = Date.now(); ME.info = x.info; guardar(); }
