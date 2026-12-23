// Conexión real: Firebase Authentication (usuario y contraseña) + Cloud Firestore (datos en vivo, funciona sin señal).
import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword,
  updatePassword, initializeAuth, inMemoryPersistence, EmailAuthProvider, reauthenticateWithCredential,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, getDocs, getDocFromServer, getDocsFromServer, getDocsFromCache, getDocFromCache,
  setDoc, updateDoc, deleteDoc, collection, query, where, onSnapshot, serverTimestamp, writeBatch, waitForPendingWrites,
  addDoc, orderBy, limit, deleteField, arrayUnion, arrayRemove, increment, documentId, Timestamp, disableNetwork, enableNetwork, runTransaction } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { FIREBASE, DOMINIO } from './config.js';
import { PUSH } from './avisos.js';
import { cantidades, resumenDe, tiempoDe, partir, gruposFotos, resumen, errTxt, marcaCompleta, sumaDia, consolidar, nombreBodegas, diaClave, gzB64, unGzB64, cacheGet, cachePut, eqDeTxt, mezclaEq, conEspera } from './comun.js';
// Sin señal, Firestore guarda los cambios en el celular y los sube solo al volver. "rapido" no se queda esperando al servidor:
// si contesta en 1.5 s se ven sus errores; si no (sin señal), el cambio ya quedó guardado y se sube después.
const rapido = p => Promise.race([p, new Promise(r => setTimeout(r, 1500))]);
const leer = srv => (srv ? getDocsFromServer : getDocs);   // srv: solo del servidor; sin señal falla en vez de dar la copia del aparato, que puede venir incompleta
const sinSenal = () => typeof navigator !== 'undefined' && navigator.onLine === false;

export const demo = false;
const app = initializeApp(FIREBASE);
const auth = getAuth(app);
// En celular se fuerza la conexión por "sondeo largo" (más lenta pero la bloquean menos las redes de datos móviles); en compu se deja que Firestore elija sola.
const ESCEL = typeof navigator !== 'undefined' && (!!window.tcNativa || /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent || ''));
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }), ...(ESCEL ? { experimentalForceLongPolling: true } : { experimentalAutoDetectLongPolling: true }) });
// Con datos móviles la conexión se muere sin avisar cuando la app queda en segundo plano, y Firestore tardaba hasta
// un minuto en darse cuenta (los mensajes "no llegaban"). Al volver a la app o recuperar señal se reconecta de inmediato.
let ocultoDesde = 0, reconectando = false;
// Cortar la conexión reinicia lo que se está subiendo: solo se corta si pasó un rato sin avance, y cada vez se espera más
// (15 s, 30 s, 60 s, 120 s). Antes se cortaba cada 10 s y con señal lenta la subida no terminaba.
const CORTE0 = 15000, corte = { ult: Date.now(), espera: CORTE0 };
const huboAvance = () => { corte.ult = Date.now(); };
async function reconectar() {
  if (reconectando) return; reconectando = true; corte.ult = Date.now();
  try { await disableNetwork(db); await enableNetwork(db); } catch (e) {} finally { reconectando = false; }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { ocultoDesde = Date.now(); return; }
    if (ocultoDesde && Date.now() - ocultoDesde > 15000) reconectar(); ocultoDesde = 0;
  });
  addEventListener('online', () => reconectar());
  // Vigilante de cambios sin subir: con datos móviles el aparato a veces sigue diciendo "en línea" aunque la conexión esté muerta
  // (el evento "online" nunca llega) y las marcas hechas sin señal se quedaban guardadas en el celular sin subirse. Si hay cambios
  // pendientes y el servidor no los recibe en 4 s, se avisa en pantalla; si además lleva un rato sin avance (corte.espera), se reconecta.
  // Se revisa cada 6 s mientras haya pendientes, y cada vez que cambia la red o se regresa a la app, hasta que todo suba.
  let vigilando = false;
  const est = window.__vigEst = { n: 0, ok: 0, rec: 0, esp: false };
  const avisa = () => { try { dispatchEvent(new Event('tc:vig')); } catch (e) {} };
  const vigilar = async () => {
    if (vigilando || document.hidden || sinSenal() || /[?&]espera=1/.test(location.search)) return; vigilando = true;
    try {
      est.n++; est.esp = true; avisa();
      const ok = await Promise.race([waitForPendingWrites(db).then(() => true), new Promise(r => setTimeout(() => r(false), 4000))]);
      if (ok) { est.ok = Date.now(); est.pend = false; corte.espera = CORTE0; }
      else {
        if (!est.pend && corte.ult) huboAvance(); est.pend = true;   // ult = 0: cambió el tipo de red, se reconecta ya
        if (Date.now() - corte.ult >= corte.espera) { est.rec = Date.now(); est.nrec = (est.nrec || 0) + 1; corte.espera = Math.min(120000, corte.espera * 2); await reconectar(); }
        setTimeout(vigilar, 6000);
      }
    }
    catch (e) {} finally { vigilando = false; est.esp = false; avisa(); }
  };
  setInterval(vigilar, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { setTimeout(vigilar, 1500); setTimeout(renovarPase, 2000); } });
  addEventListener('online', () => setTimeout(vigilar, 3000));
  addEventListener('focus', () => setTimeout(vigilar, 1500));
  addEventListener('pageshow', () => setTimeout(vigilar, 1500));
  if (navigator.connection && navigator.connection.addEventListener) {
    // "change" también llega cuando solo varía la velocidad: la conexión se da por muerta solo si cambió el tipo de red (WiFi / datos).
    let red = navigator.connection.type;
    navigator.connection.addEventListener('change', () => { const t = navigator.connection.type; if (t !== red) { red = t; corte.ult = 0; corte.espera = CORTE0; } setTimeout(vigilar, 2000); });
  }
  window.__vigilar = vigilar;
}
const correo = u => String(u).trim().toLowerCase() + '@' + DOMINIO;
const lista = id => doc(db, 'listas', id);
const sub = (id, n) => collection(db, 'listas', id, n);
const docsDe = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
const falla = e => { throw new Error(errTxt(e)); };

// Abre la base guardada en el teléfono sin pedir nada al servidor (la lista preparada la deja lista antes de usarse)
export const calentar = () => getDocFromCache(doc(db, 'jefes', 'x')).catch(() => {});

let ME = null;
export const yo = () => ME;

// Sesión: avisa con el perfil {uid, usuario, nombre, jefe, activo} o null.
export function onAuth(cb) {
  return onAuthStateChanged(auth, async u => {
    if (!u) { ME = null; PA = null; localStorage.removeItem(PASE); cb(null); return; }
    setTimeout(renovarPase, 0);
    const usuario = (u.email || '').split('@')[0];
    const k = 'tc:perfil:' + u.uid;
    let p = null;
    try { p = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
    // Rápido: si el perfil ya está guardado en el teléfono, se usa de inmediato y se revisa en segundo plano.
    if (p) { ME = { uid: u.uid, usuario, ...p }; cb(ME); }
    let q = null;
    try {
      const j = await getDoc(doc(db, 'jefes', u.uid)).catch(e => { if (e && e.code === 'permission-denied') return { exists: () => false }; throw e; });
      // El jefe principal no tiene ficha de colaborador; los demás administradores sí, y ahí dice si siguen activos.
      const baja = j.exists() && j.data().delegado ? await getDoc(doc(db, 'usuarios', u.uid)).then(s => s.exists() && s.data().activo === false) : false;
      if (j.exists() && !baja) q = { jefe: true, delegado: !!j.data().delegado, nomina: j.data().nomina || '', nombres: j.data().nombres || '', apellidos: j.data().apellidos || '', nombre: j.data().nombre || usuario, puesto: j.data().puesto || '', activo: true, color: j.data().color || '', foto: j.data().foto || '', apodo: j.data().apodo || '' };
      else {
        const s = await getDoc(doc(db, 'usuarios', u.uid));
        q = s.exists() ? { jefe: false, nomina: s.data().nomina || '', nombre: s.data().nombre || usuario, puesto: s.data().puesto || '', activo: s.data().activo !== false, color: s.data().color || '', foto: s.data().foto || '', apodo: s.data().apodo || '' } : { jefe: false, nombre: usuario, activo: false };
      }
      try { localStorage.setItem(k, JSON.stringify(q)); } catch (e) {}
    } catch (e) { if (!p) q = { jefe: false, nombre: usuario, activo: true }; }
    if (q && JSON.stringify(q) !== JSON.stringify(p)) { ME = { uid: u.uid, usuario, ...q }; cb(ME); }
  });
}
export async function login(usuario, clave) {
  try { await signInWithEmailAndPassword(auth, correo(usuario), clave); } catch (e) { falla(e); }
}
export const logout = () => signOut(auth);
// Mi perfil: color y foto ({color} y/o {foto}; foto '' la quita).
export async function guardarPerfil(cambios) {
  const x = {}; if ('color' in cambios) x.color = cambios.color || ''; if ('foto' in cambios) x.foto = cambios.foto || ''; if ('apodo' in cambios) x.apodo = String(cambios.apodo || '').trim().slice(0, 30);
  if (ME.jefe) for (const k of ['puesto', 'nombres', 'apellidos', 'nomina']) if (k in cambios) x[k] = String(cambios[k] || '').trim().slice(0, 60);
  if (ME.jefe && ('nombres' in x || 'apellidos' in x)) x.nombre = ((x.nombres ?? ME.nombres ?? '') + ' ' + (x.apellidos ?? ME.apellidos ?? '')).trim().slice(0, 120) || ME.nombre;
  try {
    await updateDoc(doc(db, ME.jefe ? 'jefes' : 'usuarios', ME.uid), x);
    // Un administrador también es colaborador: se mantienen iguales sus dos fichas.
    if (ME.delegado) { const y = { ...x }; delete y.color; await updateDoc(doc(db, 'usuarios', ME.uid), y).catch(() => {}); }
  } catch (e) { falla(e); }
  Object.assign(ME, x);
  try { const k = 'tc:perfil:' + ME.uid, p = JSON.parse(localStorage.getItem(k) || 'null'); if (p) localStorage.setItem(k, JSON.stringify({ ...p, ...x })); } catch (e) {}
  if ('foto' in x || 'puesto' in x || 'nombre' in x) setDoc(doc(db, 'directorio', ME.uid), ME.jefe ? { nombre: ME.nombre, puesto: ME.puesto || '', foto: ME.foto || '', jefe: true, activo: true } : { foto: ME.foto || '' }, { merge: true }).catch(() => {});
}
export async function fotoUsuario(uid, foto) {   // el encargado pone o quita la foto de un colaborador
  try { await updateDoc(doc(db, 'usuarios', uid), { foto: foto || '' }); } catch (e) { falla(e); }
}
export async function cambiarClave(actual, nueva) {
  try {
    const u = auth.currentUser;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, actual));
    await updatePassword(u, nueva);
  } catch (e) { falla(e); }
}

// ---- personas (solo encargado) ----
export function watchUsuarios(cb) {
  return onSnapshot(collection(db, 'usuarios'), s => cb(s.docs.map(d => ({ uid: d.id, ...d.data() }))), e => cb(null, errTxt(e)));
}
export async function crearUsuario({ nombre, nombres, apellidos, puesto, nomina, usuario, clave }) {
  // Se crea con una segunda conexión para no cerrar la sesión del encargado.
  const a2 = initializeApp(FIREBASE, 'alta-' + Date.now());
  try {
    const au = initializeAuth(a2, { persistence: inMemoryPersistence });
    const c = await createUserWithEmailAndPassword(au, correo(usuario), clave);
    await setDoc(doc(db, 'usuarios', c.user.uid), { nombre: nombre.trim(), nombres: (nombres || '').trim(), apellidos: (apellidos || '').trim(), puesto: (puesto || '').trim(), nomina: String(nomina || '').trim(), usuario: usuario.trim().toLowerCase(), activo: true, creado: serverTimestamp() });
    await signOut(au);
    return c.user.uid;
  } catch (e) { falla(e); } finally { deleteApp(a2).catch(() => {}); }
}
// El encargado le pone una contraseña nueva a un colaborador que la olvidó (lo hace el servicio de avisos con permiso de administrador).
export async function restablecerClave(uid, clave) {
  const r = await llamar('/clave', { uid, clave });
  if (!r) throw new Error('No hay conexión con el servicio.');
  if (r.error === 'falta configurar') throw new Error('Falta un último paso de configuración (la llave de Firebase en Cloudflare).');
  if (r.error) throw new Error('No se pudo cambiar la contraseña: ' + r.error);
}
// El encargado corrige nombre(s), apellidos y puesto de un colaborador (el usuario para entrar no cambia).
export async function editarUsuario(uid, { nombres, apellidos, puesto, nomina, corto }) {
  const x = { corto: String(corto || '').trim(), nombres: nombres.trim(), apellidos: apellidos.trim(), puesto: (puesto || '').trim(), nomina: String(nomina || '').trim(), nombre: (nombres.trim() + ' ' + apellidos.trim()).trim() };
  try { await updateDoc(doc(db, 'usuarios', uid), x); } catch (e) { falla(e); }
}
// Administradores: un colaborador con permisos de encargado (documento /jefes/<uid> marcado como delegado).
export function watchAdmins(cb) {
  return onSnapshot(collection(db, 'jefes'), s => cb(s.docs.filter(d => d.data().delegado).map(d => d.id)), () => cb([]));
}
export async function hacerAdmin(u, si) {
  try {
    if (si) await setDoc(doc(db, 'jefes', u.uid), { nombre: u.nombre || '', puesto: u.puesto || '', foto: u.foto || '', nomina: u.nomina || '', delegado: true, por: ME.uid, desde: serverTimestamp() });
    else await deleteDoc(doc(db, 'jefes', u.uid));
  } catch (e) { falla(e); }
}
export async function activarUsuario(uid, activo) {
  try { await updateDoc(doc(db, 'usuarios', uid), { activo }); } catch (e) { falla(e); }
}

