// Pruebas de firestore.rules: el jefe, un administrador y dos colaboradores usan la app de verdad (api-firebase.js)
// contra el emulador de Firestore, con datos inventados. Correr: npm install && npm test (necesita Java y Python).
import fs from 'fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  collection,
  arrayUnion,
  increment,
  writeBatch,
  serverTimestamp,
  deleteDoc,
} from 'firebase/firestore';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location = { search: '', href: 'http://x/', origin: 'http://x' };
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
const D = {};
globalThis.__fs = (u, app) => {
  const d = getFirestore(app);
  connectFirestoreEmulator(d, '127.0.0.1', 8085, { mockUserToken: { sub: u } });
  D[u] = d;
  return d;
};
const env = await initializeTestEnvironment({
  projectId: 'demo-reglas',
  firestore: { rules: fs.readFileSync(new URL('./app/firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8085 },
});
await env.clearFirestore();
await env.withSecurityRulesDisabled(async c => {
  const s = (p, x) => setDoc(doc(c.firestore(), p), x);
  await s('jefes/J', { nombre: 'Jefe' });
  await s('jefes/D', { nombre: 'Del', delegado: true });
  await s('usuarios/D', { nombre: 'Del', activo: true });
  await s('usuarios/A', { nombre: 'Ana', activo: true });
  await s('usuarios/B', { nombre: 'Beto', activo: true });
});
const de = async (u, x) => {
  const m = await import('./app/api.mjs?u=' + u);
  m.__yo({ uid: u, nombre: x.nombre, ...x });
  return m;
};
const J = await de('J', { nombre: 'Jefe', jefe: true }),
  DL = await de('D', { nombre: 'Del', jefe: true, delegado: true }),
  A = await de('A', { nombre: 'Ana', jefe: false, activo: true }),
  B = await de('B', { nombre: 'Beto', activo: true });
const lee = async p => {
  let r;
  await env.withSecurityRulesDisabled(async c => {
    r = (await getDoc(doc(c.firestore(), p))).data();
  });
  if (p.startsWith('prod/') && r && r.s && !globalThis.__crudo) {
    r = { ...r };
    for (const y of Object.values(r.s)) for (const c in y) r[c] = (+r[c] || 0) + (+y[c] || 0);
  }
  return r;
};
const dia0 = () => {
  const k = new Date();
  return k.getFullYear() + String(k.getMonth() + 1).padStart(2, '0') + String(k.getDate()).padStart(2, '0');
};
let ok = 0,
  mal = 0;
const t = async (n, f, neg) => {
  let e = null;
  try {
    const r = await f();
    if (r === false) e = 'resultado inesperado';
  } catch (x) {
    e = x.message || x.code;
  }
  const bien = neg ? !!e && e !== 'resultado inesperado' : !e;
  bien ? ok++ : mal++;
  console.log(bien ? 'OK ' : 'MAL', n, bien ? '' : e || '(se permitió)');
};
const { resumen } = await import('./app/comun.js');
const L = rec => ({
  t: 'X',
  b: '1',
  c: ['ID', 'PIEZAS'],
  r: [
    ['1', '2'],
    ['2', '1'],
    ['3', '3'],
  ],
  ...(rec ? { modo: 'rec' } : {}),
});
const hazlo = async (api, quien, rec) => {
  const d = L(rec);
  const id = await api.crearLista(d, { uid: 'A', nombre: 'Ana' }, null, rec ? {} : {});
  return [id, d];
};
const [l1, d1] = await hazlo(J, 'J');
const M = {};
const marca = (id, d, api, i, m, pz = 0, tipo = 'cal') => {
  M[id] = M[id] || {};
  M[id][i] = m;
  return api.marcar(id, { [i]: m }, resumen(d, M[id]), { t0: 1, t1: 2, act: 3 }, { pz, act: 1000, tipo });
};
await t('jefe crea la lista y guarda las piezas por renglón', async () => JSON.stringify((await lee('listas/' + l1)).cant) === '[2,1,3]');
await t('colaborador marca, corrige y desmarca', async () => {
  await marca(l1, d1, A, 0, { U: 2 }, 2);
  await marca(l1, d1, A, 0, { U: 1, B: 1 }, 0);
  await marca(l1, d1, A, 0, {}, -2);
  await marca(l1, d1, A, 0, { N: 2 }, 2);
});
await t('foto de evidencia y defecto', async () => {
  await A.evidencia(l1, 0, { id: 'f', t: 1 });
  await A.extraMarca(l1, 0, 'def', { id: 'd', t: 1, pn: 'Ana' });
  await A.evidencia(l1, 2, { id: 'f2' });
  await A.extraMarca(l1, 2, 'def', null);
});
await t('evidencia antes de marcar no estorba', () => marca(l1, d1, A, 2, { U: 3 }, 3));
await t('varios renglones en una sola escritura', async () => {
  M[l1][1] = { U: 1 };
  M[l1][2] = { B: 3 };
  await A.marcar(l1, { 1: { U: 1 }, 2: { B: 3 } }, resumen(d1, M[l1]), null, { pz: 1, act: 0, tipo: 'cal' });
});
await t('productividad guardada', async () => {
  const k = new Date();
  const x = await lee('prod/A_' + k.getFullYear() + String(k.getMonth() + 1).padStart(2, '0') + String(k.getDate()).padStart(2, '0'));
  return x.pz === 6;
});
await t('Recalcular da lo mismo', async () => {
  const m = new Date().setHours(0, 0, 0, 0),
    r = await J.calcularDia({ L: [{ id: l1, tipo: 'cal' }], ropaIds: [], nombres: { Ana: 'A' }, ini: m, fin: m + 864e5 });
  await J.guardarDia(
    dia0(),
    Object.entries(r.R).map(([uid, q]) => ({ uid, n: 'Ana', antes: { pz: 6 }, queda: q })),
  );
  const x = await lee('prod/A_' + dia0());
  return r.R.A.pz === 6 && x.pz === 6 && x.rec.length === 1 && x.rec[0].por === 'J';
});
await t('Recalcular no pisa piezas nuevas y dice a quién no guardó', async () => {
  const q = { cal: 1, bou: 0, ped: 0, ropa: 0, act: 0, pz: 1 },
    a = await lee('prod/A_' + dia0()),
    v = pz => ({ cal: pz, pz });
  const no = await J.guardarDia(dia0(), [
    { uid: 'A', n: 'Ana', antes: v(5), queda: q },
    { uid: 'B', n: 'Beto', antes: v(0), queda: { pz: 0 } },
  ]);
  const x = await lee('prod/A_' + dia0()),
    y = await lee('prod/B_' + dia0());
  return no.join() === 'A' && x.pz === a.pz && x.pz === 6 && y.rec.length === 1;
});
await t('código de proveedor: el colaborador lo captura y otro lo reconoce', async () => {
  if ((await B.codigo('7509999999991')) !== null) return false;
  await A.guardarCodigo('7509999999991', { id: '1312580', ta: '03' });
  const x = await B.codigo('7509999999991');
  return x.id === '1312580' && x.ta === '03' && x.por === 'A';
});
await t('jefe corrige una marca y el colaborador sigue', async () => {
  await J.marcar(l1, { 1: { N: 1 } }, null, null, null);
  await marca(l1, d1, A, 1, { U: 1 }, 0);
});
await t('colaborador termina', () => A.terminarLista(l1, resumen(d1, M[l1])));
await t('ya terminada no se puede marcar', () => marca(l1, d1, A, 1, { N: 1 }), 1);
await t('jefe cierra: total correcto, sin corrección', async () => (await J.cerrarRevisada(l1)) === null);
await t('jefe regresa la lista y el colaborador termina otra vez', async () => {
  await J.regresarActiva(l1);
  M[l1][1] = { U: 1 };
  await marca(l1, d1, A, 1, { U: 1 }, 0);
  await A.terminarLista(l1, resumen(d1, M[l1]));
});
const [l2, d2] = await hazlo(DL, 'D', 1);
await t('Esperan a bodega: Ya llegó y Deshacer del colaborador (regresa la solicitud que el jefe ya había pedido)', async () => {
  const [l9, d9] = await hazlo(J, 'J', 1);
  await marca(l9, d9, A, 0, { B: 2 }, 0, 'bou');
  await A.extraMarca(l9, 0, 'sol', { b: 'TAPANCO', q: 2, t: 5, pn: 'Ana' });
  await DL.resolverSolicitud(l9, 0, 'sol');
  const so = (await lee('listas/' + l9 + '/marcas/0')).sol;
  await marca(l9, d9, A, 0, { U: 2 }, 2, 'bou');
  await A.extraMarca(l9, 0, 'sol', null);
  const x = await lee('listas/' + l9 + '/marcas/0');
  if (x.sol || x.m.U !== 2) return false;
  await marca(l9, d9, A, 0, { B: 2 }, -2, 'bou');
  await A.extraMarca(l9, 0, 'sol', so);
  const y = await lee('listas/' + l9 + '/marcas/0');
  return y.m.B === 2 && y.sol.est === 'sol' && y.sol.jn === so.jn;
});
await t('recolección: solicitar, resolver y terminar', async () => {
  await marca(l2, d2, A, 0, { B: 2 }, 0, 'bou');
  await A.extraMarca(l2, 0, 'sol', { b: 'TAPANCO', q: 2 });
  await DL.resolverSolicitud(l2, 0, 'sol');
  await DL.resolverSolicitud(l2, 0, 'ent');
  M[l2][0] = { U: 2 };
  await marca(l2, d2, A, 1, { N: 1 }, 1, 'bou');
  await marca(l2, d2, A, 2, { U: 3 }, 3, 'bou');
  await A.terminarLista(l2, resumen(d2, M[l2]), 'rec');
});
const [l3, d3] = await hazlo(J, 'J');
await t('mentir en el resumen al terminar: se acepta el envío pero el jefe lo corrige al cerrar', async () => {
  await updateDoc(doc(D.A, 'listas/' + l3), { estado: 'finalizada', terminadaPor: 'Ana', res: { tot: 6, U: 6, B: 0, N: 0, pend: 0, ids: 3, idsPend: 0 } });
  const r = await J.cerrarRevisada(l3),
    x = await lee('listas/' + l3);
  return r.res.pend === 6 && x.res.U === 0 && x.bit.at(-1).a.includes('corrigió');
});
const [l4, d4] = await hazlo(J, 'J');
const m4 = doc(D.A, 'listas', l4, 'marcas', '0');
await t('más piezas que las del renglón', () => setDoc(m4, { m: { U: 3, B: 0, N: 0 }, por: 'A' }, { merge: true }), 1);
await t('renglón que no existe', () => setDoc(doc(D.A, 'listas', l4, 'marcas', '9'), { m: { U: 1 }, por: 'A' }, { merge: true }), 1);
await marca(l4, d4, A, 0, { U: 1 }, 1);
await t('borrar la bitácora', () => updateDoc(m4, { h: [], por: 'A' }), 1);
await t('cambiar lo anterior de la bitácora', () => updateDoc(m4, { h: [{ m: { U: 2 }, pn: 'Otro', t: 1 }], por: 'A' }), 1);
await t('bitácora a nombre de otro', () => updateDoc(m4, { h: arrayUnion({ m: { U: 2 }, pn: 'Beto', u: 'B', t: 5 }), por: 'A' }), 1);
await t('acreditar piezas a otro (s)', () => updateDoc(m4, { h: arrayUnion({ m: { U: 2 }, pn: 'Ana', s: 'B', t: 6 }), por: 'A' }), 1);
await t('app anterior (bitácora sin u) sigue guardando', () =>
  setDoc(m4, { m: { U: 2, B: 0, N: 0 }, por: 'A', pn: 'Ana', h: arrayUnion({ m: { U: 2 }, pn: 'Ana', t: 7 }) }, { merge: true }),
);
await t('cambiar el total de la lista', () => updateDoc(doc(D.A, 'listas', l4), { res: { tot: 99, U: 99, B: 0, N: 0, pend: 0 } }), 1);
await t('cambiar las piezas por renglón', () => updateDoc(doc(D.A, 'listas', l4), { cant: [99, 99, 99] }), 1);
const dia = n => {
    const k = new Date(Date.now() + n * 864e5);
    return k.getFullYear() + String(k.getMonth() + 1).padStart(2, '0') + String(k.getDate()).padStart(2, '0');
  },
  pr = (n, x) => setDoc(doc(D.B, 'prod', 'B_' + dia(n)), { uid: 'B', d: dia(n), ...x }, { merge: true });
await t('productividad de hoy y de hace 3 días sin señal', async () => {
  await pr(0, { pz: increment(5) });
  await pr(-3, { pz: increment(5) });
});

const pt = (u, n, k, x, sk = k) => setDoc(doc(D[u], 'prod', u + '_' + dia(n)), { uid: u, d: dia(n), sk, s: { [k]: x } }, { merge: true });
await t('por partes: suma, corrige y reenvía', async () => {
  await pt('B', 0, 'a_L1', { pz: 5, cal: 5 });
  await pt('B', 0, 'a_L1', { pz: 9, cal: 9 });
  await pt('B', 0, 'a_L1', { pz: 9, cal: 9 });
  await pt('B', 0, 'a_L2', { act: 500 });
  await pt('B', 0, 'a_L1', { pz: 7, cal: 7 });
  return (await lee('prod/B_' + dia(0))).pz === 12;
});
await t('por partes: hace 3 días sin señal', () => pt('B', -3, 'a_L1', { pz: 4 }));
await t('por partes: 2,500 de golpe', () => pt('B', 0, 'a_L3', { pz: 2500 }), 1);
await t('por partes: cambiar otra parte de la que se dice', () => pt('B', 0, 'a_L4', { pz: 5 }, 'a_L1'), 1);
await t('por partes: sin decir cuál', () => setDoc(doc(D.B, 'prod', 'B_' + dia(0)), { uid: 'B', d: dia(0), s: { zz: { pz: 5 } } }, { merge: true }), 1);
await t('por partes: dos a la vez', () => setDoc(doc(D.B, 'prod', 'B_' + dia(0)), { uid: 'B', d: dia(0), sk: 'x1', s: { x1: { pz: 5 }, x2: { pz: 5 } } }, { merge: true }), 1);
await t('por partes: texto en lugar de piezas', () => pt('B', 0, 'a_L5', { pz: '9' }), 1);
await t('por partes: de otra persona', () => setDoc(doc(D.B, 'prod', 'A_' + dia(0)), { uid: 'A', d: dia(0), sk: 'q', s: { q: { pz: 5 } } }, { merge: true }), 1);
await t('por partes: hace 20 días sin señal', () => pt('B', -20, 'a_L1', { pz: 5 }));
await t('por partes: hace 40 días', () => pt('B', -40, 'a_L1', { pz: 5 }), 1);
await t('por partes: celular con versión anterior suma encima', async () => {
  const a = (await lee('prod/B_' + dia(0))).pz;
  await pr(0, { pz: increment(3) });
  return (await lee('prod/B_' + dia(0))).pz === a + 3;
});
await t('productividad de hace 20 días sin señal (versión vieja)', () => pr(-20, { pz: increment(5) }));
await t('productividad de hace 40 días', () => pr(-40, { pz: 5 }), 1);
await t('5,000 piezas de golpe', () => pr(0, { pz: 5000 }), 1);
// lista anterior, sin piezas por renglón
await env.withSecurityRulesDisabled(async c => {
  const s = (p, x) => setDoc(doc(c.firestore(), p), x);
  await s('listas/V', { asignado: 'A', estado: 'activa', res: { tot: 6, U: 0, B: 0, N: 0, pend: 6 } });
  await s('listas/V/marcas/0', { m: { U: 1, B: 1 }, por: 'A', h: [{ m: { U: 1 }, pn: 'Ana', t: 1 }] });
});
await t('lista anterior: marcar, terminar y cerrar igual que antes', async () => {
  const d = L();
  await marca('V', d, A, 0, { U: 2 }, 1);
  await marca('V', d, A, 1, { U: 1 }, 1);
  await marca('V', d, A, 2, { U: 3 }, 3);
  await A.terminarLista('V', resumen(d, M.V));
  return (await J.cerrarRevisada('V')) === null;
});
// administradores
const [l5] = await hazlo(DL, 'D');
await t('administrador activo: ve listas y su ficha', async () => {
  await getDocs(collection(D.D, 'listas'));
  return (await getDoc(doc(D.D, 'jefes/D'))).exists();
});
await t('colaborador consulta si es administrador (no lo es)', async () => !(await getDoc(doc(D.A, 'jefes/A'))).exists());
await J.activarUsuario('D', false);
await t('desactivado: ver listas', () => getDocs(collection(D.D, 'listas')), 1);
await t('desactivado: su ficha de administrador', () => getDoc(doc(D.D, 'jefes/D')), 1);
await t('desactivado: borrar lista', () => deleteDoc(doc(D.D, 'listas', l5)), 1);
await t('desactivado: reactivarse', () => updateDoc(doc(D.D, 'usuarios/D'), { activo: true }), 1);
await t('desactivado: cambiar su ficha de administrador', () => updateDoc(doc(D.D, 'jefes/D'), { nombre: 'x' }), 1);
await t('desactivado: sí ve su propia ficha de colaborador', async () => (await getDoc(doc(D.D, 'usuarios/D'))).data().activo === false);
await J.activarUsuario('D', true);
await t('reactivado: vuelve a entrar', () => getDocs(collection(D.D, 'listas')));
await t('jefe principal sigue con todo (no tiene ficha de colaborador)', async () => {
  await getDocs(collection(D.J, 'listas'));
  await J.hacerAdmin({ uid: 'B', nombre: 'Beto' }, true);
  await J.hacerAdmin({ uid: 'B' }, false);
});
await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), 'usuarios/D')));
await t('administrador sin ficha de colaborador no se queda fuera', () => getDocs(collection(D.D, 'listas')));
await t('lista de 450 renglones: 400 marcas de golpe y terminar', async () => {
  const d = { t: 'G', c: ['ID', 'PIEZAS'], r: Array.from({ length: 450 }, (_, i) => [String(i), String(1 + (i % 3))]) };
  const id = await J.crearLista(d, { uid: 'A', nombre: 'Ana' });
  const q = i => 1 + (i % 3),
    S = {};
  const tanda = (a, b) => {
    const c = {};
    for (let i = a; i < b; i++) S[i] = c[i] = { N: q(i) };
    return A.marcar(id, c, resumen(d, S), null, { pz: b - a, act: 0, tipo: 'cal' });
  };
  await tanda(0, 400);
  await tanda(400, 450);
  await A.terminarLista(id, resumen(d, S));
  return (await J.cerrarRevisada(id)) === null;
});
await t('un renglón con 60 cambios seguidos', async () => {
  const id = await J.crearLista(L(), { uid: 'A', nombre: 'Ana' });
  for (let k = 0; k < 60; k++) await marca(id, L(), A, 0, k % 2 ? { U: 2 } : { N: 1 }, 0);
  return (await lee('listas/' + id + '/marcas/0')).h.length === 60;
});
// ---- lo que cambió en los grupos 1 y 2
const cuantos = async () => {
  let n;
  await env.withSecurityRulesDisabled(async c => {
    n = (await getDocs(collection(c.firestore(), 'avisosbod'))).size;
  });
  return n;
};
const [g1] = await hazlo(J, 'J', 1),
  av = { tipo: 'sol', lid: g1, i: 0, titulo: 'Solicitud', cuerpo: 'x' };
