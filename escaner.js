// Escáner de código de barras con la cámara. escanear() abre la cámara y regresa el texto leído (o null si se cancela).
// Usa el lector del navegador (Android/Chrome) y, si no existe (iPhone), una librería que se descarga la primera vez.
let zx = null;
// Los QR de publicidad que traen algunas etiquetas son páginas de internet: no son el código de la prenda, se ignoran y se sigue buscando
const ES_LIGA = v => /^\s*(https?:|www\.|[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\/)/i.test(String(v || ''));
const css = `.esc{position:fixed;inset:0;z-index:350;background:#000;display:flex;flex-direction:column}
.esc video{flex:1;min-height:0;width:100%;object-fit:cover}
.esc .mira{position:absolute;left:50%;top:42%;width:min(78vw,420px);height:min(34vw,180px);transform:translate(-50%,-50%);border-radius:18px;
  box-shadow:0 0 0 100vmax rgba(0,0,0,.45);outline:3px solid rgba(255,255,255,.9)}
.esc .mira::after{content:"";position:absolute;left:8%;right:8%;top:50%;height:2px;background:#ff3b3b;box-shadow:0 0 12px #ff3b3b;animation:escl 1.6s ease-in-out infinite}
@keyframes escl{0%,100%{transform:translateY(-38px)}50%{transform:translateY(38px)}}
.esc .pie{position:absolute;left:0;right:0;bottom:0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;align-items:center;
  background:linear-gradient(transparent,rgba(0,0,0,.75) 35%);color:#fff;font:600 16px/1.35 system-ui,sans-serif;text-align:center}
.esc .pie button{min-height:50px;padding:0 28px;border-radius:14px;border:0;background:#fff;color:#111;font:700 16px system-ui,sans-serif}
.esc .msg{max-width:420px}
.esc .fb{position:absolute;left:50%;top:calc(18px + env(safe-area-inset-top));transform:translate(-50%,-14px);max-width:90vw;padding:12px 18px;border-radius:16px;font:700 17px/1.25 system-ui,sans-serif;color:#fff;text-align:center;opacity:0;transition:opacity .18s,transform .3s cubic-bezier(.34,1.56,.64,1);pointer-events:none;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.esc .fb.on{opacity:1;transform:translate(-50%,0)}
.esc .fb.ok{background:#16a34a}.esc .fb.ya{background:#b45309}.esc .fb.no{background:#dc2626}
.esc .mira{transition:outline-color .15s}
.esc .foto{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.esc:has(>.foto) .mira{display:none}
.esc .tarj{position:absolute;left:12px;right:12px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:2;max-height:72vh;overflow:auto;background:var(--card,#fff);color:var(--tx,#17202E);border-radius:22px;padding:16px;box-shadow:0 14px 40px rgba(0,0,0,.45);text-align:left}
.esc.con-tarj .pie{visibility:hidden}
.esc.f-ok .mira{outline-color:#22c55e}.esc.f-ya .mira{outline-color:#f59e0b}.esc.f-no .mira{outline-color:#ef4444}
.esc .pie .seg{display:flex;align-items:center;gap:12px;min-height:0;padding:8px 16px 8px 10px;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;font:600 15px/1.2 system-ui,sans-serif;text-align:left}
.esc .seg small{display:block;font-weight:500;font-size:12.5px;opacity:.8}
.esc .seg i{flex:0 0 42px;height:24px;border-radius:99px;background:rgba(255,255,255,.35);position:relative;transition:background .2s}
.esc .seg i::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .25s cubic-bezier(.34,1.56,.64,1)}
.esc .seg[aria-pressed=true] i{background:#22c55e}.esc .seg[aria-pressed=true] i::after{transform:translateX(18px)}
@media(prefers-reduced-motion:reduce){.esc .mira::after{animation:none}}`;

// Sonidos del lector (pitidos electrónicos, distintos de las campanitas del chat y de los avisos):
// ok = un pitido corto agudo; ya = dos pitidos medios (repetido/ya estaba); nuevo = tres pitidos que suben (código nuevo, pregunta si se agrega);
// des = deshacer (tres notas suaves que bajan); no = error grave que baja.
let AC = null;
export function sonido(t) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const T = {
      ok: [[2400, 0, .07, 'square', .08]],
      ya: [[1200, 0, .06, 'square', .07], [1200, .11, .06, 'square', .07]],
      nuevo: [[600, 0, .07, 'square', .08], [900, .09, .07, 'square', .08], [1350, .18, .11, 'square', .08]],
      des: [[1000, 0, .06, 'triangle', .1], [700, .08, .06, 'triangle', .1], [480, .16, .12, 'triangle', .1]],
      no: [[330, 0, .17, 'sawtooth', .13], [220, .19, .32, 'sawtooth', .13]],
    }[t] || [], n = AC.currentTime + .01;
    T.forEach(([f, d, len, ty, vol]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = ty; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, n + d); g.gain.exponentialRampToValueAtTime(vol, n + d + .008); g.gain.setValueAtTime(vol, n + d + len - .02); g.gain.exponentialRampToValueAtTime(.0001, n + d + len);
      o.connect(g); g.connect(AC.destination); o.start(n + d); o.stop(n + d + len + .03); });
  } catch (e) {}
  try { navigator.vibrate && navigator.vibrate({ ok: 40, ya: [30, 60, 30], des: [25, 30, 25], nuevo: [30, 40, 30, 40, 60], no: [220] }[t] || 0); } catch (e) {}
}