// ---- listas ----
export function watchListas(cb) {   // encargado: todas las activas, en vivo
  return onSnapshot(query(collection(db, 'listas'), where('estado', '==', 'activa')), s => cb(docsDe(s)), e => cb(null, errTxt(e)));
}
export async function listasArchivadas(srv) {
  try { return docsDe(await leer(srv)(query(collection(db, 'listas'), where('estado', '==', 'archivada')))); } catch (e) { falla(e); }
}
export function watchMisListas(cb) {   // cada persona: solo las suyas
  return onSnapshot(query(collection(db, 'listas'), where('asignado', '==', ME.uid), where('estado', '==', 'activa')),
    s => cb(docsDe(s), { cache: s.metadata.fromCache }), e => cb(null, errTxt(e)));
}
export function watchLista(id, cb, err) {
  return onSnapshot(lista(id), s => cb(s.exists() ? { id, ...s.data() } : null), e => err && err(errTxt(e)));
}

// Guarda una lista nueva asignada a una persona. D = datos de la lista (los mismos del HTML de Devoluciones TC).
// ¿Ese envío ya existe? {id} = libre para crearla; {id, ya} = ya se mandó. Si la anterior se canceló, se puede mandar otra vez.
export async function listaEnviada(clave) {
  try { for (let k = 1; ; k++) { const id = k > 1 ? clave + '-' + k : clave, d = await getDoc(lista(id)); if (!d.exists()) return { id }; if (d.data().estado !== 'archivada') return { id, ya: { id, ...d.data() } }; } } catch (e) { falla(e); }
}
export async function crearLista(D, persona, avance, extra, idFijo) {
  const { im, ...resto } = D;
  const partes = partir(JSON.stringify(resto), 300000);
  const fotos = gruposFotos(im, 650000);
  const ref = idFijo ? lista(idFijo) : doc(collection(db, 'listas'));
  const total = partes.length + fotos.length + 1;
  let n = 0;
  const paso = () => { n++; if (avance) avance(n, total); };
  try {
    for (let k = 0; k < partes.length; k++) { await setDoc(doc(ref, 'partes', String(k).padStart(3, '0')), { t: partes[k] }); paso(); }
    for (let k = 0; k < fotos.length; k++) { await setDoc(doc(ref, 'fotos', String(k).padStart(3, '0')), { f: fotos[k] }); paso(); }
    await setDoc(ref, {
      titulo: D.t || 'DEVOLUCIÓN', mov: D.b || '', key: D.key || '', fecha: D.d || '', ids: resto.r.length, idx: resto.r.map(r => String(r[0] ?? '').trim()), cant: cantidades(resto),
      res: resumen(resto, {}), nfotos: Object.keys(im || {}).length, np: partes.length, nf: fotos.length, ...(D.modo === 'rec' ? { tipo: D.tipo === 'ped' ? 'ped' : 'rec', tienda: D.tienda || '', cat: D.cat || '', folios: (D.folios || []).map(String).slice(0, 40) } : {}),
      asignado: persona.uid, asignadoNombre: persona.nombre, estado: 'activa',
      creada: serverTimestamp(), creadaPor: ME.nombre, ult: null, ultPor: '', ...(extra || {}),
    });
    paso();
    return ref.id;
  } catch (e) { borrarSub(ref.id, 'partes').catch(() => {}); borrarSub(ref.id, 'fotos').catch(() => {}); falla(e); }
}
export async function reasignar(id, persona, extra) {
  try { await updateDoc(lista(id), { asignado: persona.uid, asignadoNombre: persona.nombre, ...(extra || {}), bit: bit('Reasignó a ' + persona.nombre) }); } catch (e) { falla(e); }
}
async function borrarSub(id, n) {
  const s = await getDocs(sub(id, n));
  for (let k = 0; k < s.docs.length; k += 400) {
    const b = writeBatch(db); s.docs.slice(k, k + 400).forEach(d => b.delete(d.ref)); await b.commit();
  }
}
export async function archivar(id) {   // se quitan las fotos para ahorrar espacio; renglones y marcas se quedan
  try { await updateDoc(lista(id), { estado: 'archivada', archivada: serverTimestamp(), nf: 0, nfotos: 0, bit: bit('Archivó') }); await borrarSub(id, 'fotos'); } catch (e) { falla(e); }
}
export async function cerrarLista(id, tipo, res) {   // el encargado la finaliza aunque falten piezas
  try { await updateDoc(lista(id), { estado: 'finalizada', terminada: serverTimestamp(), terminadaPor: ME.nombre, cerradaPorJefe: true, porConsolidar: !['rec', 'ped'].includes(tipo) && (res?.B || 0) > 0, res: res || {}, bit: bit('Cerró con ' + (res?.pend || 0) + ' pz pendientes') }); } catch (e) { falla(e); }
}
// El encargado cierra una lista que el colaborador ya procesó (no cambia la hora en que terminó). El total se confirma
// con las marcas guardadas: si el resumen decía otra cosa, queda el de las marcas y se avisa ({antes, res}).
// Lista y marcas se leen del servidor: sin señal no se cierra, porque la copia del equipo puede venir incompleta.
export async function cerrarRevisada(id) {
  try {
    const l = (await getDocFromServer(lista(id))).data() || {}, res = l.cant ? resumenDe(l.cant, await leerMarcas(id)) : null;
    const dif = !!res && ['tot', 'U', 'B', 'N', 'pend'].some(k => Math.abs((+(l.res || {})[k] || 0) - res[k]) > 0.01);
    await updateDoc(lista(id), { cerradaPorJefe: true, cerradaEl: serverTimestamp(), ...(dif ? { res: conEspera(res, (l.res || {}).esp) } : {}), bit: bit(dif ? 'Cerró tras revisar; el total se corrigió con las marcas' : 'Cerró tras revisar') });
    return dif ? { antes: l.res || {}, res } : null;
  } catch (e) { falla(e); }
}
export async function cancelarLista(id) {   // queda en Listas archivadas, marcada como cancelada
  try { await updateDoc(lista(id), { estado: 'archivada', cancelada: true, archivada: serverTimestamp(), bit: bit('Canceló') }); } catch (e) { falla(e); }
}
export async function reactivar(id) {
  try { await updateDoc(lista(id), { estado: 'activa', bit: bit('Reactivó') }); } catch (e) { falla(e); }
}
export async function borrarLista(id) {
  try { for (const n of ['marcas', 'fotos', 'partes']) await borrarSub(id, n); await deleteDoc(lista(id)); } catch (e) { falla(e); }
}

// Abre una lista: datos de la lista (las fotos se cargan aparte con cargarFotos, para mostrar la lista antes).
export async function cargarLista(id) {
  // Lo que ya está en el teléfono abre al instante (con datos móviles lentos no se espera al servidor); los cambios
  // de la lista llegan después por watchLista y las marcas por watchMarcas.
  const arma = (ms, ps) => {
    if (!ms.exists()) throw new Error('Esta lista ya no existe o no está asignada a ti.');
    const D = JSON.parse(ps.docs.slice().sort((a, b) => (a.id < b.id ? -1 : 1)).map(d => d.data().t).join(''));
    D.im = {};
    return { meta: { id, ...ms.data() }, D };
  };
  try {
    const [ms, ps] = await Promise.all([getDocFromCache(lista(id)), getDocsFromCache(sub(id, 'partes'))]);
    if (ms.exists() && ps.size) return arma(ms, ps);
  } catch (e) {}
  let ms, ps;
  try { [ms, ps] = await Promise.all([getDoc(lista(id)), getDocs(sub(id, 'partes'))]); } catch (e) { falla(e); }
  try { return arma(ms, ps); } catch (e) { if (/ya no existe/.test(e.message)) throw e; falla(e); }
}
// Fotos de una lista {id: base64}: primero lo guardado en el teléfono, si no, del servidor.
export async function cargarFotos(id, nf) {
  const im = {};
  if (!nf) return im;
  let docs = null;
  try { const s = await getDocsFromCache(sub(id, 'fotos')); if (s.size === nf) docs = s.docs; } catch (e) {}
  try { if (!docs) docs = (await getDocs(sub(id, 'fotos'))).docs; } catch (e) { return im; }
  docs.forEach(d => (d.data().f || []).forEach(x => { im[x.i] = x.b; }));
  return im;
}

// Marcas de una lista, en vivo: cb({renglón: {U,B,N}}, info)
export function watchMarcas(id, cb, err) {
  return onSnapshot(sub(id, 'marcas'), s => {
    const M = {}, EV = {}, SOL = {}, DEF = {}, H = {};
    const T = [];
    s.forEach(d => { const x = d.data(); if (x.ev && x.ev.id) EV[d.id] = x.ev; if (x.sol && x.sol.b) SOL[d.id] = x.sol; if (x.def && x.def.t) DEF[d.id] = x.def; if (x.h) H[d.id] = x.h; if (x.m && Object.keys(x.m).length) { M[d.id] = x.m; const t = x.t && x.t.toMillis ? x.t.toMillis() : 0; if (t) T.push(t); } });
    cb(M, { cache: s.metadata.fromCache, pend: s.metadata.hasPendingWrites, porSubir: s.docs.filter(d => d.metadata.hasPendingWrites).length, tiempos: T, ev: EV, sol: SOL, def: DEF, h: H });
  }, e => err && err(errTxt(e)));
}
// Marcas de una lista leídas una sola vez, ya confirmadas por el servidor: la copia del aparato puede venir atrasada y le faltarían las piezas recién solicitadas.
// Sin señal (o si tarda más de 5 s) se usa la copia: fresca = false.
export function marcasDe(id) {
  return new Promise(ok => {
    let u = null, x = { M: {}, sol: {}, fresca: false }, hecho = false;
    const fin = () => { if (hecho) return; hecho = true; clearTimeout(t); ok(x); setTimeout(() => u && u(), 0); }, t = setTimeout(fin, navigator.onLine === false ? 800 : 5000);
    u = onSnapshot(sub(id, 'marcas'), { includeMetadataChanges: true }, s => {
      const M = {}, sol = {}; s.forEach(d => { const y = d.data(); if (y.m) M[d.id] = y.m; if (y.sol) sol[d.id] = y.sol; });
      x = { M, sol, fresca: !s.metadata.fromCache }; if (x.fresca) fin();
    }, fin);
  });
}
// Guarda cambios de marcas {renglón: {U,B,N}} y el resumen de avance (sin señal se guardan en el teléfono y se suben solos).
export function marcar(id, cambios, res, tm, pr) {
  const b = writeBatch(db), t = Date.now();
  // h = bitácora del renglón (quién lo marcó, qué y cuándo), va en la misma escritura.
  // marcaCompleta manda los tres estados: con merge, Firestore conserva los que no vienen y las piezas quedaban en dos estados a la vez.
  // (No usar mergeFields: con arrayUnion borra la bitácora anterior.)
  for (const [i, m] of Object.entries(cambios)) b.set(doc(db, 'listas', id, 'marcas', String(i)), { m: marcaCompleta(m), t: serverTimestamp(), por: ME.uid, pn: ME.nombre, h: arrayUnion({ m, pn: ME.nombre, u: ME.uid, t }) }, { merge: true });
  const quita = pr && !ME.jefe && (pr.pz || pr.act) ? sumaProd(b, id, { pz: pr.pz || 0, act: pr.act || 0, [pr.tipo || 'cal']: pr.pz || 0 }) : null;
  if (res) b.update(lista(id), { res, ult: serverTimestamp(), ultPor: ME.nombre, ...(tm ? { t0: tm.t0, t1: tm.t1, act: tm.act } : {}) });
  return b.commit().then(huboAvance, e => { huboAvance(); if (quita) quita(); throw new Error(errTxt(e)); });
}
// Productividad del día. Con señal mala Firestore puede mandar dos veces el mismo cambio, y un "súmale 1" repetido contaba de más.
// Por eso cada apertura de la app guarda SU total por lista en s.<apertura>_<lista> (repetirlo no cambia nada) y al leer se suma todo.
// Va por lista para que, si el servidor rechaza las marcas de una lista ya cerrada, tampoco cuenten sus piezas.
const APERTURA = Math.random().toString(36).slice(2, 10) + Date.now().toString(36), PRODT = {};
function sumaProd(b, clave, mas) {   // regresa cómo deshacerlo si el servidor lo rechaza
  const d = diaHoy(), id = ME.uid + '_' + d, k = APERTURA + '_' + clave, x = PRODT[id + '/' + k] || (PRODT[id + '/' + k] = {});
  for (const c in mas) x[c] = (x[c] || 0) + mas[c];
  b.set(doc(db, 'prod', id), { uid: ME.uid, n: ME.nombre, d, sk: k, s: { [k]: { ...x } }, t: serverTimestamp() }, { merge: true });   // sk: qué parte cambió
  return () => { for (const c in mas) x[c] -= mas[c]; };
}
const partesProd = x => { const T = {}; for (const p of Object.values(x.s || {})) for (const c in p) T[c] = (T[c] || 0) + (+p[c] || 0); return T; };
function totalProd(x) { const { s, ...y } = x, T = partesProd(x); for (const c in T) y[c] = (+y[c] || 0) + T[c]; return y; }
export const sincronizado = () => waitForPendingWrites(db);
const diaHoy = () => { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
// ---- Salud de la app: errores, versión de cada celular ----
export async function registrarError(x) { if (!ME) return; try { await addDoc(collection(db, 'errores'), { ...x, uid: ME.uid, n: ME.nombre, t: serverTimestamp() }); } catch (e) {} }
export function watchErrores(cb) { return onSnapshot(query(collection(db, 'errores'), orderBy('t', 'desc'), limit(100)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))), () => cb([])); }
export async function borrarErrores(ids) { const b = writeBatch(db); ids.forEach(i => b.delete(doc(db, 'errores', i))); try { await b.commit(); } catch (e) { falla(e); } }
export async function dispositivo(x) { if (!ME) return; try { await setDoc(doc(db, 'dispositivos', ME.uid), { ...x, uid: ME.uid, n: ME.nombre, t: serverTimestamp() }, { merge: true }); } catch (e) {} }
export function watchDispositivos(cb) { return onSnapshot(collection(db, 'dispositivos'), s => cb(s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))), () => cb([])); }
// ---- Productividad y metas ----
export function watchProd(dia, cb) { const q0 = ME.jefe ? query(collection(db, 'prod'), where('d', '==', dia)) : null;
  if (q0) return onSnapshot(q0, s => cb(s.docs.map(d => ({ id: d.id, ...totalProd(d.data()) }))), () => cb([]));
  return onSnapshot(doc(db, 'prod', ME.uid + '_' + dia), d => cb(d.exists() ? [{ id: d.id, ...totalProd(d.data()) }] : []), () => cb([])); }
