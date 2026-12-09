// Llamadas de voz y video (1 a 1), directo entre los dos celulares (WebRTC). Firestore solo sirve para "tocar la puerta":
// el que llama deja su oferta en /llamadas/{id}; el otro contesta ahí mismo y los dos se pasan sus rutas de red (ICE).
export function crearLlamadas(cx) {
  const { api, esc, avatar, toast } = cx;
  const RED = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  const SONAR_MS = 45000;
  let A = null;   // la llamada de ahora
  const svg = (d, z = 28, w = 2.1) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    tel: '<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
    colgar: '<path d="M3.2 14.6c5-4.6 12.6-4.6 17.6 0l-1.8 2.6-3.6-1.3.1-2.6a10 10 0 0 0-6.9 0l.1 2.6-3.6 1.3z" fill="currentColor"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    micx: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M3.5 3.5l17 17"/>',
    cam: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3z"/>',
    camx: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3zM3 3l18 18"/>',
    gira: '<path d="M4 8.5A8 8 0 0 1 18.5 6L20 7.5M20 3.5v4h-4M20 15.5A8 8 0 0 1 5.5 18L4 16.5M4 20.5v-4h4"/>',
    pant: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4M9 10.5l3-3 3 3M12 7.5v6"/>',
    bocina: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  };
  cx.ICLL = { tel: svg(IC.tel, 22), video: svg(IC.cam, 22) };

  // ---- sonidos (los hace el celular) ----
  let AC = null, sonido = 0;
  function tono(tipo) {
    pararTono();
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { return; }
    const bip = (f, a, d, vol = 0.18) => { const t0 = AC.currentTime + a, o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03); g.gain.setValueAtTime(vol, t0 + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.05); };
    const uno = () => {
      if (tipo === 'espera') bip(425, 0, 1, 0.12);                                   // tuu… (sonando del otro lado)
      else if (tipo === 'timbre') { [0, 0.18, 0.36].forEach((a, i) => bip([988, 1319, 1568][i], a, 0.17, 0.2)); [0, 0.18, 0.36].forEach((a, i) => bip([988, 1319, 1568][i], a + 0.75, 0.17, 0.2));
        try { navigator.vibrate && navigator.vibrate([500, 300, 500]); } catch (e) {} }
      else if (tipo === 'fin') { bip(480, 0, 0.18); bip(380, 0.22, 0.28); }
    };
    uno(); if (tipo !== 'fin') sonido = setInterval(uno, tipo === 'espera' ? 4000 : 2600);
  }
  function pararTono() { clearInterval(sonido); sonido = 0; try { navigator.vibrate && navigator.vibrate(0); } catch (e) {} }

  // ---- pantalla de la llamada ----
  function pantalla() {
    let v = document.getElementById('llv'); if (v) return v;
    v = document.createElement('div'); v.id = 'llv'; v.className = 'llv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Llamada');
    v.innerHTML = `<video id="llrv" class="llrv" autoplay playsinline></video><video id="lllv" class="lllv" autoplay playsinline muted></video>
      <div class="llinfo"><div class="llav" id="llav"></div><b id="llnm"></b><span id="llst"></span></div>
      <div class="llbar" id="llbar"></div>`;
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add('on'));
    v.querySelector('#lllv').onclick = () => v.classList.toggle('llinv');   // tocar el cuadrito cambia cuál se ve grande
    v.querySelector('#llrv').onclick = () => v.classList.toggle('llsin');   // tocar la pantalla esconde los botones (en video)
    return v;
  }
  const boton = (k, ic, t, cl = '', on = false) => `<button type="button" class="llb ${cl}${on ? ' on' : ''}" data-k="${k}" aria-label="${t}" aria-pressed="${on}"><span>${svg(ic)}</span><small>${t}</small></button>`;
  function pintar() {
    if (!A) return; const v = pantalla(), p = A.otro;
    v.classList.toggle('vid', A.tipo === 'video'); v.classList.toggle('conecta', A.estado === 'activa');
    document.getElementById('llav').innerHTML = avatar(p, 132);
    document.getElementById('llnm').textContent = p.nombre;
    estadoTxt();
    const bar = document.getElementById('llbar');
    if (A.estado === 'entrante') bar.innerHTML = `<div class="llent">${boton('no', IC.colgar, 'Rechazar', 'rojo')}${boton('si', A.tipo === 'video' ? IC.cam : IC.tel, 'Contestar', 'verde')}</div>`;
    else bar.innerHTML = `<div class="llctl">${boton('mic', A.mudo ? IC.micx : IC.mic, A.mudo ? 'Activar micrófono' : 'Silenciar', '', A.mudo)}
      ${puedePantalla() ? boton('pant', IC.pant, A.pant ? 'Dejar de compartir' : 'Compartir pantalla', '', !!A.pant) : ''}
      ${A.tipo === 'video' ? boton('cam', A.sinCam ? IC.camx : IC.cam, A.sinCam ? 'Prender cámara' : 'Apagar cámara', '', A.sinCam) + boton('gira', IC.gira, 'Voltear cámara') : boton('vid', IC.cam, 'Pasar a video')}
      ${boton('fin', IC.colgar, 'Colgar', 'rojo')}</div>`;
    bar.onclick = e => { const b = e.target.closest('[data-k]'); if (b) accion(b.dataset.k); };
  }
  function estadoTxt() {
    const s = document.getElementById('llst'); if (!s || !A) return;
    const dur = A.t0 ? Math.round((Date.now() - A.t0) / 1000) : 0;
    s.textContent = A.aviso || (A.estado === 'entrante' ? (A.tipo === 'video' ? 'Videollamada entrante…' : 'Llamada entrante…')
      : A.estado === 'llamando' ? (A.timbra ? 'Sonando…' : 'Llamando…') : A.red === 'reconecta' ? 'Reconectando…' : A.t0 ? Math.floor(dur / 60) + ':' + String(dur % 60).padStart(2, '0') : 'Conectando…');
  }
  function quitarPantalla(espera = 0) { const v = document.getElementById('llv'); if (!v) return; setTimeout(() => { v.classList.remove('on'); setTimeout(() => v.remove(), 200); }, espera); }

  // ---- conexión ----
  async function medios(tipo, cara = 'user') {
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: tipo === 'video' ? { facingMode: cara, width: { ideal: 1280 }, height: { ideal: 720 } } : false });
  }
  function nuevaPC() {
    const pc = new RTCPeerConnection({ iceServers: A.red0 || RED.iceServers }), cola = [], vistos = new Set();
    A.pc = pc; A.colaIce = cola;
    A.local.getTracks().forEach(t => pc.addTrack(t, A.local));
    pc.onicecandidate = e => { if (!e.candidate || !A || A.pc !== pc) return; const c = e.candidate.toJSON(); if (A.listo) api.ponerIce(A.id, c).catch(() => {}); else (A.iceMio = A.iceMio || []).push(c); };
    pc.ontrack = e => {
      if (!A) return; let st = e.streams[0];
      if (!st) { st = A.remoto || new MediaStream(); if (!st.getTracks().includes(e.track)) st.addTrack(e.track); }
      const rv = document.getElementById('llrv'); A.remoto = st;
      if (rv) { rv.srcObject = null; rv.srcObject = st; rv.play().catch(() => {}); }
      e.track.onunmute = e.track.onmute = e.track.onended = marcaVideo; marcaVideo();
    };
    pc.onconnectionstatechange = () => {
      if (!A || A.pc !== pc) return; const s = pc.connectionState;
      if (s === 'connected') { A.red = 'ok'; if (!A.t0) { A.t0 = Date.now(); pararTono(); A.reloj = setInterval(estadoTxt, 1000); } }
      else if (s === 'disconnected') A.red = 'reconecta';
      else if (s === 'failed') { A.aviso = 'No se pudo conectar'; colgar('falla'); return; }
      estadoTxt();
    };
    A.paraIce = api.watchIce(A.id, L => {
      for (const x of L) { if (vistos.has(x.id) || x.de === cx.yo().uid) continue; vistos.add(x.id);
        if (pc.remoteDescription) pc.addIceCandidate(x.c).catch(() => {}); else cola.push(x.c); }
    });
    return pc;
  }
  const soltarCola = async () => { if (!A) return; for (const c of A.colaIce.splice(0)) await A.pc.addIceCandidate(c).catch(() => {}); };
  function marcaVideo() { const v = document.getElementById('llv'); if (v && A) v.classList.toggle('convid', !!(A.remoto && A.remoto.getVideoTracks().some(t => t.readyState === 'live' && !t.muted))); }
  async function pantallaEncendida() { try { A.wake = await navigator.wakeLock.request('screen'); } catch (e) {} }
  function errMedios(e) { return e && e.name === 'NotAllowedError' ? 'La app no tiene permiso del micrófono' + '. Actívalo en los permisos del navegador.' : e && e.name === 'NotFoundError' ? 'No se encontró micrófono o cámara en este equipo.' : 'No se pudo usar el micrófono o la cámara.'; }

  // ---- llamar ----
  async function llamar(cid, otroUid, tipo = 'voz') {
    if (A || (cx.ocupadoG && cx.ocupadoG())) { toast('Ya estás en una llamada.'); return; }
    if (!window.RTCPeerConnection || !navigator.mediaDevices) { toast('Este celular no permite llamadas desde la app.'); return; }
    if (navigator.onLine === false) { toast('Sin señal: no se puede llamar ahorita.'); return; }
    const me = cx.yo();
    A = { id: api.nuevaLlamadaId(), cid, tipo, yoLlamo: true, otro: cx.persona(otroUid), estado: 'llamando' };
    pintar();
    try { A.local = await medios(tipo); } catch (e) { toast(errMedios(e)); A = null; quitarPantalla(); return; }
    ponLocal(); pantallaEncendida();
    A.red0 = api.servidoresLlamada ? await api.servidoresLlamada() : null; if (!A) return;
    const pc = nuevaPC(), of = await pc.createOffer(); await pc.setLocalDescription(of);
    try { await api.ponerLlamada(A.id, { cid, de: me.uid, deNombre: me.nombre, para: [otroUid], quienes: [me.uid, otroUid], sonando: [otroUid], tipo, estado: 'llamando', offer: { type: of.type, sdp: of.sdp } }); }
    catch (e) { toast(e.message || 'No se pudo llamar.'); terminar(); return; }
    A.listo = true; for (const c of (A.iceMio || []).splice(0)) api.ponerIce(A.id, c).catch(() => {});   // la llamada ya existe: ahora sí se mandan las rutas
    api.avisarLlamada(cid, tipo, A.id);
    tono('espera');
    A.paraDoc = api.watchLlamada(A.id, d => alCambiar(d));
    A.reloj0 = setTimeout(() => { if (A && A.estado === 'llamando') { A.aviso = 'No contestó'; api.cambiarLlamada(A.id, { estado: 'perdida', sonando: [] }).catch(() => {}); terminar('perdida'); } }, SONAR_MS);
  }
  function ponLocal() { const lv = document.getElementById('lllv'); if (lv && A && A.tipo === 'video') { lv.srcObject = A.local; lv.play().catch(() => {}); lv.parentNode.classList.add('conlocal'); } }
  async function alCambiar(d) {
    if (!A || !d) return;
    if (A.yoLlamo && d.recibida && !A.timbra) { A.timbra = true; estadoTxt(); }
    if (A.yoLlamo && d.answer && A.pc && A.pc.signalingState === 'have-local-offer' && !A.pc.remoteDescription) { await A.pc.setRemoteDescription(d.answer).catch(() => {}); await soltarCola(); }
    if (!A) return;
    if (d.estado === 'activa' && A.estado !== 'activa') { A.estado = 'activa'; clearTimeout(A.reloj0); pintar(); }
    if (['rechazada', 'ocupado'].includes(d.estado)) { A.aviso = d.estado === 'ocupado' ? 'Está en otra llamada' : 'Llamada rechazada'; terminar(d.estado); }
    else if (['terminada', 'perdida'].includes(d.estado)) { if (!A.aviso) A.aviso = 'Llamada terminada'; terminar(d.estado); }
    if (!A) return;
    if (d.reoferta && d.reoferta.de !== cx.yo().uid && d.reoferta.n !== A.reN) {   // el otro pasó a video: se vuelve a negociar
      A.reN = d.reoferta.n; await A.pc.setRemoteDescription(d.reoferta.sdp);
      if (A.tipo !== 'video') {   // también prendo mi cámara en el mismo canal de video que abrió el otro
        A.tipo = 'video';
        try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } } }), t = s.getVideoTracks()[0];
          const tr = A.pc.getTransceivers().find(x => x.receiver && x.receiver.track && x.receiver.track.kind === 'video');
          if (tr && A) { await tr.sender.replaceTrack(t); try { tr.sender.setStreams && tr.sender.setStreams(A.local); } catch (z) {} tr.direction = 'sendrecv'; A.local.addTrack(t); }
        } catch (e) { toast('No se pudo prender tu cámara; tú sí ves al otro.'); }
        pintar(); ponLocal();
      }
      if (!A) return;
      const r = await A.pc.createAnswer(); await A.pc.setLocalDescription(r); if (!A) return;
      api.cambiarLlamada(A.id, { rerespuesta: { de: cx.yo().uid, n: d.reoferta.n, sdp: { type: r.type, sdp: r.sdp } } }).catch(() => {});
    }
    if (!A) return;
    if (d.rerespuesta && d.rerespuesta.de !== cx.yo().uid && d.rerespuesta.n === A.miReN && A.pc.signalingState === 'have-local-offer') await A.pc.setRemoteDescription(d.rerespuesta.sdp).catch(() => {});
  }
  // ---- recibir ----
  function entrantes(L) {
    for (const d of L) {
      if (d.grupo) { if (cx.grupal) cx.grupal(d); continue; }
      if (A && A.id === d.id) continue;
      const edad = Date.now() - (d.t || 0);
      if (d.estado !== 'llamando' || edad > SONAR_MS + 10000) { api.cambiarLlamada(d.id, { sonando: [], ...(d.estado === 'llamando' ? { estado: 'perdida' } : {}) }).catch(() => {}); continue; }
      if (A || (cx.ocupadoG && cx.ocupadoG())) { api.cambiarLlamada(d.id, { estado: 'ocupado', sonando: [] }).catch(() => {}); continue; }
      if (api.quitarAvisosNativos) api.quitarAvisosNativos();   // ya se ve la pantalla de llamada: quita el timbre del aviso
      A = { id: d.id, listo: true, cid: d.cid, tipo: d.tipo, yoLlamo: false, otro: cx.persona(d.de), estado: 'entrante', oferta: d.offer };
      api.cambiarLlamada(d.id, { recibida: true }).catch(() => {});
      pintar(); tono('timbre');
      A.paraDoc = api.watchLlamada(d.id, x => { if (A && A.estado === 'entrante' && x && x.estado !== 'llamando') { A.aviso = 'Llamada perdida'; terminar('perdida'); } else alCambiar(x); });
      A.reloj0 = setTimeout(() => { if (A && A.estado === 'entrante') { A.aviso = 'Llamada perdida'; terminar('perdida'); } }, SONAR_MS + 5000);
      return;
    }
  }
  async function contestar() {
    if (!A || A.estado !== 'entrante') return;
    pararTono(); A.estado = 'conectando'; A.aviso = ''; pintar();
    try { A.local = await medios(A.tipo); } catch (e) { toast(errMedios(e)); colgar('rechazada'); return; }
    ponLocal(); pantallaEncendida();
    A.red0 = api.servidoresLlamada ? await api.servidoresLlamada() : null; if (!A) return;
    const pc = nuevaPC(); await pc.setRemoteDescription(A.oferta); await soltarCola();
    const r = await pc.createAnswer(); await pc.setLocalDescription(r);
    A.estado = 'activa'; pintar();
    api.cambiarLlamada(A.id, { answer: { type: r.type, sdp: r.sdp }, estado: 'activa', sonando: [], inicio: true }).catch(e => { toast(e.message); colgar('falla'); });
  }
  // ---- botones ----
  async function accion(k) {
    if (!A) return;
    if (k === 'si') return contestar();
    if (k === 'no') { A.aviso = 'Llamada rechazada'; return colgar('rechazada'); }
    if (k === 'fin') return colgar();
    if (k === 'mic') { A.mudo = !A.mudo; A.local && A.local.getAudioTracks().forEach(t => { t.enabled = !A.mudo; }); pintar(); }
    if (k === 'cam') { A.sinCam = !A.sinCam; A.local && A.local.getVideoTracks().forEach(t => { t.enabled = !A.sinCam; }); pintar(); }
    if (k === 'gira') {
      A.cara = A.cara === 'environment' ? 'user' : 'environment';
      try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: A.cara } }), t = s.getVideoTracks()[0], snd = A.pc.getSenders().find(x => x.track && x.track.kind === 'video');
        const vieja = A.local.getVideoTracks()[0]; if (snd) await snd.replaceTrack(t); if (vieja) { A.local.removeTrack(vieja); vieja.stop(); } A.local.addTrack(t); ponLocal();
        document.getElementById('lllv').classList.toggle('trasera', A.cara === 'environment'); } catch (e) { toast('No se pudo voltear la cámara.'); }
    }
    if (k === 'vid') cambiarAVideo();
    if (k === 'pant') A.pant ? dejarPantalla() : compartirPantalla();
  }
  // Compartir pantalla (en computadora; los celulares no lo permiten desde el navegador)
  const puedePantalla = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !/Android|iPhone|iPad/i.test(navigator.userAgent) && A && A.estado === 'activa';
  async function renegociar() {
    A.miReN = (A.miReN || 0) + 1; const of = await A.pc.createOffer(); await A.pc.setLocalDescription(of);
    api.cambiarLlamada(A.id, { tipo: 'video', reoferta: { de: cx.yo().uid, n: A.miReN, sdp: { type: of.type, sdp: of.sdp } } }).catch(() => {});
  }
  async function compartirPantalla() {
    if (!A || !A.pc) return; let s;
    try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }); } catch (e) { return; }
    if (!A) { s.getTracks().forEach(t => t.stop()); return; }
    const t = s.getVideoTracks()[0]; A.pant = t; t.contentHint = 'detail';
    const snd = A.pc.getSenders().find(x => x.track && x.track.kind === 'video');
    if (snd) { A.camAntes = snd.track; await snd.replaceTrack(t); }
    else { A.local.addTrack(t); A.pc.addTrack(t, A.local); A.tipo = 'video'; A.pantNueva = true; await renegociar(); }
    const lv = document.getElementById('lllv'); if (lv) { lv.srcObject = new MediaStream([t]); lv.play().catch(() => {}); lv.parentNode.classList.add('conlocal'); }
    t.onended = dejarPantalla; pintar(); toast('Estás compartiendo tu pantalla.');
  }
  async function dejarPantalla() {
    if (!A || !A.pant) return; const t = A.pant; A.pant = null; try { t.stop(); } catch (e) {}
    const snd = A.pc.getSenders().find(x => x.track === t);
    if (snd) await snd.replaceTrack(A.pantNueva ? null : (A.camAntes || null)).catch(() => {});
    A.pantNueva = false; if (A.local && A.local.getVideoTracks().includes(t)) A.local.removeTrack(t);
    ponLocal(); pintar();
  }
  // pasar de voz a video a media llamada
  async function cambiarAVideo() {
    if (!A || A.tipo === 'video' || !A.pc) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } } }), t = s.getVideoTracks()[0];
      A.local.addTrack(t); A.pc.addTrack(t, A.local); A.tipo = 'video'; pintar(); ponLocal();
      await renegociar();
    } catch (e) { toast('No se pudo prender la cámara.'); }
  }
  function colgar(motivo = 'terminada') {
    if (!A) return;
    const est = motivo === 'rechazada' ? 'rechazada' : motivo === 'perdida' ? 'perdida' : A.estado === 'llamando' ? 'perdida' : 'terminada';
    const id = A.id; if (!A.aviso) A.aviso = est === 'perdida' ? 'Llamada cancelada' : 'Llamada terminada';
    terminar(est);
    api.cambiarLlamada(id, { estado: est, sonando: [], fin: true }).catch(() => {});
  }
  function terminar(est) {
    if (!A) return; const a = A; A = null;
    pararTono(); clearTimeout(a.reloj0); clearInterval(a.reloj); try { a.pant && a.pant.stop(); } catch (e) {}
    if (a.paraDoc) a.paraDoc(); if (a.paraIce) a.paraIce();
    try { a.pc && a.pc.close(); } catch (e) {}
    a.local && a.local.getTracks().forEach(t => t.stop());
    try { a.wake && a.wake.release(); } catch (e) {}
    const dur = a.t0 ? Math.round((Date.now() - a.t0) / 1000) : 0;
    if (cx.registrar) cx.registrar({ cid: a.cid, uid: a.otro.uid, tipo: a.tipo, dir: a.yoLlamo ? 'sal' : 'ent', estado: dur ? 'ok' : a.yoLlamo ? 'sin' : 'perdida', dur, t: Date.now() });
    // quien llamó deja el registro en el chat (como WhatsApp): "Llamada de voz · 2:31" o "Llamada perdida"
    if (a.yoLlamo && !dur && api.finLlamadaAviso) api.finLlamadaAviso(a.cid, a.id);   // deja de sonar en el otro celular
    if (a.yoLlamo && api.borrarLlamada) setTimeout(() => api.borrarLlamada(a.id), 15000);   // da tiempo a que el otro vea que se colgó
    if (a.yoLlamo) api.enviarMsg(a.cid, { llamada: { tipo: a.tipo, estado: dur ? 'ok' : (est === 'rechazada' || est === 'ocupado' ? 'rechazada' : 'perdida'), dur } }).catch(() => {});
    const s = document.getElementById('llst'); if (s) s.textContent = a.aviso || 'Llamada terminada';
    const bar = document.getElementById('llbar'); if (bar) bar.innerHTML = '';
    tono('fin'); setTimeout(pararTono, 800);
    quitarPantalla(1300);
  }
  // se escucha mientras la app está abierta
  function escuchar() { return api.watchEntrantes(entrantes); }
  addEventListener('beforeunload', () => { if (A) colgar(); });
  return { llamar, escuchar, activa: () => !!A, sonar: on => on ? tono('timbre') : pararTono() };
}