async function lectorZX() {
  if (!zx) zx = await import('./libs/zxing-browser-0.1.5.js');
  return new zx.BrowserMultiFormatReader();
}

const SIN_QR = ['CODE_128', 'CODE_39', 'EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'ITF', 'CODABAR', 'DATA_MATRIX'];
// En la app de Android: escáner de Google (más rápido, con linterna). Si no está disponible, se usa el de la página.
async function escanearNativo() {
  const B = window.tcNativa && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BarcodeScanner;
  if (!B) return undefined;
  try {
    const m = await B.isGoogleBarcodeScannerModuleAvailable();
    if (!m.available) { B.installGoogleBarcodeScannerModule().catch(() => {}); return undefined; }   // se descarga solo la primera vez
    const lee = async formats => { const r = await B.scan({ formats }), x = r && r.barcodes && r.barcodes[0]; return x && (x.rawValue || x.displayValue); };
    let v = await lee([]); if (ES_LIGA(v)) v = await lee(SIN_QR); if (ES_LIGA(v)) return null;
    if (v) { try { navigator.vibrate && navigator.vibrate(40); } catch (e) {} return String(v).trim(); }
    return null;
  } catch (e) { return /cancel/i.test(String(e && e.message)) ? null : undefined; }
}
// op.seguido(): ¿escaneo seguido? (la cámara no se cierra: cada código va a op.onSeguido(código) → {tipo:'ok'|'ya'|'no', txt, fin}).
// op.traduce(código, H): sin escaneo seguido, cambia el código antes de entregarlo; si regresa una promesa, la cámara sigue abierta hasta que termine.
// op.alAbrir(H): en vez de leer códigos, usa la cámara para otra cosa (leer una etiqueta); lo que regrese su promesa es el resultado.
// op.alternar(): cambia el modo desde la cámara. op.aviso(r): muestra el resultado cuando se usa el escáner de Google.
// Atrás del celular en páginas sin window.tcAtras (lista de calzado / recolección): la cámara deja un paso en el historial
const EH = { abierta: null, muerta: false, inst: false };
function escHist() { if (EH.inst) return; EH.inst = true;
  addEventListener('hashchange', () => { EH.muerta = false; });
  addEventListener('popstate', () => { if (EH.abierta) { const f = EH.abierta; EH.abierta = null; f(); return; }
    if (EH.muerta && location.href !== EH.href) EH.muerta = false;   // se navegó a otra parte
    if (history.state && history.state.tcesc === 'usada') { EH.muerta = false; try { history.back(); } catch (e) {} return; }
    if (EH.muerta) { EH.muerta = false; try { history.back(); } catch (e) {} } }); }
export async function escanear(titulo = 'Apunta al código de barras', op = {}) {
  const seg = () => !!(op.onSeguido && op.seguido && op.seguido());
  if (op.web) {}
  else if (seg()) {
    let primera = true;
    for (;;) {
      const n = await escanearNativo();
      if (n === undefined) { if (primera) break; return null; }
      primera = false; if (n === null) return null;
      const r = (await op.onSeguido(n)) || {}; if (op.aviso) op.aviso(r); if (r.fin) return null;
    }
  } else { const n = await escanearNativo(); if (n !== undefined) return n && op.traduce ? op.traduce(n) : n; }
  if (!document.getElementById('esc-css')) { const s = document.createElement('style'); s.id = 'esc-css'; s.textContent = css; document.head.appendChild(s); }
  const box = document.createElement('div'); box.className = 'esc'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Escanear código');
  box.innerHTML = `<video playsinline muted autoplay></video><div class="mira" aria-hidden="true"></div><div class="fb" role="status"></div><div class="tarj" hidden></div><div class="pie"><div class="msg">${titulo}</div>` +
    (op.onSeguido && !op.sinSeg ? `<button type="button" class="seg" aria-pressed="${seg()}"><i></i><span>Escaneo seguido<small>${op.segTxt || 'La cámara sigue abierta'}</small></span></button>` : '') +
    `<button type="button" class="cer">${seg() ? 'Listo' : 'Cancelar'}</button></div>`;
  document.body.appendChild(box);
  const video = box.querySelector('video'), msg = box.querySelector('.msg'), fb = box.querySelector('.fb'), cer = box.querySelector('.cer');
  let stream = null, fin = false, ctl = null, ult = '', ultT = 0, nOk = 0, tFb = 0, ocupado = !!op.alAbrir, det = null, foto = null;   // con alAbrir no se lee ningún código
  // Herramientas para onSeguido: tomar el cuadro de la cámara, mostrar una tarjeta encima y cambiar el mensaje
  const tarj = box.querySelector('.tarj');
  const H = {
    frame: () => { const c = document.createElement('canvas'); c.width = video.videoWidth || 1280; c.height = video.videoHeight || 720; try { c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); } catch (e) {} return c; },
    tarjeta: html => { tarj.innerHTML = html; tarj.hidden = false; box.classList.add('con-tarj'); return tarj; },
    quitar: () => { tarj.hidden = true; tarj.innerHTML = ''; box.classList.remove('con-tarj'); },
    msg: t => { msg.textContent = t || titulo; },
    foto: () => foto,   // el cuadro en que se leyó el código: después ya puede haber otra prenda enfrente
    // códigos que se ven en una foto: [{ v, ang }], ang = grados que está girado (o undefined)
    codigos: async c => {
      const gr = p => p && p[0] && p[1] ? Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) * 180 / Math.PI : undefined;
      try { if (det) return (await det.detect(c)).map(x => ({ v: String(x.rawValue || '').trim(), ang: gr(x.cornerPoints) }));
        const r = (await lectorZX()).decodeFromCanvas(c), p = (r.getResultPoints() || []).map(q => ({ x: q.getX(), y: q.getY() })); return [{ v: String(r.getText()).trim(), ang: gr(p) }]; } catch (e) { return []; }
    },
    fija: c => { box.querySelectorAll('.foto').forEach(x => x.remove()); if (c) { c.className = 'foto'; video.after(c); } },   // enseña la foto que se está leyendo; sin nada, regresa la cámara
    viva: () => !fin,   // false = ya cerraron la cámara: lo que llegue tarde no se debe marcar
  };
  let at = null, propio = false; const cerrar = desdeAtras => { if (fin) return; fin = true; try { ctl && ctl.stop(); } catch (e) {} if (stream) stream.getTracks().forEach(t => t.stop()); box.remove(); if (at && window.tcAtras) window.tcAtras.quitar(at, desdeAtras === true);
    if (propio) { EH.abierta = null; if (desdeAtras !== true) try { if (history.state && history.state.tcesc === 1) { history.replaceState({ tcesc: 'usada' }, ''); EH.muerta = true; EH.href = location.href; } } catch (e) {} } };
  const sb = box.querySelector('.seg');
  if (sb) sb.onclick = () => { const v = op.alternar ? op.alternar() : false; sb.setAttribute('aria-pressed', String(v)); cer.textContent = v ? 'Listo' : 'Cancelar'; msg.textContent = titulo; };
  return new Promise(async resolve => {
    const hit = v => {
      if (fin) return; v = String(v).trim(); if (!v || ES_LIGA(v)) return;
      if (!seg()) { if (ocupado) return; foto = H.frame(); try { navigator.vibrate && navigator.vibrate(40); } catch (e) {} const x = op.traduce ? op.traduce(v, H) : v; if (x && typeof x.then === 'function') return entrega(x); cerrar(); resolve(x); return; }
      const t = Date.now(); if (v === ult && t - ultT < 2200) { ultT = t; return; }   // el mismo código sigue enfrente
      ult = v; ultT = t;
      if (ocupado) return;
      foto = H.frame(); const r0 = op.onSeguido(v, H);
      if (r0 && typeof r0.then === 'function') { ocupado = true; r0.then(r => { ocupado = false; H.quitar(); ultT = Date.now(); muestra(r || {}); }, () => { ocupado = false; H.quitar(); }); return; }
      muestra(r0 || {});
    };
    const entrega = p => { ocupado = true; const fuera = x => { if (!fin) { cerrar(); resolve(x); } }; p.then(fuera, () => fuera(null)); };
    const muestra = r => {
      if (fin) return; if (r.tipo === 'ok') nOk++; if (!r.txt && !r.tipo) return;
      fb.className = 'fb on ' + (r.tipo || ''); fb.textContent = r.txt || '';
      box.classList.remove('f-ok', 'f-ya', 'f-no'); box.classList.add('f-' + (r.tipo || 'ok'));
      msg.textContent = nOk ? (op.cuentaTxt ? op.cuentaTxt(nOk) : `${nOk} ${nOk === 1 ? 'pieza marcada' : 'piezas marcadas'} · sigue escaneando`) : titulo;
      clearTimeout(tFb); tFb = setTimeout(() => { fb.classList.remove('on'); box.classList.remove('f-ok', 'f-ya', 'f-no'); }, 1700);
      if (r.fin) setTimeout(() => { if (!fin) { cerrar(); resolve(null); } }, 900);
    };
    cer.onclick = () => { cerrar(); resolve(null); };
    if (window.tcAtras) at = window.tcAtras.abrir(() => { cerrar(true); resolve(null); });   // atrás del celular = Cancelar
    else { escHist(); propio = true; EH.muerta = false; try { if (history.state && history.state.tcesc === 'usada') history.replaceState({ tcesc: 1 }, ''); else history.pushState({ tcesc: 1 }, ''); } catch (e) {} EH.abierta = () => { cerrar(true); resolve(null); }; }
    try {
      if ('BarcodeDetector' in window) {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
        video.srcObject = stream; await video.play();
        det = new window.BarcodeDetector({ formats: ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'qr_code', 'codabar', 'data_matrix'] });
        if (op.alAbrir) return entrega(op.alAbrir(H));
        const tick = async () => {
          if (fin) return;
          try { const r = await det.detect(video); const x = (r || []).find(y => !ES_LIGA(y.rawValue)); if (x) hit(x.rawValue); } catch (e) {}
          setTimeout(tick, 120);
        };
        tick();
      } else {
        msg.textContent = 'Preparando la cámara…';
        const lector = await lectorZX(); if (fin) return;
        msg.textContent = titulo;
        ctl = await lector.decodeFromConstraints({ video: { facingMode: 'environment' } }, video, (res) => { if (res) hit(res.getText()); });
        if (op.alAbrir) entrega(op.alAbrir(H));
      }
    } catch (e) {
      msg.textContent = e && e.name === 'NotAllowedError' ? 'La app no tiene permiso de usar la cámara. Actívalo en los permisos del navegador.' : 'No se pudo abrir la cámara.';
    }
  });
}
export const ICONO_ESCANER = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M16.5 8v8"/></svg>';