// Recalcular un día: primero se calcula (solo lectura) y el jefe ve antes y después; luego se guarda lo que él elija.
// L: [{id, tipo: 'cal'|'bou'|'ped'}], ropaIds: sesiones de ropa, nombres: {nombre: uid}, ini y fin del día en ms.
export async function calcularDia({ L, ropaIds, nombres, ini, fin }) {
  try {
    const listas = [], ropa = [];
    for (const l of L) { const H = []; (await getDocsFromServer(sub(l.id, 'marcas'))).forEach(d => H.push(d.data().h || [])); listas.push({ tipo: l.tipo, H }); }
    for (const sid of ropaIds) (await getDocsFromServer(collection(db, 'ropa', sid, 'esc'))).forEach(d => ropa.push(d.data()));
    return sumaDia({ listas, ropa, nombres, ini, fin });
  } catch (e) { falla(e); }
}
// filas: [{uid, n, antes, queda}]. Queda registro en rec: quién lo cambió, cuándo y lo que decía antes.
// Si la cuenta de alguien ya no dice lo mismo que al calcular (siguió marcando), la suya no se toca. Regresa los uid que no se guardaron.
export async function guardarDia(dia, filas) {
  const ref = f => doc(db, 'prod', f.uid + '_' + dia);
  try { return await runTransaction(db, async tx => {
    const X = await Promise.all(filas.map(f => tx.get(ref(f)))), cambio = (f, i) => { const x = X[i].exists() ? totalProd(X[i].data()) : {}; return Object.keys(f.antes).some(c => (+x[c] || 0) !== f.antes[c]); }, no = filas.filter(cambio);
    // Lo que ya está en s se descuenta, para que el total (base + s) sea justo lo que eligió el jefe.
    const base = (f, i) => { const T = partesProd(X[i].exists() ? X[i].data() : {}), q = {}; for (const c in f.queda) q[c] = (+f.queda[c] || 0) - (T[c] || 0); return q; };
    filas.forEach((f, i) => no.includes(f) || tx.set(ref(f), { ...base(f, i), uid: f.uid, n: f.n, d: dia, t: serverTimestamp(), rec: arrayUnion({ t: Date.now(), por: ME.uid, pn: ME.nombre, antes: f.antes }) }, { merge: true }));
    return no.map(f => f.uid);
  }); } catch (e) { falla(e); }
}
// Metas por día: config/metas es la vigente (se arrastra a los días siguientes) y config/metas_AAAAMMDD guarda la de ese día.
export function watchMetas(cb) {
  let d0 = {}, d1 = null, dia = diaHoy(), u1 = null; const emite = () => cb(d1 || d0);
  const u0 = onSnapshot(doc(db, 'config', 'metas'), d => { d0 = d.exists() ? d.data() : {}; emite(); }, () => emite());
  const sigue = () => { dia = diaHoy(); d1 = null; if (u1) u1(); u1 = onSnapshot(doc(db, 'config', 'metas_' + dia), d => { d1 = d.exists() ? d.data() : null; emite(); }, () => emite()); };
  sigue(); const ti = setInterval(() => { if (diaHoy() !== dia) sigue(); }, 60000);
  return () => { u0(); if (u1) u1(); clearInterval(ti); };
}
export async function guardarMetas(x) { try { const b = writeBatch(db); b.set(doc(db, 'config', 'metas'), x); b.set(doc(db, 'config', 'metas_' + diaHoy()), x); await rapido(b.commit()); } catch (e) { falla(e); } }
// Historial: productividad de varios días y la meta que tenía cada día
export async function prodRango(desde, srv) { const s = await leer(srv)(query(collection(db, 'prod'), where('d', '>=', desde))); return s.docs.map(d => ({ id: d.id, ...totalProd(d.data()) })); }
export async function metasHistorial() { const s = await getDocs(collection(db, 'config')), M = {}; s.forEach(d => { if (d.id === 'metas' || d.id.startsWith('metas_')) M[d.id] = d.data(); }); return M; }
// ---- Bitácora ----
export async function bitacora(lid) {
  const L = [], l = await getDoc(lista(lid));
  ((l.exists() && l.data().bit) || []).forEach(x => L.push({ ...x, nivel: 'lista' }));
  (await getDocs(sub(lid, 'marcas'))).forEach(d => { const x = d.data(); (x.h || []).forEach(h => L.push({ ...h, i: +d.id })); if (x.def && x.def.t) L.push({ t: x.def.t, pn: x.def.pn, a: 'Incidencia: ' + (x.def.nota || 'con foto'), i: +d.id }); });
  return L.sort((a, b) => b.t - a.t);
}
const bit = a => arrayUnion({ a, pn: ME.nombre, t: Date.now() });
// Listas empezadas antes de medir el tiempo: el encargado calcula inicio y tiempo activo con la hora de las marcas.
export async function rellenarTiempo(id) {
  const s = await getDocs(sub(id, 'marcas')), T = [];
  s.forEach(d => { const x = d.data(); if (x.m && Object.keys(x.m).length && x.t && x.t.toMillis) T.push(x.t.toMillis()); });
  const tm = tiempoDe(T); if (tm) await updateDoc(lista(id), tm);
}

