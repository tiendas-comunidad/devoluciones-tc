// En qué orden se recorren los pasillos y en qué orden se ven las listas de Boutique y Pedidos.

const nat = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

// ---- Recorrido por naves ----
// Nave B: pasillos 01 a 31 y BEBES. Nave C: 32 a 45 e IMP. Siguen Pasillo Principal, barcos e islas y después todo lo demás, por nombre.
// (lista.html lleva una copia: se cambian juntas)
const cual = p => String(p || '').trim().toUpperCase();
export function lugarNave(p) {
  const t = cual(p), n = (t.match(/^(?:BEBES |IMP )?(\d+)$/) || [])[1];
  return n && /^B/.test(t) ? 1 : n && /^I/.test(t) ? 3 : n ? (+n <= 31 ? 0 : 2) : t === 'PASILLO PRINCIPAL' ? 4 : /^BARCO\b/.test(t) ? 5 : /^ISLA\b/.test(t) ? 6 : 7;
}
export const comparaPasillo = (a, b) => lugarNave(a) - lugarNave(b) || nat.compare(String(a || ''), String(b || ''));
// Ubicaciones [pasillo, cara, tramo, nivel]. En Pasillo Principal la cara dice si es barco o isla: cabeceras y demás, barcos y luego islas
const lugarCara = x => cual(x[0]) !== 'PASILLO PRINCIPAL' ? 0 : /^BARCO/.test(cual(x[1])) ? 1 : /^ISLA/.test(cual(x[1])) ? 2 : 0;
export const comparaUbic = (x, y) => comparaPasillo(x[0], y[0]) || lugarCara(x) - lugarCara(y) || [1, 2, 3].reduce((c, j) => c || nat.compare(String(x[j] || ''), String(y[j] || '')), 0);

// ---- Secuencia de pasillos del surtido ----
// Primero mesas y ropa colgada, luego la pared de jeans (Seven Jeans y Fergino) y lencería; después lo demás de ropa.
// Lo que no está aquí sigue el recorrido por naves, y al final va lo que no tiene ubicación.
const SURT = ['MESA', 'MESA EXH', 'R. COLGADA', 'SEPTIMOS R. COLGADA', 'JEANS PARED', 'LENCERIA',
  "LEVI'S", 'ISLA ROPA', 'ROUNDER', 'COLUMNA', 'MUEBLE BOXER', 'MUEBLE EVERLAST', 'BOTADERO ROPA', 'BOTADERO OFERTAS', 'OFERTAS'];
const familia = p => String(p || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[´`’]/g, "'").toUpperCase().replace(/\s*\d+$/, '').replace(/\s+/g, ' ').trim();
const LUG = new Map(SURT.map((f, i) => [f, i]));
// Los rounders 21 en adelante están en la nave B: van después de lo de la nave A y antes del pasillo 01
export const lugarSurt = p => { const f = familia(p); return f === 'ROUNDER' && +String(p).match(/\d+/) > 20 ? SURT.length - 0.5 : LUG.get(f) ?? SURT.length; };
// En la pared de jeans, dentro de cada pasillo: Seven Jeans, Fergino y luego las demás marcas
export const lugarMarca = (p, marca) => familia(p) !== 'JEANS PARED' ? 0 : /seven jeans/i.test(marca || '') ? 0 : /fergino/i.test(marca || '') ? 1 : 2;

// ---- Orden de las listas ----
const NOM = { taz: 'Tienda A a Z', tza: 'Tienda Z a A', mas: 'Más piezas primero', menos: 'Menos piezas primero', nue: 'Más reciente primero', num: 'Número de lista', sub: 'Como se subieron', ava: 'Primero quien no avanza' };
// En Pedidos cada lista trae varias tiendas: se ordena por número de lista en vez de por tienda
const OPC = { 'mis-bou': ['taz', 'tza', 'mas', 'menos', 'nue'], 'mis-ped': ['nue', 'mas', 'menos', 'num'], 'gen-bou': ['sub', 'taz', 'tza', 'mas', 'menos'], 'gen-ped': ['sub', 'num', 'mas', 'menos'],
  'mon-bou': ['ava', 'mas', 'menos', 'taz', 'tza', 'nue'], 'mon-ped': ['ava', 'mas', 'menos', 'num', 'nue'] };
export const opcionesOrden = donde => OPC[donde].map(k => [k, NOM[k]]);
// Se recuerda en este aparato, por pantalla; la primera opción es la de siempre
export function ordenDe(donde) { let v = ''; try { v = localStorage.getItem('tc:orden:' + donde) || ''; } catch (e) {} return OPC[donde].includes(v) ? v : OPC[donde][0]; }
export function guardaOrden(donde, v) { try { localStorage.setItem('tc:orden:' + donde, v); } catch (e) {} }
// x = { pz, tienda, folio, t }. Con empate: tienda, folio y lo más reciente.
export function comparaListas(o, de) {
  const f = (a, b) => nat.compare(a.tienda || '', b.tienda || '') || nat.compare(a.folio || '', b.folio || '') || (b.t || 0) - (a.t || 0);
  const C = { taz: f, tza: (a, b) => nat.compare(b.tienda || '', a.tienda || '') || f(a, b), mas: (a, b) => b.pz - a.pz || f(a, b), menos: (a, b) => a.pz - b.pz || f(a, b),
    nue: (a, b) => (b.t || 0) - (a.t || 0) || f(a, b), num: (a, b) => nat.compare(a.folio || '', b.folio || '') || f(a, b) }[o];
  return (a, b) => C(de(a), de(b));
}
// Botón «Orden» con su menú, igual al de Ropa
export function menuOrden(donde) {
  const v = ordenDe(donde);
  return `<div class="rord" data-orden="${donde}"><span>Orden</span><button type="button" class="rordb" data-ordab aria-haspopup="menu" aria-expanded="false"><b>${NOM[v]}</b><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    <div class="rordm" role="menu" hidden>${opcionesOrden(donde).map(([k, t]) => `<button type="button" role="menuitemradio" class="rordo" data-ordk="${k}" aria-checked="${k === v}"><span><b>${t}</b></span><i aria-hidden="true">✓</i></button>`).join('')}</div></div>`;
}
const cierra = m => { m.hidden = true; const b = m.parentNode.querySelector('[data-ordab]'); if (b) b.setAttribute('aria-expanded', 'false'); };
let fuera = false;
// Atiende el toque si fue en el menú. Devuelve true si lo atendió; hecho() vuelve a pintar.
export function tocaOrden(e, hecho) {
  if (!fuera) { fuera = true; document.addEventListener('click', x => document.querySelectorAll('[data-orden] .rordm:not([hidden])').forEach(m => { if (!m.parentNode.contains(x.target)) cierra(m); })); }
  const c = e.target.closest('[data-orden]'); if (!c) return false;
  const m = c.querySelector('.rordm'), k = e.target.closest('[data-ordk]');
  if (k) { cierra(m); guardaOrden(c.dataset.orden, k.dataset.ordk); hecho(); document.querySelector(`[data-orden="${c.dataset.orden}"] [data-ordab]`)?.focus({ preventScroll: true }); }
  else if (e.target.closest('[data-ordab]')) { m.hidden = !m.hidden; c.querySelector('[data-ordab]').setAttribute('aria-expanded', String(!m.hidden)); }
  return true;
}
