// Solicitud a bodega al marcar "No encontrado" (Recolección Boutique): si el inventario dice que alguna bodega tiene el ID y la talla,
// se le avisa al colaborador en una ventana, elige la bodega y el encargado recibe el aviso con ID, talla y bodega.
// Lo usan la lista de cada tienda (lista.js) y el Circuito (circuito.js), para que hagan exactamente lo mismo.
import { existenciaDe, esc } from './comun.js';

const ft = v => (/^\d+(\.\d+)?$/.test(String(v).trim()) ? String(parseFloat(v)) : String(v).trim().toUpperCase());

// Bodegas (sin piso de venta) con existencia de esa talla, según el inventario: [[nombre, piezas]]
// `tallas`: la talla del sistema y la de la columna de la lista; se prueba cada una hasta que el inventario la reconozca.
export async function bodegasCon(api, id, ...tallas) {
  try {
    const inv = api.inventario ? await api.inventario() : null; if (!inv) return [];
    const x = existenciaDe(inv.txt, id), C = tallas.map(t => String(t ?? '').trim()), probar = [...new Set(C.filter(Boolean))];
    for (const t of (probar.length ? probar : [''])) {
      const r = x.B.slice(1).map(o => { const y = o.tallas.find(([tt]) => ft(tt) === ft(t)); return [o.nombre, y ? y[1] : (!t && o.tallas.length === 1 ? o.tallas[0][1] : 0)]; }).filter(([, q]) => q > 0);
      if (r.length) return r;
    }
    return [];
  } catch (e) { return []; }
}

const CSS = `.sbv .sbc{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.sbv .sbc button{min-height:40px;padding:0 14px;border-radius:20px;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d);font-size:15px;font-weight:600}.sbv .sbc button[aria-pressed=true]{background:var(--blk,#001b52);border-color:var(--blk,#001b52);color:#fff}.sbv textarea{width:100%;box-sizing:border-box;border-radius:10px;border:1.5px solid var(--bd2,#c9d2e3);padding:8px;font:inherit;margin:0 0 10px}.sbv .sbr{display:flex;gap:8px}.sbv .sbr button{flex:1;min-height:46px;border-radius:12px;font-size:15px;font-weight:700;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d)}.sbv .sbr button.si{background:var(--blk,#001b52);border-color:var(--blk,#001b52);color:#fff}
.sbv{position:fixed;inset:0;z-index:9000;background:rgba(0,10,40,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px}
.sbv>div{width:100%;max-width:460px;background:var(--card,#fff);color:var(--tx,#0b1b3d);border-radius:18px;padding:18px 16px 14px;box-shadow:0 12px 40px rgba(0,0,0,.3)}
.sbv h3{margin:0 0 4px;font-size:19px}.sbv p{margin:0 0 12px;font-size:14.5px;line-height:1.4}.sbv .sbd{font-weight:700;font-size:15px}
.sbv .sbo{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}
.sbv .sbo button{display:flex;justify-content:space-between;align-items:center;min-height:50px;padding:0 14px;border-radius:12px;border:1.5px solid var(--blk,#001b52);background:var(--blk,#001b52);color:#fff;font-size:16px;font-weight:700}
.sbv .sbo button small{font-size:13px;font-weight:600;opacity:.9}
.sbv .sbn{width:100%;min-height:46px;border-radius:12px;border:1.5px solid var(--bd2,#c9d2e3);background:transparent;color:var(--tx,#0b1b3d);font-size:15px;font-weight:600}`;

// Ventana: regresa el nombre de la bodega elegida, o null si no la solicita.
export function ventanaBodega({ id, talla, q, tienda, folio, bodegas }) {
  return new Promise(ok => {
    if (!document.getElementById('sbv-css')) { const s = document.createElement('style'); s.id = 'sbv-css'; s.textContent = CSS; document.head.appendChild(s); }
    const v = document.createElement('div'); v.className = 'sbv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Hay existencia en bodega');
    const dato = [`ID ${esc(id)}`, talla ? `Talla ${esc(talla)}` : '', `${q} ${q === 1 ? 'pieza' : 'piezas'}`].filter(Boolean).join(' · ');
    v.innerHTML = `<div><h3>Hay existencia en bodega</h3><p><span class="sbd">${dato}</span><br>${esc(tienda || '')}${folio ? ' · Folio ' + esc(folio) : ''}<br>Según el inventario, esta pieza sí está en:</p>
      <div class="sbo">${bodegas.map(([n, c]) => `<button type="button" data-b="${esc(n)}"><span>Solicitar a ${esc(n)}</span><small>${c} pz</small></button>`).join('')}</div>
      <button type="button" class="sbn" data-b="">No solicitar, dejar como no encontrado</button></div>`;
    const fin = x => { v.remove(); removeEventListener('hashchange', no); ok(x); }, no = () => fin(null);
    v.onclick = e => { if (e.target === v) return; const b = e.target.closest('[data-b]'); if (b) fin(b.dataset.b || null); };
    addEventListener('hashchange', no); document.body.appendChild(v);
    try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
  });
}

// Guarda la solicitud en la pieza y avisa al encargado (ID, talla, bodega, tienda, folio y quién la pide).
export async function solicitar(api, { lid, i, b, q, id, talla, tienda, folio, pn }) {
  await api.extraMarca(lid, i, 'sol', { b, q, t: Date.now(), pn: pn || '' });
  await api.avisoJefes({ tipo: 'sol', lid, i, titulo: `Solicitud a ${b}: ID ${id}${talla ? ' talla ' + talla : ''}`,
    cuerpo: `ID ${id} · Talla ${talla || '—'} · ${q} ${q === 1 ? 'pieza' : 'piezas'}\nBodega: ${b}\n${tienda || ''}${folio ? ' · Folio ' + folio : ''}\nSolicita: ${pn || ''}` });
}

// Qué defecto tiene la pieza: opciones rápidas + texto libre (opcional). Regresa el texto o null si cancela.
export function pedirDefecto() {
  return new Promise(ok => {
    if (!document.getElementById('sbv-css')) { const st = document.createElement('style'); st.id = 'sbv-css'; st.textContent = CSS; document.head.appendChild(st); }
    let sel = ''; const v = document.createElement('div'); v.className = 'sbv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
    v.innerHTML = `<div><h3>¿Qué defecto tiene?</h3><p>Elige uno o escribe (opcional).</p><div class="sbc">${['Roto', 'Manchado', 'Sin par', 'Descosido', 'Despegado', 'Otro'].map(x => `<button type="button" data-d="${x}" aria-pressed="false">${x}</button>`).join('')}</div><textarea rows="2" maxlength="140" placeholder="Detalle (opcional)"></textarea><div class="sbr"><button type="button" data-k="0">Cancelar</button><button type="button" class="si" data-k="1">Reportar</button></div></div>`;
    const fin = x => { v.remove(); removeEventListener('hashchange', no); ok(x); }, no = () => fin(null);
    v.onclick = e => { if (e.target === v) return;
      const d = e.target.closest('[data-d]'); if (d) { sel = sel === d.dataset.d ? '' : d.dataset.d; v.querySelectorAll('[data-d]').forEach(x => x.setAttribute('aria-pressed', x.dataset.d === sel)); return; }
      const k = e.target.closest('[data-k]'); if (k) fin(k.dataset.k === '1' ? [sel, v.querySelector('textarea').value.trim()].filter(Boolean).join(': ').slice(0, 140) : null); };
    addEventListener('hashchange', no); document.body.appendChild(v);
  });
}