await t('solicitud y aviso juntos, en renglón sin marca y con marca', async () => {
  const a = await cuantos();
  await A.extraConAviso(g1, 0, 'sol', { b: 'TAPANCO', q: 1 }, av);
  await marca(g1, L(1), A, 1, { B: 1 }, 0, 'bou');
  await A.extraConAviso(g1, 1, 'sol', { b: 'TAPANCO', q: 1 }, av);
  await A.extraConAviso(g1, 1, 'def', { id: 'd', t: 1, pn: 'Ana' }, { ...av, tipo: 'def' });
  return (await cuantos()) === a + 3 && (await lee('listas/' + g1 + '/marcas/0')).sol.b === 'TAPANCO' && (await lee('listas/' + g1 + '/marcas/1')).h.length === 1;
});
await t('solicitud en lista ajena: no queda ni el aviso', async () => {
  const a = await cuantos();
  const r = await B.extraConAviso(g1, 2, 'sol', { b: 'X', q: 1 }, av).then(
    () => 'pasó',
    () => 'no',
  );
  return r === 'no' && (await cuantos()) === a;
});
await t('Pedidos: se manda, se trabaja y no se duplica', async () => {
  const d = { t: 'Lista 1', c: ['ID', 'PIEZAS'], r: [['1', '2']], modo: 'rec', tipo: 'ped' };
  const id = await J.crearLista(d, { uid: 'A', nombre: 'Ana' }, null, {}, 'clave1');
  const e = await J.listaEnviada('clave1');
  await A.marcar(id, { 0: { U: 2 } }, resumen(d, { 0: { U: 2 } }), null, { pz: 2, act: 0, tipo: 'ped' });
  return e.ya && (await lee('listas/clave1')).tipo === 'ped' && (await lee('listas/clave1/marcas/0')).m.U === 2;
});
await t('colaborador no puede guardar un día recalculado de otro', () => A.guardarDia(dia0(), [{ uid: 'B', n: 'Beto', antes: {}, queda: { pz: 1 } }]), 1);
const rs = (await A.ropaNueva?.()) || (await A.ropaCrear?.());
const esc = (u, x = {}) => {
  const b = writeBatch(D[u]),
    r = doc(collection(D[u], 'ropa', rs, 'esc'));
  b.set(r, { id: '1', por: u, t: serverTimestamp(), ...x });
  b.update(doc(D[u], 'ropa', rs), { n: increment(1), act: serverTimestamp() });
  return b.commit();
};
await t('ropa: escanear, sumar tiempo y terminar', async () => {
  await esc('A');
  A.ropaTiempo(rs, 5000, 5000);
  await A.ropaTerminar(rs);
  await new Promise(o => setTimeout(o, 400));
  return (await lee('ropa/' + rs)).tact === 5000 && (await lee('prod/A_' + dia0())).act >= 5000;
});
await t('ropa terminada: lo que hizo sin señal en otro celular sí entra', async () => {
  await esc('A');
  A.ropaTiempo(rs, 1000, 1000);
  await new Promise(o => setTimeout(o, 400));
  return (await lee('ropa/' + rs)).tact === 6000;
});
await t('ropa terminada: el colaborador no la reabre', () => updateDoc(doc(D.A, 'ropa', rs), { estado: 'activa' }), 1);
await t('ropa terminada: ni la cancela', () => updateDoc(doc(D.A, 'ropa', rs), { cancelada: true }), 1);
await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'ropa', rs), { fin: new Date(Date.now() - 2 * 864e5) }));
await t('ropa terminada hace 2 días: ya no se cambia', () => esc('A'), 1);
await t('ropa: el jefe sí la reabre y el colaborador sigue', async () => {
  await J.ropaTerminar(rs, false);
  await esc('A');
});
await env.withSecurityRulesDisabled(async c => {
  for (const u of ['A', 'B']) await setDoc(doc(c.firestore(), 'usuarios', u), { nombre: u === 'A' ? 'Ana' : 'Beto', activo: true }, { merge: true });
});
const ch = (await A.abrirDM?.('B')) || 'A_B';
await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'chats', ch), { tipo: 'dm', miembros: ['A', 'B'], ult: null, leido: {}, silencio: {} }));
await t('chat: mandar y que el otro conteste', async () => {
  await A.enviarMsg(ch, { texto: 'hola' });
  await B.enviarMsg(ch, { texto: 'qué tal' });
  const u = (await lee('chats/' + ch)).ult;
  return u.de === 'B' && u.texto === 'qué tal';
});
await t('chat: poner un último mensaje a nombre de otro', () => updateDoc(doc(D.A, 'chats', ch), { ult: { texto: 'falso', de: 'B', deNombre: 'Beto', t: serverTimestamp() } }), 1);
await t('chat: cambiar el texto del otro', () => updateDoc(doc(D.A, 'chats', ch), { 'ult.texto': 'falso' }), 1);
await t('chat: eliminar el último y fijar o silenciar sigue igual', async () => {
  await updateDoc(doc(D.B, 'chats', ch), { 'ult.texto': 'Se eliminó un mensaje', 'ult.ti': 'prohibido' });
  await A.silenciarChat(ch, true);
  await updateDoc(doc(D.A, 'chats', ch), { 'leido.A': serverTimestamp() });
});
console.log(ok, 'bien,', mal, 'mal');
process.exit(mal ? 1 : 0);
