// Chat del equipo: conversaciones 1 a 1 (cualquiera con cualquiera), grupos (los crea el encargado), fotos en calidad
// original, compartir listas y avisos. Rutas: #chat (conversaciones) y #chat=<id> (una conversación).
export function crearChat(cx) {
  const { api, $, esc, avatar, toast, ms } = cx;
  let CH = null, DIR = null, MSG = null, cidAbierto = '', paraMsgs = null, vistoHasta = 0;
  const yo = () => cx.ME();
  const persona = uid => (DIR || []).find(p => p.uid === uid) || { uid, nombre: '—' };
  const mio = (c, campo) => (c && c[campo] ? c[campo][yo().uid] : undefined);
  const noLeido = c => !!((c.ult && c.ult.de && c.ult.de !== yo().uid && ms(c.ult.t) > ms((c.leido || {})[yo().uid])) || mio(c, 'nl'));
  const silenciado = c => { const v = mio(c, 'silencio'); return v === true || (typeof v === 'number' && v > Date.now()); };
  const hastaSil = c => { const v = mio(c, 'silencio'); return typeof v === 'number' && v > Date.now() ? v : 0; };
  // Preferencias de chat (en este celular)
  const pref = (k, d = '') => { try { const v = localStorage.getItem('tc:chat:' + k); return v === null ? d : v; } catch (e) { return d; } };
  const setPref = (k, v) => { try { if (v === '' || v === null) localStorage.removeItem('tc:chat:' + k); else localStorage.setItem('tc:chat:' + k, v); } catch (e) {} };
  // Sonidos (los genera el celular; no hay que descargar nada)
  const SONIDOS = [['clasico', 'Clásico'], ['burbuja', 'Burbuja'], ['campana', 'Campana'], ['pop', 'Pop'], ['doble', 'Doble toque'], ['cristal', 'Cristal'], ['ninguno', 'Sin sonido']];
  let AC = null;
  function tono(k) {
    if (!k || k === 'ninguno') return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
      const t0 = AC.currentTime + 0.02;
      const nota = (f, a, d, tipo = 'sine', f2, vol = 0.22) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t0 + a); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + a + d * 0.7);
        g.gain.setValueAtTime(0.0001, t0 + a); g.gain.exponentialRampToValueAtTime(vol, t0 + a + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); o.connect(g); g.connect(AC.destination); o.start(t0 + a); o.stop(t0 + a + d + 0.05); };
      if (k === 'clasico') { nota(880, 0, 0.16); nota(1320, 0.12, 0.28); }
      else if (k === 'burbuja') { nota(380, 0, 0.16, 'sine', 1150); nota(520, 0.14, 0.14, 'sine', 1400, 0.16); }
      else if (k === 'campana') { nota(1568, 0, 1.1, 'triangle', 0, 0.2); nota(2349, 0, 0.7, 'sine', 0, 0.08); }
      else if (k === 'pop') nota(260, 0, 0.09, 'square', 520, 0.12);
      else if (k === 'doble') { nota(1046, 0, 0.09); nota(1046, 0.15, 0.09); }
      else if (k === 'cristal') { nota(1975, 0, 0.35, 'sine', 0, 0.15); nota(2637, 0.08, 0.45, 'sine', 0, 0.1); nota(3136, 0.16, 0.5, 'sine', 0, 0.07); }
    } catch (e) {}
  }
  const sonidoDe = cid => pref('sonido:' + cid) || pref('sonido', 'clasico');
  const otroDe = c => persona((c.miembros || []).find(u => u !== yo().uid) || yo().uid);
  const nombreChat = c => c.tipo === 'grupo' ? (c.nombre || 'Grupo') : otroDe(c).nombre;
  const avChat = (c, z) => c.tipo === 'grupo' ? `<span class="av grp" style="width:${z}px;height:${z}px">${ICO.grupo}</span>` : avatar(otroDe(c), z);
  const ICO = {
    grupo: '<svg width="60%" height="60%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.5c0-3.4 2.8-6 6.2-6s6.2 2.6 6.2 6"/><circle cx="17.3" cy="9" r="2.5"/><path d="M16.4 13.6c2.8.2 4.8 2.5 4.8 5.6"/></svg>',
    enviar: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10.5 13.5"/><path d="m21 3-6.5 18-4-8-8-4z"/></svg>',
    foto: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.6"/></svg>',
    lista: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    atras: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    mas: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    clip: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20.5 11.5-8.3 8.3a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/></svg>',
    doc: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    nuevo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  };
  const horaCorta = t => { const d = new Date(t), h = new Date(); if (d.toDateString() === h.toDateString()) return d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
    const ay = new Date(h); ay.setDate(h.getDate() - 1); if (d.toDateString() === ay.toDateString()) return 'Ayer'; return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' }); };
  const diaLargo = t => { const d = new Date(t), h = new Date(); if (d.toDateString() === h.toDateString()) return 'Hoy'; const ay = new Date(h); ay.setDate(h.getDate() - 1);
    if (d.toDateString() === ay.toDateString()) return 'Ayer'; return d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }); };
  // En celular, al abrir un cuadro no se abre el teclado solo (tapaba la lista); se abre al tocar el buscador.
  const tactil = () => matchMedia('(pointer: coarse)').matches;
  const sinTeclado = () => { if (tactil() && document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  // La conversación ocupa solo lo que deja el teclado: así la barra de arriba (nombre) nunca se esconde.
  function ajustaAlto() {
    const vv = window.visualViewport, c = document.querySelector('.conv'); if (!c) return;
    if (!vv || !tactil()) { c.style.height = ''; c.style.top = ''; return; }
    c.style.height = vv.height + 'px'; c.style.top = vv.offsetTop + 'px';
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', ajustaAlto); visualViewport.addEventListener('scroll', ajustaAlto); }
  const textoHTML = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');

  // ---- suscripciones (al entrar) ----
  function alEntrar(stop, pintar) {
    CH = null; DIR = null;
    const ultT = new Map(); let primera = true;
    stop.push(api.watchChats((v, e) => {
      if (v) {
        for (const c of v) {
          const t = ms(c.ult && c.ult.t), antes = ultT.get(c.id) || 0; ultT.set(c.id, t);
          if (primera || !t || t <= antes || !c.ult || c.ult.de === yo().uid || silenciado(c)) continue;
          if (cidAbierto === c.id && !document.hidden) { if (pref('sonidoabierto', '1') === '1') tono('pop'); continue; }
          tono(sonidoDe(c.id));
          if (pref('vibrar', '1') === '1') try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch (x) {}
        }
        primera = false; CH = v;
      }
      pintar();
    }));
    stop.push(api.watchDirectorio((v, e) => { if (v) DIR = v; sincronizar(); pintar(); }));
  }
  // el encargado mantiene el directorio (nombres, puestos y fotos) para que todos sepan con quién chatear
  let ultSync = '';
  function sincronizar() {
    const me = yo(); if (!me || !me.jefe || !DIR || !cx.USU()) return;
    const gente = [{ uid: me.uid, nombre: me.nombre, puesto: me.puesto || '', foto: me.foto || '', jefe: true, activo: true }, ...cx.USU().map(u => ({ ...u, jefe: false }))];
    const k = JSON.stringify(gente.map(p => [p.uid, p.nombre, p.puesto, (p.foto || '').length, p.activo]));
    if (k === ultSync) return; ultSync = k; api.sincronizarDirectorio(gente, DIR);
  }
  const noLeidos = () => (CH || []).filter(noLeido).length;

  // ---- lista de conversaciones (como WhatsApp) ----
  let verArch = false, FIL = 'todos';
  const cuantos = c => { if (!noLeido(c)) return 0; const k = (c.n || 0) - ms((c.ln || {})[yo().uid]); return k > 0 ? k : -1; };   // -1 = sin número
  const ICL = {
    arch: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4" width="17" height="4.5" rx="1.2"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M12 11.5v5M9.5 14l2.5 2.5 2.5-2.5"/></svg>',
    pin: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 3h7l-1.2 6.5 3.7 3.7H6l3.7-3.7z"/><path d="M11.2 13.2h1.6V21l-.8 1.2-.8-1.2z"/></svg>',
    mute: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 9.6-4.8M18 11v5.5l1.5 2H8"/><path d="M10 20.5a2 2 0 0 0 4 0M3.5 3.5l17 17"/></svg>',
    nuevo: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 15.5z"/><path d="M12 7v6M9 10h6"/></svg>',
    lupa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  };
  function vChats() {
    cx.main.innerHTML = `<section class="wrap narrow chats2"><div class="chtop"><h1 id="chtit">Chat</h1><button class="lk mo" type="button" id="chmn" aria-label="Más opciones">${ICO.mas}</button></div>
      <label class="chsr">${ICL.lupa}<input id="chq" type="search" placeholder="Buscar" aria-label="Buscar chat" autocomplete="off"></label>
      <div class="chips scr chf" id="chf" role="radiogroup" aria-label="Filtrar chats"></div>
      <div id="chl" class="chl2"></div>
      <button class="fab" type="button" id="chn" aria-label="Nuevo chat" title="Nuevo chat">${ICL.nuevo}</button></section>`;
    $('chn').onclick = () => yo().jefe ? menuPop($('chn'), [{ i: 'msg', t: 'Nuevo chat', f: elegirPersona }, { i: 'grupo', t: 'Nuevo grupo', f: () => editorGrupo(null) }]) : elegirPersona();
    $('chmn').onclick = () => menuPop($('chmn'), [
      yo().jefe && { i: 'grupo', t: 'Nuevo grupo', f: () => editorGrupo(null) },
      { i: 'leido', t: 'Marcar todo como leído', f: () => Promise.all((CH || []).filter(noLeido).map(c => api.leerChat(c.id))).then(() => toast('Todo leído.')) },
      { i: 'arch', t: 'Archivados', f: () => { verArch = true; dChats(); } },
      { i: 'ajustes', t: 'Ajustes de chat', f: () => { location.hash = 'perfil=chats'; } },
    ].filter(Boolean));
    $('chq').oninput = dChats;
    $('chf').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { FIL = b.dataset.f; dChats(); } };
    const box = $('chl');
    box.onclick = e => {
      if (lp.hecho) { lp.hecho = false; return; }
      const m = e.target.closest('[data-cm]'); if (m) { e.stopPropagation(); menuFila(m.dataset.cm, m); return; }
      if (e.target.closest('#charc')) { verArch = true; dChats(); return; }
      if (e.target.closest('#charx')) { verArch = false; dChats(); return; }
      const av = e.target.closest('[data-av]'); if (av) { verPerfil(av.dataset.av, av); return; }
      const r = e.target.closest('[data-ir]'); if (r) location.hash = 'chat=' + encodeURIComponent(r.dataset.ir);
    };
    box.onkeydown = e => { const r = e.target.closest('[data-ir]'); if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); location.hash = 'chat=' + encodeURIComponent(r.dataset.ir); } };
    box.oncontextmenu = e => { const r = e.target.closest('[data-ir]'); if (r) { e.preventDefault(); menuFila(r.dataset.ir, { x: e.clientX, y: e.clientY }); } };
    // mantener presionado un chat = menú (como WhatsApp)
    const lp = { t: 0, hecho: false };
    box.addEventListener('touchstart', e => { const r = e.target.closest('[data-ir]'); if (!r || e.target.closest('[data-av],[data-cm]')) return; const x = e.touches[0].clientX, y = e.touches[0].clientY;
      clearTimeout(lp.t); lp.t = setTimeout(() => { lp.hecho = true; try { navigator.vibrate && navigator.vibrate(25); } catch (z) {} menuFila(r.dataset.ir, { x, y }); }, 480); }, { passive: true });
    ['touchmove', 'touchend', 'touchcancel'].forEach(k => box.addEventListener(k, () => clearTimeout(lp.t), { passive: true }));
  }
  function filaChat(c) {
    const me = yo(), u = c.ult || {}, n = cuantos(c), grupo = c.tipo === 'grupo';
    const vacio = ms(mio(c, 'borrado')) >= ms(u.t), mioUlt = u.de === me.uid && !vacio;
    const leidoTodos = Math.min(...(c.miembros || []).filter(x => x !== me.uid).map(x => ms((c.leido || {})[x]) || 0));
    const tk = mioUlt && u.t ? (ms(u.t) <= leidoTodos ? '<i class="tk lei" title="Leído">✓✓</i>' : '<i class="tk" title="Enviado">✓</i>') : '';
    const quien = grupo && u.de && !mioUlt ? String(u.deNombre || '').split(' ')[0] + ': ' : '';
    const prev = vacio ? '' : (u.texto || (grupo ? (c.miembros || []).length + ' miembros' : ''));
    const p = grupo ? null : otroDe(c);
    return `<div class="chi2${n ? ' nl' : ''}" data-ir="${esc(c.id)}" role="link" tabindex="0">
      <button type="button" class="cav" data-av="${esc(c.id)}" aria-label="Ver foto de ${esc(nombreChat(c))}">${avChat(c, 54)}${p && enLinea(p) === 'en línea' ? '<i class="onl" aria-label="En línea"></i>' : ''}</button>
      <div class="chm"><div class="chr"><b>${esc(nombreChat(c))}</b><span class="cht">${u.t && !vacio ? horaCorta(ms(u.t)) : ''}</span></div>
      <div class="chr"><small>${tk}${esc(quien + prev)}</small><span class="chic">${silenciado(c) ? `<i class="ici" title="Silenciado">${ICL.mute}</i>` : ''}${mio(c, 'fijo') ? `<i class="ici" title="Anclado">${ICL.pin}</i>` : ''}${n ? `<i class="cnb${n < 0 ? ' dot' : ''}" aria-label="Sin leer">${n > 0 ? (n > 99 ? '99+' : n) : ''}</i>` : ''}</span></div></div>
      <button type="button" class="chx" data-cm="${esc(c.id)}" aria-label="Opciones de ${esc(nombreChat(c))}">⋯</button></div>`;
  }
  function dChats() {
    const box = $('chl'); if (!box) return;
    if (!CH || !DIR) { box.innerHTML = '<div class="cargando"><span class="spin"></span>Cargando…</div>'; return; }
    const q = (($('chq') && $('chq').value) || '').trim().toLowerCase();
    const T = c => ms(c.ult && c.ult.t) || ms(c.creado);
    const base = [...CH].filter(c => (c.tipo === 'grupo' || c.ult) && (!q || nombreChat(c).toLowerCase().includes(q)));
    const A = base.filter(c => !mio(c, 'archivado')), R = base.filter(c => mio(c, 'archivado'));
    const F = { todos: ['Todos', () => true], nl: ['No leídos', noLeido], fav: ['Favoritos', c => !!mio(c, 'favorito')], grupos: ['Grupos', c => c.tipo === 'grupo'], personas: ['Personas', c => c.tipo !== 'grupo'] };
    $('chf').hidden = verArch;
    $('chf').innerHTML = Object.entries(F).map(([k, [t, f]]) => { const n = k === 'todos' ? 0 : A.filter(f).length; return `<button type="button" class="chip" data-f="${k}" role="radio" aria-checked="${FIL === k}" aria-pressed="${FIL === k}">${t}${n ? ` <span>${n}</span>` : ''}</button>`; }).join('');
    $('chtit').textContent = verArch ? 'Archivados' : 'Chat';
    const orden = L => L.sort((a, b) => (!!mio(b, 'fijo') - !!mio(a, 'fijo')) || T(b) - T(a));
    if (verArch) {
      box.innerHTML = `<button type="button" class="chback" id="charx">‹ Regresar a chats</button><p class="nota" style="margin:2px 4px 10px">Los chats archivados no se pierden. Ábrelos o sácalos de aquí desde su menú.</p>`
        + (R.length ? orden(R).map(filaChat).join('') : '<div class="vacio"><b>No tienes chats archivados.</b></div>');
      return;
    }
    const L = orden(A.filter(F[FIL] ? F[FIL][1] : () => true)), nArch = R.filter(noLeido).length;
    box.innerHTML = (R.length && FIL === 'todos' && !q ? `<button type="button" class="charc2" id="charc"><span class="iar">${ICL.arch}</span><b>Archivados</b><span class="cna">${nArch || R.length}</span></button>` : '')
      + (L.length ? L.map(filaChat).join('') : `<div class="vacio"><b>${q ? 'Ningún chat coincide.' : FIL !== 'todos' ? 'No hay chats en este filtro.' : 'Todavía no tienes conversaciones.'}</b>${q || FIL !== 'todos' ? '' : 'Toca el botón de abajo para escribirle a alguien del equipo.'}</div>`);
  }
  // Foto de perfil en ventanita (como WhatsApp, al tocar la foto en la lista de chats)
  function verPerfil(cid, a) {
    const c = chatDe(cid); if (!c) return;
    const grupo = c.tipo === 'grupo', p = grupo ? null : otroDe(c), foto = p && p.foto;
    const v = document.createElement('div'); v.className = 'pfv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Foto de ' + nombreChat(c));
    v.innerHTML = `<div class="pfc"><div class="pfi">${foto ? `<img src="${esc(foto)}" alt="">` : `<div class="pfn">${grupo ? ICO.grupo : esc(nombreChat(c).split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase())}</div>`}<b>${esc(nombreChat(c))}</b></div>
      <div class="pfa"><button type="button" data-x="m" aria-label="Abrir chat">${ICO.enviar}<span>Mensaje</span></button><button type="button" data-x="i" aria-label="Ver info">${'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>'}<span>Info</span></button></div></div>`;
    const fuera = () => { v.classList.remove('on'); setTimeout(() => v.remove(), 150); removeEventListener('hashchange', fuera); };
    v.onclick = e => {
      const b = e.target.closest('[data-x]');
      if (b) { fuera(); location.hash = 'chat=' + encodeURIComponent(cid); if (b.dataset.x === 'i') setTimeout(() => abrirInfo(cid), 250); return; }
      if (e.target.closest('.pfi') && foto) { fuera(); verImagen(foto); return; }
      if (!e.target.closest('.pfc')) fuera();
    };
    v.onkeydown = e => { if (e.key === 'Escape') fuera(); };
    addEventListener('hashchange', fuera);
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add('on')); v.querySelector('button').focus({ preventScroll: true });
  }
  function verImagen(src) {
    const v = document.createElement('div'); v.className = 'visor'; v.setAttribute('role', 'dialog');
    v.innerHTML = `<img src="${esc(src)}" alt="Foto"><div class="vbar"><button class="btn" type="button">Cerrar</button></div>`;
    v.onclick = e => { if (e.target === v || e.target.closest('button')) v.remove(); };
    document.body.appendChild(v);
  }
  // Menú desplegable (como WhatsApp): sale junto al botón o donde se tocó; "Más ▸" abre un submenú.
  // items: [{t, f, dan, sub:[...]}]; a: elemento o {x, y}
  function menuPop(a, items) {
    cerrarPop();
    const bg = document.createElement('div'), m = document.createElement('div');
    bg.className = 'popbg'; m.className = 'pop'; m.setAttribute('role', 'menu');
    const pinta = (L, atras) => {
      m.innerHTML = (atras ? '<button type="button" class="poi pat" role="menuitem" data-k="-1"><span>‹</span>Atrás</button>' : '')
        + L.map((x, k) => `<button type="button" class="poi${x.dan ? ' dan' : ''}" role="menuitem" data-k="${k}">${x.i && II[x.i] ? `<span class="pic">${iic(x.i)}</span>` : ''}${esc(x.t)}${x.sub ? '<i aria-hidden="true">▸</i>' : ''}</button>`).join('');
      m.onclick = e => {
        const b = e.target.closest('[data-k]'); if (!b) return;
        const k = +b.dataset.k; if (k < 0) { pinta(items, false); return; }
        const x = L[k]; if (x.sub) { pinta(x.sub, true); return; }
        cerrarPop(); if (x.f) Promise.resolve().then(x.f).catch(err => toast(err.message));
      };
      const f = m.querySelector('.poi'); if (f) f.focus({ preventScroll: true });
    };
    pinta(items, false);
    document.body.append(bg, m);
    const W = innerWidth, H = innerHeight, w = m.offsetWidth, h = m.offsetHeight;
    let x, y, arriba = false;
    if (a && a.getBoundingClientRect) { const r = a.getBoundingClientRect(); x = r.right - w; y = r.top; if (y + h > H - 8) { y = Math.max(8, r.bottom - h); arriba = true; } }
    else { x = a.x - w + 24; y = a.y; if (y + h > H - 8) { y = Math.max(8, a.y - h); arriba = true; } }
    m.style.left = Math.max(8, Math.min(x, W - w - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, H - h - 8)) + 'px';
    m.style.transformOrigin = (arriba ? 'bottom' : 'top') + ' right';
    requestAnimationFrame(() => m.classList.add('on'));
    bg.onclick = cerrarPop; bg.oncontextmenu = e => { e.preventDefault(); cerrarPop(); };
    m.onkeydown = e => {
      const B = [...m.querySelectorAll('.poi')], i = B.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); cerrarPop(); if (a && a.focus) a.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); B[(i + 1) % B.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); B[(i - 1 + B.length) % B.length].focus(); }
    };
    const esc2 = e => { if (e.key === 'Escape' && POP && POP.m === m) { e.preventDefault(); cerrarPop(); if (a && a.focus) a.focus(); } };
    document.addEventListener('keydown', esc2);
    POP = { bg, m, esc2 };
  }
  let POP = null;
  function cerrarPop() { if (!POP) return; document.removeEventListener('keydown', POP.esc2); POP.bg.remove(); POP.m.remove(); POP = null; }
  addEventListener('hashchange', cerrarPop); addEventListener('resize', cerrarPop);
  // Opciones de un chat (en la lista o en la conversación)
  function menuFila(cid, a) {
    const c = chatDe(cid); if (!c) return;
    const ok = t => () => t && toast(t);
    menuPop(a, [
      { i: 'pin', t: mio(c, 'fijo') ? 'Desanclar chat' : 'Anclar chat', f: () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true).then(ok(mio(c, 'fijo') ? 'Chat desanclado.' : 'Chat anclado arriba.')) },
      { i: 'bell', t: silenciado(c) ? 'Activar avisos' : 'Silenciar avisos', f: () => silenciado(c) ? api.silenciarChat(cid, false).then(ok('Avisos activados.')) : elegirSilencio(cid) },
      { i: 'corazon', t: mio(c, 'favorito') ? 'Quitar de favoritos' : 'Agregar a favoritos', f: () => api.ajusteChat(cid, 'favorito', mio(c, 'favorito') ? undefined : true).then(ok(mio(c, 'favorito') ? 'Quitado de favoritos.' : 'Agregado a favoritos.')) },
      { i: 'leido', t: noLeido(c) ? 'Marcar como leído' : 'Marcar como no leído', f: () => noLeido(c) ? api.leerChat(cid) : api.ajusteChat(cid, 'nl', true) },
      { i: 'arch', t: mio(c, 'archivado') ? 'Sacar de archivados' : 'Archivar chat', f: () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true).then(ok(mio(c, 'archivado') ? 'Chat fuera de archivados.' : 'Chat archivado.')) },
      { i: 'vaciar', t: 'Vaciar chat', dan: true, f: () => vaciar(cid) },
    ]);
  }
  function elegirSilencio(cid) {
    const d = $('dlg'), op = [['8', '8 horas', 8 * 3600e3], ['24', '1 día', 86400e3], ['168', '1 semana', 7 * 86400e3], ['s', 'Siempre', 0]];
    d.innerHTML = `<div class="dh"><h2>Silenciar chat</h2><p class="sub">No te llegarán avisos ni sonidos de este chat. Los mensajes sí llegan.</p></div><div class="db">
      ${op.map(([k, n]) => `<button class="btn" type="button" data-s="${k}" style="width:100%;margin-top:8px">${n}</button>`).join('')}
      <div class="sep"></div><button class="btn" type="button" id="sx" style="width:100%">Cancelar</button></div>`;
    d.showModal(); $('sx').onclick = () => d.close();
    d.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
      const o = op.find(x => x[0] === b.dataset.s); d.close();
      try { await api.silenciarChat(cid, o[2] ? Date.now() + o[2] : true); toast(o[2] ? `Silenciado por ${o[1]}.` : 'Silenciado.'); } catch (e) { toast(e.message); }
    });
  }
  function vaciar(cid) {
    const d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>Vaciar chat</h2><p class="sub">Se borran de tu celular los mensajes de este chat. Los demás los siguen viendo.</p></div><div class="db">
      <div class="acc"><button class="btn" type="button" id="vx">Cancelar</button><button class="btn dan pri" type="button" id="vok">Vaciar</button></div></div>`;
    d.showModal(); $('vx').onclick = () => d.close();
    $('vok').onclick = async () => { d.close(); try { await api.ajusteChat(cid, 'borrado', Date.now()); toast('Chat vaciado.'); } catch (e) { toast(e.message); } };
  }
  function elegirPersona() {
    const d = $('dlg'), me = yo();
    const P = (DIR || []).filter(p => p.uid !== me.uid && p.activo !== false).sort((a, b) => (b.jefe - a.jefe) || a.nombre.localeCompare(b.nombre));
    d.innerHTML = `<div class="dh"><h2>Nuevo chat</h2><p class="sub">¿A quién le escribes?</p></div><div class="db">
      <div class="srch" style="margin:0 0 10px">${'<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'}<input id="pq" type="search" placeholder="Buscar" aria-label="Buscar persona" autocomplete="off"></div>
      <div class="pls" id="pls"></div><div class="sep"></div><button class="btn" type="button" id="pcer" style="width:100%">Cancelar</button></div>`;
    const pinta = () => { const q = $('pq').value.trim().toLowerCase();
      $('pls').innerHTML = P.filter(p => !q || p.nombre.toLowerCase().includes(q)).map(p => `<button type="button" class="pli" data-u="${esc(p.uid)}">${avatar(p, 42)}<span><b>${esc(p.nombre)}</b><small>${esc(p.puesto || (p.jefe ? 'Encargado' : ''))}</small></span></button>`).join('') || '<p class="nota">Nadie coincide.</p>'; };
    pinta(); d.showModal(); sinTeclado(); $('pq').oninput = pinta; $('pcer').onclick = () => d.close();
    $('pls').onclick = async e => { const b = e.target.closest('[data-u]'); if (!b) return; d.close(); try { const cid = await api.abrirDM(b.dataset.u); location.hash = 'chat=' + cid; } catch (err) { toast(err.message); } };
  }
  function editorGrupo(c) {
    const d = $('dlg'), me = yo(), sel = new Set(c ? c.miembros.filter(u => u !== me.uid) : []);
    const P = (DIR || []).filter(p => p.uid !== me.uid && p.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre));
    d.innerHTML = `<div class="dh"><h2>${c ? 'Editar grupo' : 'Nuevo grupo'}</h2></div><form class="db" id="gf" novalidate>
      <label class="f">Nombre del grupo<input id="gn" value="${esc(c ? c.nombre || '' : '')}" placeholder="Turno matutino" autocomplete="off"></label>
      <div class="q">Miembros</div><div class="pls" id="gl">${P.map(p => `<label class="pli"><input type="checkbox" value="${esc(p.uid)}"${sel.has(p.uid) ? ' checked' : ''}>${avatar(p, 38)}<span><b>${esc(p.nombre)}</b><small>${esc(p.puesto || '')}</small></span></label>`).join('')}</div>
      <p class="err" id="ge" role="alert"></p>
      <div class="acc"><button class="btn" type="button" id="gc">Cancelar</button><button class="btn pri" id="gok">${c ? 'Guardar' : 'Crear grupo'}</button></div>
      ${c ? '<div class="sep"></div><button class="btn dan" type="button" id="gdel" style="width:100%">Borrar grupo</button>' : ''}</form>`;
    d.showModal(); sinTeclado(); $('gc').onclick = () => d.close();
    $('gf').onsubmit = async e => {
      e.preventDefault();
      const nombre = $('gn').value.trim(), M = [...$('gl').querySelectorAll('input:checked')].map(x => x.value);
      if (!nombre) { $('ge').textContent = 'Ponle nombre al grupo.'; return; }
      if (!M.length) { $('ge').textContent = 'Elige al menos a una persona.'; return; }
      $('gok').disabled = true;
      try { if (c) { await api.editarGrupo(c.id, { nombre, miembros: M }); d.close(); toast('Grupo guardado.'); } else { const id = await api.crearGrupo(nombre, M); d.close(); location.hash = 'chat=' + id; } }
      catch (err) { $('ge').textContent = err.message; $('gok').disabled = false; }
    };
    if ($('gdel')) $('gdel').onclick = async () => {
      if ($('gdel').dataset.ok !== '1') { $('gdel').dataset.ok = '1'; $('gdel').textContent = 'Sí, borrar el grupo'; return; }
      d.close(); try { await api.borrarChat(c.id); location.hash = 'chat'; toast('Grupo borrado.'); } catch (err) { toast(err.message); }
    };
  }

  // ---- una conversación ----
  const chatDe = cid => (CH || []).find(c => c.id === cid);
  const MAXB = 20 * 1024 * 1024, mb = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  let RESP = null, BUS = '';   // mensaje al que se responde · búsqueda dentro del chat
  const irA = mid => { const box = $('cmsgs'), t = box && box.querySelector(`[data-mid="${CSS.escape(mid)}"]`); if (!t) { toast('Ese mensaje es más antiguo: toca «Cargar mensajes anteriores» arriba y vuelve a intentar.'); return; } t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1400); };
  // Fondo del chat (en este celular): predeterminados o una imagen propia
  const FONDOS = [['', 'Predeterminado', 'var(--bg)'], ['tema', 'Color de la app', 'color-mix(in srgb,var(--blk) 16%,var(--bg))'],
    ['puntos', 'Puntos', 'radial-gradient(color-mix(in srgb,var(--blk) 22%,transparent) 1.4px,transparent 1.6px) 0 0/18px 18px,var(--bg)'],
    ['rayas', 'Rayas', 'repeating-linear-gradient(45deg,color-mix(in srgb,var(--blk) 9%,transparent) 0 10px,transparent 10px 22px),var(--bg)'],
    ['atardecer', 'Atardecer', 'linear-gradient(160deg,color-mix(in srgb,#E0573F 30%,var(--bg)),color-mix(in srgb,#D99600 26%,var(--bg)))'],
    ['menta', 'Menta', 'linear-gradient(160deg,color-mix(in srgb,#1FA187 28%,var(--bg)),color-mix(in srgb,#1E88E5 20%,var(--bg)))'],
    ['lavanda', 'Lavanda', 'linear-gradient(160deg,color-mix(in srgb,#8E6CC9 30%,var(--bg)),color-mix(in srgb,#B42A6E 18%,var(--bg)))'],
    ['noche', 'Noche', 'linear-gradient(180deg,#141a2b,#0b0f18)']];
  const lsG = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const lsS = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { toast('No se pudo guardar en este celular.'); } };
  function ponFondo() {
    const box = $('cmsgs'); if (!box) return;
    const f = lsG('tc:chatfondo'), img = f === 'img' ? lsG('tc:chatfondoimg') : '';
    box.style.background = img ? `linear-gradient(color-mix(in srgb,var(--bg) 35%,transparent),color-mix(in srgb,var(--bg) 35%,transparent)),url(${img}) center/cover fixed` : (FONDOS.find(x => x[0] === f) || FONDOS[0])[2];
  }
  function elegirFondo() {
    const d = $('dlg'), act = lsG('tc:chatfondo');
    d.innerHTML = `<div class="dh"><h2>Fondo del chat</h2><p class="sub">Se guarda en este celular para todos tus chats.</p></div><div class="db">
      <div class="fds">${FONDOS.map(([k, n, css]) => `<button type="button" class="fd" data-f="${k}" aria-pressed="${act === k}"><i style="background:${css}"></i><span>${n}</span></button>`).join('')}
      <label class="fd" aria-pressed="${act === 'img'}"><i style="${act === 'img' ? `background:url(${lsG('tc:chatfondoimg')}) center/cover` : 'display:grid;place-items:center'}">${act === 'img' ? '' : '🖼️'}</i><span>Mi imagen</span><input type="file" accept="image/*" id="fdi" hidden></label></div>
      <div class="sep"></div><button class="btn" type="button" id="fdc" style="width:100%">Listo</button></div>`;
    d.showModal(); $('fdc').onclick = () => d.close();
    d.querySelector('.fds').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; lsS('tc:chatfondo', b.dataset.f); ponFondo(); d.close(); };
    $('fdi').onchange = async () => {
      const f = $('fdi').files[0]; if (!f) return;
      try {
        const bm = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
        c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
        lsS('tc:chatfondoimg', c.toDataURL('image/jpeg', 0.78)); lsS('tc:chatfondo', 'img'); ponFondo(); d.close();
      } catch (err) { toast('No se pudo usar esa imagen.'); }
    };
  }
  // "en línea" / "últ. vez…"
  function enLinea(p) {
    const t = ms(p && p.visto); if (!t) return '';
    if (Date.now() - t < 150000) return 'en línea';
    const d = new Date(t), h = new Date(), hr = d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
    if (d.toDateString() === h.toDateString()) return 'últ. vez hoy a las ' + hr;
    const ay = new Date(h); ay.setDate(h.getDate() - 1); if (d.toDateString() === ay.toDateString()) return 'últ. vez ayer a las ' + hr;
    return 'últ. vez el ' + d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) + ' a las ' + hr;
  }
  const previa = m => m.texto || (m.foto ? '📷 Foto' : m.video ? '🎥 Video' : m.archivo ? '📎 ' + m.archivo.nombre : m.lista ? '📋 ' + m.lista.titulo : '');
  function responder(m) {
    RESP = { id: m.id, de: m.de, deNombre: m.deNombre || persona(m.de).nombre, texto: previa(m).slice(0, 120) };
    const r = $('crep'); if (!r) return;
    r.innerHTML = `<div class="cq"><b>${esc(RESP.de === yo().uid ? 'Tú' : RESP.deNombre)}</b><span>${esc(RESP.texto)}</span></div><button type="button" class="lk mo" id="crx" aria-label="Cancelar respuesta">✕</button>`;
    r.hidden = false; $('crx').onclick = () => { RESP = null; r.hidden = true; };
    $('ctx').focus();
  }
  function vConv(cid) {
    cidAbierto = cid; MSG = null; vistoHasta = 0; RESP = null; BUS = ''; NMSG = 120; HAYMAS = false; NUEVOS = 0;
    escuchar(cid);
    document.body.classList.add('enconv');
    cx.main.innerHTML = `<section class="conv lt-${pref('letra', 'n')}"><header class="ch"><a class="lk mo" href="#chat" aria-label="Regresar al chat">${ICO.atras}</a><div id="chh" class="chh"></div>
      <button class="lk mo" type="button" id="chmenu" aria-label="Opciones del chat">${ICO.mas}</button></header>
      <div class="cbus" id="cbus" hidden><input id="cbq" type="search" placeholder="Buscar en este chat" aria-label="Buscar en este chat" autocomplete="off"><span id="cbn"></span><button type="button" class="lk mo" id="cbx" aria-label="Cerrar búsqueda">✕</button></div>
      <div class="cfij" id="cfij" hidden></div>
      <div class="cmsgs" id="cmsgs"><div class="cargando"><span class="spin"></span>Cargando…</div></div>
      <button type="button" class="cnuevos" id="cnuevos" hidden aria-label="Ir a los mensajes nuevos"><b>0</b> ↓</button>
      <div class="crep" id="crep" hidden></div>
      <form class="cin" id="cin"><button class="lk mo" type="button" id="cad" aria-label="Adjuntar">${ICO.clip}</button><button class="lk mo" type="button" id="cfo" aria-label="Tomar foto">${ICO.foto}</button>
        <textarea id="ctx" rows="1" placeholder="Escribe un mensaje" aria-label="Mensaje"></textarea><button class="btn pri cenv" id="cenv" aria-label="Enviar">${ICO.enviar}</button>
        <input type="file" id="cff" accept="image/*" capture="environment" hidden><input type="file" id="cfv" accept="video/*" capture="environment" hidden>
        <input type="file" id="cfg" accept="image/*,video/*" hidden><input type="file" id="cfa" hidden></form></section>`;
    ponFondo(); ajustaAlto();
    const ta = $('ctx');
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
    const conEnter = () => { const v = pref('enter'); return v ? v === '1' : !/Android|iPhone|iPad/i.test(navigator.userAgent); };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && conEnter()) { e.preventDefault(); $('cin').requestSubmit(); } };
    $('cbq').oninput = () => { BUS = $('cbq').value.trim().toLowerCase(); $('cmsgs').dataset.h = ''; dConv(cid); };
    $('cbx').onclick = () => { BUS = ''; $('cbq').value = ''; $('cbus').hidden = true; $('cmsgs').dataset.h = ''; dConv(cid); };
    $('cfij').onclick = e => { if (e.target.closest('#cfx')) { api.fijarMsg(cid, null).catch(err => toast(err.message)); return; } const c = chatDe(cid); if (c && c.fijado) irA(c.fijado.id); };
    // El teclado se queda abierto al mandar (como WhatsApp): tocar "Enviar" no le quita el foco al cuadro de texto.
    const quedaFoco = e => { if (document.activeElement === ta) e.preventDefault(); };
    $('cenv').addEventListener('pointerdown', quedaFoco); $('cenv').addEventListener('mousedown', quedaFoco); $('cenv').addEventListener('touchstart', quedaFoco, { passive: false });
    $('cenv').addEventListener('touchend', e => { if (document.activeElement === ta) { e.preventDefault(); $('cin').requestSubmit(); } }, { passive: false });
    $('cin').onsubmit = async e => {
      e.preventDefault(); const t = ta.value.trim(); if (!t) { ta.focus(); return; }
      const teniaFoco = document.activeElement === ta || document.activeElement === $('cenv');
      const resp = RESP; ta.value = ''; ta.style.height = 'auto'; RESP = null; $('crep').hidden = true;
      if (teniaFoco) ta.focus({ preventScroll: true });
      try { await api.enviarMsg(cid, { texto: t, ...(resp ? { resp } : {}) }); } catch (err) { toast(err.message); ta.value = t; }
    };
    ['cff', 'cfv', 'cfg', 'cfa'].forEach(k => { $(k).onchange = () => { const f = $(k).files[0]; $(k).value = ''; if (f) previaArchivo(cid, f); }; });
    $('cfo').onclick = () => $('cff').click();
    $('cad').onclick = () => adjuntar(cid);
    $('chmenu').onclick = () => menuChat(cid);
    $('chh').onclick = () => abrirInfo(cid); $('chh').setAttribute('role', 'button'); $('chh').tabIndex = 0;
    $('chh').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirInfo(cid); } };
    const box = $('cmsgs');
    // fotos que ya se borraron (pasan 30 días): se cambia por un aviso
    box.addEventListener('error', e => { const im = e.target; if (!/^(IMG|VIDEO)$/.test(im.tagName)) return; const b = im.closest('.cfoto,.cvid'); if (b) b.outerHTML = '<div class="fvenc">📷 Foto vencida (se borran a los 30 días)</div>'; }, true);
    box.addEventListener('scroll', () => { if (NUEVOS && box.scrollHeight - box.scrollTop - box.clientHeight < 120) { NUEVOS = 0; $('cnuevos').hidden = true; } }, { passive: true });
    $('cnuevos').onclick = () => { box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }); NUEVOS = 0; $('cnuevos').hidden = true; };
    box.onclick = e => {
      if (e.target.closest('[data-mas]')) { NMSG += 120; box.dataset.arriba = '1'; e.target.closest('[data-mas]').textContent = 'Cargando…'; escuchar(cid); return; }
      const im = e.target.closest('[data-foto]'); if (im) { verFoto(im.dataset.foto); return; }
      const q = e.target.closest('[data-ir]'); if (q) { irA(q.dataset.ir); return; }
      const pu = e.target.closest('[data-pu]'); if (pu) { const pp = persona(pu.dataset.pu); menuPop(pu, [{ i: 'msg', t: 'Mandar mensaje a ' + pp.nombre.split(' ')[0], f: async () => { location.hash = 'chat=' + await api.abrirDM(pp.uid); } }, pp.foto && { i: 'media', t: 'Ver foto', f: () => verImagen(pp.foto) }].filter(Boolean)); return; }
      if (e.target.closest('a,video,button')) return;
      const bm = e.target.closest('.bm'); if (bm) accionesMsg(cid, bm.dataset.mid, bm.querySelector('.bb') || bm);
    };
    // deslizar un mensaje hacia la derecha = responder (como WhatsApp)
    let tx = 0, ty = 0, el = null, dx = 0;
    box.addEventListener('touchstart', e => { el = e.target.closest('.bm'); tx = e.touches[0].clientX; ty = e.touches[0].clientY; dx = 0; }, { passive: true });
    box.addEventListener('touchmove', e => { if (!el) return; const x = e.touches[0].clientX - tx, y = e.touches[0].clientY - ty; if (Math.abs(y) > 30 && dx < 10) { el = null; return; } dx = Math.max(0, Math.min(80, x)); el.style.transform = `translateX(${dx}px)`; el.classList.toggle('arr', dx > 55); }, { passive: true });
    box.addEventListener('touchend', () => { if (!el) return; const m = el; m.style.transform = ''; m.classList.remove('arr'); if (dx > 55) { const x = (MSG || []).find(y => y.id === m.dataset.mid); if (x) responder(x); } el = null; });
    clearInterval(vConv.t); vConv.t = setInterval(() => { if (cidAbierto === cid) dConv(cid); else clearInterval(vConv.t); }, 30000);
    dConv(cid);
  }
  let NMSG = 120, HAYMAS = false, NUEVOS = 0, ULTID = '';
  function escuchar(cid) {
    if (paraMsgs) paraMsgs();
    paraMsgs = api.watchMsgs(cid, (v, mas) => { MSG = v; HAYMAS = !!mas; dConv(cid); }, err => { const m = $('cmsgs'); if (m) m.innerHTML = `<div class="aviso err">${esc(err)}</div>`; }, NMSG);
  }
  // Pone los mensajes sin rehacer los que no cambiaron (así un video que se está viendo no se reinicia).
  function acomodar(box, items) {
    [...box.children].forEach(e => { if (!e.dataset.k) e.remove(); });
    const old = new Map([...box.children].map(e => [e.dataset.k, e]));
    let prev = null;
    for (const [k, h] of items) {
      let el = old.get(k);
      if (el && el.dataset.h === h) old.delete(k);
      else { const t = document.createElement('template'); t.innerHTML = h; const n = t.content.firstElementChild; n.dataset.k = k; n.dataset.h = h; if (el) { el.replaceWith(n); old.delete(k); } el = n; }
      const want = prev ? prev.nextElementSibling : box.firstElementChild;
      if (want !== el) box.insertBefore(el, want);
      prev = el;
    }
    old.forEach(e => e.remove());
  }
  const visibles = c => { const oc = new Set(mio(c, 'oc') || []), hasta = ms(mio(c, 'borrado')); return (MSG || []).filter(m => !oc.has(m.id) && !(hasta && ms(m.t) && ms(m.t) <= hasta)); };
  const marca = (txt, q) => { const h = textoHTML(txt); if (!q) return h; const i = txt.toLowerCase().indexOf(q); if (i < 0) return h; return textoHTML(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + textoHTML(txt.slice(i + q.length)); };
  function dConv(cid) {
    if (cid !== cidAbierto || !$('cmsgs')) return;
    const c = chatDe(cid), me = yo();
    if (CH && !c) { $('cmsgs').innerHTML = '<div class="vacio"><b>Esta conversación ya no existe.</b><a href="#chat">Regresar al chat</a></div>'; return; }
    if (c) {
      const sub = c.tipo === 'grupo' ? (c.miembros || []).map(u => u === me.uid ? 'Tú' : persona(u).nombre.split(' ')[0]).join(', ') : (enLinea(otroDe(c)) || otroDe(c).puesto || (otroDe(c).jefe ? 'Encargado' : ''));
      const on = c.tipo !== 'grupo' && enLinea(otroDe(c)) === 'en línea';
      const h = `${avChat(c, 38)}<div><b>${esc(nombreChat(c))}</b><small class="${on ? 'onl' : ''}">${esc(sub)}${silenciado(c) ? ' · 🔕' : ''}</small></div>`;
      if ($('chh').dataset.h !== h) { $('chh').innerHTML = h; $('chh').dataset.h = h; }
      const fj = c.fijado, fh = fj ? `<span class="cfi">📌</span><div><b>${esc(fj.deNombre || 'Mensaje fijado')}</b><span>${esc(fj.texto || '')}</span></div><button type="button" class="lk mo" id="cfx" aria-label="Quitar mensaje fijado">✕</button>` : '';
      const cf = $('cfij'); if (cf.dataset.h !== fh) { cf.innerHTML = fh; cf.dataset.h = fh; cf.hidden = !fj; }
    }
    if (INFO === cid) pintaInfo(cid);
    if (!MSG) return;
    const box = $('cmsgs'), abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    const otros = c ? (c.miembros || []).filter(u => u !== me.uid) : [], leidoTodos = otros.length ? Math.min(...otros.map(u => ms((c.leido || {})[u]) || 0)) : 0;
    const favs = new Set(mio(c, 'fav') || []);
    let L = visibles(c); const total = L.length;
    if (BUS) L = L.filter(m => String(m.texto || (m.archivo && m.archivo.nombre) || '').toLowerCase().includes(BUS));
    if ($('cbn')) $('cbn').textContent = BUS ? `${L.length} de ${total}` : '';
    let dia = '', html = '', ant = '';
    const items = [];
    if (HAYMAS && !BUS) items.push(['mas', `<div class="cmas"><button type="button" class="btn sm" data-mas="1">Cargar mensajes anteriores</button></div>`]);
    for (const m of L) {
      const t = ms(m.t) || Date.now(), dd = diaLargo(t);
      if (dd !== dia) { dia = dd; ant = ''; items.push(['d:' + dd, `<div class="cdia"><span>${esc(dd)}</span></div>`]); }
      const propio = m.de === me.uid, grupo = c && c.tipo === 'grupo', nom = !propio && grupo && ant !== m.de;
      ant = m.de;
      let cuerpo = '';
      if (m.borrado) cuerpo = `<div class="ctxt cdel">🚫 ${propio ? 'Eliminaste este mensaje' : 'Se eliminó este mensaje'}<span class="bsp" style="width:@ESP@px"></span></div>`;
      else {
        if (m.resp) cuerpo += `<div class="cq" data-ir="${esc(m.resp.id)}"><b>${esc(m.resp.de === me.uid ? 'Tú' : m.resp.deNombre || persona(m.resp.de).nombre)}</b><span>${esc(m.resp.texto || '')}</span></div>`;
        if (m.foto) cuerpo += `<button type="button" class="cfoto" data-foto="${esc(m.foto.id)}"><img src="${esc(api.urlFoto(m.foto.id))}" alt="Foto" loading="lazy"${m.foto.w ? ` width="${m.foto.w}" height="${m.foto.h}"` : ''}></button>`;
        if (m.video) cuerpo += `<div class="cvid"><video src="${esc(api.urlFoto(m.video.id))}" controls playsinline preload="metadata"></video></div>`;
        if (m.archivo) cuerpo += `<a class="carch" href="${esc(api.urlFoto(m.archivo.id))}" target="_blank" rel="noopener" download="${esc(m.archivo.nombre)}">${ICO.doc}<span><b>${esc(m.archivo.nombre)}</b><small>${mb(m.archivo.bytes || 0)} · Abrir</small></span></a>`;
        if (m.lista) cuerpo += `<a class="clist" href="${cx.linkLista(m.lista.id)}">${ICO.lista}<span><b>${esc(m.lista.titulo)}</b><small>Abrir lista</small></span></a>`;
        if (m.texto) cuerpo += `<div class="ctxt">${marca(m.texto, BUS)}<span class="bsp" style="width:@ESP@px"></span></div>`;
      }
      const solo = !m.borrado && !m.texto && (m.foto || m.video);
      const tick = propio && !m.borrado ? (m.pend || !m.t ? '<i class="tk" title="Enviando">🕓</i>' : ms(m.t) <= leidoTodos ? '<i class="tk lei" title="Leído">✓✓</i>' : '<i class="tk" title="Enviado">✓</i>') : '';
      const meta = `${favs.has(m.id) ? '⭐ ' : ''}${m.editado && !m.borrado ? 'Editado · ' : ''}${new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}${tick}`;
      const esp = Math.round(meta.replace(/<[^>]+>/g, '').length * 6.4 + (tick ? 16 : 0) + 14);
      cuerpo = cuerpo.replace('@ESP@', esp);
      items.push(['m:' + m.id, `<div class="bm${propio ? ' yo' : ''}" data-mid="${esc(m.id)}">${nom ? `<button type="button" class="bn2" data-pu="${esc(m.de)}">${esc(m.deNombre || persona(m.de).nombre)}</button>` : ''}<div class="bb${solo ? ' med' : ''}">${cuerpo}<span class="bt2">${meta}</span></div><i class="rsw" aria-hidden="true">↩</i></div>`]);
    }
    html = items.map(x => x[1]).join('');
    if (box.dataset.h !== html) {
      const alto0 = box.scrollHeight, arriba0 = box.scrollTop, ult = L.length ? L[L.length - 1] : null;
      if (!items.length) box.innerHTML = `<div class="vacio chv"><b>${BUS ? 'Ningún mensaje coincide.' : 'Escribe el primer mensaje.'}</b></div>`;
      else acomodar(box, items);
      box.dataset.h = html;
      if (box.dataset.arriba === '1') { box.dataset.arriba = ''; box.scrollTop = arriba0 + (box.scrollHeight - alto0); }   // cargó anteriores: se queda donde estaba
      else if (abajo || !vistoHasta || (ult && ult.de === me.uid && ult.id !== ULTID)) { box.scrollTop = box.scrollHeight; NUEVOS = 0; }
      else if (ult && ult.id !== ULTID && ULTID) NUEVOS++;
      ULTID = ult ? ult.id : '';
    }
    const nb = $('cnuevos'); if (nb) { nb.hidden = !NUEVOS; nb.querySelector('b').textContent = NUEVOS; }
    if (c && noLeido(c) && !document.hidden) api.leerChat(cid);
    vistoHasta = MSG.length;
  }
  function accionesMsg(cid, mid, a) {
    const m = (MSG || []).find(x => x.id === mid), c = chatDe(cid); if (!m || !c) return;
    const propio = m.de === yo().uid, fav = (mio(c, 'fav') || []).includes(mid), fijo = c.fijado && c.fijado.id === mid;
    const edita = propio && m.texto && !m.borrado && Date.now() - ms(m.t) < 15 * 60000;
    const L = m.borrado ? [] : [
      { i: 'resp', t: 'Responder', f: () => responder(m) },
      m.texto && { i: 'copiar', t: 'Copiar', f: async () => { try { await navigator.clipboard.writeText(m.texto); toast('Copiado.'); } catch (e) { toast('No se pudo copiar.'); } } },
      { i: 'star', t: fav ? 'Quitar de destacados' : 'Destacar', f: () => api.listaChat(cid, 'fav', mid, !fav).then(() => toast(fav ? 'Quitado de destacados.' : 'Mensaje destacado ⭐')) },
      { i: 'pin', t: fijo ? 'Dejar de fijar' : 'Fijar en el chat', f: () => api.fijarMsg(cid, fijo ? null : { id: mid, texto: previa(m).slice(0, 120), deNombre: m.deNombre || persona(m.de).nombre }) },
      edita && { i: 'lapiz', t: 'Editar', f: () => editar(cid, m) },
    ];
    L.push({ i: 'borrar', t: 'Borrar para mí', dan: true, f: () => api.listaChat(cid, 'oc', mid, true).then(() => toast('Mensaje borrado para ti.')) });
    if (propio && !m.borrado) L.push({ i: 'borrar', t: 'Borrar para todos', dan: true, f: () => api.borrarParaTodos(cid, mid).then(() => toast('Mensaje borrado para todos.')) });
    menuPop(a, L.filter(Boolean));
  }
  function editar(cid, m) {
    const d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>Editar mensaje</h2><p class="sub">Puedes editarlo durante 15 minutos después de mandarlo.</p></div><form class="db" id="edf">
      <textarea id="edt" class="edt" rows="4">${esc(m.texto)}</textarea><p class="err" id="ede"></p>
      <div class="acc"><button class="btn" type="button" id="edx">Cancelar</button><button class="btn pri" id="edok">Guardar</button></div></form>`;
    d.showModal(); $('edx').onclick = () => d.close(); setTimeout(() => $('edt').focus(), 50);
    $('edf').onsubmit = async e => { e.preventDefault(); const t = $('edt').value.trim(); if (!t) { $('ede').textContent = 'El mensaje no puede quedar vacío.'; return; }
      try { await api.editarMsg(cid, m.id, t); d.close(); } catch (err) { $('ede').textContent = err.message; } };
  }
  function alSalirConv() { cerrarInfo(true); cerrarPop(); if (paraMsgs) { paraMsgs(); paraMsgs = null; } cidAbierto = ''; RESP = null; document.body.classList.remove('enconv'); }
  // Info del chat (como WhatsApp): se abre tocando el nombre arriba. Foto grande, multimedia y ajustes en renglones.
  const II = {
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    nota: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    fondo: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17.5 5-4.5 4 3.5 3-2.5 4.5 4"/>',
    pin: '<path d="M9 3.5h6l-1 6 3.5 3.5h-11L10 9.5z"/><path d="M12 13v7.5"/>',
    arch: '<rect x="3.5" y="4" width="17" height="4.5" rx="1.2"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M10 12.5h4"/>',
    grupo: '<circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.5c0-3.4 2.8-6 6.2-6s6.2 2.6 6.2 6"/><circle cx="17.3" cy="9" r="2.5"/><path d="M16.4 13.6c2.8.2 4.8 2.5 4.8 5.6"/>',
    vaciar: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
    msg: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 15.5z"/>',
    mute: '<path d="M6 16.5V11a6 6 0 0 1 9.6-4.8M18 11v5.5l1.5 2H8"/><path d="M10 20.5a2 2 0 0 0 4 0M3.5 3.5l17 17"/>',
    lupa: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    media: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9" r="1.8"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    resp: '<path d="M9.5 6 4 11.5 9.5 17"/><path d="M4.5 11.5H14a6 6 0 0 1 6 6V19"/>',
    copiar: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    lapiz: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    borrar: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    corazon: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    leido: '<path d="m3 12.5 4 4L15 8.5M11 16.5 19 8.5"/>',
    mas2: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
    ajustes: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/>',
  };
  const iic = k => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${II[k]}</svg>`;
  let INFO = '', INFOG = false;
  function abrirInfo(cid) {
    if (INFO) return; INFO = cid; INFOG = false;
    const v = document.createElement('section'); v.className = 'cinfo'; v.id = 'cinfo'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Info del chat');
    document.body.appendChild(v);
    try { history.pushState({ cinfo: 1 }, ''); } catch (e) {}
    pintaInfo(cid);
    requestAnimationFrame(() => v.classList.add('on'));
  }
  function cerrarInfo(desdeAtras) {
    if (!INFO) return; INFO = ''; const v = $('cinfo'); if (v) v.remove();
    if (!desdeAtras) { try { if (history.state && history.state.cinfo) history.back(); } catch (e) {} }
  }
  addEventListener('popstate', () => { if (INFO) cerrarInfo(true); });
  function pintaInfo(cid) {
    const v = $('cinfo'), c = chatDe(cid); if (!v || INFO !== cid) return;
    if (!c) { cerrarInfo(); return; }
    const me = yo(), grupo = c.tipo === 'grupo', o = grupo ? null : otroDe(c);
    const L = visibles(c).filter(m => !m.borrado), med = L.filter(m => m.foto || m.video || m.archivo || m.lista || /https?:\/\//.test(m.texto || ''));
    const fotos = L.filter(m => m.foto).slice(-8).reverse(), nfav = (mio(c, 'fav') || []).length, h = hastaSil(c);
    const silTxt = !silenciado(c) ? 'Desactivado' : h ? 'Hasta ' + new Date(h).toLocaleString('es-MX', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'Siempre';
    const sn = pref('sonido:' + cid), sonTxt = sn ? (SONIDOS.find(x => x[0] === sn) || [, 'Personalizado'])[1] : 'Igual que los demás';
    const fila = (id, ic, t, sub, der = '', cl = '') => `<button type="button" class="irow${cl}" id="${id}"><span class="iic">${iic(ic)}</span><span class="itx"><b>${t}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${der}</button>`;
    const sw = on => `<span class="isw${on ? ' on' : ''}" aria-hidden="true"><i></i></span>`;
    const sub = grupo ? `Grupo · ${(c.miembros || []).length} miembros` : (enLinea(o) || o.puesto || (o.jefe ? 'Encargado' : ''));
    const fotoG = !grupo && o.foto, big = INFOG && fotoG;
    const act = (id, ic, t) => `<button type="button" class="iac" id="${id}"><span>${iic(ic)}</span>${t}</button>`;
    v.innerHTML = `<header class="ih${big ? ' sobre' : ''}"><button type="button" class="lk mo" id="ix" aria-label="Regresar">${ICO.atras}</button><button type="button" class="lk mo" id="ixm" aria-label="Más opciones">${ICO.mas}</button></header>
      <div class="itop${big ? ' big' : ''}">${big ? `<img class="ihero" src="${esc(o.foto)}" alt="" id="iav">` : `<button type="button" class="iavb" id="iav" aria-label="${fotoG ? 'Ver foto en grande' : 'Foto'}">${avChat(c, 120)}</button>`}
        <div class="inm"><h2>${esc(nombreChat(c))}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
        <div class="iacts">${act('ia1', 'msg', 'Mensaje')}${act('ia2', silenciado(c) ? 'bell' : 'mute', silenciado(c) ? 'Activar' : 'Silenciar')}${act('ia3', 'lupa', 'Buscar')}${act('ia4', 'media', 'Multimedia')}</div></div>
      ${grupo ? '' : `<div class="isec icard"><div class="icr"><b>${esc(o.puesto || (o.jefe ? 'Encargado' : 'Colaborador'))}</b><small>Puesto</small></div>${enLinea(o) ? `<div class="icr"><b${enLinea(o) === 'en línea' ? ' class="onl"' : ''}>${esc(enLinea(o))}</b><small>Estado</small></div>` : ''}</div>`}
      <div class="isec"><button type="button" class="imed" id="imed"><span>Fotos, videos y archivos</span><b>${med.length || ''}<i aria-hidden="true">›</i></b></button>
        ${fotos.length ? `<div class="istrip">${fotos.map(m => `<button type="button" data-foto="${esc(m.foto.id)}"><img src="${esc(api.urlFoto(m.foto.id))}" alt="Foto" loading="lazy"></button>`).join('')}</div>` : ''}</div>
      <div class="isec">
        ${fila('i1', 'star', 'Mensajes destacados', '', nfav ? `<span class="ival">${nfav}</span>` : '')}
        ${fila('i2', 'bell', 'Silenciar avisos', silTxt)}
        ${fila('i3', 'nota', 'Sonido de este chat', sonTxt)}
        ${fila('i4', 'fondo', 'Fondo del chat', 'Para todos tus chats en este celular')}
      </div>
      <div class="isec">
        ${fila('i5', 'pin', 'Anclar chat', 'Aparece hasta arriba de tus chats', sw(!!mio(c, 'fijo')))}
        ${fila('i6', 'arch', 'Archivar chat', 'Se guarda en Archivados', sw(!!mio(c, 'archivado')))}
        ${fila('i9', 'star', 'Agregar a favoritos', 'Sale en el filtro Favoritos', sw(!!mio(c, 'favorito')))}
      </div>
      ${grupo ? `<div class="isec"><div class="iq">${(c.miembros || []).length} miembros</div>
        ${me.jefe ? fila('i7', 'grupo', 'Editar grupo y miembros', '') : ''}
        ${(c.miembros || []).map(persona).sort((a, b) => (a.uid === me.uid) - (b.uid === me.uid) || a.nombre.localeCompare(b.nombre)).map(p => `<div class="imem">${avatar(p, 40)}<span><b>${esc(p.uid === me.uid ? 'Tú' : p.nombre)}</b><small>${esc(p.puesto || (p.jefe ? 'Encargado' : ''))}</small></span></div>`).join('')}</div>` : ''}
      <div class="isec">${fila('i8', 'vaciar', 'Vaciar chat', '', '', ' dan')}</div>`;
    $('ix').onclick = () => cerrarInfo();
    $('iav').onclick = () => { if (!fotoG) return; if (big) verImagen(o.foto); else { INFOG = true; pintaInfo(cid); } };
    $('ia1').onclick = () => cerrarInfo();
    $('ia2').onclick = () => silenciado(c) ? api.silenciarChat(cid, false).then(() => toast('Avisos activados.')).catch(e => toast(e.message)) : elegirSilencio(cid);
    $('ia3').onclick = () => { cerrarInfo(); setTimeout(() => { $('cbus').hidden = false; $('cbq').focus(); }, 60); };
    $('ia4').onclick = () => multimedia(cid);
    $('ixm').onclick = () => menuPop($('ixm'), [
      { i: 'pin', t: mio(c, 'fijo') ? 'Desanclar chat' : 'Anclar chat', f: () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true) },
      { i: 'corazon', t: mio(c, 'favorito') ? 'Quitar de favoritos' : 'Agregar a favoritos', f: () => api.ajusteChat(cid, 'favorito', mio(c, 'favorito') ? undefined : true) },
      { i: 'arch', t: mio(c, 'archivado') ? 'Sacar de archivados' : 'Archivar chat', f: () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true) },
      { i: 'nota', t: 'Sonido de este chat', f: () => sonidoChat(cid) },
      { i: 'fondo', t: 'Fondo del chat', f: elegirFondo },
      grupo && me.jefe && { i: 'grupo', t: 'Editar grupo y miembros', f: () => editorGrupo(c) },
      { i: 'vaciar', t: 'Vaciar chat', dan: true, f: () => vaciar(cid) },
    ].filter(Boolean));
    // al deslizar hacia arriba, la foto grande vuelve a ser chica (como Telegram)
    v.onscroll = () => { if (INFOG && v.scrollTop > 140) { INFOG = false; const y = v.scrollTop; pintaInfo(cid); v.scrollTop = Math.max(0, y - 200); } };
    $('imed').onclick = () => multimedia(cid);
    v.querySelectorAll('[data-foto]').forEach(b => b.onclick = () => verFoto(b.dataset.foto));
    $('i1').onclick = () => destacados(cid);
    $('i2').onclick = () => silenciado(c) ? api.silenciarChat(cid, false).then(() => toast('Avisos activados.')).catch(e => toast(e.message)) : elegirSilencio(cid);
    $('i3').onclick = () => sonidoChat(cid);
    $('i4').onclick = elegirFondo;
    $('i5').onclick = () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true).catch(e => toast(e.message));
    $('i6').onclick = () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true).catch(e => toast(e.message));
    $('i9').onclick = () => api.ajusteChat(cid, 'favorito', mio(c, 'favorito') ? undefined : true).catch(e => toast(e.message));
    if ($('i7')) $('i7').onclick = () => editorGrupo(c);
    $('i8').onclick = () => vaciar(cid);
  }
  function menuChat(cid) {
    const c = chatDe(cid), me = yo(); if (!c) return;
    const mas = [
      { i: 'nota', t: 'Sonido de este chat', f: () => sonidoChat(cid) },
      { i: 'pin', t: mio(c, 'fijo') ? 'Desanclar chat' : 'Anclar chat', f: () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true).then(() => toast(mio(c, 'fijo') ? 'Chat desanclado.' : 'Chat anclado arriba.')) },
      { i: 'arch', t: mio(c, 'archivado') ? 'Sacar de archivados' : 'Archivar chat', f: () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true).then(() => toast(mio(c, 'archivado') ? 'Chat fuera de archivados.' : 'Chat archivado.')) },
      c.tipo === 'grupo' && me.jefe && { i: 'grupo', t: 'Editar grupo y miembros', f: () => editorGrupo(c) },
      { i: 'vaciar', t: 'Vaciar chat', dan: true, f: () => vaciar(cid) },
    ].filter(Boolean);
    menuPop($('chmenu'), [
      { i: 'info', t: c.tipo === 'grupo' ? 'Info del grupo' : 'Ver contacto', f: () => abrirInfo(cid) },
      { i: 'lupa', t: 'Buscar', f: () => { $('cbus').hidden = false; $('cbq').focus(); } },
      { i: 'media', t: 'Fotos, videos y archivos', f: () => multimedia(cid) },
      { i: 'star', t: 'Mensajes destacados', f: () => destacados(cid) },
      { i: 'bell', t: silenciado(c) ? 'Activar avisos' : 'Silenciar avisos', f: () => silenciado(c) ? api.silenciarChat(cid, false).then(() => toast('Avisos activados.')) : elegirSilencio(cid) },
      { i: 'fondo', t: 'Fondo del chat', f: elegirFondo },
      { i: 'mas2', t: 'Más', sub: mas },
    ]);
  }
  function sonidoChat(cid) {
    const d = $('dlg'), act = pref('sonido:' + cid);
    d.innerHTML = `<div class="dh"><h2>Sonido de este chat</h2><p class="sub">Suena cuando llega un mensaje con la app abierta. Tócalo para escucharlo.</p></div><div class="db">
      <div class="sons"><button type="button" class="son" data-v="" aria-pressed="${!act}">Igual que los demás chats</button>${SONIDOS.map(([k, n]) => `<button type="button" class="son" data-v="${k}" aria-pressed="${act === k}">${n}</button>`).join('')}</div>
      <div class="sep"></div><button class="btn" type="button" id="snx" style="width:100%">Listo</button></div>`;
    d.showModal(); $('snx').onclick = () => d.close();
    d.querySelector('.sons').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; setPref('sonido:' + cid, b.dataset.v); pintaInfo(cid); tono(b.dataset.v || pref('sonido', 'clasico')); d.querySelectorAll('.son').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  }
  async function destacados(cid) {
    const c = chatDe(cid), ids = mio(c, 'fav') || [], d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>⭐ Mensajes destacados</h2></div><div class="db"><div id="dsl" class="dsl"><div class="cargando"><span class="spin"></span>Cargando…</div></div>
      <div class="sep"></div><button class="btn" type="button" id="dsx" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('dsx').onclick = () => d.close();
    if (!ids.length) { $('dsl').innerHTML = '<p class="nota">Todavía no destacas mensajes. Toca un mensaje y elige ⭐ Destacar.</p>'; return; }
    const ya = new Map((MSG || []).map(m => [m.id, m])), faltan = ids.filter(i => !ya.has(i));
    const L = [...ids.filter(i => ya.has(i)).map(i => ya.get(i)), ...(faltan.length ? await api.leerMsgs(cid, faltan) : [])].sort((a, b) => ms(b.t) - ms(a.t));
    $('dsl').innerHTML = L.map(m => `<button type="button" class="dsi" data-m="${esc(m.id)}"><b>${esc(m.de === yo().uid ? 'Tú' : m.deNombre || persona(m.de).nombre)} · ${esc(horaCorta(ms(m.t)))}</b><span>${esc(m.borrado ? 'Mensaje eliminado' : previa(m))}</span></button>`).join('') || '<p class="nota">Los mensajes destacados ya no existen.</p>';
    $('dsl').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { d.close(); irA(b.dataset.m); } };
  }
  function multimedia(cid) {
    const c = chatDe(cid), L = visibles(c).filter(m => !m.borrado), d = $('dlg');
    const fotos = L.filter(m => m.foto || m.video), arch = L.filter(m => m.archivo || m.lista), links = L.filter(m => /https?:\/\//.test(m.texto || ''));
    d.innerHTML = `<div class="dh"><h2>Fotos, videos y archivos</h2><p class="sub">De los últimos mensajes de este chat.</p></div><div class="db">
      ${fotos.length ? `<div class="q">Fotos y videos · ${fotos.length}</div><div class="mgr">${fotos.map(m => m.foto ? `<button type="button" data-foto="${esc(m.foto.id)}"><img src="${esc(api.urlFoto(m.foto.id))}" alt="" loading="lazy"></button>` : `<a href="${esc(api.urlFoto(m.video.id))}" target="_blank" rel="noopener" class="mvid">🎥</a>`).join('')}</div>` : ''}
      ${arch.length ? `<div class="q">Archivos y listas · ${arch.length}</div>${arch.map(m => m.archivo ? `<a class="carch" href="${esc(api.urlFoto(m.archivo.id))}" target="_blank" rel="noopener">${ICO.doc}<span><b>${esc(m.archivo.nombre)}</b><small>${mb(m.archivo.bytes || 0)}</small></span></a>` : `<a class="clist" href="${cx.linkLista(m.lista.id)}">${ICO.lista}<span><b>${esc(m.lista.titulo)}</b><small>Abrir lista</small></span></a>`).join('')}` : ''}
      ${links.length ? `<div class="q">Enlaces · ${links.length}</div>${links.map(m => `<div class="dsi">${textoHTML(m.texto)}</div>`).join('')}` : ''}
      ${!fotos.length && !arch.length && !links.length ? '<p class="nota">Todavía no hay fotos, archivos ni enlaces en este chat.</p>' : ''}
      <div class="sep"></div><button class="btn" type="button" id="mmx" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('mmx').onclick = () => d.close();
    d.querySelectorAll('[data-foto]').forEach(b => b.onclick = () => { d.close(); verFoto(b.dataset.foto); });
  }
  // ---- Ajustes de chat (Mi perfil → Configuración → Chats) ----
  function ajustesHTML() {
    const op = (g, v, items) => `<div class="temas seg2" role="radiogroup" data-cg="${g}">${items.map(([k, n]) => `<button type="button" role="radio" class="tema" data-v="${k}" aria-checked="${v === k}">${n}</button>`).join('')}</div>`;
    const tg = (id, t, sub, on) => `<label class="tog"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span><b>${t}</b><small>${sub}</small></span></label>`;
    return `<div class="pset"><div class="q" style="margin-top:4px">Sonido de los mensajes</div><p class="sub" style="margin-top:0">Con la app abierta. Tócalo para escucharlo.</p>
      <div class="sons" data-cg="sonido">${SONIDOS.map(([k, n]) => `<button type="button" class="son" data-v="${k}" aria-pressed="${pref('sonido', 'clasico') === k}">${n}</button>`).join('')}</div>
      ${tg('cvib', 'Vibrar con mensajes nuevos', 'Solo en celulares que lo permiten (Android).', pref('vibrar', '1') === '1')}
      ${tg('cson2', 'Sonido suave dentro del chat abierto', 'Un “pop” cuando te escriben en el chat que tienes abierto.', pref('sonidoabierto', '1') === '1')}
      <p class="nota">Con la app cerrada, el aviso usa el sonido del celular. Para cambiarlo: Ajustes del celular → Notificaciones → Chrome (o Tiendas Comunidad) → Sonido.</p></div>
      <div class="pset"><div class="q" style="margin-top:4px">Tamaño de letra del chat</div>${op('letra', pref('letra', 'n'), [['n', 'Normal'], ['g', 'Grande'], ['mg', 'Muy grande']])}
      <div class="q">Tecla Enter</div>${op('enter', pref('enter'), [['', 'Automático'], ['1', 'Envía el mensaje'], ['0', 'Hace salto de línea']])}
      <div class="q">Fondo de los chats</div><button class="btn" type="button" id="cfond" style="width:100%">🎨 Elegir fondo</button></div>`;
  }
  function ajustesBind(root) {
    root.querySelectorAll('[data-cg]').forEach(g => g.onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return; const k = g.dataset.cg, v = b.dataset.v;
      setPref(k, k === 'sonido' || v !== (k === 'letra' ? 'n' : '') ? v : '');
      if (k === 'sonido') { tono(v); g.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
      else g.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-checked', x === b));
    });
    root.querySelector('#cvib').onchange = e => { setPref('vibrar', e.target.checked ? '1' : '0'); if (e.target.checked) try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch (x) {} };
    root.querySelector('#cson2').onchange = e => { setPref('sonidoabierto', e.target.checked ? '1' : '0'); if (e.target.checked) tono('pop'); };
    root.querySelector('#cfond').onclick = elegirFondo;
  }
  // Adjuntar (como WhatsApp): cámara, video, galería, archivo o una lista
  function adjuntar(cid) {
    const d = $('dlg'), op = (id, ic, t) => `<button type="button" class="adj" id="${id}"><span>${ic}</span>${t}</button>`;
    d.innerHTML = `<div class="dh"><h2>Adjuntar</h2></div><div class="db"><div class="adjs">
      ${op('aj1', '📷', 'Tomar foto')}${op('aj2', '🎥', 'Grabar video')}${op('aj3', '🖼️', 'Galería')}${op('aj4', '📎', 'Archivo')}${op('aj5', '📋', 'Lista')}</div>
      <p class="nota">Máximo 20 MB por archivo. Fotos, videos y archivos se borran solos a los 30 días.</p>
      <div class="sep"></div><button class="btn" type="button" id="ajx" style="width:100%">Cancelar</button></div>`;
    d.showModal(); $('ajx').onclick = () => d.close();
    const abre = k => () => { d.close(); $(k).click(); };
    $('aj1').onclick = abre('cff'); $('aj2').onclick = abre('cfv'); $('aj3').onclick = abre('cfg'); $('aj4').onclick = abre('cfa');
    $('aj5').onclick = () => { d.close(); compartirLista(cid); };
  }
  async function previaArchivo(cid, file) {
    if (file.size > MAXB) { toast(`Pesa ${mb(file.size)}; el máximo es 20 MB.`); return; }
    const tipo = file.type.startsWith('image/') ? 'foto' : file.type.startsWith('video/') ? 'video' : 'archivo';
    const d = $('dlg'), url = URL.createObjectURL(file);
    const vista = tipo === 'foto' ? `<img class="pfim" src="${url}" alt="">` : tipo === 'video' ? `<video class="pfim" src="${url}" controls playsinline></video>` : `<div class="carch">${ICO.doc}<span><b>${esc(file.name)}</b><small>${mb(file.size)}</small></span></div>`;
    d.innerHTML = `<div class="dh"><h2>${tipo === 'foto' ? 'Mandar foto' : tipo === 'video' ? 'Mandar video' : 'Mandar archivo'}</h2><p class="sub">Va en calidad original (${(file.size / 1048576).toFixed(1)} MB). Se borra sola a los 30 días.</p></div><form class="db" id="pff" novalidate>
      ${vista}
      <label class="f">Comentario (opcional)<input id="pfc" autocomplete="off"></label><p class="err" id="pfe" role="alert"></p>
      <div class="acc"><button class="btn" type="button" id="pfx">Cancelar</button><button class="btn pri" id="pfok">Enviar</button></div></form>`;
    d.showModal(); $('pfx').onclick = () => { d.close(); URL.revokeObjectURL(url); };
    $('pff').onsubmit = async e => {
      e.preventDefault(); $('pfok').disabled = true; $('pfok').textContent = 'Subiendo…';
      try {
        const r = await api.subirFoto(file, tipo === 'foto' ? null : { nombre: file.name || (tipo === 'video' ? 'video.mp4' : 'archivo') });
        const m = { texto: $('pfc').value.trim() }; if (RESP) { m.resp = RESP; RESP = null; $('crep').hidden = true; }
        if (tipo === 'foto') { let w = 0, h = 0; try { const b = await createImageBitmap(file); w = b.width; h = b.height; b.close && b.close(); } catch (x) {} m.foto = { id: r.id, w, h, bytes: file.size }; }
        else if (tipo === 'video') m.video = { id: r.id, bytes: file.size, ct: file.type };
        else m.archivo = { id: r.id, nombre: file.name || 'archivo', bytes: file.size, ct: file.type || '' };
        await api.enviarMsg(cid, m);
        d.close(); URL.revokeObjectURL(url);
      } catch (err) { $('pfe').textContent = err.message; $('pfok').disabled = false; $('pfok').textContent = 'Enviar'; }
    };
  }
  function verFoto(id) {
    const src = api.urlFoto(id), v = document.createElement('div'); v.className = 'visor'; v.setAttribute('role', 'dialog');
    v.innerHTML = `<img src="${esc(src)}" alt="Foto"><div class="vbar"><a class="btn" href="${esc(src)}" download="foto-devoluciones.jpg" target="_blank" rel="noopener">Descargar original</a><button class="btn" type="button">Cerrar</button></div>`;
    v.onclick = e => { if (e.target === v || e.target.closest('button')) v.remove(); };
    document.body.appendChild(v);
  }
  function compartirLista(cid) {
    const d = $('dlg'), L = cx.listasParaCompartir();
    d.innerHTML = `<div class="dh"><h2>Compartir una lista</h2><p class="sub">Solo la pueden abrir quienes la tienen asignada y el encargado.</p></div><div class="db">
      <div class="pls" id="lsl">${L.length ? L.map(l => `<button type="button" class="pli" data-l="${esc(l.id)}">${ICO.lista}<span><b>${esc(l.titulo)}</b><small>${esc(l.sub || '')}</small></span></button>`).join('') : '<p class="nota">No tienes listas para compartir.</p>'}</div>
      <div class="sep"></div><button class="btn" type="button" id="lsx" style="width:100%">Cancelar</button></div>`;
    d.showModal(); $('lsx').onclick = () => d.close();
    $('lsl').onclick = async e => { const b = e.target.closest('[data-l]'); if (!b) return; const l = L.find(x => x.id === b.dataset.l); d.close();
      try { await api.enviarMsg(cid, { lista: { id: l.id, titulo: l.titulo } }); } catch (err) { toast(err.message); } };
  }
  return { alEntrar, noLeidos, vChats, dChats, vConv, dConv, alSalirConv, abierto: () => cidAbierto, ajustesHTML, ajustesBind };
}