// ---- Terminar listas y bodegas pendientes ----
// Al terminar, la lista pasa directo a Finalizadas (solo para ver). Si tiene piezas en Bodega queda "por consolidar".
// Colaborador: sus listas finalizadas
export function watchMisTerminadas(cb) {
  return onSnapshot(query(collection(db, 'listas'), where('asignado', '==', ME.uid), where('estado', '==', 'finalizada')),
    s => cb(docsDe(s)), e => cb(null, errTxt(e)));
}
// Encargado: todas las finalizadas, en vivo
export const DIAS_FIN = 60;
export function watchTerminadas(cb) {
  // Solo las terminadas en los últimos 60 días y las que tienen bodegas por consolidar (sin importar su fecha):
  // leer toda la historia en cada apertura haría la app lenta y gastaría el plan gratis.
  const A = new Map(), B = new Map(); let a = false, b = false;
  const junta = () => { if (!a || !b) return; const M = new Map([...A, ...B]); cb([...M.values()].filter(l => l.estado === 'finalizada')); };
  const desde = new Date(Date.now() - DIAS_FIN * 86400e3);
  const u1 = onSnapshot(query(collection(db, 'listas'), where('terminada', '>=', desde)), s => { A.clear(); docsDe(s).forEach(l => A.set(l.id, l)); a = true; junta(); }, e => cb(null, errTxt(e)));
  const u2 = onSnapshot(query(collection(db, 'listas'), where('porConsolidar', '==', true)), s => { B.clear(); docsDe(s).forEach(l => B.set(l.id, l)); b = true; junta(); }, e => cb(null, errTxt(e)));
  return () => { u1(); u2(); };
}
// Terminar: solo si ya no faltan piezas (la base de datos también lo revisa)
export async function terminarLista(id, res, tipo) {
  if (!res || res.pend > 0) throw new Error('Todavía faltan piezas por marcar.');
  try {
    await rapido(updateDoc(lista(id), { estado: 'finalizada', terminada: serverTimestamp(), terminadaPor: ME.nombre, porConsolidar: !['rec', 'ped'].includes(tipo) && (res.B || 0) > 0, res, ult: serverTimestamp(), ultPor: ME.nombre }));
  } catch (e) { falla(e); }
}
export async function regresarActiva(id) {   // encargado: la regresa al celular para corregir (solo si sus bodegas no se han consolidado)
  try { await updateDoc(lista(id), { estado: 'activa', porConsolidar: false, cerradaPorJefe: false, bit: bit('Regresó al colaborador para corregir') }); } catch (e) { falla(e); }
}
async function leerMarcas(id, EV) {   // solo del servidor: con la copia del equipo un total saldría incompleto
  const M = {};
  (await getDocsFromServer(sub(id, 'marcas'))).forEach(d => { const x = d.data(); if (x.m) M[d.id] = x.m; if (EV && x.ev && x.ev.id) EV[d.id] = x.ev; });
  return M;
}
// Foto de evidencia de una pieza (al marcarla en Bodega). ev = {id, t, pn} o null para quitarla.
// Recolección: solicitud a una bodega (sol = {b, q, t, pn}) o defecto con foto (def = {id, t, pn, nota}); null lo quita.
export async function extraMarca(lid, i, campo, v) {
  if (!['sol', 'def'].includes(campo)) return;
  try { await rapido(setDoc(doc(db, 'listas', lid, 'marcas', String(i)), { [campo]: v || null, por: ME.uid }, { mergeFields: [campo, 'por'] })); } catch (e) { falla(e); }
}
// El jefe resuelve una solicitud a bodega: 'sol' = ya la pidió ('pen' la regresa a pendiente); 'ent' = ya se entregó (pasa de Solicitado a Surtido); 'neg' = no se surte (pasa a Negado, con motivo).
// Solo mueve lo que sigue como Solicitado, así una pieza nunca se cuenta dos veces.
export async function resolverSolicitud(lid, i, accion, motivo) {
  const rm = doc(db, 'listas', lid, 'marcas', String(i)), rl = lista(lid);
  try { await runTransaction(db, async tx => {
    const [sm, sl] = await Promise.all([tx.get(rm), tx.get(rl)]); if (!sm.exists()) throw new Error('La pieza ya no existe.');
    const d = sm.data(), m = d.m || {}, sol = d.sol || {}, b = Number(m.B) || 0, t = Date.now();
    if (accion === 'sol' || accion === 'pen') { if (b <= 0) throw new Error('Esta solicitud ya se resolvió.'); tx.set(rm, { sol: { ...sol, est: accion === 'sol' ? 'sol' : '', tj: t, jn: ME.nombre }, por: ME.uid }, { merge: true }); return; }
    if (b <= 0) throw new Error('Esta solicitud ya se resolvió.');
    const l = sl.exists() ? sl.data() : {}, col = l.asignado || '', tp = l.tipo === 'ped' ? 'ped' : 'bou', hoy = diaHoy();
    const k = accion === 'ent' ? 'U' : 'N', nm = { U: Number(m.U) || 0, B: 0, N: Number(m.N) || 0 }; nm[k] += b;
    tx.set(rm, { m: nm, sol: { ...sol, est: accion, tj: t, jn: ME.nombre, ...(accion === 'neg' ? { mot: motivo || '' } : {}) }, t: serverTimestamp(), por: ME.uid, pn: ME.nombre, h: arrayUnion({ m: nm, pn: ME.nombre, t, ...(col ? { s: col } : {}) }) }, { merge: true });
    // Resuelta: la pieza ya cuenta en la productividad de quien lleva la lista (s en la bitácora = a quién se le suma), no del jefe
    if (col) tx.set(doc(db, 'prod', col + '_' + hoy), { uid: col, n: l.asignadoNombre || '', d: hoy, pz: increment(b), [tp]: increment(b), t: serverTimestamp() }, { merge: true });
    if (sl.exists()) { const r = { ...(l.res || {}) }; r[k] = (Number(r[k]) || 0) + b; r.B = Math.max(0, (Number(r.B) || 0) - b); tx.update(rl, { res: r }); }
  }); } catch (e) { throw new Error(errTxt(e)); }
}
// Avisos para el jefe y los administradores (solicitudes a bodega y defectos): quedan en la app y llegan como notificación.
export async function avisoJefes(x) {
  try { await rapido(addDoc(collection(db, 'avisosbod'), { ...x, de: ME.uid, deNombre: ME.nombre, t: serverTimestamp(), visto: false })); } catch (e) { falla(e); }
  notificaJefes(x);
}
const notificaJefes = x => llamar('/aviso-jefes', { titulo: x.titulo || 'Aviso', cuerpo: x.cuerpo || '', tag: 'ab-' + Date.now(), url: './#avisosbod' }).catch(() => {});
// Solicitud a bodega o defecto de una pieza junto con su aviso para el jefe: van en una sola escritura, así que quedan los dos o ninguno.
export function extraConAviso(lid, i, campo, v, av) {
  const b = writeBatch(db);
  b.set(doc(db, 'listas', lid, 'marcas', String(i)), { [campo]: v, por: ME.uid }, { mergeFields: [campo, 'por'] });
  b.set(doc(collection(db, 'avisosbod')), { ...av, de: ME.uid, deNombre: ME.nombre, t: serverTimestamp(), visto: false });
  const p = b.commit().catch(e => { throw new Error(errTxt(e)); });
  rapido(p).then(() => notificaJefes(av), () => {});
  return p;
}
// Aviso al jefe y administradores cuando un colaborador termina su devolución de ropa (solo notificación)
export function avisoRopaFin(titulo, cuerpo) { llamar('/aviso-jefes', { titulo, cuerpo, tag: 'rf-' + Date.now(), url: './#' }).catch(() => {}); }
export function watchAvisosBod(cb) {
  return onSnapshot(query(collection(db, 'avisosbod'), where('visto', '==', false)), s => cb(docsDe(s)), () => cb([]));
}
// Los ya vistos (entre los últimos 80 avisos, del más nuevo al más viejo) para poder volver a gestionarlos desde "Vistos"
export function watchAvisosVistos(cb) {
  return onSnapshot(query(collection(db, 'avisosbod'), orderBy('t', 'desc'), limit(80)), s => cb(docsDe(s).filter(a => a.visto)), () => cb([]));
}
export async function vistoAvisoBod(id, est) { try { await updateDoc(doc(db, 'avisosbod', id), { visto: true, vistoPor: ME.nombre, ...(est ? { est } : {}) }); } catch (e) { falla(e); } }
export async function evidencia(lid, i, ev) {
  try { await rapido(setDoc(doc(db, 'listas', lid, 'marcas', String(i)), { ev: ev || null, por: ME.uid }, { merge: true })); } catch (e) { falla(e); }
}
// Si las piezas en Bodega ya se subieron o procesaron antes de consolidar: pasa a Ubicado lo que sigue en Bodega de cada lista
// (renglón por renglón, con su bitácora) y la lista deja de estar "por consolidar".
export async function ubicarBodegas(fuentes) {
  let piezas = 0, listas = 0;
  try {
    for (const l of fuentes) {
      const s = await getDocsFromServer(sub(l.id, 'marcas')), t = Date.now(), ops = []; let b = 0;
      s.forEach(d => { const m = (d.data().m) || {}, q = Number(m.B) || 0; if (q > 0) { b += q; ops.push([d.id, { U: (Number(m.U) || 0) + q, B: 0, N: Number(m.N) || 0 }]); } });
      const rl = (await getDocFromServer(lista(l.id))).data() || {}, res = { ...(rl.res || {}) };
      res.U = (Number(res.U) || 0) + b; res.B = 0;
      let bt = writeBatch(db), n = 0;
      for (const [i, nm] of ops) { bt.set(doc(db, 'listas', l.id, 'marcas', i), { m: nm, t: serverTimestamp(), por: ME.uid, pn: ME.nombre, h: arrayUnion({ m: nm, pn: ME.nombre, t, a: 'Bodega marcada como ubicada' }) }, { merge: true }); if (++n >= 400) { await bt.commit(); bt = writeBatch(db); n = 0; } }
      bt.update(lista(l.id), { res, porConsolidar: false, bodegasUbicadas: true, ubicadasEl: serverTimestamp(), ubicadasPor: ME.nombre });
      await bt.commit(); piezas += b; listas++;
    }
    return { piezas, listas };
  } catch (e) { falla(e); }
}
// Junta las bodegas de las listas finalizadas que no se han consolidado en una lista nueva y se la manda a una persona.
export async function consolidarBodegas(fuentes, persona, avance) {
  const paso = (t, x) => { if (avance) avance(t, x); };
  try {
    paso('Leyendo listas…', 0.05);
    const F = [];
    for (let k = 0; k < fuentes.length; k++) {
      const l = fuentes[k];
      const EV = {};
      const [{ D }, M, im] = await Promise.all([cargarLista(l.id), leerMarcas(l.id, EV), cargarFotos(l.id, l.nf)]);
      F.push({ meta: l, D, M, im, EV });
      paso('Leyendo listas…', 0.05 + 0.45 * (k + 1) / fuentes.length);
    }
    const dia = diaClave();
    const hoy = await getDocs(query(collection(db, 'listas'), where('tipo', '==', 'bodegas'), where('dia', '==', dia)));
    const nombre = nombreBodegas(hoy.size + 1);
    const r = consolidar(F, nombre);
    if (!r.ids) throw new Error('Las listas finalizadas no tienen piezas en Bodega.');
    const origenes = [...new Map(fuentes.map(l => [l.asignado, { uid: l.asignado, nombre: l.asignadoNombre || '' }])).values()];
    const apoyo = !origenes.some(o => o.uid === persona.uid);
    const id = await crearLista(r.D, persona, (n, t) => paso('Creando ' + nombre + '…', 0.5 + 0.45 * n / t),
      { tipo: 'bodegas', dia, fuentes: fuentes.map(l => l.id), origenes, apoyo });
    const b = writeBatch(db);
    fuentes.forEach(l => b.update(lista(l.id), { porConsolidar: false, consolidada: id, consolidadaNombre: nombre, consolidadaEl: serverTimestamp() }));
    await b.commit();
    fuentes.forEach(l => { if (l.nf) quitarFotos(l.id); });
    paso('Listo', 1);
    return { id, nombre, piezas: r.piezas, ids: r.ids, apoyo, origenes };
  } catch (e) { falla(e); }
}

// ---- Reportes y búsqueda (encargado) ----
export async function misListasTodas() {   // colaborador: todas sus listas (para sus estadísticas)
  try { return docsDe(await getDocs(query(collection(db, 'listas'), where('asignado', '==', ME.uid)))); } catch (e) { falla(e); }
}
export async function todasListas(desde, srv) {   // todas (sin renglones); con desde: solo las terminadas desde esa fecha
  try { return docsDe(await leer(srv)(desde ? query(collection(db, 'listas'), where('terminada', '>=', new Date(desde))) : collection(db, 'listas'))); } catch (e) { falla(e); }
}
// Listas viejas sin índice de IDs: se arma leyendo sus renglones (una sola vez por lista).
export async function indexar(id) {
  const ps = (await getDocs(sub(id, 'partes'))).docs.sort((a, b) => (a.id < b.id ? -1 : 1)).map(d => d.data().t).join('');
  const D = JSON.parse(ps), idx = (D.r || []).map(r => String(r[0] ?? '').trim());
  await updateDoc(lista(id), { idx });
  return idx;
}
// Busca un ID en todas las listas: [{l: lista, filas: [{i, m, pn, t}]}]
export async function buscarID(q) {
  q = String(q).trim(); if (!q) return [];
  let L;
  try { L = docsDe(await getDocs(query(collection(db, 'listas'), where('idx', 'array-contains', q)))); } catch (e) { falla(e); }
  const out = [];
  for (const l of L) {
    const filas = [];
    (l.idx || []).forEach((x, i) => { if (x === q) filas.push(i); });
    const F = await Promise.all(filas.map(async i => { try { const d = await getDoc(doc(db, 'listas', l.id, 'marcas', String(i))); const x = d.exists() ? d.data() : {}; return { i, m: x.m || {}, pn: x.pn || '', t: x.t && x.t.toMillis ? x.t.toMillis() : 0 }; } catch (e) { return { i, m: {} }; } }));
    out.push({ l, filas: F });
  }
  return out;
}

