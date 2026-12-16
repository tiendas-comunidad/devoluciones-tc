// Selector propio: reemplaza la lista nativa de Android/iPhone de todos los <select> de la app.
// Celular: hoja desde abajo. Computadora: menú junto al campo. Buscador si hay más de 7 opciones (no abre el teclado solo).
// Cada <option> puede traer data-sub (texto chico) y data-est (ok | am | mal) para mostrar el estado de la persona.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const COL = ['#B9A0F5', '#F5C26B', '#7FD6C2', '#F59AC6', '#8DB1F5', '#E3B88F', '#A5D68A', '#F29E7A'];
const ini = t => String(t).trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase();
const color = t => COL[[...String(t)].reduce((a, c) => a + c.charCodeAt(0), 0) % COL.length];
const recKey = s => 'tc:selrec:' + (s.getAttribute('aria-label') || s.id || s.dataset.hf || 'x');
const leerRec = s => { try { return JSON.parse(localStorage.getItem(recKey(s)) || '[]'); } catch (e) { return []; } };
const guardaRec = (s, v) => { if (!v) return; try { localStorage.setItem(recKey(s), JSON.stringify([v, ...leerRec(s).filter(x => x !== v)].slice(0, 3))); } catch (e) {} };
let ABIERTO = null;

function cerrar() { if (!ABIERTO) return; const a = ABIERTO; ABIERTO = null; removeEventListener('keydown', a.tecla, true); removeEventListener('resize', a.cierra); a.w.remove(); if (a.at && window.tcAtras) window.tcAtras.quitar(a.at); try { a.sel.focus({ preventScroll: true }); } catch (e) {} }

function abrir(sel, ancla) {
  if (ABIERTO) return;
  const ops = [...sel.options].map((o, i) => ({ i, v: o.value, t: o.textContent.trim(), sub: o.dataset.sub || '', est: o.dataset.est || '', off: o.disabled }));
  const buscar = ops.length > 7, movil = matchMedia('(max-width:700px)').matches, cur = sel.value, rec = buscar ? leerRec(sel).filter(v => v && ops.some(o => o.v === v)) : [];
  const w = document.createElement('div'); w.className = 'sp-w' + (movil ? ' sp-m' : '');
  const fila = o => `<button type="button" class="sp-i${o.v === cur ? ' on' : ''}" role="option" aria-selected="${o.v === cur}" data-i="${o.i}"${o.off ? ' disabled' : ''}>
    ${o.v ? `<span class="sp-av" style="background:${color(o.t)}" aria-hidden="true">${esc(ini(o.t))}</span>` : ''}
    <span class="sp-t"><span>${esc(o.t)}</span>${o.sub ? `<small class="${esc(o.est)}">${esc(o.sub)}</small>` : ''}</span><i class="sp-r" aria-hidden="true"></i></button>`;
  const pinta = q => { const n = norm(q).trim(), L = n ? ops.filter(o => norm(o.t).includes(n)) : ops;
    if (!L.length) return '<p class="sp-v">Sin resultados</p>';
    if (n || !rec.length) return L.map(fila).join('');
    const R = rec.map(v => ops.find(o => o.v === v)).filter(Boolean);
    return `<h5>Recientes</h5>${R.map(fila).join('')}<h5>Todos</h5>${L.filter(o => !rec.includes(o.v)).map(fila).join('')}`; };
  w.innerHTML = `<div class="sp-dim"></div><div class="sp-p" role="dialog" aria-label="${esc(sel.getAttribute('aria-label') || 'Elegir')}">
    ${movil ? '<div class="sp-g"></div>' : ''}<h4>${esc(sel.getAttribute('aria-label') || 'Elegir')}</h4>
    ${buscar ? '<input type="search" class="sp-q" placeholder="Buscar" aria-label="Buscar" autocomplete="off" inputmode="search">' : ''}
    <div class="sp-l" role="listbox">${pinta('')}</div></div>`;
  document.body.appendChild(w);
  const p = w.querySelector('.sp-p'), l = w.querySelector('.sp-l'), q = w.querySelector('.sp-q');
  if (!movil) { const r = ancla ? ancla.getBoundingClientRect() : sel.closest('label,.hpil') ? sel.closest('label,.hpil').getBoundingClientRect() : sel.getBoundingClientRect(), W = Math.min(360, innerWidth - 16), ancho = Math.max(W, Math.min(r.width, 360));
    p.style.width = ancho + 'px'; p.style.left = Math.max(8, Math.min(r.left, innerWidth - ancho - 8)) + 'px';
    const abajo = innerHeight - r.bottom - 12, arriba = r.top - 12, bajo = abajo >= 260 || abajo >= arriba;
    p.style[bajo ? 'top' : 'bottom'] = (bajo ? r.bottom + 6 : innerHeight - r.top + 6) + 'px'; l.style.maxHeight = Math.max(160, (bajo ? abajo : arriba) - (buscar ? 110 : 60)) + 'px'; }
  const elegir = i => { const o = ops[i]; if (!o || o.off) return; cerrar(); guardaRec(sel, o.v); if (sel.value !== o.v) { sel.value = o.v; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } };
  l.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) elegir(+b.dataset.i); });
  w.querySelector('.sp-dim').addEventListener('click', cerrar);
  if (q) q.addEventListener('input', () => { l.innerHTML = pinta(q.value); });
  const tecla = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); } };
  addEventListener('keydown', tecla, true); addEventListener('resize', cerrar);
  ABIERTO = { w, sel, tecla, cierra: cerrar, at: window.tcAtras ? window.tcAtras.abrir(cerrar) : null };
  const on = l.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' });
}

export const abrirSelector = (sel, ancla) => abrir(sel, ancla);
export function iniciarSelector() {
  const propio = e => { const s = e.target.closest && e.target.closest('select'); return s && !s.multiple && !(s.size > 1) && !s.disabled && !s.dataset.nativo && !s.querySelector('optgroup') && !s.closest('[data-nativo]') ? s : null; };
  document.addEventListener('mousedown', e => { if (propio(e)) e.preventDefault(); }, true);   // evita que se abra la lista nativa
  document.addEventListener('click', e => { const s = propio(e); if (s) { e.preventDefault(); abrir(s); } }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') && !ABIERTO) { const s = propio(e); if (s) { e.preventDefault(); abrir(s); } } }, true);
}
