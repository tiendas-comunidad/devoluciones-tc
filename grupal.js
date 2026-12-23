// Llamadas grupales de voz y video (hasta 8 personas). Cada quien se conecta directo con cada uno (malla WebRTC);
// Firestore solo pasa las ofertas, respuestas y rutas de red. El que entra le "toca la puerta" a los que ya están.
export function crearGrupal(cx) {
  const { api, esc, avatar, toast } = cx;
  const MAX = 8, SONAR_MS = 45000;
  let G = null;   // la llamada grupal de ahora
  const svg = (d, z = 26) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    colgar: '<path d="M3.2 14.6c5-4.6 12.6-4.6 17.6 0l-1.8 2.6-3.6-1.3.1-2.6a10 10 0 0 0-6.9 0l.1 2.6-3.6 1.3z" fill="currentColor"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    micx: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M3.5 3.5l17 17"/>',
    cam: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3z"/>',
    camx: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3zM3 3l18 18"/>',
    tel: '<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
    pant: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4M9 10.5l3-3 3 3M12 7.5v6"/>',
  };
  const yo = () => cx.yo().uid;

  // ---- pantalla: cuadros que se acomodan según cuántos hay ----
  function pantalla() {
    let v = document.getElementById('llg'); if (v) return v;
    v = document.createElement('div'); v.id = 'llg'; v.className = 'llv llg'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Llamada grupal');
    v.innerHTML = `<header class="llgh"><b id="llgn"></b><span id="llgs"></span></header><div class="llgg" id="llgg"></div><div class="llbar" id="llgb"></div>`;
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add('on'));
    return v;
  }
  const boton = (k, ic, t, cl = '', on = false) => `<button type="button" class="llb ${cl}${on ? ' on' : ''}" data-k="${k}" aria-label="${t}" aria-pressed="${on}"><span>${svg(ic)}</span><small>${t}</small></button>`;
  function cuadro(uid) {
    const g = document.getElementById('llgg'); if (!g) return null;
    let t = g.querySelector(`[data-u="${CSS.escape(uid)}"]`); if (t) return t;
    const p = cx.persona(uid);
    t = document.createElement('div'); t.className = 'llt'; t.dataset.u = uid;
    t.innerHTML = `<video autoplay playsinline${uid === yo() ? ' muted' : ''}></video><div class="llta">${avatar(p, 72)}</div><span class="lltn">${esc(uid === yo() ? 'Tú' : p.nombre.split(' ')[0])}</span>`;
    g.appendChild(t); acomoda(); return t;
  }
  function quitaCuadro(uid) { const t = document.querySelector(`#llgg [data-u="${CSS.escape(uid)}"]`); if (t) { t.classList.add('sale'); setTimeout(() => { t.remove(); acomoda(); }, 220); } }
  function acomoda() { const g = document.getElementById('llgg'); if (g) g.dataset.n = Math.min(g.children.length, MAX); }
  function conVideo(t, st) { const vd = t.querySelector('video'); if (vd.srcObject !== st) { vd.srcObject = st; vd.play().catch(() => {}); } t.classList.toggle('vid', !!st && st.getVideoTracks().some(x => x.readyState === 'live' && !x.muted && x.enabled !== false)); }
  function pintar() {
    if (!G) return; const v = pantalla();
    document.getElementById('llgn').textContent = G.nombre;
    estado();
    const b = document.getElementById('llgb');
    if (G.estado === 'entrante') b.innerHTML = `<div class="llent">${boton('no', IC.colgar, 'Rechazar', 'rojo')}${boton('si', G.tipo === 'video' ? IC.cam : IC.tel, 'Unirme', 'verde')}</div>`;
    else b.innerHTML = `<div class="llctl">${boton('mic', G.mudo ? IC.micx : IC.mic, G.mudo ? 'Activar micrófono' : 'Silenciar', '', G.mudo)}${G.tipo === 'video' ? boton('cam', G.sinCam ? IC.camx : IC.cam, G.sinCam ? 'Prender cámara' : 'Apagar cámara', '', !!G.sinCam) : ''}${boton('fin', IC.colgar, 'Salir', 'rojo')}</div>`;
    b.onclick = e => { const x = e.target.closest('[data-k]'); if (x) accion(x.dataset.k); };
    v.classList.toggle('entra', G.estado === 'entrante');
    if (G.estado === 'entrante') { const g = document.getElementById('llgg'); g.innerHTML = `<div class="llginv">${avatar(cx.persona(G.de), 110)}<b>${esc(cx.persona(G.de).nombre)}</b><span>te invita a una ${G.tipo === 'video' ? 'videollamada' : 'llamada'} grupal</span></div>`; }
  }
  function estado() {
    const s = document.getElementById('llgs'); if (!s || !G) return;
    const n = Object.keys(G.pcs || {}).length + 1, dur = G.t0 ? Math.round((Date.now() - G.t0) / 1000) : 0;
    s.textContent = G.estado === 'entrante' ? 'Llamada grupal entrante…' : n < 2 ? 'Esperando a los demás…' : `${n} personas · ${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}`;
  }
  function cerrarPantalla(espera = 0) { const v = document.getElementById('llg'); if (!v) return; setTimeout(() => { v.classList.remove('on'); setTimeout(() => v.remove(), 220); }, espera); }

  // ---- conexiones (una por persona) ----
  function nuevaPC(uid) {
    const pc = new RTCPeerConnection({ iceServers: G.red || [{ urls: 'stun:stun.l.google.com:19302' }] });
    G.pcs[uid] = pc; G.colas[uid] = G.colas[uid] || [];
    G.local.getTracks().forEach(t => pc.addTrack(t, G.local));
    pc.onicecandidate = e => { if (e.candidate && G) api.ponerIceG(G.id, uid, e.candidate.toJSON()).catch(() => {}); };
    pc.ontrack = e => { if (!G) return; const st = e.streams[0] || new MediaStream([e.track]); const t = cuadro(uid); if (t) conVideo(t, st); e.track.onunmute = e.track.onmute = () => { const t2 = cuadro(uid); if (t2) conVideo(t2, st); }; };
    pc.onconnectionstatechange = () => { if (!G) return; const s = pc.connectionState;
      if (s === 'connected' && !G.t0) { G.t0 = Date.now(); clearInterval(G.reloj); G.reloj = setInterval(estado, 1000); }
      if (s === 'failed' || s === 'closed') cerrarPar(uid);
      estado(); };
    cuadro(uid); estado();
    return pc;
  }
  function cerrarPar(uid) { if (!G || !G.pcs[uid]) return; try { G.pcs[uid].close(); } catch (e) {} delete G.pcs[uid]; quitaCuadro(uid); estado(); }
  const soltar = async uid => { const pc = G && G.pcs[uid]; if (!pc || !pc.remoteDescription) return; for (const c of (G.colas[uid] || []).splice(0)) await pc.addIceCandidate(c).catch(() => {}); };
  // ofertas y respuestas
  async function alPares(L) {
    if (!G || G.estado !== 'dentro') return;
    for (const p of L) {
      if (p.para === yo() && p.offer && !G.contestadas.has(p.k)) {   // alguien nuevo me toca la puerta
        G.contestadas.add(p.k); if (G.pcs[p.de]) cerrarPar(p.de);
        const pc = nuevaPC(p.de); await pc.setRemoteDescription(p.offer); await soltar(p.de);
        const r = await pc.createAnswer(); await pc.setLocalDescription(r);
        api.responderPar(G.id, p.de, { type: r.type, sdp: r.sdp }).catch(() => {});
      }
      if (p.de === yo() && p.answer && G.pcs[p.para] && !G.pcs[p.para].remoteDescription) { await G.pcs[p.para].setRemoteDescription(p.answer).catch(() => {}); await soltar(p.para); }
    }
  }
  function alIce(L) {
    if (!G) return;
    for (const x of L) { if (G.iceV.has(x.id)) continue; G.iceV.add(x.id); const pc = G.pcs[x.de];
      if (pc && pc.remoteDescription) pc.addIceCandidate(x.c).catch(() => {}); else (G.colas[x.de] = G.colas[x.de] || []).push(x.c); }
  }
  function alDoc(d) {
    if (!G) return;
    if (!d || d.estado === 'terminada') { if (G.estado === 'entrante') return terminar('La llamada ya terminó'); if (!Object.keys(G.pcs).length) return terminar('La llamada terminó'); return; }
    G.en = d.en || [];
    if (G.estado === 'dentro') for (const u of Object.keys(G.pcs)) if (!G.en.includes(u)) cerrarPar(u);   // se salió
  }
  async function entrar() {
    if (!G) return;
    try { G.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: G.tipo === 'video' ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false }); }
    catch (e) { toast(e && e.name === 'NotAllowedError' ? 'La app no tiene permiso del micrófono o la cámara.' : 'No se pudo usar el micrófono o la cámara.'); return terminar(); }
    if (!G) return;
    G.sinCam = G.tipo !== 'video'; G.red = api.servidoresLlamada ? await api.servidoresLlamada() : null; if (!G) return;
    G.estado = 'dentro'; document.getElementById('llgg').innerHTML = ''; pintar();
    const yoT = cuadro(yo()); conVideo(yoT, G.local); yoT.classList.add('yo');
    try { await pantallaEncendida(); } catch (e) {}
    const d = await api.leerLlamada(G.id);
    if (!d || d.estado === 'terminada') return terminar('La llamada ya terminó');
    const ya = (d.en || []).filter(u => u !== yo()).slice(0, MAX - 1);
    await api.unirmeLlamada(G.id);
    G.paraPares = api.watchPares(G.id, alPares); G.paraIce = api.watchIceG(G.id, alIce);
    for (const u of ya) {   // yo toco la puerta a los que ya están
      const pc = nuevaPC(u), of = await pc.createOffer(); await pc.setLocalDescription(of);
      api.ponerPar(G.id, u, { offer: { type: of.type, sdp: of.sdp } }).catch(() => {});
    }
  }
  async function pantallaEncendida() { try { G.wake = await navigator.wakeLock.request('screen'); } catch (e) {} }

  // ---- empezar, recibir, salir ----
  async function llamar(c, tipo = 'voz') {
    if (G || (cx.ocupado && cx.ocupado())) { toast('Ya estás en una llamada.'); return; }
    if (!window.RTCPeerConnection || !navigator.mediaDevices) { toast('Este celular no permite llamadas desde la app.'); return; }
    const me = cx.yo(), miembros = (c.miembros || []).slice(0, 12);
    G = { id: api.nuevaLlamadaId(), cid: c.id, nombre: c.nombre || 'Grupo', tipo, de: me.uid, estado: 'iniciando', pcs: {}, colas: {}, contestadas: new Set(), iceV: new Set(), en: [] };
    pantalla(); pintar();
    try { await api.ponerLlamada(G.id, { grupo: true, cid: c.id, nombre: G.nombre, de: me.uid, deNombre: me.nombre, quienes: miembros, sonando: miembros.filter(u => u !== me.uid), en: [], tipo, estado: 'activa' }); }
    catch (e) { toast(e.message || 'No se pudo llamar.'); return terminar(); }
    G.paraDoc = api.watchLlamada(G.id, alDoc);
    api.avisarLlamada(c.id, tipo, G.id);
    api.enviarMsg(c.id, { llamada: { tipo, estado: 'grupal', id: G.id } }).catch(() => {});
    entrar();
  }
  function entrante(d) {
    if (G) { if (G.id !== d.id) api.salirLlamada(d.id).catch(() => {}); return; }
    if (Date.now() - (d.t || 0) > SONAR_MS + 10000) { api.salirLlamada(d.id).catch(() => {}); return; }
    if (api.quitarAvisosNativos) api.quitarAvisosNativos();
    G = { id: d.id, cid: d.cid, nombre: d.nombre || 'Grupo', tipo: d.tipo, de: d.de, estado: 'entrante', pcs: {}, colas: {}, contestadas: new Set(), iceV: new Set(), en: d.en || [] };
    pintar(); if (cx.tono) cx.tono(true);
    G.paraDoc = api.watchLlamada(d.id, alDoc);
    G.reloj0 = setTimeout(() => { if (G && G.estado === 'entrante') { api.salirLlamada(G.id).catch(() => {}); terminar('Llamada perdida', 'perdida'); } }, SONAR_MS);
  }
  // unirse desde el mensaje "Llamada grupal" del chat
  async function unirme(id, c) {
    if (G) { toast('Ya estás en una llamada.'); return; }
    const d = await api.leerLlamada(id);
    if (!d || d.estado === 'terminada' || !(d.en || []).length) { toast('Esa llamada ya terminó.'); return; }
    G = { id, cid: d.cid, nombre: (c && c.nombre) || d.nombre || 'Grupo', tipo: d.tipo, de: d.de, estado: 'iniciando', pcs: {}, colas: {}, contestadas: new Set(), iceV: new Set(), en: d.en || [] };
    pantalla(); pintar(); G.paraDoc = api.watchLlamada(id, alDoc); entrar();
  }
  async function accion(k) {
    if (!G) return;
    if (k === 'si') { if (cx.tono) cx.tono(false); clearTimeout(G.reloj0); G.estado = 'iniciando'; document.getElementById('llgg').innerHTML = ''; pintar(); return entrar(); }
    if (k === 'no') { if (cx.tono) cx.tono(false); api.salirLlamada(G.id).catch(() => {}); return terminar('Rechazaste la llamada', 'rechazada'); }
    if (k === 'fin') return salir();
    if (k === 'mic') { G.mudo = !G.mudo; G.local && G.local.getAudioTracks().forEach(t => { t.enabled = !G.mudo; }); pintar(); }
    if (k === 'cam') {
      if (!G.local) return;
      let t = G.local.getVideoTracks()[0];
      if (!t) {   // era de voz: se prende la cámara y se renegocia con cada uno
        try { t = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } } })).getVideoTracks()[0]; } catch (e) { toast('No se pudo prender la cámara.'); return; }
        G.local.addTrack(t);
        for (const [u, pc] of Object.entries(G.pcs)) { pc.addTrack(t, G.local); const of = await pc.createOffer(); await pc.setLocalDescription(of); G.contestadas.delete(yo() + '_' + u); api.ponerPar(G.id, u, { offer: { type: of.type, sdp: of.sdp } }).catch(() => {}); }
        G.sinCam = false;
      } else { G.sinCam = !G.sinCam; t.enabled = !G.sinCam; }
      const yoT = cuadro(yo()); if (yoT) conVideo(yoT, G.local); pintar();
    }
  }
  function salir() { if (!G) return; const ultimo = !Object.keys(G.pcs).length; api.salirLlamada(G.id, ultimo).catch(() => {}); terminar('Saliste de la llamada'); }
  function terminar(aviso, est) {
    if (!G) return; const g = G; G = null;
    if (cx.tono) cx.tono(false);
    clearTimeout(g.reloj0); clearInterval(g.reloj);
    [g.paraDoc, g.paraPares, g.paraIce].forEach(f => { try { f && f(); } catch (e) {} });
    Object.values(g.pcs).forEach(pc => { try { pc.close(); } catch (e) {} });
    g.local && g.local.getTracks().forEach(t => t.stop());
    try { g.wake && g.wake.release(); } catch (e) {}
    const dur = g.t0 ? Math.round((Date.now() - g.t0) / 1000) : 0;
    if (cx.registrar) cx.registrar({ cid: g.cid, uid: g.de === yo() ? null : g.de, grupo: g.nombre, tipo: g.tipo, dir: g.de === yo() ? 'sal' : 'ent', estado: dur ? 'ok' : est || (g.de === yo() ? 'sin' : 'perdida'), dur, t: Date.now() });
    const s = document.getElementById('llgs'); if (s && aviso) s.textContent = aviso;
    const b = document.getElementById('llgb'); if (b) b.innerHTML = '';
    cerrarPantalla(900);
  }
  addEventListener('beforeunload', () => { if (G && G.estado === 'dentro') api.salirLlamada(G.id).catch(() => {}); });
  return { llamar, entrante, unirme, activa: () => !!G };
}