// ---- Avisos con la app cerrada (servicio en Cloudflare, ver worker/worker.js) ----
export const pushListo = () => !!PUSH && 'PushManager' in window && 'serviceWorker' in navigator;
// ---- Bases de Generación (DOMMY, ubicaciones del portal, curvas): solo jefe y administradores ----
// bases/<nombre> {np, v, fecha, por, …meta} y bases/<nombre>/partes/NNN {t, v}: JSON comprimido (gzip + base64) en partes.
export async function guardarBase(nombre, obj, meta) {
  const txt = await gzB64(JSON.stringify(obj)), P = partir(txt, 700000), v = Date.now();
  const fecha = new Date().toLocaleString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  try {
    const viejas = await getDocs(collection(db, 'bases', nombre, 'partes'));
    const b = writeBatch(db);
    P.forEach((t, k) => b.set(doc(db, 'bases', nombre, 'partes', String(k).padStart(3, '0')), { t, v }));
    b.set(doc(db, 'bases', nombre), { ...(meta || {}), np: P.length, v, fecha, por: ME.nombre });
    viejas.docs.forEach(d => { if (+d.id >= P.length) b.delete(d.ref); });
    await b.commit();
  } catch (e) { falla(e); }
  await cachePut('base:' + nombre, { v, obj });
  avisarBases(nombre);
}
// Señal para todos los equipos: "esta base cambió". Cada app recarga esos datos sin recargar la página (no se pierde nada).
async function avisarBases(que) { try { await setDoc(doc(db, 'config', 'bases'), { v: serverTimestamp(), que, uid: ME.uid, por: ME.nombre }); } catch (e) {} }
export function watchBases(cb) { return onSnapshot(doc(db, 'config', 'bases'), s => { if (!s.exists()) return cb(null); const d = s.data(); if (!d.v) return; INVM = null; cb({ ...d, v: ms0(d.v) }); }, () => {}); }
export async function infoBase(nombre) { try { const m = await getDoc(doc(db, 'bases', nombre)); return m.exists() ? m.data() : null; } catch (e) { return null; } }
export async function leerBase(nombre) {
  const m = await infoBase(nombre); if (!m) return null;
  const c = await cacheGet('base:' + nombre); if (c && c.v === m.v) return c.obj;
  let s; try { s = await getDocs(collection(db, 'bases', nombre, 'partes')); } catch (e) { falla(e); }
  const P = s.docs.filter(d => +d.id < m.np && d.data().v === m.v).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (P.length !== m.np) throw new Error('La base se está actualizando; vuelve a intentar en un momento.');
  const obj = JSON.parse(await unGzB64(P.map(d => d.data().t).join('')));
  await cachePut('base:' + nombre, { v: m.v, obj });
  return obj;
}
// ---- Fotos de los artículos en la nube (para Generación) ----
// Se guardan en grupos de 8 (fotosg/<g> {f: {id: base64 JPEG}}) para gastar pocas escrituras del plan gratis.
// bases/fotos_idx {m: "id:g,id:g,…", ng, n, fecha, por} dice en qué grupo está cada foto.
// (Las primeras 1,383 se guardaron una por documento: fotosart/<id>; su lista está en "ids".)
const POR_GRUPO = 8;
let FIDX = null;
const idxMapa = d => { const M = new Map(); if (d && d.m) d.m.split(',').forEach(x => { const k = x.lastIndexOf(':'); if (k > 0) M.set(x.slice(0, k), x.slice(k + 1)); }); if (d && d.ids) d.ids.split(',').forEach(i => { if (i && !M.has(i)) M.set(i, ''); }); return M; };
export async function infoFotosNube() { try { const m = await getDoc(doc(db, 'bases', 'fotos_idx')); return m.exists() ? m.data() : null; } catch (e) { return null; } }
export async function subirFotosNube(lista, avance) {
  const I = (await infoFotosNube()) || {}, M = idxMapa(I), legado = I.ids || '';
  let ng = I.ng || 0;
  const nuevos = lista.filter(x => x.id && x.b && !M.has(x.id)), fecha = new Date().toLocaleString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const LOTE = POR_GRUPO * 50;
  for (let k = 0; k < nuevos.length; k += LOTE) {
    const b = writeBatch(db), parte = nuevos.slice(k, k + LOTE);
    for (let j = 0; j < parte.length; j += POR_GRUPO) {
      const g = (ng++).toString(36), f = {};
      parte.slice(j, j + POR_GRUPO).forEach(x => { f[x.id] = x.b; M.set(x.id, g); });
      b.set(doc(db, 'fotosg', g), { f });
    }
    const m = [...M].filter(([, g]) => g).map(([i, g]) => i + ':' + g).join(',');
    b.set(doc(db, 'bases', 'fotos_idx'), { m, ids: legado, ng, n: M.size, fecha, por: ME.nombre });
    try { await b.commit(); } catch (e) { falla(e); }
    if (avance) avance(Math.min(k + LOTE, nuevos.length), nuevos.length);
  }
  FIDX = null;
  return { subidas: nuevos.length, ya: lista.length - nuevos.length, total: M.size };
}
export async function fotosArt(ids) {
  const out = {};
  if (!FIDX || Date.now() - FIDX.t > 120000) { const d = await infoFotosNube(); FIDX = { t: Date.now(), M: idxMapa(d) }; }
  const U = [...new Set(ids.map(x => String(x).trim()).filter(x => FIDX.M.has(x)))];
  const G = [...new Set(U.map(i => FIDX.M.get(i)).filter(Boolean))], L = U.filter(i => !FIDX.M.get(i)), want = new Set(U);
  for (let k = 0; k < G.length; k += 30) {
    try { const s = await getDocs(query(collection(db, 'fotosg'), where(documentId(), 'in', G.slice(k, k + 30)))); s.forEach(d => { const f = d.data().f || {}; for (const i in f) if (want.has(i)) out[i] = f[i]; }); } catch (e) {}
  }
  for (let k = 0; k < L.length; k += 30) {
    try { const s = await getDocs(query(collection(db, 'fotosart'), where(documentId(), 'in', L.slice(k, k + 30)))); s.forEach(d => { out[d.id] = d.data().b; }); } catch (e) {}
  }
  return out;
}
// Ajustes de Generación compartidos por todos los administradores (p. ej. columnas del DOMMY que lleva la lista).
export async function cfgGen() { try { const d = await getDoc(doc(db, 'bases', 'gen_cfg')); return d.exists() ? d.data() : {}; } catch (e) { return {}; } }
export async function guardarCfgGen(x) { try { await setDoc(doc(db, 'bases', 'gen_cfg'), { ...x, por: ME.nombre }, { merge: true }); } catch (e) { falla(e); } }
// ---- Inventario de la tienda (existencia por bodega): lo sube el jefe; todos lo leen ----
export async function guardarInventario(x) {
  const P = partir(x.txt, 400000), b = writeBatch(db);
  P.forEach((t, k) => b.set(doc(db, 'inventario', 'actual', 'partes', String(k).padStart(3, '0')), { t }));
  b.set(doc(db, 'inventario', 'actual'), { fecha: x.fecha || '', n: x.n, np: P.length, subido: serverTimestamp(), por: ME.nombre });
  try { await b.commit(); } catch (e) { falla(e); }
  INVM = null; INVC = null;   // en este equipo se vuelve a leer el que se acaba de subir
  // Equivalencias de talla (ta → eq) acumuladas: no se pierden cuando un ID sale del inventario
  // Se guardan junto al inventario (inventario/tallaseq), que todo el equipo puede leer
  try { const nue = eqDeTxt(x.txt); if (Object.keys(nue).length) { const viejo = (await tallasEq()) || (await leerBase('tallaseq').catch(() => null)) || {}; await guardarEq(mezclaEq(viejo, nue)); } } catch (e) {}
  avisarBases('inventario');
}
async function guardarEq(M) {
  const txt = await gzB64(JSON.stringify(M)), P = partir(txt, 700000), v = Date.now(), b = writeBatch(db);
  P.forEach((t, k) => b.set(doc(db, 'inventario', 'tallaseq', 'partes', String(k).padStart(3, '0')), { t, v }));
  b.set(doc(db, 'inventario', 'tallaseq'), { np: P.length, v, n: Object.keys(M).length, por: ME.nombre });
  await b.commit(); EQC = { v, M }; cachePut('tallaseq', EQC);
}
let EQC = null;
export async function tallasEq() {
  try { const m = await getDoc(doc(db, 'inventario', 'tallaseq')); if (!m.exists()) return {}; const { v, np } = m.data();
    if (EQC && EQC.v === v) return EQC.M; const c = await cacheGet('tallaseq'); if (c && c.v === v) return (EQC = c).M;
    const s = await getDocs(collection(db, 'inventario', 'tallaseq', 'partes')); const txt = s.docs.filter(d => +d.id < np).sort((a, b) => (a.id < b.id ? -1 : 1)).map(d => d.data().t).join('');
    EQC = { v, M: JSON.parse(await unGzB64(txt)) }; cachePut('tallaseq', EQC); return EQC.M; }
  catch (e) { const c = await cacheGet('tallaseq').catch(() => null); return (c && c.M) || {}; }
}
// Todos los códigos de etiqueta registrados a mano (para respaldo y revisión)
export async function listarCodigos() { try { const s = await getDocs(collection(db, 'codigos')); return s.docs.map(d => ({ c: d.id, ...d.data() })); } catch (e) { falla(e); } }
export async function infoInventario() { try { const m = await getDoc(doc(db, 'inventario', 'actual')); return m.exists() ? m.data() : null; } catch (e) { return null; } }
let INVC = null;
// El inventario se guarda en el celular (IndexedDB): solo se vuelve a bajar cuando el jefe sube uno nuevo.
// Mientras la página está abierta, se revisa si hay uno nuevo como mucho cada 5 minutos.
let INVM = null, INVP2 = null;
export async function inventario() {
  if (INVP2) return INVP2;
  INVP2 = (async () => {
    let m = INVM && Date.now() - INVM.t < 300000 ? INVM.m : null;
    if (!m) { m = await infoInventario(); INVM = { m, t: Date.now() }; }
    if (!m) { const c = await cacheGet('inventario'); return c ? (INVC = c) : null; }   // sin señal: lo guardado
    // La copia guardada sirve solo si es la misma subida (mismo corte, partes y hora de subida): volver a subir el mismo corte la renueva
    const sub = ms0(m.subido), igual = c => c && c.fecha === m.fecha && c.np === m.np && (c.sub || 0) === sub && c.txt;
    if (igual(INVC)) return INVC;
    const c = await cacheGet('inventario'); if (igual(c)) return (INVC = c);
    let s; try { s = await getDocs(collection(db, 'inventario', 'actual', 'partes')); } catch (e) { if (c) return (INVC = c); falla(e); }
    const txt = s.docs.filter(d => +d.id < m.np).sort((a, b) => (a.id < b.id ? -1 : 1)).map(d => d.data().t).join('');
    INVC = { fecha: m.fecha, np: m.np, n: m.n, sub, txt }; cachePut('inventario', INVC);
    return INVC;
  })();
  try { return await INVP2; } finally { INVP2 = null; }
}
// ---- Olvidé mi contraseña: el colaborador pide, el jefe autoriza y el colaborador pone una nueva ----
const ERRSOL = { demasiadas: 'Ya lo pediste varias veces. Espera una hora o habla con tu jefe.', 'falta configurar': 'El servicio todavía no está listo. Habla con tu jefe.', 'usuario no válido': 'Escribe tu usuario como lo usas para entrar.' };
async function publico(ruta, cuerpo) {
  if (!PUSH) throw new Error('No hay conexión con el servicio.');
  let r; try { r = await fetch(PUSH + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo || {}) }); } catch (e) { throw new Error('No hay internet. Revisa la señal.'); }
  return r.json().catch(() => ({}));
}
// Un solo mensaje para todos: id '-' = no hay solicitud que esperar.
export async function olvide(usuario) { const j = await publico('/olvide', { usuario }); if (j.id) return j; if (['no existe', 'desactivado', 'es jefe'].includes(j.error)) return { id: '-', tok: '' }; throw new Error(ERRSOL[j.error] || 'No se pudo mandar la solicitud.'); }
export const estadoOlvide = (id, tok) => publico('/olvide/estado', { id, tok });
export async function cambiarOlvide(id, tok, clave) { const j = await publico('/olvide/cambiar', { id, tok, clave }); if (!j.ok) throw new Error(j.estado === 'vencida' ? 'La autorización ya venció. Pide otra.' : 'No se pudo cambiar la contraseña.'); return j; }
// hist = null si el servicio instalado todavía no manda el historial. Una falla se avisa: si se callara, parecería que no hay solicitudes.
export async function solicitudes() {
  let r; try { r = await llamar('/solicitudes', { hist: true }); } catch (e) { throw new Error('No hay conexión con el servicio.'); }
  if (!r || !Array.isArray(r.sols)) throw new Error('No se pudieron consultar las solicitudes.');
  return { sols: r.sols, hist: Array.isArray(r.hist) ? r.hist : null };
}
// Cierra una solicitud vencida: 'descartada', o 'puesta' si el jefe ya le puso una contraseña nueva.
export async function cerrarSol(id, cierre) { const r = await llamar('/solicitudes/responder', { id, cierre, por: ME.nombre }); if (!r || !r.ok) throw new Error('Esa solicitud ya se atendió.'); }
export async function responderSol(id, si) { const r = await llamar('/solicitudes/responder', { id, si, por: ME.nombre }); if (!r || !r.ok) throw new Error('Esa solicitud ya no está pendiente.'); }
// Cambiar el usuario para entrar de un colaborador (lo hace el servicio con permiso de administrador).
export async function cambiarUsuario(uid, usuario) {
  const r = await llamar('/usuario', { uid, usuario });
  if (!r) throw new Error('No hay conexión con el servicio.');
  if (r.error) throw new Error(r.error === 'ya existe' ? 'Ese usuario ya lo tiene otra persona.' : r.error === 'falta configurar' ? 'Falta un último paso de configuración (la llave de Firebase en Cloudflare).' : 'No se pudo cambiar el usuario: ' + r.error);
  try { await updateDoc(doc(db, 'usuarios', uid), { usuario: r.usuario }); } catch (e) { if (!/not-found|No document/i.test(String(e && (e.code || e.message)))) falla(e); }
  if (ME && uid === ME.uid) { ME.usuario = r.usuario; }
}
// Avisos al servicio que no se pudieron mandar (sin señal): se guardan y se mandan al volver la señal.
// Todo lo que espera en el celular lleva su dueño (u) y solo se manda cuando esa persona tiene su sesión abierta.
const COLA = 'tc:cola';
const colaG = () => { try { return JSON.parse(localStorage.getItem(COLA) || '[]'); } catch (e) { return []; } };
const colaS = L => { try { localStorage.setItem(COLA, JSON.stringify(L.slice(-50))); } catch (e) {} };
const miUid = () => (auth.currentUser || {}).uid || '', esMio = x => !x.u || x.u === miUid();
const ENCOLAR = ['/aviso-jefes', '/avisar', '/fin', '/mensaje'];
async function llamar(ruta, cuerpo) {
  try { return await llamar0(ruta, cuerpo); }
  catch (e) { if (ENCOLAR.includes(ruta)) colaS([...colaG(), { ruta, cuerpo, t: Date.now(), u: miUid(), k: Math.random().toString(36).slice(2) }]); throw e; }
}
async function llamar0(ruta, cuerpo) {
  if (!PUSH || !auth.currentUser) return null;
  const t = await auth.currentUser.getIdToken();
  const r = await fetch(PUSH + ruta, { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo || {}) });
  return r.json().catch(() => ({}));
}
const u8 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); };
export async function activarPush(min) {
  if (!pushListo()) return null;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) { const { key } = await (await fetch(PUSH + '/vapid')).json(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(key) }); }
  return llamar('/suscribir', { sub: sub.toJSON(), min });
}
export function avisarPush(para, titulo, cuerpo, tag) { return llamar('/avisar', { para, titulo, cuerpo, tag }).catch(() => null); }
const ultAct = {};
export function actividad(lista, titulo, quien, pend) {
  const now = Date.now(); if (pend > 0 && now - (ultAct[lista] || 0) < 60000) return;
  ultAct[lista] = now; llamar(pend > 0 ? '/actividad' : '/fin', { lista, titulo, quien, ult: now, pend }).catch(() => {});
}
export function finPush(lista) { llamar('/fin', { lista }).catch(() => {}); }

