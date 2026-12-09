// Creador de stickers: recorta el objeto de una foto (automático), y encima se le pone texto, dibujo o emojis.
// Todo se mueve con el dedo: arrastrar mueve; con dos dedos se agranda y se gira; arrastrar a la basura lo quita.
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODELO = 'https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite';
let SEG = null, SEGp = null;
async function recortador() {
  if (SEG) return SEG; if (SEGp) return SEGp;
  SEGp = (async () => {
    const v = await import(/* @vite-ignore */ MP + '/vision_bundle.mjs');
    const fs = await v.FilesetResolver.forVisionTasks(MP + '/wasm');
    const crea = d => v.InteractiveSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: MODELO, delegate: d }, outputCategoryMask: false, outputConfidenceMasks: true });
    try { SEG = await crea('GPU'); } catch (e) { SEG = await crea('CPU'); }
    return SEG;
  })();
  try { return await SEGp; } catch (e) { SEGp = null; throw e; }
}
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const copia = c => { const n = lienzo(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };
const colorDe = t => t < 0.07 ? '#ffffff' : t > 0.93 ? '#111111' : `hsl(${Math.round((t - 0.07) / 0.86 * 340)},88%,52%)`;
const I = (d, z = 24) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  borrar: '<path d="m7 21-4.3-4.3a1.5 1.5 0 0 1 0-2.1L13.6 3.7a1.5 1.5 0 0 1 2.1 0l4.6 4.6a1.5 1.5 0 0 1 0 2.1L11 21z"/><path d="M22 21H7M5 12l7 7"/>',
  recorte: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M9.5 15.5c0-2.5 1.2-6 2.5-6s2.5 3.5 2.5 6"/><circle cx="12" cy="9" r="1.6"/>',
  emoji: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  texto: '<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>',
  lapiz: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  atras: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  enviar: '<path d="M4 12 20 4l-5 16-3.5-6.5z"/><path d="m11.5 13.5 4-4"/>',
  basura: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
};