// ---- Chat ----
// directorio/<uid>: {nombre, puesto, foto, jefe, activo} → para que todos vean con quién pueden chatear.
// chats/<cid>: {tipo: 'dm'|'grupo', nombre, miembros[], ult: {texto, de, deNombre, t}, leido: {uid: t}, silencio: {uid: true}}
// chats/<cid>/msgs/<mid>: {de, deNombre, t, texto?, foto?: {id, w, h, bytes}, lista?: {id, titulo}}
export function watchDirectorio(cb) {
  return onSnapshot(collection(db, 'directorio'), s => cb(s.docs.map(d => ({ uid: d.id, ...d.data() }))), e => cb(null, errTxt(e)));
}
// El encargado mantiene el directorio al día (solo escribe lo que cambió).
export async function sincronizarDirectorio(gente, actual) {
  const A = new Map((actual || []).map(x => [x.uid, x]));
  const b = writeBatch(db); let n = 0;
  for (const p of gente) {
    const x = { nombre: p.nombre || '', puesto: p.puesto || '', foto: p.foto || '', jefe: !!p.jefe, activo: p.activo !== false };
    const y = A.get(p.uid);
    if (y && ['nombre', 'puesto', 'foto', 'jefe', 'activo'].every(k => (y[k] ?? '') === (x[k] ?? ''))) continue;
    b.set(doc(db, 'directorio', p.uid), x, { merge: true }); n++;
  }
  if (n) await b.commit().catch(() => {});
}
export function watchChats(cb) {
  return onSnapshot(query(collection(db, 'chats'), where('miembros', 'array-contains', ME.uid)),
    s => cb(s.docs.map(d => { const x = { id: d.id, ...d.data() }; CHN[d.id] = x.n || 0; CHT[d.id] = x; return x; })), e => cb(null, errTxt(e)));
}
const CHT = {};
const CHN = {};   // cuántos mensajes lleva cada chat (para contar los no leídos)
export async function abrirDM(otro) {
  const cid = [ME.uid, otro].sort().join('_'), ref = doc(db, 'chats', cid);
  let ok = false; try { ok = (await getDoc(ref)).exists(); } catch (e) {}
  if (!ok) await setDoc(ref, { tipo: 'dm', miembros: [ME.uid, otro].sort(), creado: serverTimestamp(), ult: null, leido: {}, silencio: {} }).catch(e => falla(e));
  return cid;
}
export async function crearGrupo(nombre, miembros) {
  try {
    const r = await addDoc(collection(db, 'chats'), { tipo: 'grupo', nombre: nombre.trim(), miembros: [...new Set([ME.uid, ...miembros])], admin: ME.uid, admins: [ME.uid], creado: serverTimestamp(),
      ult: { texto: 'Grupo creado', de: ME.uid, deNombre: ME.nombre, t: serverTimestamp() }, leido: {}, silencio: {} });
    return r.id;
  } catch (e) { falla(e); }
}
// x: { nombre, miembros, foto, desc, admins, soloAdmins } (solo se cambia lo que venga)
function cambiosGrupo(x) {
  const u = {};
  if (x.nombre != null) u.nombre = String(x.nombre).trim().slice(0, 60);
  if (x.miembros) u.miembros = [...new Set([ME.uid, ...x.miembros])];
  if (x.foto !== undefined) u.foto = x.foto || '';
  if (x.desc !== undefined) u.desc = String(x.desc || '').slice(0, 500);
  if (x.admins) u.admins = [...new Set(x.admins)];
  if (x.soloAdmins !== undefined) u.soloAdmins = !!x.soloAdmins;
  return u;
}
export async function editarGrupo(cid, x) {
  try { await rapido(updateDoc(doc(db, 'chats', cid), cambiosGrupo(x))); } catch (e) { falla(e); }
}
// Mensajes de un chat (para deslizar todas las fotos en el visor)
export async function msgsChat(cid, n = 2000) {
  const s = await getDocs(query(collection(db, 'chats', cid, 'msgs'), orderBy('t', 'desc'), limit(n)));
  return s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).reverse();
}
export async function borrarChat(cid) { try { await deleteDoc(doc(db, 'chats', cid)); } catch (e) { falla(e); } }
export function watchMsgs(cid, cb, err, n = 120) {   // pend: todavía no llega al servidor (sin señal)
  return onSnapshot(query(collection(db, 'chats', cid, 'msgs'), orderBy('t', 'desc'), limit(n)), { includeMetadataChanges: true },
    s => cb(s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }), pend: d.metadata.hasPendingWrites })).reverse(), s.size >= n), e => err && err(errTxt(e)));
}
const tipoMsg = m => m.evento ? 'calendario' : m.sticker ? 'sticker' : m.llamada ? (m.llamada.tipo === 'video' ? 'video' : 'llamada') : m.audio ? 'audio' : m.encuesta ? 'encuesta' : m.ubic ? 'ubicacion' : m.contacto ? 'contacto' : m.foto ? 'foto' : m.video ? 'video' : m.archivo ? 'archivo' : m.lista ? 'lista' : '';
const resumenMsg = m => m.evento ? '' + m.evento.titulo : m.sticker ? 'Sticker' : m.unaVez ? (m.video ? 'Video (una vista)' : 'Foto (una vista)') : m.llamada ? (m.llamada.estado === 'ok' ? (m.llamada.tipo === 'video' ? 'Videollamada' : 'Llamada de voz') : (m.llamada.tipo === 'video' ? 'Videollamada perdida' : 'Llamada perdida')) : m.audio ? 'Nota de voz' : m.encuesta ? 'Encuesta: ' + m.encuesta.p : m.ubic ? 'Ubicación' : m.contacto ? '' + m.contacto.nombre : m.foto ? 'Foto' + (m.texto ? ': ' + m.texto : '') : m.video ? 'Video' + (m.texto ? ': ' + m.texto : '') : m.archivo ? '' + m.archivo.nombre : m.lista ? 'Lista ' + m.lista.titulo : (m.texto || '');
export async function enviarMsg(cid, m) {
  const x = { de: ME.uid, deNombre: ME.nombre, t: serverTimestamp() };
  if (m.texto) x.texto = String(m.texto).slice(0, 4000);
  if (m.foto) x.foto = m.foto;
  if (m.lista) x.lista = m.lista;
  if (m.video) x.video = m.video;
  if (m.archivo) x.archivo = m.archivo;
  if (m.resp) x.resp = m.resp;
  for (const k of ['audio', 'encuesta', 'ubic', 'contacto', 'llamada', 'evento', 'sticker', 'previa']) if (m[k]) x[k] = m[k];
  if (m.fwd) x.fwd = true;
  if (m.menc && m.menc.length) x.menc = m.menc.slice(0, 30);
  if (m.unaVez && (m.foto || m.video)) x.unaVez = true;
  if (m.prog) x.prog = true;
  // mensajes temporales: se borran solos (regla TTL de Firestore sobre "exp")
  const temp = +((CHT[cid] || {}).temp || 0); if (temp > 0) x.exp = Timestamp.fromMillis(Date.now() + temp * 1000);
  const b = writeBatch(db), ref = m.id ? doc(db, 'chats', cid, 'msgs', String(m.id)) : doc(collection(db, 'chats', cid, 'msgs'));
  b.set(ref, x);
  b.update(doc(db, 'chats', cid), { ult: { texto: resumenMsg(m).slice(0, 120), ...(tipoMsg(m) ? { ti: tipoMsg(m) } : {}), de: ME.uid, deNombre: ME.nombre, t: serverTimestamp() }, ['leido.' + ME.uid]: serverTimestamp(), n: increment(1), ['ln.' + ME.uid]: (CHN[cid] || 0) + 1 });
  // eventos que vienen: se guardan en el chat para que todos reciban el recordatorio
  if (m.evento) { const prox = [...(((CHT[cid] || {}).eventos) || []).filter(e => e.cuando > Date.now()), { mid: ref.id, titulo: String(m.evento.titulo).slice(0, 80), cuando: +m.evento.cuando }].sort((a, b) => a.cuando - b.cuando).slice(0, 8); b.update(doc(db, 'chats', cid), { eventos: prox }); }
  await rapido(b.commit()).catch(e => falla(e));
  if (!(m.llamada && m.llamada.estado === 'ok')) llamar('/mensaje', { cid, texto: resumenMsg(m).slice(0, 160), nombre: ME.nombre, ...(x.exp ? { mid: ref.id, exp: x.exp.toMillis() } : {}) }).catch(() => {});
  // el servicio de avisos recuerda el evento 15 min antes aunque nadie tenga la app abierta
  if (m.evento) llamar0('/evento', { cid, mid: ref.id, titulo: String(m.evento.titulo).slice(0, 80), cuando: +m.evento.cuando }).catch(() => {});
  return ref.id;
}
export function leerChat(cid) { return updateDoc(doc(db, 'chats', cid), { ['leido.' + ME.uid]: serverTimestamp(), ['nl.' + ME.uid]: deleteField(), ['ln.' + ME.uid]: CHN[cid] || 0 }).catch(() => {}); }
// Ajustes personales de un chat (solo para mí): silencio (true o hasta cuándo, en ms), fijo (anclado arriba), archivado,
// borrado (vaciado hasta esa hora), nl (marcado como no leído), fav / oc (mensajes destacados / borrados para mí).
export function ajusteChat(cid, campo, v) { return updateDoc(doc(db, 'chats', cid), { [campo + '.' + ME.uid]: v === undefined ? deleteField() : v }).catch(e => falla(e)); }
export function listaChat(cid, campo, mid, si) { return updateDoc(doc(db, 'chats', cid), { [campo + '.' + ME.uid]: si ? arrayUnion(mid) : arrayRemove(mid) }).catch(e => falla(e)); }
export function fijarMsg(cid, m) { return updateDoc(doc(db, 'chats', cid), { fijado: m || null }).catch(e => falla(e)); }
// Hasta 3 mensajes fijados por chat (L = [{id, texto, deNombre}])
export function fijarMsgs(cid, L) { return updateDoc(doc(db, 'chats', cid), { fijados: (L || []).slice(0, 3), fijado: null }).catch(e => falla(e)); }
// Mensajes temporales del chat: segundos (0 = desactivado)
export function tempChat(cid, seg) { return updateDoc(doc(db, 'chats', cid), { temp: +seg || 0 }).catch(e => falla(e)); }
// Foto o video de una sola vista: al cerrarla se marca como vista
export async function asistir(cid, mid, v) { try { await rapido(updateDoc(doc(db, 'chats', cid, 'msgs', mid), { ['asisten.' + ME.uid]: v || deleteField() })); } catch (e) { falla(e); } }
export function marcarVisto(cid, mid) { return updateDoc(doc(db, 'chats', cid, 'msgs', mid), { ['vistos.' + ME.uid]: true }).catch(() => {}); }
// Mensajes programados: programados/<id> {de, cid, texto, resp?, cuando (ms)}. Los manda la app (o el servicio si está cerrada).
export function watchProgramados(cb) {
  return onSnapshot(query(collection(db, 'programados'), where('de', '==', ME.uid)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => cb([]));
}
export async function programar(cid, x) {
  try { const r = await addDoc(collection(db, 'programados'), { de: ME.uid, deNombre: ME.nombre, cid, texto: String(x.texto).slice(0, 4000), cuando: +x.cuando, ...(x.resp ? { resp: x.resp } : {}), creado: serverTimestamp() }); return r.id; } catch (e) { falla(e); }
}
export async function cambiarProgramado(id, x) { try { await updateDoc(doc(db, 'programados', id), x); } catch (e) { falla(e); } }
export async function borrarProgramado(id) { try { await deleteDoc(doc(db, 'programados', id)); } catch (e) { falla(e); } }
// Manda los que ya tocan (se borra primero para que no salga doble si dos pestañas lo intentan)
const mandando = new Set();
export async function mandarProgramados(L) {
  for (const p of L || []) {
    if (p.cuando > Date.now() || mandando.has(p.id)) continue; mandando.add(p.id);
    try { await deleteDoc(doc(db, 'programados', p.id)); await enviarMsg(p.cid, { texto: p.texto, ...(p.resp ? { resp: p.resp } : {}), prog: true }); } catch (e) {} finally { setTimeout(() => mandando.delete(p.id), 60000); }
  }
}
export async function editarMsg(cid, mid, texto) { try { await updateDoc(doc(db, 'chats', cid, 'msgs', mid), { texto: String(texto).slice(0, 4000), editado: serverTimestamp() }); } catch (e) { falla(e); } }
export async function borrarParaTodos(cid, mid, ultimo) {
  try {
    const b = writeBatch(db);
    b.update(doc(db, 'chats', cid, 'msgs', mid), { borrado: true, texto: deleteField(), foto: deleteField(), video: deleteField(), archivo: deleteField(), lista: deleteField(), resp: deleteField(), audio: deleteField(), sticker: deleteField(), encuesta: deleteField(), ubic: deleteField(), contacto: deleteField(), evento: deleteField() });
    // si era el último, en la lista de chats también se ve que se eliminó
    if (ultimo) b.update(doc(db, 'chats', cid), { 'ult.texto': 'Se eliminó un mensaje', 'ult.ti': 'prohibido' });
    await rapido(b.commit());
  } catch (e) { falla(e); }
}
export async function leerMsgs(cid, ids) {
  const out = [];
  for (const id of ids) { try { const d = await getDoc(doc(db, 'chats', cid, 'msgs', id)); if (d.exists()) out.push({ id, ...d.data() }); } catch (e) {} }
  return out;
}
export function silenciarChat(cid, on) { return updateDoc(doc(db, 'chats', cid), { ['silencio.' + ME.uid]: on === true || typeof on === 'number' ? on : false }).catch(e => falla(e)); }
export async function borrarMsg(cid, mid) { try { await deleteDoc(doc(db, 'chats', cid, 'msgs', mid)); } catch (e) { falla(e); } }
// Fotos del chat en calidad original: se guardan en el servicio (Cloudflare) y el mensaje solo lleva su número.
// Cada archivo se abre con el pase de quien entró (se renueva solo) y con el chat en que está, para los que son de un chat.
const PASE = 'tc:pase'; let PA = null;
const paseMio = () => { if (!PA) try { PA = JSON.parse(localStorage.getItem(PASE) || 'null'); } catch (e) {} return PA && PA.u === miUid() && PA.exp > Date.now() ? PA : null; };
export function urlFoto(id, cid) {
  const p = paseMio(), q = new URLSearchParams(); if (p) q.set('p', p.p); if (p && cid) q.set('c', cid);
  return PUSH + '/f/' + encodeURIComponent(id) + (p ? '?' + q : '');
}
async function renovarPase() {
  const p = paseMio(), u = miUid(); if (!u || !PUSH || sinSenal() || (p && p.exp - Date.now() > 864e5)) return;
  try { const j = await llamar0('/pase', {}); if (!j || !j.p || miUid() !== u) return; PA = { u, p: j.p, exp: j.exp }; localStorage.setItem(PASE, JSON.stringify(PA)); if (!p) dispatchEvent(new Event('tc:pase')); } catch (e) {}
}
setInterval(renovarPase, 6 * 3600e3);
export async function subirFoto(blob, op) {
  if (!PUSH || !auth.currentUser) throw new Error('No hay conexión con el servicio de fotos.');
  const t = await auth.currentUser.getIdToken(), q = new URLSearchParams();
  if (op && op.dias) q.set('dias', op.dias); if (op && op.nombre) q.set('nombre', op.nombre); if (op && op.cid) q.set('cid', op.cid);
  const r = await fetch(PUSH + '/foto' + (q.toString() ? '?' + q : ''), { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': blob.type || 'image/jpeg' }, body: blob });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error(j.error === 'muy grande' ? 'La foto pesa demasiado (máximo 20 MB).' : 'No se pudo subir la foto.');
  return j;
}
// "En línea": cada persona marca la hora en que tiene la app abierta (cada 90 s).
// Doble palomita gris: el mensaje ya llegó a mi celular (se marca al recibir la lista de chats)
const entT = {};
export function entregado(cid) { if (!ME || Date.now() - (entT[cid] || 0) < 5000) return; entT[cid] = Date.now(); updateDoc(doc(db, 'chats', cid), { ['ent.' + ME.uid]: serverTimestamp() }).catch(() => {}); }
// Privacidad (solo jefes y administradores): {lect: false} quita las palomitas azules, {visto: false} quita "en línea / últ. vez"
export async function guardarInfo(info) { info = String(info || '').slice(0, 140); try { await rapido(updateDoc(doc(db, 'directorio', ME.uid), { info, infoT: serverTimestamp() })); ME.info = info; } catch (e) { falla(e); } }
export async function privacidad(x) { try { await updateDoc(doc(db, 'directorio', ME.uid), { priv: x }); } catch (e) { falla(e); } }
export function latido() { if (ME) updateDoc(doc(db, 'directorio', ME.uid), { visto: serverTimestamp() }).catch(() => {}); }
export async function espacioFotos() { return llamar('/espacio', {}); }

// ---- Lo guardado sin señal ----
// Defectos con foto: la foto necesita internet; sin señal se guarda en el celular (IndexedDB) y se manda al volver.
const esRed = e => /internet|conexi|fetch|network|subir/i.test(String(e && e.message));
const avisoDef = (lid, i, r, info) => [{ id: r.id, t: info.t || Date.now(), pn: info.pn || '', nota: info.nota || '' }, { tipo: 'def', lid, i, foto: r.id, titulo: info.titulo, cuerpo: info.cuerpo }];
export async function reportarDefecto(lid, i, blob, info) {
  if (!sinSenal()) { try { const r = await subirFoto(blob, { dias: 30 }); await rapido(extraConAviso(lid, i, 'def', ...avisoDef(lid, i, r, info))); return { ok: true }; } catch (e) { if (!esRed(e)) throw e; } }
  const L = (await cacheGet('cola:def')) || [];
  L.push({ lid, i, blob, info: { ...info, t: info.t || Date.now() }, u: miUid(), k: Date.now() + '-' + i });
  await cachePut('cola:def', L);
  return { enCola: true };
}
// Un defecto guardado antes de llevar dueño se reconoce por el nombre de quien lo reportó
const defMio = x => x.u ? esMio(x) : !x.info.pn || !ME || x.info.pn === ME.nombre;
const quitaDe = async (cola, k) => cachePut(cola, ((await cacheGet(cola)) || []).filter(y => y.k !== k));
let procesando = false;
export async function procesarPendientes() {
  if (procesando || sinSenal() || !auth.currentUser) return; procesando = true;
  try {
    await procesarChat();
    for (const x of ((await cacheGet('cola:def')) || []).filter(defMio)) {
      try { const r = await subirFoto(x.blob, { dias: 30 }), [v, av] = avisoDef(x.lid, x.i, r, x.info);
        // si la lista ya se cerró, la pieza no se puede cambiar: el aviso con su foto le llega de todos modos al jefe
        try { await rapido(extraConAviso(x.lid, x.i, 'def', v, av)); } catch (e) { if (esRed(e)) throw e; await avisoJefes(av); }
        await quitaDe('cola:def', x.k);
      } catch (e) { if (esRed(e)) break; }
    }
    for (const x of colaG().filter(esMio)) {
      if (Date.now() - x.t <= 3 * 86400e3) try { await llamar0(x.ruta, x.cuerpo); } catch (e) { continue; }
      colaS(colaG().filter(y => x.k ? y.k !== x.k : y.t !== x.t || y.ruta !== x.ruta));
    }
  } finally { procesando = false; }
}
export async function pendientesLocales() { const L = (await cacheGet('cola:def')) || [], M = (await cacheGet('cola:chat')) || []; return L.filter(defMio).length + M.filter(esMio).length + colaG().filter(esMio).length; }
// Guarda en el celular los renglones de una lista para poder abrirla sin señal (una vez por lista).
export async function precargar(id) {
  const k = 'tc:pre:' + id; try { if (localStorage.getItem(k)) return; } catch (e) {}
  try { await getDocs(sub(id, 'partes')); await getDocs(sub(id, 'marcas')); localStorage.setItem(k, '1'); } catch (e) {}
}
// Fotos de una lista finalizada: ya no se necesitan (se borran para no llenar el espacio de la nube).
export async function quitarFotos(id) {
  try { await borrarSub(id, 'fotos'); await updateDoc(lista(id), { nf: 0, nfotos: 0 }); } catch (e) {}
}
// Listas de una persona (estadísticas)
export async function listasDe(uid) {
  try { return docsDe(await getDocs(query(collection(db, 'listas'), where('asignado', '==', uid)))); } catch (e) { falla(e); }
}

// ---- Chat: escribiendo, reacciones, encuestas, salir de un grupo ----
const ultEsc = {};
export function escribiendo(cid) {   // como mucho una vez cada 4 s
  const now = Date.now(); if (now - (ultEsc[cid] || 0) < 4000 || sinSenal()) return; ultEsc[cid] = now;
  updateDoc(doc(db, 'chats', cid), { ['esc.' + ME.uid]: now }).catch(() => {});
}
export async function reaccionar(cid, mid, emoji) {
  try { await rapido(updateDoc(doc(db, 'chats', cid, 'msgs', mid), { ['reac.' + ME.uid]: emoji || deleteField() })); } catch (e) { falla(e); }
}
export async function votar(cid, mid, opciones) {   // opciones: índices elegidos ([] quita el voto)
  try { await rapido(updateDoc(doc(db, 'chats', cid, 'msgs', mid), { ['votos.' + ME.uid]: opciones && opciones.length ? opciones : deleteField() })); } catch (e) { falla(e); }
}
export async function salirGrupo(cid) {
  try { await updateDoc(doc(db, 'chats', cid), { miembros: arrayRemove(ME.uid) }); } catch (e) { falla(e); }
}
// Fotos, videos, archivos y notas de voz del chat. Sin señal se guardan en el celular y se mandan al volver.
// x = {tipo: 'foto'|'video'|'archivo'|'audio', nombre, ct, w, h, dur, texto, resp}
function msgCon(x, r, bytes) {
  const m = { texto: x.unaVez ? '' : x.texto || '' }; if (x.resp) m.resp = x.resp; if (x.unaVez) m.unaVez = true;
  if (x.tipo === 'foto') m.foto = { id: r.id, w: x.w || 0, h: x.h || 0, bytes };
  else if (x.tipo === 'video') m.video = { id: r.id, bytes, ct: x.ct || '' };
  else if (x.tipo === 'audio') m.audio = { id: r.id, bytes, ct: x.ct || '', dur: x.dur || 0, ...(x.onda ? { onda: String(x.onda).slice(0, 48) } : {}) };
  else m.archivo = { id: r.id, nombre: x.nombre || 'archivo', bytes, ct: x.ct || '' };
  return m;
}
const nombreDe = x => x.unaVez ? { dias: 14, ...(x.tipo === 'foto' ? {} : { nombre: 'video.mp4' }) } : x.tipo === 'foto' ? null : { nombre: x.nombre || (x.tipo === 'audio' ? 'nota-de-voz.webm' : x.tipo === 'video' ? 'video.mp4' : 'archivo') };
export async function mandarArchivo(cid, blob, x) {
  if (!sinSenal()) {
    try { const r = await subirFoto(blob, { ...nombreDe(x), cid }); await enviarMsg(cid, msgCon(x, r, blob.size)); return { ok: true }; }
    catch (e) { if (!/internet|conexi|fetch|network|subir/i.test(String(e && e.message))) throw e; }
  }
  const L = (await cacheGet('cola:chat')) || [];
  L.push({ cid, blob, x, u: miUid(), k: Date.now() + '-' + Math.random().toString(36).slice(2, 6) });
  await cachePut('cola:chat', L);
  return { enCola: true };
}
export async function pendientesChat(cid) { return ((await cacheGet('cola:chat')) || []).filter(y => esMio(y) && (!cid || y.cid === cid)).map(y => ({ k: y.k, tipo: y.x.tipo, nombre: y.x.nombre || '', texto: y.x.texto || '' })); }
async function procesarChat() {
  for (const y of ((await cacheGet('cola:chat')) || []).filter(esMio)) {
    try { const r = await subirFoto(y.blob, { ...nombreDe(y.x), cid: y.cid }); await enviarMsg(y.cid, msgCon(y.x, r, y.blob.size)); await quitaDe('cola:chat', y.k); } catch (e) { if (esRed(e)) break; }
  }
}

// ---- Llamadas de voz y video: Firestore solo pasa los datos para que los dos celulares se conecten ----
const msDe = t => t && t.toMillis ? t.toMillis() : (typeof t === 'number' ? t : 0);
export const nuevaLlamadaId = () => doc(collection(db, 'llamadas')).id;
export async function ponerLlamada(id, x) { try { await setDoc(doc(db, 'llamadas', id), { ...x, t: serverTimestamp() }); } catch (e) { falla(e); } }
export async function cambiarLlamada(id, x) {
  const u = {}; for (const [k, v] of Object.entries(x)) u[k] = (k === 'inicio' || k === 'fin') && v === true ? serverTimestamp() : v;
  await updateDoc(doc(db, 'llamadas', id), u);
}
export function watchLlamada(id, cb) { return onSnapshot(doc(db, 'llamadas', id), s => cb(s.exists() ? { id: s.id, ...s.data({ serverTimestamps: 'estimate' }) } : null), () => {}); }
// al terminar, quien llamó borra la llamada para que no se junten (las rutas de red ya no sirven)
export async function borrarLlamada(id) {
  try { const s = await getDocs(collection(db, 'llamadas', id, 'ice')); await Promise.all(s.docs.map(d => deleteDoc(d.ref))); await deleteDoc(doc(db, 'llamadas', id)); } catch (e) {}
}
export async function ponerIce(id, c) { await addDoc(collection(db, 'llamadas', id, 'ice'), { de: ME.uid, c }); }
export function watchIce(id, cb) { return onSnapshot(collection(db, 'llamadas', id, 'ice'), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => {}); }
export function watchEntrantes(cb) {
  if (!ME) return () => {};
  // se consulta por "quienes" (lo que las reglas permiten leer) y aquí se quedan solo las que me están sonando
  const yo = ME.uid;
  return onSnapshot(query(collection(db, 'llamadas'), where('quienes', 'array-contains', yo)),
    s => cb(s.docs.filter(d => !d.metadata.hasPendingWrites && (d.data().sonando || []).includes(yo))
      .map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, ...x, t: msDe(x.t) }; })),
    e => console.warn('llamadas:', e && e.message));
}
// ---- Llamadas grupales (malla: cada quien se conecta directo con cada uno) ----
// llamadas/<id> {grupo: true, en: [quienes están dentro]}; pares/<de>_<para> {offer, answer}; icg/<auto> {de, para, c}
export async function unirmeLlamada(id) { await updateDoc(doc(db, 'llamadas', id), { en: arrayUnion(ME.uid), sonando: arrayRemove(ME.uid) }); }
export async function salirLlamada(id, ultimo) { try { await updateDoc(doc(db, 'llamadas', id), { en: arrayRemove(ME.uid), sonando: arrayRemove(ME.uid), ...(ultimo ? { estado: 'terminada', sonando: [] } : {}) }); } catch (e) {} }
export async function leerLlamada(id) { try { const d = await getDoc(doc(db, 'llamadas', id)); return d.exists() ? { id, ...d.data() } : null; } catch (e) { return null; } }
export async function ponerPar(id, para, x) { await setDoc(doc(db, 'llamadas', id, 'pares', ME.uid + '_' + para), { de: ME.uid, para, ...x }); }
export async function responderPar(id, de, answer) { await updateDoc(doc(db, 'llamadas', id, 'pares', de + '_' + ME.uid), { answer }); }
export function watchPares(id, cb) {   // las que me mandan a mí y las que yo mandé (para ver las respuestas)
  const a = onSnapshot(query(collection(db, 'llamadas', id, 'pares'), where('para', '==', ME.uid)), s => cb(s.docs.map(d => ({ k: d.id, ...d.data() }))), () => {});
  const b = onSnapshot(query(collection(db, 'llamadas', id, 'pares'), where('de', '==', ME.uid)), s => cb(s.docs.map(d => ({ k: d.id, ...d.data() }))), () => {});
  return () => { a(); b(); };
}
export async function ponerIceG(id, para, c) { await addDoc(collection(db, 'llamadas', id, 'icg'), { de: ME.uid, para, c }); }
export function watchIceG(id, cb) { return onSnapshot(query(collection(db, 'llamadas', id, 'icg'), where('para', '==', ME.uid)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => {}); }
export function avisarLlamada(cid, tipo, id) {
  llamar0('/mensaje', { cid, texto: tipo === 'video' ? 'Te está haciendo una videollamada' : 'Te está llamando', nombre: ME.nombre }).catch(() => {});
  if (id) llamar0('/llamada', { cid, id, nombre: ME.nombre, video: tipo === 'video' }).catch(() => {});   // timbre en la app de Android aunque esté cerrada
}
export function finLlamadaAviso(cid, id) { llamar0('/llamada', { cid, id, fin: true }).catch(() => {}); }
// ---- App de Android: avisos nativos (Firebase Cloud Messaging) ----
let NATIVO = false;
export async function activarNativo(min) {
  const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications;
  if (!window.tcNativa || !P || !auth.currentUser) return null;
  try {
    let st = await P.checkPermissions(); if (st.receive !== 'granted') st = await P.requestPermissions();
    if (st.receive !== 'granted') return 'denegado';
    await P.createChannel({ id: 'mensajes', name: 'Mensajes y avisos', description: 'Chat, listas nuevas y avisos del encargado', importance: 5, visibility: 1, vibration: true }).catch(() => {});
    if (!NATIVO) {
      NATIVO = true;
      P.addListener('registration', t => { llamar0('/suscribir-fcm', { token: t.value, min: min || 20 }).catch(() => {}); });
      P.addListener('pushNotificationActionPerformed', a => { const u = String((a.notification && a.notification.data && a.notification.data.url) || ''); const i = u.indexOf('#'); if (i >= 0) location.hash = u.slice(i); });
    }
    await P.register();
    guardarSesionNativa();
    return 'ok';
  } catch (e) { console.warn('avisos nativos', e); return null; }
}
// la app de Android guarda la sesión para poder "Responder" y "Marcar como leído" desde el aviso sin abrirla
export function guardarSesionNativa() {
  try { const T = window.Capacitor.Plugins.Tc, u = auth.currentUser; if (T && u && ME) T.guardarSesion({ refresh: u.refreshToken || '', uid: u.uid, nombre: ME.nombre || '' }); } catch (e) {}
}
export function cerrarSesionNativa() { try { window.Capacitor.Plugins.Tc.cerrarSesion(); } catch (e) {} }
export function quitarAvisosNativos() { try { const P = window.Capacitor.Plugins.PushNotifications; P.removeAllDeliveredNotifications(); } catch (e) {} }
// Servidores para las llamadas: el servicio de avisos pide a Cloudflare un acceso temporal (24 h) al servidor TURN,
// que conecta los dos celulares aunque estén en redes distintas o con datos móviles. Se guarda 12 h.
let TURN = null;
export async function servidoresLlamada() {
  const base = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  try {
    if (!TURN || Date.now() - TURN.t > 12 * 3600e3) {
      const j = await Promise.race([llamar0('/turn', {}), new Promise(r => setTimeout(() => r(null), 5000))]);
      if (j && Array.isArray(j.iceServers)) TURN = { t: Date.now(), s: j.iceServers };
    }
    if (TURN) return TURN.s.map(x => ({ ...x, urls: [].concat(x.urls).filter(u => !/:53(\?|$)/.test(u)) })).filter(x => x.urls.length);   // el puerto 53 lo bloquean los navegadores
  } catch (e) {}
  return base;
}

// ---- Devolución de ropa: se escanea en la computadora y llega en vivo al celular ----
// ropa/<sid> {de, deNombre, creada, act, estado: 'activa'|'terminada', tanda, n (piezas), ok (acomodadas)}
// ropa/<sid>/esc/<eid> {c (código), id, ta (talla), tanda, l [[pasillo, cara, tramo, nivel], …], d (descripción), t, ok?, okPor?}
const rsDe = d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }), pend: d.metadata.hasPendingWrites });
export function watchRopa(cb) {
  const q = ME.jefe ? query(collection(db, 'ropa'), orderBy('creada', 'desc'), limit(60)) : query(collection(db, 'ropa'), where('de', '==', ME.uid));
  return onSnapshot(q, { includeMetadataChanges: true }, s => cb(s.docs.map(rsDe).sort((a, b) => ms0(b.creada) - ms0(a.creada))), e => cb(null, errTxt(e)));
}
const ms0 = t => (t && t.toMillis ? t.toMillis() : +t || 0);
// Sesiones de ropa desde una fecha (para Historial): sin el límite de 60 de la vista en vivo
export async function ropaDesde(desde, srv) { try { const s = await leer(srv)(desde ? query(collection(db, 'ropa'), where('creada', '>=', new Date(desde))) : collection(db, 'ropa')); return s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ms0(b.creada) - ms0(a.creada)); } catch (e) { falla(e); } }
export function watchRopaEsc(sid, cb) {
  return onSnapshot(query(collection(db, 'ropa', sid, 'esc'), orderBy('t')), { includeMetadataChanges: true },
    s => cb(s.docs.map(d => ({ ...d.data({ serverTimestamps: 'estimate' }), eid: d.id, pend: d.metadata.hasPendingWrites }))), e => cb(null, errTxt(e)));
}
export async function ropaNueva() {
  try { const r = await addDoc(collection(db, 'ropa'), { de: ME.uid, deNombre: ME.nombre, creada: serverTimestamp(), act: serverTimestamp(), estado: 'activa', tanda: 1, n: 0, ok: 0 }); return r.id; } catch (e) { falla(e); }
}
export function ropaEscanear(sid, x) {
  const b = writeBatch(db), ref = doc(collection(db, 'ropa', sid, 'esc'));
  b.set(ref, { c: x.c, id: x.id, ta: x.ta, tanda: x.tanda, l: JSON.stringify(x.l || []), d: x.d || '', t: serverTimestamp(), por: ME.uid });
  b.update(doc(db, 'ropa', sid), { n: increment(1), act: serverTimestamp() });
  b.commit().catch(() => {});
  return ref.id;
}
export async function ropaDeshacer(sid, eid, ok) {
  const b = writeBatch(db); b.delete(doc(db, 'ropa', sid, 'esc', eid));
  b.update(doc(db, 'ropa', sid), { n: increment(-1), ...(ok ? { ok: increment(-1) } : {}), act: serverTimestamp() });
  await rapido(b.commit()).catch(e => falla(e));
}
// ms = tiempo activo de la sesión; dia = lo que suma al tiempo del día de la persona
export function ropaTiempo(sid, ms, dia = 0) {
  try { const b = writeBatch(db); if (ms > 0) b.update(doc(db, 'ropa', sid), { tact: increment(Math.round(ms)) });
    if (dia > 0 && !ME.jefe) sumaProd(b, sid, { act: Math.round(dia) });
    b.commit().catch(() => {}); } catch (e) {}
}
export async function ropaTanda(sid, n) { await rapido(updateDoc(doc(db, 'ropa', sid), { tanda: n, act: serverTimestamp() })).catch(e => falla(e)); }
export async function ropaAcomodar(sid, eids, si) {
  const b = writeBatch(db);
  const t = Date.now(), h = arrayUnion({ a: si ? 'Ubicado' : 'Deshizo', pn: ME.nombre, t });
  eids.forEach(e => b.update(doc(db, 'ropa', sid, 'esc', e), si ? { ok: serverTimestamp(), okPor: ME.uid, h } : { ok: deleteField(), okPor: deleteField(), h }));
  b.update(doc(db, 'ropa', sid), { ok: increment(si ? eids.length : -eids.length), act: serverTimestamp() });
  if (!ME.jefe) { const q = si ? eids.length : -eids.length; sumaProd(b, sid, { pz: q, ropa: q }); }
  await rapido(b.commit()).catch(e => falla(e));
}
// TXT de la devolución: txt {t, f (firma de las piezas)} = ya se descargó; txtPide {t, f} = el celular le pide a la computadora que lo baje
export async function ropaTxt(sid, f) { await rapido(updateDoc(doc(db, 'ropa', sid), { txt: { t: serverTimestamp(), f }, txtPide: deleteField() })).catch(e => falla(e)); }
export async function ropaPideTxt(sid, f) { await rapido(updateDoc(doc(db, 'ropa', sid), { txtPide: { t: serverTimestamp(), f } })).catch(e => falla(e)); }
export async function ropaCancelar(sid) { await rapido(updateDoc(doc(db, 'ropa', sid), { estado: 'terminada', cancelada: true, fin: serverTimestamp() })).catch(e => falla(e)); }
export async function ropaTerminar(sid, si = true) { await rapido(updateDoc(doc(db, 'ropa', sid), { estado: si ? 'terminada' : 'activa', fin: si ? serverTimestamp() : deleteField(), ...(si ? {} : { cancelada: deleteField() }) })).catch(e => falla(e)); }
export async function ropaReasignar(sid, u) { await rapido(updateDoc(doc(db, 'ropa', sid), { de: u.uid, deNombre: u.nombre, act: serverTimestamp() })).catch(e => falla(e)); }   // solo el jefe: la sesión pasa al celular de otra persona