export function editorSticker(op) {
  const { toast, emojis = [], misStk = () => [], alListo } = op;
  const v = document.createElement('div'); v.className = 'sted'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Crear sticker');
  v.innerHTML = `<header class="sth"><button type="button" class="stb" data-k="x" aria-label="Cerrar">${I(IC.x)}</button><span class="ste"></span>
      <button type="button" class="stb" data-k="atras" aria-label="Deshacer" hidden>${I(IC.atras)}</button>
      <button type="button" class="stb" data-k="borrar" aria-label="Borrador">${I(IC.borrar)}</button><button type="button" class="stb" data-k="recorte" aria-label="Recortar objeto">${I(IC.recorte)}</button>
      <button type="button" class="stb" data-k="emoji" aria-label="Emojis y stickers">${I(IC.emoji)}</button><button type="button" class="stb" data-k="texto" aria-label="Texto">${I(IC.texto)}</button><button type="button" class="stb" data-k="lapiz" aria-label="Lápiz">${I(IC.lapiz)}</button></header>
    <div class="stz"><canvas class="stc" width="512" height="512"></canvas><div class="stcol" hidden aria-label="Color"><i></i></div><div class="stgrosor" hidden><input type="range" min="4" max="40" value="12" aria-label="Grosor"></div></div>
    <div class="stchips"><button type="button" class="stchip" data-k="cut" hidden></button><span class="sthint"></span></div>
    <div class="sttr" aria-hidden="true">${I(IC.basura, 26)}</div>
    <footer class="stf"><span>Se guarda en tus stickers</span><button type="button" class="stenv" data-k="enviar" aria-label="Enviar sticker">${I(IC.enviar, 26)}</button></footer>`;
  document.body.appendChild(v); requestAnimationFrame(() => v.classList.add('on'));
  const cv = v.querySelector('.stc'), g = cv.getContext('2d'), hint = v.querySelector('.sthint'), chip = v.querySelector('[data-k="cut"]'), tr = v.querySelector('.sttr');
  const S = 512, capas = [], dib = lienzo(S, S), hist = [];
  let base = null, sel = null, modo = 'mover', color = '#ffffff', grosor = 12, cerrado = false;
  const cierra = () => { if (cerrado) return; cerrado = true; v.classList.remove('on'); setTimeout(() => v.remove(), 220); document.removeEventListener('keydown', tecla); };
  const tecla = e => { if (e.key === 'Escape') cierra(); }; document.addEventListener('keydown', tecla);

  // ---- dibujar todo ----
  const fuente = c => c.tipo === 'base' ? (c.usarCut && c.cut ? c.cut : c.img) : c.cv;
  function pinta() {
    g.clearRect(0, 0, S, S);
    for (const c of capas) { const f = fuente(c); g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.scale(c.s, c.s); g.drawImage(f, -f.width / 2, -f.height / 2); g.restore(); }
    g.drawImage(dib, 0, 0);
    if (sel && sel.tipo !== 'base' && modo === 'mover') { const f = fuente(sel); g.save(); g.translate(sel.x, sel.y); g.rotate(sel.r); g.scale(sel.s, sel.s); g.strokeStyle = 'rgba(255,255,255,.85)'; g.setLineDash([10 / sel.s, 8 / sel.s]); g.lineWidth = 2 / sel.s; g.strokeRect(-f.width / 2 - 8, -f.height / 2 - 8, f.width + 16, f.height + 16); g.restore(); }
  }
  const agrega = (c, alCentro = true) => { if (alCentro) { c.x = S / 2; c.y = S / 2; } c.s = c.s || 1; c.r = c.r || 0; capas.push(c); sel = c; pinta(); return c; };

  // ---- herramientas ----
  function herramienta(k) {
    modo = modo === k ? 'mover' : k;
    v.querySelectorAll('.sth [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === modo));
    v.querySelector('.stcol').hidden = modo !== 'lapiz'; v.querySelector('.stgrosor').hidden = !(modo === 'lapiz' || modo === 'borrar');
    v.querySelector('[data-k="atras"]').hidden = !(modo === 'lapiz' || modo === 'borrar') || !hist.length;
    hint.textContent = modo === 'lapiz' ? 'Dibuja con el dedo' : modo === 'borrar' ? 'Pasa el dedo por lo que quieres quitar de la foto' : modo === 'recorte' ? 'Toca el objeto que quieres recortar' : '';
    pinta();
  }
  const guardaHist = () => { hist.push({ dib: copia(dib), base: base ? copia(fuente(base)) : null, usarCut: base && base.usarCut }); if (hist.length > 12) hist.shift(); v.querySelector('[data-k="atras"]').hidden = false; };
  function deshacer() {
    const h = hist.pop(); if (!h) return;
    const gd = dib.getContext('2d'); gd.clearRect(0, 0, S, S); gd.drawImage(h.dib, 0, 0);
    if (base && h.base) { if (h.usarCut && base.cut) base.cut = h.base; else base.img = h.base; }
    v.querySelector('[data-k="atras"]').hidden = !hist.length; pinta();
  }
  // ---- recortar el objeto (MediaPipe, toca o centro) ----
  async function recortar(px = 0.5, py = 0.5) {
    if (!base) { toast('Primero elige una foto.'); return; }
    hint.textContent = 'Recortando…'; v.classList.add('trabaja');
    try {
      const sg = await recortador();
      await new Promise((ok, no) => {
        try {
          sg.segment(base.img, { keypoint: { x: px, y: py } }, r => {
            try {
              const m = (r.confidenceMasks && r.confidenceMasks[0]) || r.categoryMask; if (!m) throw new Error('sin máscara');
              const w = m.width, h = m.height, A = m.getAsFloat32Array ? m.getAsFloat32Array() : Float32Array.from(m.getAsUint8Array(), x => x / 255);
              const k0 = A[Math.min(h - 1, Math.floor(py * h)) * w + Math.min(w - 1, Math.floor(px * w))], inv = k0 < 0.5;
              const mk = lienzo(w, h), mg = mk.getContext('2d'), id = mg.createImageData(w, h);
              for (let i = 0; i < A.length; i++) { let a = inv ? 1 - A[i] : A[i]; a = Math.max(0, Math.min(1, (a - 0.35) / 0.3)); id.data[i * 4 + 3] = Math.round(a * 255); }
              mg.putImageData(id, 0, 0);
              const c = copia(base.img), cg = c.getContext('2d'); cg.globalCompositeOperation = 'destination-in'; cg.imageSmoothingQuality = 'high'; cg.drawImage(mk, 0, 0, c.width, c.height);
              base.cut = c; base.usarCut = true;
              (r.confidenceMasks || []).forEach(x => x.close && x.close()); if (r.categoryMask && r.categoryMask.close) r.categoryMask.close();
              ok();
            } catch (e) { no(e); }
          });
        } catch (e) { no(e); }
      });
      chip.hidden = false; chip.textContent = 'Ver foto completa'; hint.textContent = ''; if (modo === 'recorte') herramienta('recorte');
    } catch (e) { hint.textContent = ''; toast('No se pudo recortar solo; usa el borrador para quitar el fondo.'); }
    v.classList.remove('trabaja'); pinta();
  }
  chip.onclick = () => { if (!base) return; if (!base.cut) { recortar(); return; } base.usarCut = !base.usarCut; chip.textContent = base.usarCut ? 'Ver foto completa' : 'Recortar objeto'; pinta(); };

  // ---- texto ----
  const ESTILOS = ['solo', 'caja', 'borde'];
  function rTexto(t, col, est) {
    const fam = getComputedStyle(document.body).fontFamily, fs = 64, m = lienzo(10, 10).getContext('2d'); m.font = `900 ${fs}px ${fam}`;
    const L = t.split('\n'), w = Math.max(...L.map(x => m.measureText(x).width)) + (est === 'caja' ? 56 : 24), h = L.length * fs * 1.15 + (est === 'caja' ? 36 : 16);
    const c = lienzo(w, h), x = c.getContext('2d'); x.font = `900 ${fs}px ${fam}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const claro = col === '#ffffff' || /,(5[0-9]|[6-9][0-9])%\)$/.test(col) && false;
    if (est === 'caja') { x.fillStyle = col; x.beginPath(); x.roundRect(0, 0, w, h, 26); x.fill(); x.fillStyle = col === '#ffffff' ? '#111' : '#fff'; }
    else { x.fillStyle = col; }
    if (est === 'solo') { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 8; x.shadowOffsetY = 2; }
    L.forEach((ln, i) => { const y = h / 2 + (i - (L.length - 1) / 2) * fs * 1.15;
      if (est === 'borde') { x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = col === '#111111' ? '#fff' : '#111'; x.strokeText(ln, w / 2, y); }
      x.fillText(ln, w / 2, y); });
    void claro; return c;
  }
  function editorTexto(capa) {
    const o = document.createElement('div'); o.className = 'sttx';
    let est = capa ? capa.est : 'solo', col = capa ? capa.col : '#ffffff';
    o.innerHTML = `<div class="sttxh"><button type="button" class="stb" data-k="est" aria-label="Cambiar estilo">${I('<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>')}</button><span></span><button type="button" class="stlisto">Listo</button></div>
      <textarea rows="2" maxlength="60" placeholder="Escribe…" aria-label="Texto del sticker"></textarea><div class="stcol stcol2" aria-label="Color"><i></i></div>`;
    v.appendChild(o); const ta = o.querySelector('textarea'); ta.value = capa ? capa.txt : '';
    const ver = () => { ta.style.color = est === 'caja' ? (col === '#ffffff' ? '#111' : '#fff') : col; ta.style.background = est === 'caja' ? col : 'transparent'; ta.style.webkitTextStroke = est === 'borde' ? '1.5px ' + (col === '#111111' ? '#fff' : '#111') : ''; };
    ver(); setTimeout(() => ta.focus(), 60);
    o.querySelector('[data-k="est"]').onclick = () => { est = ESTILOS[(ESTILOS.indexOf(est) + 1) % 3]; ver(); };
    barraColor(o.querySelector('.stcol2'), c => { col = c; ver(); });
    o.querySelector('.stlisto').onclick = () => {
      const t = ta.value.trim(); o.remove();
      if (capa) { if (!t) { capas.splice(capas.indexOf(capa), 1); sel = null; } else { capa.txt = t; capa.col = col; capa.est = est; capa.cv = rTexto(t, col, est); } pinta(); }
      else if (t) agrega({ tipo: 'txt', txt: t, col, est, cv: rTexto(t, col, est), s: base ? 0.8 : 1, y: base ? S * 0.78 : S / 2, x: S / 2 }, false);
      herramientaMover();
    };
  }
  const herramientaMover = () => { if (modo !== 'mover') herramienta(modo); };
  function barraColor(el, cb) {
    const pon = e => { const r = el.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); const c = colorDe(t); el.querySelector('i').style.top = (t * 100) + '%'; el.querySelector('i').style.background = c; cb(c); };
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); pon(e); el.onpointermove = pon; };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  }
  barraColor(v.querySelector('.stz .stcol'), c => { color = c; });
  v.querySelector('.stgrosor input').oninput = e => { grosor = +e.target.value; };

  // ---- emojis y tus stickers como capas ----
  function elegirEmoji() {
    const o = document.createElement('div'); o.className = 'stem';
    const M = misStk().slice(0, 24);
    o.innerHTML = `<div class="stemh"><b>Agregar</b><button type="button" class="stb" aria-label="Cerrar">${I(IC.x)}</button></div>
      ${M.length ? `<div class="stemq">Tus stickers</div><div class="stemg mis">${M.map((s, i) => `<button type="button" data-m="${i}"><img src="${s}" alt=""></button>`).join('')}</div>` : ''}
      <div class="stemq">Emojis</div><div class="stemg">${emojis.map(e => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div>`;
    v.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    const fuera = () => { o.classList.remove('on'); setTimeout(() => o.remove(), 220); };
    o.querySelector('.stemh .stb').onclick = fuera;
    o.onclick = e => {
      const b = e.target.closest('[data-e]'); if (b) { const c = lienzo(150, 150), x = c.getContext('2d'); x.font = '120px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b.dataset.e, 75, 82); agrega({ tipo: 'emo', cv: c }); fuera(); return; }
      const m = e.target.closest('[data-m]'); if (m) { const im = new Image(); im.onload = () => { const c = lienzo(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); agrega({ tipo: 'emo', cv: c, s: 0.6 }); }; im.src = M[+m.dataset.m]; fuera(); }
    };
  }

  // ---- gestos ----
  const P = new Map(); let ini = null, ultimoToque = 0;
  const punto = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * S / r.width, y: (e.clientY - r.top) * S / r.height, cx: e.clientX, cy: e.clientY }; };
  const local = (c, p) => { const dx = p.x - c.x, dy = p.y - c.y, co = Math.cos(-c.r), si = Math.sin(-c.r); const f = fuente(c); return { x: (dx * co - dy * si) / c.s + f.width / 2, y: (dx * si + dy * co) / c.s + f.height / 2, f }; };
  const toca = p => { for (let i = capas.length - 1; i >= 0; i--) { const c = capas[i], l = local(c, p); if (l.x >= -10 && l.y >= -10 && l.x <= l.f.width + 10 && l.y <= l.f.height + 10) return c; } return null; };
  const sobreBasura = p => { const r = tr.getBoundingClientRect(); return p.cy > r.top - 30 && Math.abs(p.cx - (r.left + r.width / 2)) < 70; };
  let ultP = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); const p = punto(e); P.set(e.pointerId, p);
    if (modo === 'recorte' && base) { const l = local(base, p); recortar(Math.max(0, Math.min(1, l.x / base.img.width)), Math.max(0, Math.min(1, l.y / base.img.height))); return; }
    if (modo === 'lapiz' || modo === 'borrar') { if (P.size === 1) { guardaHist(); ultP = p; trazo(p, p); } return; }
    if (P.size === 1) {
      const c = toca(p);
      if (c && c.tipo === 'txt' && c === sel && Date.now() - ultimoToque < 350) { editorTexto(c); return; }
      ultimoToque = Date.now(); sel = c || base; if (sel) { const i = capas.indexOf(sel); if (sel.tipo !== 'base' && i >= 0) { capas.splice(i, 1); capas.push(sel); } }
      ini = sel ? { p, x: sel.x, y: sel.y } : null; pinta();
    } else if (P.size === 2 && sel) { const [a, b] = [...P.values()]; ini = { dos: true, d: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x), s: sel.s, r: sel.r, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x: sel.x, y: sel.y }; }
  });
  cv.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) return; const p = punto(e); P.set(e.pointerId, p);
    if (modo === 'lapiz' || modo === 'borrar') { if (P.size === 1 && ultP) { trazo(ultP, p); ultP = p; } return; }
    if (!sel || !ini) return;
    if (P.size >= 2 && ini.dos) { const [a, b] = [...P.values()]; const d = Math.hypot(b.x - a.x, b.y - a.y), an = Math.atan2(b.y - a.y, b.x - a.x);
      sel.s = Math.max(0.15, Math.min(6, ini.s * d / ini.d)); sel.r = ini.r + an - ini.ang; sel.x = ini.x + (a.x + b.x) / 2 - ini.mx; sel.y = ini.y + (a.y + b.y) / 2 - ini.my; }
    else if (!ini.dos) { sel.x = ini.x + p.x - ini.p.x; sel.y = ini.y + p.y - ini.p.y;
      if (sel.tipo !== 'base') { const sb = sobreBasura(p); tr.classList.add('ver'); tr.classList.toggle('on', sb); } }
    pinta();
  });
  const suelta = e => {
    const p = P.get(e.pointerId); P.delete(e.pointerId);
    if (modo === 'mover' && sel && sel.tipo !== 'base' && p && tr.classList.contains('on')) { capas.splice(capas.indexOf(sel), 1); sel = null; try { navigator.vibrate && navigator.vibrate(20); } catch (z) {} }
    tr.classList.remove('ver', 'on'); ultP = null;
    if (P.size === 1 && sel) { const q = [...P.values()][0]; ini = { p: q, x: sel.x, y: sel.y }; } else if (!P.size) ini = null;
    pinta();
  };
  cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta);
  function trazo(a, b) {
    if (modo === 'lapiz') { const x = dib.getContext('2d'); x.strokeStyle = color; x.lineWidth = grosor; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + 0.01, b.y); x.stroke(); }
    else if (modo === 'borrar' && base) {
      if (base.usarCut && base.cut) {} else if (!base.copiado) { base.img = copia(base.img); base.copiado = true; }
      const f = fuente(base), la = local(base, a), lb = local(base, b), x = f.getContext('2d');
      x.save(); x.globalCompositeOperation = 'destination-out'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = grosor * 1.6 / base.s; x.beginPath(); x.moveTo(la.x, la.y); x.lineTo(lb.x + 0.01, lb.y); x.stroke(); x.restore();
    }
    pinta();
  }

  // ---- botones ----
  v.querySelector('.sth').onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
    if (k === 'x') return cierra();
    if (k === 'atras') return deshacer();
    if (k === 'texto') { if (modo !== 'mover') herramienta(modo); return editorTexto(null); }
    if (k === 'emoji') { if (modo !== 'mover') herramienta(modo); return elegirEmoji(); }
    if ((k === 'borrar' || k === 'recorte') && !base) { toast('Esto es para fotos.'); return; }
    herramienta(k);
  };
  v.querySelector('[data-k="enviar"]').onclick = () => {
    const sel0 = sel; sel = null; pinta(); sel = sel0;
    // se recorta lo vacío alrededor y se acomoda en un cuadro de 320
    const d = g.getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1;
    for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (d[(y * S + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    if (x1 < 0) { toast('El sticker está vacío.'); return; }
    const pad = 10; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(S, x1 + pad); y1 = Math.min(S, y1 + pad);
    const w = x1 - x0, h = y1 - y0, k = 320 / Math.max(w, h), out = lienzo(320, 320), og = out.getContext('2d');
    og.imageSmoothingQuality = 'high'; og.drawImage(cv, x0, y0, w, h, (320 - w * k) / 2, (320 - h * k) / 2, w * k, h * k);
    let src = out.toDataURL('image/webp', 0.86); if (!src.startsWith('data:image/webp')) src = out.toDataURL('image/png');
    cierra(); alListo(src);
  };

  // ---- arranque: foto (se recorta sola) o solo texto ----
  if (op.foto) {
    (async () => {
      try {
        const b = await createImageBitmap(op.foto), k = Math.min(1, 440 / Math.max(b.width, b.height)), c = lienzo(b.width * k, b.height * k);
        c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close && b.close();
        base = agrega({ tipo: 'base', img: c, cut: null, usarCut: false }); sel = null; pinta();
        chip.hidden = false; chip.textContent = 'Recortar objeto';
        recortar();
      } catch (e) { toast('No se pudo abrir esa foto.'); cierra(); }
    })();
  } else setTimeout(() => editorTexto(null), 250);
  return { cierra };
}