// ---- Vista previa de enlaces y texto de notas de voz (servicio de avisos) ----
export async function previa(url) { const r = await llamar0('/previa', { url }); if (r && r.error) throw new Error(r.error); return r; }
export async function transcribir(id, cid) { const r = await llamar0('/transcribir', { id, cid }); if (r && r.error) throw new Error(r.error); return r; }
export async function ropaBorrar(sid) {   // solo sesiones vacías (lo hace el jefe)
  const e = await getDocs(query(collection(db, 'ropa', sid, 'esc'), limit(1))); if (!e.empty) return;
  await deleteDoc(doc(db, 'ropa', sid));
}
export async function ropaEscDe(sid) {   // lectura única de las piezas de una sesión (para el jefe)
  const s = await getDocs(query(collection(db, 'ropa', sid, 'esc'), orderBy('t')));
  return s.docs.map(d => ({ ...d.data({ serverTimestamps: 'estimate' }), eid: d.id }));
}
export async function ropaBorrarSesion(sid) {   // el jefe borra la sesión completa con sus piezas (permanente)
  const e = await getDocs(collection(db, 'ropa', sid, 'esc')), ids = e.docs.map(d => d.ref);
  for (let i = 0; i < ids.length; i += 400) { const b = writeBatch(db); ids.slice(i, i + 400).forEach(r => b.delete(r)); await b.commit(); }
  await deleteDoc(doc(db, 'ropa', sid));
}
export async function ropaDescartar(sid, eids) {   // nueva sesión sin guardar: se borra lo escaneado
  for (let i = 0; i < eids.length; i += 400) { const b = writeBatch(db); eids.slice(i, i + 400).forEach(e => b.delete(doc(db, 'ropa', sid, 'esc', e))); if (i + 400 >= eids.length) b.update(doc(db, 'ropa', sid), { n: 0, ok: 0, estado: 'terminada', fin: serverTimestamp() }); await b.commit(); }
}
// Códigos de barras de las etiquetas de ropa que la app aprendió: codigos/<código> {id, ta, por, t}
// null = nadie lo ha capturado; undefined = no se pudo saber (sin señal y no está en este celular)
export async function codigo(c) { const r = doc(db, 'codigos', String(c));   // con mala señal no se queda esperando: a los 4 s usa lo que haya en el celular
  try { const d = await Promise.race([getDoc(r), new Promise((_, no) => setTimeout(no, 4000))]).catch(() => getDocFromCache(r)); return d.exists() ? d.data() : d.metadata && d.metadata.fromCache ? undefined : null; } catch (e) { return undefined; } }
export async function guardarCodigo(c, x) { try { await rapido(setDoc(doc(db, 'codigos', String(c)), { id: String(x.id), ta: String(x.ta), por: ME.uid, t: serverTimestamp() })); } catch (e) { falla(e); } }
