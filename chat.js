// Chat del equipo: conversaciones 1 a 1 (cualquiera con cualquiera), grupos (los crea el encargado), fotos en calidad
// original, compartir listas y avisos. Rutas: #chat (conversaciones) y #chat=<id> (una conversación).
import { fig, figPre, sinEmoji } from './figuras.js';
import { buscable } from './comun.js';
import { crearLlamadas } from './llamadas.js';
import { crearGrupal } from './grupal.js';
export function crearChat(cx) {
  const { api, $, esc, avatar, toast, ms } = cx;
  let CH = null, DIR = null, MSG = null, cidAbierto = '', paraMsgs = null, vistoHasta = 0;
  const yo = () => cx.ME();
  const LLX = { api, esc, avatar, toast, yo: () => yo(), persona: u => persona(u), registrar: x => registrarLlamada(x), grupal: d => LG.entrante(d), ocupadoG: () => LG.activa() }, LL = crearLlamadas(LLX);
  const LG = crearGrupal({ ...LLX, tono: on => LL.sonar(on), ocupado: () => LL.activa() });
  // Registro de llamadas (en este celular): las que hiciste, las que contestaste y las perdidas
  const regLl = () => { try { return JSON.parse(localStorage.getItem('tc:chat:llamadas') || '[]'); } catch (e) { return []; } };
  function registrarLlamada(x) { if (x.t <= (llBorr()[x.cid] || 0) + 60000) return; try { const L = regLl().filter(y => !(y.cid === x.cid && Math.abs(y.t - x.t) < 60000 && y.dir === x.dir)); L.unshift(x); localStorage.setItem('tc:chat:llamadas', JSON.stringify(L.slice(0, 150))); } catch (e) {} if (VCH === 'llam') try { dChats(); } catch (e) {} }
  let VCH = 'chats';
  // Modo selección (Set de claves) o null. Chats: id del chat; llamadas: "chat|hora".
  let SELC = null;
  const kLl = x => x.cid + '|' + x.t;
  // "Eliminar chat" guarda borrado con un decimal (.5): vacío y fuera de la lista hasta que llegue un mensaje nuevo.
  const oculto = c => { const b = ms(mio(c, 'borrado')); return b % 1 !== 0 && b >= (ms(c.ult && c.ult.t) || ms(c.creado)); };
  const llBorr = () => { try { return JSON.parse(localStorage.getItem('tc:chat:llborr') || '{}'); } catch (e) { return {}; } };
  const llamar = (cid, tipo) => { const c = chatDe(cid); if (!c) return; if (c.tipo === 'grupo') { if ((c.miembros || []).length > 8) { toast('Las llamadas grupales son de hasta 8 personas.'); return; } LG.llamar(c, tipo); } else LL.llamar(cid, otroDe(c).uid, tipo); };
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
  const avChat = (c, z) => c.tipo === 'grupo' ? (c.foto ? avatar({ nombre: c.nombre, foto: c.foto }, z) : `<span class="av grp" style="width:${z}px;height:${z}px">${ICO.grupo}</span>`) : avatar(otroDe(c), z);
  // Administradores de un grupo: el encargado, quien lo creó y a quien hagan administrador
  const esAdminG = c => !!c && c.tipo === 'grupo' && (yo().jefe || c.admin === yo().uid || (c.admins || []).includes(yo().uid));
  const adminDe = (c, u) => c.admin === u || (c.admins || []).includes(u) || persona(u).jefe;
  const ICO = {
    grupo: '<svg width="60%" height="60%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.5c0-3.4 2.8-6 6.2-6s6.2 2.6 6.2 6"/><circle cx="17.3" cy="9" r="2.5"/><path d="M16.4 13.6c2.8.2 4.8 2.5 4.8 5.6"/></svg>',
    enviar: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10.5 13.5"/><path d="m21 3-6.5 18-4-8-8-4z"/></svg>',
    foto: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.6"/></svg>',
    lista: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    atras: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    emoji: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.2 14.2a4.6 4.6 0 0 0 7.6 0"/><path d="M9 9.6v.4M15 9.6v.4" stroke-width="2.6"/></svg>',
    mic: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    mas: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    clip: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20.5 11.5-8.3 8.3a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/></svg>',
    doc: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    nuevo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  };
  const hace = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'ahora' : s < 3600 ? Math.floor(s / 60) + ' min' : s < 86400 ? Math.floor(s / 3600) + ' h' : s < 604800 ? Math.floor(s / 86400) + ' d' : Math.floor(s / 604800) + ' sem'; };
  const horaCorta = t => { const d = new Date(t), h = new Date(); if (d.toDateString() === h.toDateString()) return d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
    const ay = new Date(h); ay.setDate(h.getDate() - 1); if (d.toDateString() === ay.toDateString()) return 'Ayer'; return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' }); };
  const diaLargo = t => { const d = new Date(t), h = new Date(); if (d.toDateString() === h.toDateString()) return 'Hoy'; const ay = new Date(h); ay.setDate(h.getDate() - 1);
    if (d.toDateString() === ay.toDateString()) return 'Ayer'; return d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }); };
  // En celular, al abrir un cuadro no se abre el teclado solo (tapaba la lista); se abre al tocar el buscador.
  const tactil = () => matchMedia('(pointer: coarse)').matches;
  const sinTeclado = () => { if (tactil() && document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  // La conversación ocupa solo lo que deja el teclado: así la barra de arriba (nombre) nunca se esconde.
  // Chrome en Android (108+) ya encoge la pantalla al abrir el teclado (interactive-widget=resizes-content);
  // si además lo calculamos nosotros, se ve un hueco blanco un instante. Solo lo calculamos en iPhone.
  const AJUSTA_SOLO = ('virtualKeyboard' in navigator) || (() => { const m = /Android.*Chrome\/(\d+)/.exec(navigator.userAgent); return !!m && +m[1] >= 108; })();
  function ajustaAlto() {
    const vv = window.visualViewport, c = document.querySelector('.conv'); if (!c) return;
    if (!vv || !tactil() || AJUSTA_SOLO) { c.style.height = ''; c.style.top = ''; return; }
    c.style.height = vv.height + 'px'; c.style.top = vv.offsetTop + 'px';
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', ajustaAlto); visualViewport.addEventListener('scroll', ajustaAlto); }
  const textoHTML = t => esc(t).replace(/(https?:\/\/[^\s<]+?)([.,;:!?)\]]*)(?=\s|<|$)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>$2')
    .replace(/(^|\s)@([A-Za-zÁÉÍÓÚÑÜáéíóúñü]{2,}(?: [A-Za-zÁÉÍÓÚÑÜáéíóúñü]{2,})?)/g, '$1<b class="cmen">@$2</b>').replace(/\n/g, '<br>');

  // ---- suscripciones (al entrar) ----
  function alEntrar(stop, pintar) {
    CH = null; DIR = null;
    const ultT = new Map(); let primera = true;
    stop.push(LL.escuchar());
    stop.push(api.watchChats((v, e) => {
      if (v) {
        for (const c of v) {
          const t = ms(c.ult && c.ult.t), antes = ultT.get(c.id) || 0; ultT.set(c.id, t);
          if (c.ult && c.ult.de && c.ult.de !== yo().uid && t && t > ms((c.ent || {})[yo().uid]) && t > ms((c.leido || {})[yo().uid]) && api.entregado) api.entregado(c.id);
          if (c.ult && c.ult.de !== yo().uid && /^📞|^📹|^llamada|^videollamada/i.test(c.ult.texto || '') && /perdida/.test(c.ult.texto) && t && t > antes && t > (llBorr()[c.id] || 0) + 90000 && !regLl().some(y => y.cid === c.id && Math.abs(y.t - t) < 90000))
            registrarLlamada({ cid: c.id, uid: c.ult.de, tipo: /📹|video/i.test(c.ult.texto) ? 'video' : 'voz', dir: 'ent', estado: 'perdida', dur: 0, t });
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
    if (api.watchProgramados) {
      stop.push(api.watchProgramados(L => { PROG = L || []; api.mandarProgramados(PROG); if (cidAbierto) { const b = $('cmsgs'); if (b) b.dataset.h = ''; dConv(cidAbierto); } }));
      const ip = setInterval(() => { if (PROG.length) api.mandarProgramados(PROG); }, 20000); stop.push(() => clearInterval(ip));
    }
    const iev = setInterval(revisarEventos, 30000); stop.push(() => clearInterval(iev)); setTimeout(revisarEventos, 4000);
  }
  let PROG = [];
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
  const IC2 = {
    gal: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="9" cy="9.5" r="1.7"/><path d="m4 17 5-4.5 4 3.5 2.5-2 4.5 3.5"/></svg>',
    stk: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 12.5V7A3.5 3.5 0 0 0 17 3.5H7A3.5 3.5 0 0 0 3.5 7v10A3.5 3.5 0 0 0 7 20.5h5.5z"/><path d="M12.5 20.5a8 8 0 0 0 8-8h-4.5a3.5 3.5 0 0 0-3.5 3.5zM9 10h.01M15 10h.01"/></svg>',
    mas: '<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  };
  const ICL = {
    arch: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4" width="17" height="4.5" rx="1.2"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M12 11.5v5M9.5 14l2.5 2.5 2.5-2.5"/></svg>',
    pin: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 3h7l-1.2 6.5 3.7 3.7H6l3.7-3.7z"/><path d="M11.2 13.2h1.6V21l-.8 1.2-.8-1.2z"/></svg>',
    mute: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 9.6-4.8M18 11v5.5l1.5 2H8"/><path d="M10 20.5a2 2 0 0 0 4 0M3.5 3.5l17 17"/></svg>',
    nuevo: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 15.5z"/><path d="M12 7v6M9 10h6"/></svg>',
    lupa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  };
  function vChats() {
    SELC = null;
    cx.main.innerHTML = `<section class="wrap narrow chats2"><div class="chtop"><h1 id="chtit">Chat</h1><button class="lk mo" type="button" id="chmn" aria-label="Más opciones">${ICO.mas}</button></div>
      <div class="vch" role="tablist" aria-label="Chats o llamadas"><button type="button" role="tab" data-v="chats" aria-selected="${VCH === 'chats'}">Chats</button><button type="button" role="tab" data-v="llam" aria-selected="${VCH === 'llam'}">Llamadas</button><i class="vchi" aria-hidden="true"></i></div>
      <label class="chsr">${ICL.lupa}<input id="chq" type="search" placeholder="Buscar" aria-label="Buscar chat" autocomplete="off"></label>
      <div class="chips scr chf" id="chf" role="radiogroup" aria-label="Filtrar chats"></div>
      <div id="selbar" class="selbar" hidden></div><div id="chl" class="chl2"></div>
      <button class="fab" type="button" id="chn" aria-label="Nuevo chat" title="Nuevo chat">${ICL.nuevo}</button></section>`;
    $('chn').onclick = () => yo().jefe ? menuPop($('chn'), [{ i: 'msg', t: 'Nuevo chat', f: elegirPersona }, { i: 'grupo', t: 'Nuevo grupo', f: () => editorGrupo(null) }]) : elegirPersona();
    $('chmn').onclick = () => menuPop($('chmn'), [
      yo().jefe && { i: 'grupo', t: 'Nuevo grupo', f: () => editorGrupo(null) },
      { i: 'leido', t: 'Marcar todo como leído', f: () => Promise.all((CH || []).filter(noLeido).map(c => api.leerChat(c.id))).then(() => toast('Todo leído.')) },
      { i: 'arch', t: 'Archivados', f: () => { verArch = true; dChats(); } },
      { i: 'ajustes', t: 'Ajustes de chat', f: () => { location.hash = 'perfil=chats'; } },
    ].filter(Boolean));
    $('chq').oninput = dChats;
    document.querySelector('.vch').onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === VCH) return; VCH = b.dataset.v; SELC = null; document.querySelectorAll('.vch [data-v]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.v === VCH))); $('chl').dataset.h = ''; $('chl').classList.add('mv-tab'); setTimeout(() => $('chl') && $('chl').classList.remove('mv-tab'), 300); dChats(); };
    $('chf').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { FIL = b.dataset.f; dChats(); } };
    const box = $('chl');
    box.onclick = e => {
      if (lp.hecho) { lp.hecho = false; return; }
      if (SELC) { if (e.target.closest('#charc,#charx')) return; const r = e.target.closest('[data-sk]'); if (r) togSelC(r.dataset.sk); return; }
      const m = e.target.closest('[data-cm]'); if (m) { e.stopPropagation(); menuFila(m.dataset.cm, m); return; }
      if (e.target.closest('#charc')) { verArch = true; dChats(); return; }
      if (e.target.closest('#charx')) { verArch = false; dChats(); return; }
      const av = e.target.closest('[data-av]'); if (av) { verPerfil(av.dataset.av, av); return; }
      const r = e.target.closest('[data-ir]'); if (r) location.hash = 'chat=' + encodeURIComponent(r.dataset.ir);
    };
    $('selbar').onclick = e => { const b = e.target.closest('button'); if (!b || !SELC) return;
      if ('sx' in b.dataset) return salSelC();
      if ('sall' in b.dataset) { SELC = new Set([...box.querySelectorAll('[data-sk]')].map(r => r.dataset.sk)); return dChats(); }
      if ('sdel' in b.dataset && SELC.size) confirmaElim([...SELC]); };
    box.onkeydown = e => { const r = e.target.closest('[data-ir]'); if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); location.hash = 'chat=' + encodeURIComponent(r.dataset.ir); } };
    box.oncontextmenu = e => { const r = e.target.closest('[data-ir]'); if (r) { e.preventDefault(); if (SELC) return; if (VCH === 'llam') entraSelC(r.dataset.sk); else menuFila(r.dataset.ir, { x: e.clientX, y: e.clientY }); } };
    // mantener presionado un chat = menú (como WhatsApp)
    const lp = { t: 0, hecho: false };
    box.addEventListener('touchstart', e => { const r = e.target.closest('[data-ir]'); if (SELC || !r || e.target.closest('[data-av],[data-cm]')) return; const x = e.touches[0].clientX, y = e.touches[0].clientY;
      clearTimeout(lp.t); lp.t = setTimeout(() => { lp.hecho = true; try { navigator.vibrate && navigator.vibrate(25); } catch (z) {} if (VCH === 'llam') entraSelC(r.dataset.sk); else menuFila(r.dataset.ir, { x, y }); }, 480); }, { passive: true });
    ['touchmove', 'touchend', 'touchcancel'].forEach(k => box.addEventListener(k, () => clearTimeout(lp.t), { passive: true }));
  }
  // Hora si es de hoy ("8:27 AM"), "Ayer" si es de ayer y dd/mm/aa si es más antiguo
  const fechaCh = t => { if (!t) return ''; const d = new Date(t), h = new Date(), z = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), dd = Math.round((z(h) - z(d)) / 864e5);
    if (dd <= 0) { const H = d.getHours(); return (H % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + (H < 12 ? 'AM' : 'PM'); }
    if (dd === 1) return 'Ayer';
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear()).slice(2); };
  function filaChat(c) {
    const me = yo(), u = c.ult || {}, n = cuantos(c), grupo = c.tipo === 'grupo';
    const vacio = ms(mio(c, 'borrado')) >= ms(u.t), mioUlt = u.de === me.uid && !vacio;
    const tk = mioUlt && u.t ? palomita(ms(u.t), marcas(c)) : '';
    const quien = grupo && u.de && !mioUlt ? String(u.deNombre || '').split(' ')[0] + ': ' : '';
    const prev = vacio ? '' : (u.texto || (grupo ? (c.miembros || []).length + ' miembros' : ''));
    const p = grupo ? null : otroDe(c);
    return `<div class="chi2${n ? ' nl' : ''}${SELC && SELC.has(c.id) ? ' sel' : ''}" data-ir="${esc(c.id)}" data-sk="${esc(c.id)}" role="link" tabindex="0">
      ${SELC ? `<span class="selc${SELC.has(c.id) ? ' on' : ''}" aria-hidden="true"></span>` : ''}<button type="button" class="cav" data-av="${esc(c.id)}" aria-label="Ver foto de ${esc(nombreChat(c))}">${avChat(c, 54)}${p && enLinea(p) === 'en línea' ? '<i class="onl" aria-label="En línea"></i>' : ''}</button>
      <div class="chm"><div class="chr"><b>${esc(nombreChat(c))}</b>${u.t && !vacio ? `<span class="cht">${fechaCh(ms(u.t))}</span>` : ''}</div>
      <div class="chr"><small>${tk}<span class="cpv">${esc(quien) + prevFig(c, prev)}</span></small>
      <span class="chic">${silenciado(c) ? `<i class="ici" title="Silenciado">${ICL.mute}</i>` : ''}${mio(c, 'fijo') ? `<i class="ici" title="Anclado">${ICL.pin}</i>` : ''}${n > 0 ? `<i class="cnb" aria-label="${n} sin leer">${n > 99 ? '99+' : n}</i>` : n ? `<i class="cnb dot" aria-label="Sin leer"></i>` : ''}</span></div></div>
      <button type="button" class="chx" data-cm="${esc(c.id)}" aria-label="Opciones de ${esc(nombreChat(c))}">⋯</button></div>`;
  }
  function dChats() {
    const box = $('chl'); if (!box) return;
    const sec = box.closest('.chats2'); if (sec) sec.classList.toggle('enllam', VCH === 'llam');
    if (VCH === 'llam') return dLlamadas(box);
    if (!CH || !DIR) { if (!box.querySelector('.esq')) box.innerHTML = '<div class="esq"><i class="ea"></i><span class="eb"><i></i><i></i></span></div>'.repeat(6); return; }
    const q = buscable($('chq') && $('chq').value);
    const T = c => ms(c.ult && c.ult.t) || ms(c.creado);
    const base = [...CH].filter(c => !oculto(c) && (c.tipo === 'grupo' || c.ult) && (!q || buscable(nombreChat(c)).includes(q)));
    const A = base.filter(c => !mio(c, 'archivado')), R = base.filter(c => mio(c, 'archivado'));
    const F = { todos: ['Todos', () => true], nl: ['No leídos', noLeido], fav: ['Favoritos', c => !!mio(c, 'favorito')], grupos: ['Grupos', c => c.tipo === 'grupo'], personas: ['Personas', c => c.tipo !== 'grupo'] };
    $('chf').hidden = verArch;
    $('chf').innerHTML = Object.entries(F).map(([k, [t, f]]) => { const n = k === 'todos' ? 0 : A.filter(f).length; return `<button type="button" class="chip" data-f="${k}" role="radio" aria-checked="${FIL === k}" aria-pressed="${FIL === k}">${t}${n ? ` <span>${n}</span>` : ''}</button>`; }).join('');
    $('chtit').textContent = verArch ? 'Archivados' : 'Chat';
    const orden = L => L.sort((a, b) => (!!mio(b, 'fijo') - !!mio(a, 'fijo')) || T(b) - T(a));
    if (verArch) {
      ponLista(box, `<button type="button" class="chback" id="charx">‹ Regresar a chats</button><p class="nota" style="margin:2px 4px 10px">Los chats archivados no se pierden. Ábrelos o sácalos de aquí desde su menú.</p>`
        + (R.length ? orden(R).map(filaChat).join('') : '<div class="vacio"><b>No tienes chats archivados.</b></div>'));
      return;
    }
    const L = orden(A.filter(F[FIL] ? F[FIL][1] : () => true)), nArch = R.filter(noLeido).length;
    ponLista(box, (R.length && FIL === 'todos' && !q ? `<button type="button" class="charc2" id="charc"><span class="iar">${ICL.arch}</span><b>Archivados</b><span class="cna">${nArch || R.length}</span></button>` : '')
      + (L.length ? L.map(filaChat).join('') : `<div class="vacio"><b>${q ? 'Ningún chat coincide.' : FIL !== 'todos' ? 'No hay chats en este filtro.' : 'Todavía no tienes conversaciones.'}</b>${q || FIL !== 'todos' ? '' : 'Toca el botón de abajo para escribirle a alguien del equipo.'}</div>`));
  }
  // Pestaña "Llamadas": registro con flechas (hecha, recibida, perdida) y botones para volver a llamar
  function dLlamadas(box) {
    if (!DIR) return; const me = yo();
    const L = regLl().filter(x => (x.uid && x.uid !== me.uid) || x.grupo);
    const fl = { sal: '<path d="M7 17 17 7M9 7h8v8"/>', ent: '<path d="M17 7 7 17M15 17H7V9"/>' };
    const ic = (x) => `<svg class="llf ${x.estado === 'perdida' ? 'per' : x.dir}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${fl[x.dir]}</svg>`;
    const sub = x => (x.estado === 'perdida' ? 'Perdida' : x.estado === 'sin' ? 'Sin respuesta' : (x.dir === 'sal' ? 'Hecha' : 'Recibida') + ' · ' + durTxt(x.dur)) + ' · ' + horaCorta(x.t);
    ponLista(box, `<button type="button" class="llnueva" id="lln"><span>${LLX.ICLL.tel}</span><b>Llamar a alguien</b></button>`
      + (L.length ? L.map((x, i) => { const cg = x.grupo ? chatDe(x.cid) : null, p = cg ? { nombre: x.grupo } : persona(x.uid); return `<div class="chi2 llrow${x.estado === 'perdida' ? ' nl' : ''}${SELC && SELC.has(kLl(x)) ? ' sel' : ''}" data-ir="${esc(x.cid)}" data-sk="${esc(kLl(x))}" data-k="${i}" role="link" tabindex="0">
        ${SELC ? `<span class="selc${SELC.has(kLl(x)) ? ' on' : ''}" aria-hidden="true"></span>` : ''}<span class="cav">${cg ? avChat(cg, 50) : avatar(p, 50)}</span><div class="chm"><div class="chr"><b>${esc(p.nombre)}</b></div><div class="chr"><small>${ic(x)} ${esc(sub(x))}</small></div></div>
        <button type="button" class="lk mo llb2" data-ll="${esc(x.cid)}" data-tp="${x.tipo}" aria-label="${x.tipo === 'video' ? 'Videollamada' : 'Llamar'} a ${esc(p.nombre)}">${x.tipo === 'video' ? LLX.ICLL.video : LLX.ICLL.tel}</button></div>`; }).join('')
      : '<div class="vacio"><b>Todavía no hay llamadas.</b>Aquí aparecen las que hagas y las que recibas en este celular.</div>'));
    $('lln').onclick = () => elegirPersona(true);
    box.querySelectorAll('[data-ll]').forEach(b => b.onclick = e => { e.stopPropagation(); llamar(b.dataset.ll, b.dataset.tp); });
  }
  // Pinta la lista de chats con movimiento: la primera vez entran escalonados; después, el chat que sube se desliza
  // a su nuevo lugar (y se ilumina un momento) y el número de no leídos brinca cuando cambia.
  function pintaSelC() {
    const b = $('selbar'); if (!b) return;
    if (!SELC) { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = `<button type="button" class="selx" data-sx aria-label="Salir de la selección">✕</button><b>${SELC.size ? SELC.size + (SELC.size === 1 ? ' seleccionado' : ' seleccionados') : 'Elige qué eliminar'}</b><button type="button" class="selall" data-sall>Todos</button><button type="button" class="seld" data-sdel${SELC.size ? '' : ' disabled'}>Eliminar</button>`;
  }
  const entraSelC = k => { SELC = new Set(k ? [k] : []); try { navigator.vibrate && navigator.vibrate(20); } catch (z) {} dChats(); };
  const salSelC = () => { SELC = null; dChats(); };
  const togSelC = k => { if (!SELC) return; if (SELC.has(k)) SELC.delete(k); else SELC.add(k); dChats(); };
  function confirmaElim(keys) {
    const llam = VCH === 'llam', n = keys.length, d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>${llam ? (n === 1 ? 'Eliminar llamada' : `Eliminar ${n} llamadas`) : (n === 1 ? 'Eliminar chat' : `Eliminar ${n} chats`)}</h2><p class="sub">${llam ? 'Se quitan de tu registro. A los demás no les cambia nada.' : 'Se borran tus mensajes y se quita de tu lista. Los demás conservan la conversación; si te escriben de nuevo, vuelve a aparecer solo lo nuevo.'}</p></div><div class="db">
      <div class="acc"><button class="btn" type="button" id="ex">Cancelar</button><button class="btn dan pri" type="button" id="eok">Eliminar</button></div></div>`;
    d.showModal(); $('ex').onclick = () => d.close();
    $('eok').onclick = async () => {
      d.close();
      try {
        if (llam) {
          const S = new Set(keys), L = regLl(), B = llBorr();
          L.filter(x => S.has(kLl(x))).forEach(x => { B[x.cid] = Math.max(B[x.cid] || 0, x.t); });
          localStorage.setItem('tc:chat:llborr', JSON.stringify(B));
          localStorage.setItem('tc:chat:llamadas', JSON.stringify(L.filter(x => !S.has(kLl(x)))));
        } else for (const k of keys) await api.ajusteChat(k, 'borrado', Date.now() + 0.5);
        toast(llam ? (n === 1 ? 'Llamada eliminada.' : 'Llamadas eliminadas.') : (n === 1 ? 'Chat eliminado.' : 'Chats eliminados.'));
      } catch (e) { toast(e.message); }
      SELC = null; dChats();
    };
  }
  function ponLista(box, html) {
    pintaSelC();
    if (box.dataset.h === html) return;
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const filas = () => [...box.querySelectorAll('.chi2[data-ir]')];
    const antes = new Map(filas().map(f => [f.dataset.ir, { y: f.getBoundingClientRect().top, n: (f.querySelector('.cnb') || {}).textContent ?? null, t: (f.querySelector('.cht') || {}).textContent || '' }]));
    const primera = !box.dataset.h || !antes.size;
    box.innerHTML = html; box.dataset.h = html;
    if (quieto) return;
    filas().forEach((f, i) => {
      const a = antes.get(f.dataset.ir);
      if (primera || !a) { if (i < 14) { f.style.animationDelay = (primera ? i * 28 : 0) + 'ms'; f.classList.add('mvf'); f.addEventListener('animationend', () => { f.classList.remove('mvf'); f.style.animationDelay = ''; }, { once: true }); } return; }
      const dy = a.y - f.getBoundingClientRect().top;
      if (Math.abs(dy) > 2 && f.animate) f.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' });
      if (dy > 2) { f.classList.add('nuevo'); setTimeout(() => f.classList.remove('nuevo'), 1250); }
      const b = f.querySelector('.cnb'); if (b && b.textContent !== a.n) b.classList.add('pop');
    });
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
      if (b) { fuera(); if (b.dataset.x === 'i') abrirInfo(cid); else location.hash = 'chat=' + encodeURIComponent(cid); return; }
      if (e.target.closest('.pfi') && foto) { fuera(); verImagen(foto); return; }
      if (!e.target.closest('.pfc')) fuera();
    };
    v.onkeydown = e => { if (e.key === 'Escape') fuera(); };
    addEventListener('hashchange', fuera);
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add('on')); v.querySelector('button').focus({ preventScroll: true });
  }
  function verImagen(src, titulo) { galeria([{ k: 'p', src, tipo: 'foto', m: null }], 'p', '', { titulo: titulo || 'Foto de perfil' }); }
  // Menú desplegable (como WhatsApp): sale junto al botón o donde se tocó; "Más ▸" abre un submenú.
  // items: [{t, f, dan, sub:[...]}]; a: elemento o {x, y}
  function menuPop(a, items, reac) {
    cerrarPop();
    const bg = document.createElement('div'), m = document.createElement('div');
    bg.className = 'popbg'; m.className = 'pop'; m.setAttribute('role', 'menu');
    const pinta = (L, atras) => {
      m.innerHTML = (atras ? '<button type="button" class="poi pat" role="menuitem" data-k="-1"><span>‹</span>Atrás</button>' : '')
        + (reac && !atras ? `<div class="poreac" role="group" aria-label="Reaccionar">${REACS.map(e => `<button type="button" data-re="${e}" class="${reac.mia === e ? 'on' : ''}" aria-label="Reaccionar ${e}">${e}</button>`).join('')}</div>` : '')
        + L.map((x, k) => `<button type="button" class="poi${x.dan ? ' dan' : ''}" role="menuitem" data-k="${k}">${x.i && II[x.i] ? `<span class="pic">${iic(x.i)}</span>` : ''}${esc(x.t)}${x.sub ? '<i aria-hidden="true">▸</i>' : ''}</button>`).join('');
      m.onclick = e => {
        const re = e.target.closest('[data-re]'); if (re && reac) { cerrarPop(); Promise.resolve().then(() => reac.f(re.dataset.re)).catch(err => toast(err.message)); return; }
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
  function cerrarPop() { if (!POP) return; document.removeEventListener('keydown', POP.esc2); const { bg, m } = POP; POP = null; m.style.pointerEvents = bg.style.pointerEvents = 'none'; m.classList.remove('on'); bg.classList.remove('on'); setTimeout(() => { bg.remove(); m.remove(); }, 150); }
  addEventListener('hashchange', cerrarPop); addEventListener('resize', cerrarPop);
  // Opciones de un chat (en la lista o en la conversación)
  function menuFila(cid, a) {
    const c = chatDe(cid); if (!c) return;
    const ok = t => () => t && toast(t);
    menuPop(a, [
      { i: 'leido', t: 'Seleccionar', f: () => entraSelC(cid) },
      { i: 'pin', t: mio(c, 'fijo') ? 'Desanclar chat' : 'Anclar chat', f: () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true).then(ok(mio(c, 'fijo') ? 'Chat desanclado.' : 'Chat anclado arriba.')) },
      { i: 'bell', t: silenciado(c) ? 'Activar avisos' : 'Silenciar avisos', f: () => silenciado(c) ? api.silenciarChat(cid, false).then(ok('Avisos activados.')) : elegirSilencio(cid) },
      { i: 'corazon', t: mio(c, 'favorito') ? 'Quitar de favoritos' : 'Agregar a favoritos', f: () => api.ajusteChat(cid, 'favorito', mio(c, 'favorito') ? undefined : true).then(ok(mio(c, 'favorito') ? 'Quitado de favoritos.' : 'Agregado a favoritos.')) },
      { i: 'leido', t: noLeido(c) ? 'Marcar como leído' : 'Marcar como no leído', f: () => noLeido(c) ? api.leerChat(cid) : api.ajusteChat(cid, 'nl', true) },
      { i: 'arch', t: mio(c, 'archivado') ? 'Sacar de archivados' : 'Archivar chat', f: () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true).then(ok(mio(c, 'archivado') ? 'Chat fuera de archivados.' : 'Chat archivado.')) },
      { i: 'vaciar', t: 'Vaciar chat', dan: true, f: () => vaciar(cid) },
      { i: 'borrar', t: 'Eliminar chat', dan: true, f: () => confirmaElim([cid]) },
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
  function elegirPersona(paraLlamar) {
    const d = $('dlg'), me = yo();
    const P = (DIR || []).filter(p => p.uid !== me.uid && p.activo !== false).sort((a, b) => (b.jefe - a.jefe) || a.nombre.localeCompare(b.nombre));
    d.innerHTML = `<div class="dh"><h2>${paraLlamar ? 'Llamar' : 'Nuevo chat'}</h2><p class="sub">${paraLlamar ? '¿A quién le llamas?' : '¿A quién le escribes?'}</p></div><div class="db">
      <div class="srch" style="margin:0 0 10px">${'<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'}<input id="pq" type="search" placeholder="Buscar" aria-label="Buscar persona" autocomplete="off"></div>
      <div class="pls" id="pls"></div><div class="sep"></div><button class="btn" type="button" id="pcer" style="width:100%">Cancelar</button></div>`;
    const pinta = () => { const q = buscable($('pq').value);
      $('pls').innerHTML = P.filter(p => !q || buscable(p.nombre).includes(q)).map(p => `<div class="pli${paraLlamar ? ' plll' : ''}" ${paraLlamar ? '' : `role="button" tabindex="0" data-u="${esc(p.uid)}"`}>${avatar(p, 42)}<span><b>${esc(p.nombre)}</b><small>${esc(p.puesto || (p.jefe ? 'Encargado' : ''))}</small></span>${paraLlamar ? `<button type="button" class="lk mo" data-lu="${esc(p.uid)}" data-tp="voz" aria-label="Llamar">${LLX.ICLL.tel}</button><button type="button" class="lk mo" data-lu="${esc(p.uid)}" data-tp="video" aria-label="Videollamada">${LLX.ICLL.video}</button>` : ''}</div>`).join('') || '<p class="nota">Nadie coincide.</p>'; };
    pinta(); d.showModal(); sinTeclado(); $('pq').oninput = pinta; $('pcer').onclick = () => d.close();
    $('pls').onkeydown = e => { const b = e.target.closest('[data-u]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.click(); } };
    $('pls').onclick = async e => { const lu = e.target.closest('[data-lu]'); if (lu) { d.close(); try { const cid = await api.abrirDM(lu.dataset.lu); LL.llamar(cid, lu.dataset.lu, lu.dataset.tp); } catch (err) { toast(err.message); } return; }
      const b = e.target.closest('[data-u]'); if (!b) return; d.close(); try { const cid = await api.abrirDM(b.dataset.u); location.hash = 'chat=' + cid; } catch (err) { toast(err.message); } };
  }
  function editorGrupo(c) {
    const d = $('dlg'), me = yo(), sel = new Set(c ? c.miembros.filter(u => u !== me.uid) : []);
    const P = (DIR || []).filter(p => p.uid !== me.uid && p.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre));
    d.innerHTML = `<div class="dh"><h2>${c ? 'Editar grupo' : 'Nuevo grupo'}</h2></div><form class="db" id="gf" novalidate>
      <label class="f">Nombre del grupo<input id="gn" value="${esc(c ? c.nombre || '' : '')}" placeholder="Turno matutino" autocomplete="off"></label>
      <div class="q">Miembros</div><div class="pls" id="gl">${P.map(p => `<label class="pli"><input type="checkbox" value="${esc(p.uid)}"${sel.has(p.uid) ? ' checked' : ''}>${avatar(p, 38)}<span><b>${esc(p.nombre)}</b><small>${esc(p.puesto || '')}</small></span></label>`).join('')}</div>
      <p class="err" id="ge" role="alert"></p>
      <div class="acc"><button class="btn" type="button" id="gc">Cancelar</button><button class="btn pri" id="gok">${c ? 'Guardar' : 'Crear grupo'}</button></div>
      ${c && me.jefe ? '<div class="sep"></div><button class="btn dan" type="button" id="gdel" style="width:100%">Quitar grupo</button>' : ''}</form>`;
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
      if ($('gdel').dataset.ok !== '1') { $('gdel').dataset.ok = '1'; $('gdel').textContent = 'Sí, quitar el grupo'; $('gdel').insertAdjacentHTML('beforebegin', '<p class="nota" role="status">El grupo se quita de la lista de todos y ya no se puede usar. Los mensajes y archivos que tiene se conservan guardados.</p>'); return; }
      d.close(); try { await api.borrarChat(c.id); location.hash = 'chat'; toast('Grupo quitado. Sus mensajes se conservan guardados.'); } catch (err) { toast(err.message); }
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
    // el fondo cubre toda la conversación, también detrás del cuadro para escribir (casi pantalla completa)
    const box = document.querySelector('.conv'); if (!box) return;
    const f = lsG('tc:chatfondo'), img = f === 'img' ? lsG('tc:chatfondoimg') : '';
    box.style.background = img ? `linear-gradient(color-mix(in srgb,var(--bg) 35%,transparent),color-mix(in srgb,var(--bg) 35%,transparent)),url(${img}) center/cover fixed` : (FONDOS.find(x => x[0] === f) || FONDOS[0])[2];
  }
  function elegirFondo() {
    const d = $('dlg'), act = lsG('tc:chatfondo');
    d.innerHTML = `<div class="dh"><h2>Fondo del chat</h2><p class="sub">Se guarda en este celular para todos tus chats.</p></div><div class="db">
      <div class="fds">${FONDOS.map(([k, n, css]) => `<button type="button" class="fd" data-f="${k}" aria-pressed="${act === k}"><i style="background:${css}"></i><span>${n}</span></button>`).join('')}
      <label class="fd" aria-pressed="${act === 'img'}"><i style="${act === 'img' ? `background:url(${lsG('tc:chatfondoimg')}) center/cover` : 'display:grid;place-items:center'}">${act === 'img' ? '' : fig('imagen')}</i><span>Mi imagen</span><input type="file" accept="image/*" id="fdi" hidden></label></div>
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
  // Privacidad: solo jefes y administradores pueden ocultar sus palomitas azules o su "en línea"; es recíproco (si la ocultas, tampoco ves la de los demás)
  const priv = u => { const p = u === yo().uid ? yo() : persona(u); const x = (DIR || []).find(d => d.uid === u); return (x && x.priv) || (p && p.priv) || {}; };
  const sinLect = u => priv(u).lect === false || priv(yo().uid).lect === false;
  // palomitas: ✓ enviado, ✓✓ gris llegó, ✓✓ azul leído
  function marcas(c) {
    const me = yo(), otros = c ? (c.miembros || []).filter(u => u !== me.uid) : [];
    if (!otros.length) return { lei: 0, ent: 0 };
    const lei = Math.min(...otros.map(u => sinLect(u) ? 0 : ms((c.leido || {})[u]) || 0));
    const ent = Math.min(...otros.map(u => Math.max(ms((c.ent || {})[u]) || 0, ms((c.leido || {})[u]) || 0)));
    return { lei, ent };
  }
  const palomita = (t, M) => t <= M.lei ? '<i class="tk lei" title="Leído">✓✓</i>' : t <= M.ent ? '<i class="tk ent" title="Entregado">✓✓</i>' : '<i class="tk" title="Enviado">✓</i>';
  // "en línea" / "últ. vez…"
  function enLinea(p) {
    if (p && (priv(p.uid).visto === false || priv(yo().uid).visto === false)) return '';
    const t = ms(p && p.visto); if (!t) return '';
    if (Date.now() - t < 150000) return 'en línea';
    const d = new Date(t), h = new Date(), hr = d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
    if (d.toDateString() === h.toDateString()) return 'últ. vez hoy a las ' + hr;
    const ay = new Date(h); ay.setDate(h.getDate() - 1); if (d.toDateString() === ay.toDateString()) return 'últ. vez ayer a las ' + hr;
    return 'últ. vez el ' + d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) + ' a las ' + hr;
  }
  // Vista previa en la lista de chats: el tipo de mensaje con su figura (también para los guardados con emoji)
  const TIPOSU = [[/^(videollamada|📹)/i, 'video'], [/^(llamada|📞)/i, 'llamada'], [/^(nota de voz|🎤)/i, 'audio'], [/^(encuesta|📊)/i, 'encuesta'], [/^(ubicación|📍)/i, 'ubicacion'], [/^(contacto|👤)/i, 'contacto'], [/^(foto|📷)/i, 'foto'], [/^(video|🎥)/i, 'video'], [/^(archivo|📎)/i, 'archivo'], [/^(lista|📋)/i, 'lista'], [/^(sticker|🏷)/i, 'sticker'], [/^(evento|📅)/i, 'calendario']];
  const prevFig = (c, prev) => { const u = c.ult || {}, t = String(prev || ''); if (!u.ti && !/^\p{Extended_Pictographic}/u.test(t)) return esc(t);
    const k = u.ti || (TIPOSU.find(([re]) => re.test(t)) || [])[1]; const lim = sinEmoji(t); return k ? fig(k, 'fgp') + ' ' + esc(lim) : figPre(esc(t)); };
  const previa = m => m.texto || (m.llamada ? (m.llamada.tipo === 'video' ? 'Videollamada' : 'Llamada') : m.audio ? 'Nota de voz' : m.encuesta ? 'Encuesta: ' + m.encuesta.p : m.ubic ? 'Ubicación' : m.contacto ? 'Contacto: ' + m.contacto.nombre : m.foto ? 'Foto' : m.video ? 'Video' : m.archivo ? 'Archivo: ' + m.archivo.nombre : m.lista ? 'Lista: ' + m.lista.titulo : '');
  function responder(m) {
    RESP = { id: m.id, de: m.de, deNombre: m.deNombre || persona(m.de).nombre, texto: previa(m).slice(0, 120), ...(m.foto ? { foto: m.foto.id } : m.sticker ? { stk: 1 } : {}) };
    const r = $('crep'); if (!r) return;
    const yoMismo = RESP.de === yo().uid, ta = $('ctx'), foco = document.activeElement === ta;
    // la respuesta se pega arriba de la caja de texto (como WhatsApp); si ya había una, se cambia con un pequeño salto
    r.innerHTML = `<div class="cq${yoMismo ? ' yo' : ''}"><b>${esc(yoMismo ? 'Tú' : RESP.deNombre)}</b><span>${RESP.texto ? esc(RESP.texto) : RESP.foto ? fig('foto') + ' Foto' : ''}</span></div>${RESP.foto ? `<img class="crimg" src="${esc(api.urlFoto(RESP.foto, cidAbierto))}" alt="">` : m.sticker ? `<img class="crimg stk" src="${esc(m.sticker.src)}" alt="">` : ''}<button type="button" class="lk mo crx" id="crx" aria-label="Cancelar respuesta">✕</button>`;
    if (!r.hidden) { r.classList.remove('cambia'); void r.offsetWidth; r.classList.add('cambia'); }
    r.hidden = false; $('crx').onclick = () => { RESP = null; r.hidden = true; };
    try { navigator.vibrate && navigator.vibrate(12); } catch (z) {}
    if (!foco) ta.focus({ preventScroll: true });
  }
  function vConv(cid) {
    cidAbierto = cid; MSG = null; vistoHasta = 0; RESP = null; BUS = ''; NMSG = 60; HAYMAS = false; NUEVOS = 0; SEL = null; PEND = []; OPT.clear(); RAW = null;
    cargarPend(cid);
    escuchar(cid);
    document.body.classList.add('enconv');
    teclado(true);
    try { if (TC()) TC().limpiarChat({ cid }); } catch (e) {}
    cx.main.innerHTML = `<section class="conv lt-${pref('letra', 'n')}"><header class="ch"><a class="lk mo" href="#chat" aria-label="Regresar al chat">${ICO.atras}</a><div id="chh" class="chh"></div>
      <button class="lk mo cll" type="button" id="cll2" aria-label="Videollamada" title="Videollamada" hidden>${LLX.ICLL.video}</button><button class="lk mo cll" type="button" id="cll1" aria-label="Llamada de voz" title="Llamada de voz" hidden>${LLX.ICLL.tel}</button>
      <button class="lk mo" type="button" id="chmenu" aria-label="Opciones del chat">${ICO.mas}</button></header>
      <div class="cbus" id="cbus" hidden><input id="cbq" type="search" placeholder="Buscar en este chat" aria-label="Buscar en este chat" autocomplete="off"><span id="cbn"></span><button type="button" class="lk mo" id="cbx" aria-label="Cerrar búsqueda">✕</button></div>
      <div class="cfij" id="cfij" hidden></div>
      <div class="cmsgs" id="cmsgs"><div class="cargando"><span class="spin"></span>Cargando…</div></div>
      <button type="button" class="cnuevos" id="cnuevos" hidden aria-label="Ir a los mensajes nuevos"><b>0</b> ↓</button>
      <div class="crep" id="crep" hidden></div>
      <div class="cmenl" id="cmenl" hidden></div>
      <div class="cemo" id="cemo" hidden></div>
      <div class="cgra" id="cgra" hidden><p class="cgh" id="cgh"></p><span class="cglk" id="cglk" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></span>
        <div class="cgp"><button type="button" class="cgsq" id="cgst" aria-label="Detener"><i></i></button><canvas id="cgw" height="44"></canvas><b id="cgt">0:00</b></div>
        <div class="cgb"><button type="button" class="cic" id="cgx" aria-label="Borrar nota de voz"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg></button><span class="cgs" id="cgs"></span><button type="button" class="cgenv" id="cgok" aria-label="Enviar nota de voz">${ICO.enviar}</button></div></div>
      <div class="cbloq" id="cbloq">Solo los administradores pueden enviar mensajes</div>
      <form class="cin cin3" id="cin"><div class="cpill"><button class="cic cemj" type="button" id="cemb" aria-label="Emojis y stickers" aria-expanded="false">${ICO.emoji}</button><textarea id="ctx" rows="1" placeholder="Mensaje" aria-label="Mensaje"></textarea>
        <button class="cic" type="button" id="cad" aria-label="Adjuntar: galería, documento, ubicación, encuesta…" aria-haspopup="menu">${ICO.clip}</button><button class="cic ccam3" type="button" id="cfo" aria-label="Tomar foto">${ICO.foto}</button></div>
        <button class="cbig cmic" type="button" id="cmic" aria-label="Grabar nota de voz (mantén presionado)">${ICO.mic}</button><button class="cbig cenv" id="cenv" aria-label="Enviar">${ICO.enviar}</button>
        <input type="file" id="cff" accept="image/*" capture="environment" hidden><input type="file" id="cfv" accept="video/*" capture="environment" hidden>
        <input type="file" id="cfg" accept="image/*,video/*" hidden><input type="file" id="cfa" hidden></form></section>`;
    ponFondo(); ajustaAlto();
    const ta = $('ctx');
    const micVis = () => { $('cin').classList.toggle('contxt', !!ta.value.trim()); };
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; micVis(); if (ta.value.trim() && api.escribiendo) api.escribiendo(cid); menciones(cid); };
    micVis();
    // pegar una imagen o GIF (desde el teclado o el portapapeles) la manda como foto
    ta.addEventListener('paste', e => { const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type)); if (f) { e.preventDefault(); previaArchivo(cid, f); } });
    $('cemb').onclick = () => { const p = $('cemo'); if (p.hidden) { p.innerHTML = `<div class="cemt"><button type="button" class="on" disabled>Emojis</button><button type="button" data-stk="1">${fig('sticker')} Stickers</button></div>` + EMOJIS.map(e => `<button type="button" class="cemi">${e}</button>`).join(''); } p.hidden = !p.hidden; $('cemb').setAttribute('aria-expanded', String(!p.hidden)); };
    // al tocar un emoji el campo de texto no pierde el foco: así el teclado no baja ni "brinca"
    ['mousedown', 'pointerdown'].forEach(ev => $('cemo').addEventListener(ev, e => { if (e.target.closest('.cemi')) e.preventDefault(); }));
    $('cemo').onclick = e => { if (e.target.closest('[data-stk]')) { $('cemo').hidden = true; $('cemb').setAttribute('aria-expanded', 'false'); stickers(cid); return; } const b = e.target.closest('.cemi'); if (!b) return; const a = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, a) + b.textContent + ta.value.slice(ta.selectionEnd ?? a); ta.selectionStart = ta.selectionEnd = a + b.textContent.length; micVis(); };
    $('cmenl').onclick = e => { const b = e.target.closest('[data-mn]'); if (!b) return; const a = ta.selectionStart, ant = ta.value.slice(0, a).replace(/@[^\s@]*$/, '@' + b.dataset.mn + ' '); ta.value = ant + ta.value.slice(a); ta.selectionStart = ta.selectionEnd = ant.length; $('cmenl').hidden = true; ta.focus(); };
    // micrófono: tocar = grabar sin manos; mantener = grabar mientras lo sostienes (← cancela, ↑ deja grabando sin manos)
    { const mic = $('cmic'); let tP = 0, x0 = 0, y0 = 0, sost = false;
      mic.addEventListener('pointerdown', e => { if (REC || REV) return; e.preventDefault(); x0 = e.clientX; y0 = e.clientY; sost = false; try { mic.setPointerCapture(e.pointerId); } catch (z) {}
        tP = setTimeout(() => { sost = true; try { navigator.vibrate && navigator.vibrate(25); } catch (z) {} grabar(cid, 'sostener'); }, 220); });
      mic.addEventListener('pointermove', e => { if (!sost || !REC || REC.modo !== 'sostener') return; const dx = e.clientX - x0, dy = e.clientY - y0;
        const cg = $('cgra'); cg.style.setProperty('--dx', Math.min(0, dx) + 'px'); cg.style.setProperty('--dy', Math.min(0, dy) + 'px');
        if (dx < -110) { pararGrabacion(true); toast('Nota de voz cancelada.'); sost = false; return; }
        REC.bloq = dy < -70; cg.classList.toggle('bloq', REC.bloq); $('cgh').textContent = REC.bloq ? 'Suelta para seguir grabando sin manos' : 'Desliza ← para cancelar · suelta para enviar'; });
      const suelta = () => { clearTimeout(tP); const cg = $('cgra'); if (cg) { cg.style.removeProperty('--dx'); cg.style.removeProperty('--dy'); }
        if (!sost) { if (!REC && !REV) grabar(cid, 'libre'); return; } sost = false;
        if (REC && REC.modo === 'sostener') { if (REC.bloq) { REC.modo = 'libre'; cg.classList.remove('bloq'); cg.classList.add('libre'); $('cgh').textContent = 'Toca enviar · o el cuadro para escucharla antes'; } else pararGrabacion(false); } };
      mic.addEventListener('pointerup', suelta); mic.addEventListener('pointercancel', suelta);
      mic.onclick = e => e.preventDefault(); }
    const conEnter = () => { const v = pref('enter'); return v ? v === '1' : !/Android|iPhone|iPad/i.test(navigator.userAgent); };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && conEnter()) { e.preventDefault(); $('cin').requestSubmit(); } };
    $('cbq').oninput = () => { BUS = buscable($('cbq').value); $('cmsgs').dataset.h = ''; if (BUS && HAYMAS && NMSG < 2000) { NMSG = 2000; escuchar(cid); } dConv(cid); };
    $('cbx').onclick = () => { BUS = ''; $('cbq').value = ''; $('cbus').hidden = true; $('cmsgs').dataset.h = ''; dConv(cid); };
    // tocar la barra lleva al mensaje y pasa al siguiente fijado
    $('cfij').onclick = e => { const c = chatDe(cid), FJ = fijadosDe(c), fj = FJ[FIJI]; if (!fj) return;
      if (e.target.closest('#cfx')) { api.fijarMsgs(cid, FJ.filter(x => x.id !== fj.id)).then(() => toast('Mensaje desfijado.')).catch(err => toast(err.message)); return; }
      irA(fj.id); if (FJ.length > 1) { FIJI = (FIJI + 1) % FJ.length; const t = $('cfij').querySelector('.cft'); if (t) t.classList.add('cambia'); setTimeout(() => dConv(cid), 160); } };
    // El teclado se queda abierto al mandar (como WhatsApp): tocar "Enviar" no le quita el foco al cuadro de texto.
    const quedaFoco = e => { if (document.activeElement === ta) e.preventDefault(); };
    $('cenv').addEventListener('pointerdown', quedaFoco); $('cenv').addEventListener('mousedown', quedaFoco); $('cenv').addEventListener('touchstart', quedaFoco, { passive: false });
    // mantener presionado "Enviar" = programar el mensaje
    let lpEnv = 0, lpEnvHecho = false;
    $('cenv').addEventListener('touchstart', () => { lpEnvHecho = false; clearTimeout(lpEnv); lpEnv = setTimeout(() => { lpEnvHecho = true; try { navigator.vibrate && navigator.vibrate(25); } catch (z) {} menuPop($('cenv'), [{ i: 'reloj', t: 'Programar mensaje', f: () => programarDlg(cid) }]); }, 500); }, { passive: true });
    $('cenv').addEventListener('contextmenu', e => { e.preventDefault(); if (!lpEnvHecho) menuPop($('cenv'), [{ i: 'reloj', t: 'Programar mensaje', f: () => programarDlg(cid) }]); });
    $('cenv').addEventListener('touchend', e => { clearTimeout(lpEnv); if (lpEnvHecho) { e.preventDefault(); return; } if (document.activeElement === ta) { e.preventDefault(); $('cin').requestSubmit(); } }, { passive: false });
    $('cin').onsubmit = async e => {
      e.preventDefault(); const t = ta.value.trim(); if (!t) { ta.focus(); return; }
      const teniaFoco = document.activeElement === ta || document.activeElement === $('cenv');
      const resp = RESP; ta.value = ''; ta.style.height = 'auto'; RESP = null; $('crep').hidden = true;
      if (teniaFoco) ta.focus({ preventScroll: true });
      $('cemo').hidden = true; $('cmenl').hidden = true; micVis();
      const c0 = chatDe(cid), menc = c0 && c0.tipo === 'grupo' ? (c0.miembros || []).filter(u => u !== yo().uid && t.includes('@' + persona(u).nombre.split(' ')[0])) : [];
      const id = nuevoId(), me0 = yo();
      OPT.set(id, { id, de: me0.uid, deNombre: me0.nombre, texto: t, t: Date.now(), pend: true, ...(resp ? { resp } : {}) });
      if (RAW) { MSG = mezcla(); const bx = $('cmsgs'); if (bx) bx.scrollTop = fondo(bx); dConv(cid); }
      try { await api.enviarMsg(cid, { id, texto: t, ...(resp ? { resp } : {}), ...(menc.length ? { menc } : {}) }); }
      catch (err) { OPT.delete(id); if (RAW) { MSG = mezcla(); dConv(cid); } toast(err.message); ta.value = t; micVis(); }
    };
    ['cff', 'cfv', 'cfg', 'cfa'].forEach(k => { $(k).onchange = () => { const f = $(k).files[0]; $(k).value = ''; if (f) previaArchivo(cid, f); }; });
    $('cfo').onclick = () => $('cff').click();

    $('cad').onclick = () => adjuntar(cid);
    $('chmenu').onclick = () => menuChat(cid);
    $('cll1').onclick = () => llamar(cid, 'voz'); $('cll2').onclick = () => llamar(cid, 'video');
    $('chh').onclick = () => abrirInfo(cid); $('chh').setAttribute('role', 'button'); $('chh').tabIndex = 0;
    $('chh').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirInfo(cid); } };
    const box = $('cmsgs');
    // fotos que ya se borraron (pasan 30 días): se cambia por un aviso
    box.addEventListener('error', e => { const im = e.target; if (!/^(IMG|VIDEO)$/.test(im.tagName)) return; const b = im.closest('.cfoto,.cvid'); if (b) b.outerHTML = '<div class="fvenc">' + fig('foto') + ' Foto vencida (se borran a los 30 días)</div>'; }, true);
    // Al abrir, el chat se queda hasta abajo (lo más nuevo) aunque las fotos, videos o el teclado cambien el alto después.
    let pegado = true; const alFondo = () => { if (pegado) box.scrollTop = fondo(box); };
    box.addEventListener('scroll', () => { pegado = fondo(box) - box.scrollTop < 80; if (NUEVOS && pegado) { NUEVOS = 0; $('cnuevos').hidden = true; } }, { passive: true });
    ['load', 'loadedmetadata'].forEach(k => box.addEventListener(k, alFondo, true));
    if (window.ResizeObserver) { const ro = new ResizeObserver(alFondo); ro.observe(box); vConv.ro && vConv.ro.disconnect(); vConv.ro = ro; }
    vConv.alFondo = () => { pegado = true; alFondo(); };
    $('cnuevos').onclick = () => { box.scrollTo({ top: fondo(box), behavior: 'smooth' }); NUEVOS = 0; $('cnuevos').hidden = true; };
    box.onclick = e => {
      if (e.target.closest('[data-mas]')) { NMSG += 120; box.dataset.arriba = '1'; e.target.closest('[data-mas]').textContent = 'Cargando…'; escuchar(cid); return; }
      const bmS = e.target.closest('.bm'); if (SEL && bmS && bmS.dataset.mid) { e.preventDefault(); togSel(cid, bmS.dataset.mid); return; }
      const rx = e.target.closest('[data-rx]'); if (rx) { const bm2 = rx.closest('.bm'), m2 = (MSG || []).find(y => y.id === bm2.dataset.mid); if (m2) api.reaccionar(cid, m2.id, (m2.reac || {})[yo().uid] === rx.dataset.rx ? null : rx.dataset.rx).catch(err => toast(err.message)); return; }
      const un = e.target.closest('[data-unir]'); if (un) { LG.unirme(un.dataset.unir, chatDe(cid)); return; }
      const sk = e.target.closest('.cstk'); if (sk && !SEL) { hojaSticker(cid, sk.getAttribute('src')); return; }
      const tx = e.target.closest('[data-tx]'); if (tx && !SEL) { pedirTexto(tx.dataset.tx, cid, tx); return; }
      const au = e.target.closest('.caud2'); if (au && !SEL) { notaVoz(au, e.target.closest('.cau-v')); return; }
      const uv = e.target.closest('[data-uv]'); if (uv) { verUnaVez(cid, uv.dataset.uv); return; }
      const pg = e.target.closest('[data-prog]'); if (pg) { menuProgramado(cid, pg.dataset.prog, pg.querySelector('.bb')); return; }
      const ev = e.target.closest('[data-ev]'); if (ev) { const bm3 = ev.closest('.bm'), m3 = (MSG || []).find(y => y.id === bm3.dataset.mid); if (m3) { const v = ev.dataset.ev; api.asistir(cid, m3.id, (m3.asisten || {})[yo().uid] === v ? null : v).catch(err => toast(err.message)); try { navigator.vibrate && navigator.vibrate(12); } catch (z) {} } return; }
      const vo = e.target.closest('[data-vo]'); if (vo) { votarEn(cid, vo.closest('.bm').dataset.mid, +vo.dataset.vo); return; }
      const rl = e.target.closest('[data-rell]') || (e.target.closest('.cllm') && e.target.closest('.cllm').querySelector('[data-rell]')); if (rl) { llamar(cid, rl.dataset.rell); return; }
      const dm = e.target.closest('[data-dm]'); if (dm) { api.abrirDM(dm.dataset.dm).then(id => { location.hash = 'chat=' + id; }).catch(err => toast(err.message)); return; }
      const fw = e.target.closest('[data-fw]'); if (fw) { const mf = (MSG || []).find(y => y.id === fw.dataset.fw); if (mf) reenviar([mf]); return; }
      const im = e.target.closest('[data-foto]'); if (im) { const b0 = im.closest('.bm'); verFoto(im.dataset.foto, b0 && b0.dataset.mid); return; }
      const q = e.target.closest('[data-ir]'); if (q) { irA(q.dataset.ir); return; }
      const pu = e.target.closest('[data-pu]'); if (pu) { const pp = persona(pu.dataset.pu); menuPop(pu, [{ i: 'msg', t: 'Mandar mensaje a ' + pp.nombre.split(' ')[0], f: async () => { location.hash = 'chat=' + await api.abrirDM(pp.uid); } }, pp.foto && { i: 'media', t: 'Ver foto', f: () => verImagen(pp.foto) }].filter(Boolean)); return; }
      if (e.target.closest('a,video,audio,button')) return;
      const bm = e.target.closest('.bm'); if (bm) accionesMsg(cid, bm.dataset.mid, bm.querySelector('.bb') || bm);
    };
    // deslizar un mensaje hacia la derecha = responder (como WhatsApp)
    let tx = 0, ty = 0, el = null, dx = 0;
    let lpm = 0;
    let aprT = 0; const sinApr = () => { clearTimeout(aprT); box.querySelectorAll('.bm.apr').forEach(b => b.classList.remove('apr')); };
    box.addEventListener('touchstart', e => { el = e.target.closest('.bm'); tx = e.touches[0].clientX; ty = e.touches[0].clientY; dx = 0;
      sinApr(); if (el && el.dataset.mid && !SEL) { const b1 = el; aprT = setTimeout(() => b1.classList.add('apr'), 140); }
      clearTimeout(lpm); const b0 = el; if (b0 && b0.dataset.mid && !SEL) lpm = setTimeout(() => { if (dx < 8) { try { navigator.vibrate && navigator.vibrate(25); } catch (z) {} sinApr(); SEL = new Set(); togSel(cid, b0.dataset.mid); barraReac(cid, b0.dataset.mid); box.dataset.lp = '1'; arrSel = { cid, ancla: b0.dataset.mid, y: ty, movido: false }; } }, 480); }, { passive: true });
    // Después de mantener presionado, arrastrar el dedo selecciona varios (como Telegram); cerca de la orilla se desplaza solo
    let arrSel = null, autoT = 0, autoV = 0, ultY = 0;
    const filas = () => [...box.querySelectorAll('.bm[data-mid]')];
    const marcarHasta = y => {
      if (!arrSel || !SEL) return;
      const r0 = box.getBoundingClientRect(), x = r0.left + r0.width / 2;
      const yy = Math.max(r0.top + 2, Math.min(r0.bottom - 2, y));
      let f = document.elementFromPoint(x, yy); f = f && f.closest('.bm[data-mid]');
      if (!f) { const fs = filas(); f = fs.find(b => { const r = b.getBoundingClientRect(); return yy >= r.top && yy <= r.bottom; }); }
      if (!f) return;
      const fs = filas(), a = fs.findIndex(b => b.dataset.mid === arrSel.ancla), b = fs.indexOf(f); if (a < 0 || b < 0) return;
      const [i, j] = a < b ? [a, b] : [b, a], nuevo = new Set(fs.slice(i, j + 1).map(e => e.dataset.mid));
      if (nuevo.size === SEL.size && [...nuevo].every(m => SEL.has(m))) return;
      SEL = nuevo;
      fs.forEach(e => { const on = SEL.has(e.dataset.mid); e.classList.toggle('sel', on); const c = e.querySelector('.csel'); if (c) c.classList.toggle('on', on); });
      try { navigator.vibrate && navigator.vibrate(8); } catch (z) {}
      if (SEL.size !== 1) quitarBarra();
      pintaSel(arrSel.cid);
    };
    const autoDesp = () => { cancelAnimationFrame(autoT); if (!arrSel || !autoV) return; box.scrollTop += autoV; marcarHasta(ultY); autoT = requestAnimationFrame(autoDesp); };
    box.addEventListener('touchmove', e => {
      if (!arrSel) return;
      const y = e.touches[0].clientY; ultY = y;
      if (!arrSel.movido && Math.abs(y - arrSel.y) < 10) return;
      arrSel.movido = true; e.preventDefault();
      const r0 = box.getBoundingClientRect(), zona = 70;
      const v = y < r0.top + zona ? -Math.ceil((r0.top + zona - y) / 6) : y > r0.bottom - zona ? Math.ceil((y - (r0.bottom - zona)) / 6) : 0;
      if (v && !autoV) { autoV = v; autoDesp(); } else autoV = v;
      marcarHasta(y);
    }, { passive: false });
    const finArr = () => { setTimeout(() => { box.dataset.lp = ''; }, 450); if (arrSel && arrSel.movido) { arrSel = null; $('cmsgs').dataset.h = ''; dConv(cid); } arrSel = null; autoV = 0; cancelAnimationFrame(autoT); };
    box.addEventListener('touchend', finArr); box.addEventListener('touchcancel', finArr);
    box.addEventListener('touchmove', () => { clearTimeout(lpm); sinApr(); }, { passive: true });
    box.addEventListener('click', e => { if (box.dataset.lp === '1') { box.dataset.lp = ''; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    box.addEventListener('touchmove', e => { if (!el || arrSel) return; const x = e.touches[0].clientX - tx, y = e.touches[0].clientY - ty; if (Math.abs(y) > 30 && dx < 10) { el = null; return; } dx = Math.max(0, Math.min(80, x)); el.style.transform = `translateX(${dx}px)`; el.classList.toggle('arr', dx > 55); }, { passive: true });
    box.addEventListener('touchend', () => { clearTimeout(lpm); sinApr(); if (!el) return; const m = el; if (dx > 0) { m.classList.add('suelta'); setTimeout(() => m.classList.remove('suelta'), 340); } m.style.transform = ''; m.classList.remove('arr'); if (dx > 55) { const x = (MSG || []).find(y => y.id === m.dataset.mid); if (x) responder(x); } el = null; });
    clearInterval(vConv.t); vConv.t = setInterval(() => { if (cidAbierto !== cid) clearInterval(vConv.t); else if (!document.hidden) dConv(cid); }, 30000);
    dConv(cid);
  }
  let NMSG = 60, HAYMAS = false, NUEVOS = 0, ULTID = '';
  // Mensajes que acabo de mandar: se ven al instante, sin esperar a que el teléfono o el servidor los confirmen
  // (llevan el mismo id que tendrán guardados, así que al llegar no parpadean).
  const OPT = new Map(); let RAW = null;
  const nuevoId = () => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', r = crypto.getRandomValues(new Uint8Array(20)); return [...r].map(x => A[x % 62]).join(''); };
  const mezcla = () => { const v = RAW || []; if (!OPT.size) return RAW; const ids = new Set(v.map(m => m.id)); for (const k of [...OPT.keys()]) if (ids.has(k)) OPT.delete(k); return v.concat([...OPT.values()]); };
  function escuchar(cid) {
    if (paraMsgs) paraMsgs();
    paraMsgs = api.watchMsgs(cid, (v, mas) => { RAW = v; limpiaVencidos(cid, v); MSG = mezcla(); HAYMAS = !!mas; dConv(cid); }, err => { const m = $('cmsgs'); if (m) m.innerHTML = `<div class="aviso err">${esc(err)}</div>`; }, NMSG);
  }
  // Pone los mensajes sin rehacer los que no cambiaron (así un video que se está viendo no se reinicia).
  // animar: los mensajes que aparecen después de abrir el chat entran con movimiento.
  function acomodar(box, items, animar) {
    [...box.children].forEach(e => { if (!e.dataset.k) e.remove(); });
    const old = new Map([...box.children].map(e => [e.dataset.k, e]));
    let prev = null;
    for (const [k, h] of items) {
      let el = old.get(k);
      if (el && el.dataset.h === h) old.delete(k);
      else {
        const t = document.createElement('template'); t.innerHTML = h; const n = t.content.firstElementChild; n.dataset.k = k; n.dataset.h = h;
        if (el && el.tagName === n.tagName && !el.querySelector('video')) {
          // el mismo mensaje cambió (palomitas, reacción, edición): se cambia por dentro para no cortar su animación
          const rx0 = new Set([...el.querySelectorAll('.creac [data-rx]')].map(b => b.dataset.rx)), ent = el.classList.contains('ent') && performance.now() - (+el.dataset.t0 || 0) < 90;
          el.className = n.className; if (ent) el.classList.add('ent'); el.innerHTML = n.innerHTML; el.dataset.h = h;   // la palomita o el reloj cambian sin repetir la animación
          el.querySelectorAll('.creac [data-rx]').forEach(b => { if (!rx0.has(b.dataset.rx)) b.classList.add('pop'); });
          old.delete(k);
        } else {
          if (el) { el.replaceWith(n); old.delete(k); }
          else if (animar && /^(m|p|d|esc):/.test(k)) { n.classList.add('ent'); n.dataset.t0 = performance.now(); setTimeout(() => n.classList.remove('ent'), 600); }
          el = n;
        }
      }
      const want = prev ? prev.nextElementSibling : box.firstElementChild;
      if (want !== el) box.insertBefore(el, want);
      prev = el;
    }
    old.forEach(e => e.remove());
  }
  // Al llegar o mandar un mensaje, la conversación sube suave (no de golpe) y el mensaje propio sale desde la caja de
  // texto hasta su lugar, como en Telegram. Solo se mueven los que se ven en pantalla.
  // Hasta dónde llega de verdad el chat (sin contar los mensajes que van a medio movimiento: si se usara el alto
  // con todo y animaciones, al mandar varios seguidos la vista se pasaba y luego brincaba).
  function fondo(b) { const l = b.lastElementChild; if (!l) return 0; return Math.max(0, l.offsetTop + l.offsetHeight + (parseFloat(getComputedStyle(b).paddingBottom) || 0) - b.clientHeight); }
  function subir(box, H, antes) {
    if (!(H > 0) || H > box.clientHeight || matchMedia('(prefers-reduced-motion: reduce)').matches || !box.animate) return;
    const bt = box.getBoundingClientRect(), cin = $('cin'), ci = cin ? cin.getBoundingClientRect() : null, ease = 'cubic-bezier(.22,1,.36,1)';
    for (const el of [...box.children].reverse()) {
      const r = el.getBoundingClientRect(); if (r.bottom < bt.top - H) break;
      if (antes.has(el.dataset.k)) { el.animate([{ transform: `translate3d(0,${H}px,0)` }, { transform: 'none' }], { duration: 340, easing: ease }); continue; }
      const bb = el.querySelector('.bb'); if (!bb) continue;
      if (el.classList.contains('yo') && ci) {
        // el mensaje mío vuela desde la caja de texto
        el.classList.remove('ent'); const d = Math.max(H, ci.top + ci.height / 2 - (r.top + r.height / 2));
        el.animate([{ transform: `translate3d(0,${d}px,0)`, opacity: .4 }, { opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: ease });
        bb.animate([{ transform: 'scale(.92)' }, { transform: 'none' }], { duration: 380, easing: ease });
      } else el.animate([{ transform: `translate3d(0,${H}px,0)` }, { transform: 'none' }], { duration: 340, easing: ease });
    }
  }
  // Mensajes temporales vencidos: cada quien borra los suyos de la nube (la app ya no los muestra)
  const BORRANDO = new Set();
  function limpiaVencidos(cid, v) {
    if (!api.borrarMsg) return;
    for (const m of v || []) if (m.de === yo().uid && vencido(m) && !BORRANDO.has(m.id)) { BORRANDO.add(m.id); api.borrarMsg(cid, m.id).catch(() => {}); }
  }
  // ---- Vista previa de enlaces: la pide el servicio de avisos y se guarda en este teléfono ----
  const PVK = 'tc:pv', PVQ = new Map(), PVX = new Set();
  const pvG = () => { try { return JSON.parse(localStorage.getItem(PVK) || '{}'); } catch (e) { return {}; } };
  function previaHTML(texto, cid) {
    if (!api.previa) return '';
    const u = (String(texto).match(/https?:\/\/[^\s<>"']+/) || [])[0]; if (!u) return '';
    const url = u.replace(/[.,;:!?)\]]+$/, ''), pv = pvG()[url];
    if (pv === undefined && !PVX.has(url)) { pedirPrevia(url, cid); return `<div class="cprev esq" aria-hidden="true"><i></i><span><b></b><small></small></span></div>`; }
    let dom = ''; try { dom = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}
    if (!pv || !pv.t) { const SIT = { 'instagram.com': 'Instagram', 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'facebook.com': 'Facebook', 'fb.watch': 'Facebook', 'tiktok.com': 'TikTok', 'x.com': 'X', 'twitter.com': 'X', 'google.com': 'Google', 'maps.app.goo.gl': 'Google Maps', 'wa.me': 'WhatsApp' }; const nm = SIT[dom] || SIT[dom.split('.').slice(-2).join('.')] || dom;
      return `<a class="cprev sin" href="${esc(url)}" target="_blank" rel="noopener"><span class="cpi" aria-hidden="true">${esc((nm[0] || '·').toUpperCase())}</span><span><b>${esc(nm)}</b><small>${esc(dom)} · Abrir enlace</small></span></a>`; }
    return `<a class="cprev" href="${esc(url)}" target="_blank" rel="noopener">${pv.img ? `<img src="${esc(pv.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span><small>${esc(pv.site || dom)}</small><b>${esc(pv.t)}</b>${pv.d ? `<em>${esc(pv.d)}</em>` : ''}</span></a>`;
  }
  function pedirPrevia(url, cid) {
    if (PVQ.has(url)) return;
    PVQ.set(url, api.previa(url).then(r => {
      if (r && (r.t || r.vacio)) { const M = pvG(); M[url] = r.t ? { t: String(r.t).slice(0, 140), d: String(r.d || '').slice(0, 220), img: r.img || '', site: r.site || '' } : null;
        const K = Object.keys(M); if (K.length > 200) K.slice(0, K.length - 200).forEach(k => delete M[k]); try { localStorage.setItem(PVK, JSON.stringify(M)); } catch (e) {} }
      else PVX.add(url);
    }).catch(() => PVX.add(url)).finally(() => { PVQ.delete(url); if (cidAbierto === cid && $('cmsgs')) { $('cmsgs').dataset.h = ''; dConv(cid); } }));
  }
  // ---- Texto de las notas de voz (lo escribe la IA del servicio de avisos) ----
  const TXK = 'tc:tx', TXQ = new Set();
  const txG = () => { try { return JSON.parse(localStorage.getItem(TXK) || '{}'); } catch (e) { return {}; } };
  function textoAudio(id, cid) {
    if (!api.transcribir) return '';
    const t = txG()[id];
    if (t) return `<div class="cau-tx">${esc(t)}</div>`;
    return `<button type="button" class="cau-x" data-tx="${esc(id)}"${TXQ.has(id) ? ' disabled' : ''}>${TXQ.has(id) ? 'Escribiendo el texto…' : 'Ver texto'}</button>`;
  }
  async function pedirTexto(id, cid, b) {
    if (TXQ.has(id)) return; TXQ.add(id); b.disabled = true; b.textContent = 'Escribiendo el texto…';
    try {
      const r = await api.transcribir(id, cid); const t = r && String(r.texto || '').trim();
      if (!t) throw new Error(r && r.error ? r.error : 'No se entendió el audio.');
      const M = txG(); M[id] = t; const K = Object.keys(M); if (K.length > 300) K.slice(0, K.length - 300).forEach(k => delete M[k]); try { localStorage.setItem(TXK, JSON.stringify(M)); } catch (e) {}
    } catch (e) { toast(/no existe|404|Failed/.test(e.message) ? 'El texto de las notas de voz todavía no está activado.' : e.message); }
    TXQ.delete(id); if (cidAbierto === cid && $('cmsgs')) { $('cmsgs').dataset.h = ''; dConv(cid); }
  }
  const vencido = m => m.exp && (ms(m.exp) || +m.exp) < Date.now();
  const visibles = c => { const oc = new Set(mio(c, 'oc') || []), hasta = ms(mio(c, 'borrado')); return (MSG || []).filter(m => !oc.has(m.id) && !(hasta && ms(m.t) && ms(m.t) <= hasta) && !vencido(m)); };
  const fijadosDe = c => c ? (c.fijados && c.fijados.length ? c.fijados : c.fijado ? [c.fijado] : []) : [];
  let FIJI = 0;
  const TEMPS = [[0, 'Desactivados'], [86400, '24 horas'], [604800, '7 días'], [7776000, '90 días']];
  const tempTxt = s => (TEMPS.find(x => x[0] === +s) || [0, s ? Math.round(s / 86400) + ' días' : 'Desactivados'])[1];
  const marca = (txt, q) => { const h = textoHTML(txt); if (!q) return h; const i = txt.split('').map(c => buscable(c) || c).join('').indexOf(q); if (i < 0) return h; return textoHTML(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + textoHTML(txt.slice(i + q.length)); };
  function dConv(cid) {
    if (cid !== cidAbierto || !$('cmsgs')) return;
    const c = chatDe(cid), me = yo(); let escr = [];
    if (CH && !c) { $('cmsgs').innerHTML = '<div class="vacio"><b>Esta conversación ya no existe.</b><a href="#chat">Regresar al chat</a></div>'; return; }
    if (c) {
      const esc8 = Object.entries(c.esc || {}).filter(([u, t]) => u !== me.uid && Date.now() - t < 7000 && (c.miembros || []).includes(u)).map(([u]) => u);
      escr = esc8; if (esc8.length) { clearTimeout(dConv.te); dConv.te = setTimeout(() => { $('cmsgs') && ($('cmsgs').dataset.h = ''); dConv(cid); }, 7200); }
      const sub = esc8.length ? (c.tipo === 'grupo' ? esc8.map(u => persona(u).nombre.split(' ')[0]).join(', ') + ' escribiendo…' : 'escribiendo…')
        : c.tipo === 'grupo' ? (c.miembros || []).map(u => u === me.uid ? 'Tú' : persona(u).nombre.split(' ')[0]).join(', ') : (enLinea(otroDe(c)) || otroDe(c).puesto || (otroDe(c).jefe ? 'Encargado' : ''));
      const on = esc8.length || (c.tipo !== 'grupo' && enLinea(otroDe(c)) === 'en línea');
      const h = `${avChat(c, 38)}<div><b>${esc(nombreChat(c))}</b><small class="${on ? 'onl' : ''}">${esc(sub)}${esc8.length ? '<span class="tdots sm" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}${silenciado(c) ? ' · ' + fig('silencio') : ''}</small></div>`;
      if ($('chh').dataset.h !== h) { $('chh').innerHTML = h; $('chh').dataset.h = h; }
      document.querySelectorAll('.cll').forEach(b => { b.hidden = c.tipo === 'grupo' && (c.miembros || []).length > 8; });
      const cv = document.querySelector('.conv'); if (cv) cv.classList.toggle('sololee', c.tipo === 'grupo' && !!c.soloAdmins && !esAdminG(c));
      const FJ = fijadosDe(c); if (FIJI >= FJ.length) FIJI = 0; const fj = FJ[FIJI];
      const fh = fj ? `<span class="cfbar" aria-hidden="true">${FJ.map((_, i) => `<i class="${i === FIJI ? 'on' : ''}"></i>`).join('')}</span><span class="cfi">${fig('pin')}</span><div class="cft" data-fi="${FIJI}"><b>${FJ.length > 1 ? `Fijado ${FIJI + 1} de ${FJ.length}` : esc(fj.deNombre || 'Mensaje fijado')}</b><span>${esc(fj.texto || '')}</span></div><button type="button" class="lk mo" id="cfx" aria-label="Quitar este mensaje fijado">✕</button>` : '';
      const cf = $('cfij'); if (cf.dataset.h !== fh) { cf.innerHTML = fh; cf.dataset.h = fh; cf.hidden = !fj; }
    }
    if (INFO === cid) pintaInfo(cid);
    if (!MSG) return;
    const box = $('cmsgs'), abajo = fondo(box) - box.scrollTop < 120;
    const MK = marcas(c);
    const favs = new Set(mio(c, 'fav') || []);
    let L = visibles(c); const total = L.length;
    if (BUS) L = L.filter(m => buscable(m.texto || (m.archivo && m.archivo.nombre)).includes(BUS));
    if ($('cbn')) $('cbn').textContent = BUS ? `${L.length} de ${total}` : '';
    let dia = '', html = '', ant = '';
    const items = [];
    if (HAYMAS && !BUS) items.push(['mas', `<div class="cmas"><button type="button" class="btn sm" data-mas="1">Cargar mensajes anteriores</button></div>`]);
    for (let ix = 0; ix < L.length; ix++) {
      const m = L[ix], t = ms(m.t) || Date.now(), dd = diaLargo(t), sig = L[ix + 1];
      const hm = new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }), prevM = L[ix - 1];
      if (dd !== dia) { dia = dd; ant = ''; items.push(['d:' + dd, `<div class="cdia"><span>${esc(dd)} · ${esc(hm)}</span></div>`]); }
      else if (prevM && t - (ms(prevM.t) || t) > 45 * 60000) { ant = ''; items.push(['h:' + m.id, `<div class="cdia chora"><span>${esc(hm)}</span></div>`]); }
      const propio = m.de === me.uid, grupo = c && c.tipo === 'grupo', nom = !propio && grupo && ant !== m.de;
      // mensajes seguidos de la misma persona van juntos; solo el último lleva "colita"
      const sigue = ant === m.de, ultimo = !sig || sig.de !== m.de || diaLargo(ms(sig.t) || Date.now()) !== dd;
      ant = m.de;
      let cuerpo = '';
      if (m.borrado) cuerpo = `<div class="ctxt cdel">${fig('prohibido')} ${propio ? 'Eliminaste este mensaje' : 'Se eliminó este mensaje'}<span class="bsp" style="width:@ESP@px"></span></div>`;
      else {
        if (m.fwd) cuerpo += '<div class="cfwd">↪ Reenviado</div>';
        if (m.resp) cuerpo += `<div class="cq" data-ir=""${esc(m.resp.id)}"><b>${esc((() => { const au = m.resp.de === me.uid ? null : String(m.resp.deNombre || persona(m.resp.de).nombre).split(' ')[0]; return propio ? (au ? 'Respondiste a ' + au : 'Te respondiste') : (au ? 'Respondió a ' + au : 'Te respondió'); })())}</b><span>${esc(m.resp.texto || '')}</span></div>`;
        if (m.sticker) cuerpo += `<img class="cstk" src="${esc(m.sticker.src)}" alt="Sticker" draggable="false">`;
        if (m.unaVez) { const visto = propio ? Object.keys(m.vistos || {}).some(u => u !== me.uid) : !!(m.vistos || {})[me.uid];
          cuerpo += `<button type="button" class="c1v${visto ? ' visto' : ''}" ${!propio && !visto ? `data-uv="${esc(m.id)}"` : 'disabled'}><span class="c1i" aria-hidden="true">1</span><span><b>${m.video ? 'Video' : 'Foto'}</b><small>${visto ? 'Abierta' : propio ? 'Una sola vista' : 'Toca para ver una vez'}</small></span></button>`; }
        else if (m.foto) cuerpo += `<button type="button" class="cfoto" data-foto="${esc(m.foto.id)}"><img src="${esc(api.urlFoto(m.foto.id, cid))}" alt="Foto" loading="lazy"${m.foto.w ? ` width="${m.foto.w}" height="${m.foto.h}"` : ''}></button>`;
        if (m.video && !m.unaVez) cuerpo += `<div class="cvid"><video src="${esc(api.urlFoto(m.video.id, cid))}" controls playsinline preload="metadata"></video></div>`;
        if (m.archivo) cuerpo += `<a class="carch" href="${esc(api.urlFoto(m.archivo.id, cid))}" target="_blank" rel="noopener" download="${esc(m.archivo.nombre)}">${ICO.doc}<span><b>${esc(m.archivo.nombre)}</b><small>${mb(m.archivo.bytes || 0)} · Abrir</small></span></a>`;
        if (m.audio) { const od = m.audio.onda || Array.from({ length: 40 }, (_, i) => (Math.abs(Math.sin((i + 1) * 1.7 + m.id.length)) * 7 + 2) | 0).join('');
          cuerpo += `<div class="caud2" data-au="${esc(api.urlFoto(m.audio.id, cid))}"><button type="button" class="cau-p" aria-label="Reproducir nota de voz"><i></i></button><span class="cau-o" aria-hidden="true">${[...od].map(v => `<i style="--h:${2 + (+v)}"></i>`).join('')}</span><small class="cau-t">${durTxt(m.audio.dur || 0)}</small><button type="button" class="cau-v" aria-label="Velocidad">1×</button></div>` + textoAudio(m.audio.id, cid); }
        if (m.ubic) cuerpo += `<a class="cubi" href="https://www.google.com/maps?q=${+m.ubic.lat},${+m.ubic.lng}" target="_blank" rel="noopener"><span class="cubm">${fig('ubicacion')}</span><span><b>Ubicación</b><small>${(+m.ubic.lat).toFixed(5)}, ${(+m.ubic.lng).toFixed(5)}${m.ubic.acc ? ' · ±' + Math.round(m.ubic.acc) + ' m' : ''}</small><small class="cubl">Abrir en el mapa</small></span></a>`;
        if (m.contacto) { const pc = persona(m.contacto.uid); cuerpo += `<div class="ccon">${avatar(pc.nombre !== '—' ? pc : { nombre: m.contacto.nombre }, 44)}<span><b>${esc(m.contacto.nombre)}</b><small>${esc(m.contacto.puesto || '')}</small></span>${m.contacto.uid !== me.uid ? `<button type="button" class="btn sm" data-dm="${esc(m.contacto.uid)}">Mensaje</button>` : ''}</div>`; }
        if (m.encuesta) cuerpo += encuestaHTML(m, me);
        if (m.evento) cuerpo += eventoHTML(m, me);
        if (m.llamada && m.llamada.estado === 'grupal') { const vid = m.llamada.tipo === 'video';
          cuerpo += `<div class="cllm"><span class="cllic">${vid ? LLX.ICLL.video : LLX.ICLL.tel}</span><span class="cllt"><b>${vid ? 'Videollamada grupal' : 'Llamada grupal'}</b><small>${propio ? 'Empezaste una llamada' : 'Toca para unirte'}</small></span><button type="button" class="btn sm pri" data-unir="${esc(m.llamada.id)}">Unirme</button></div>`; }
        else if (m.llamada) { const ll = m.llamada, vid = ll.tipo === 'video', ok = ll.estado === 'ok';
          // registro de llamada: flecha hacia afuera (la hice) o hacia adentro (la recibí); toda la burbuja vuelve a llamar
          const tit = vid ? 'Videollamada' : 'Llamada de voz', d = Math.round(ll.dur || 0);
          const sub = ok ? (d < 60 ? d + ' s' : Math.round(d / 60) + ' min') : propio ? (ll.estado === 'rechazada' ? 'Rechazada' : 'Sin respuesta') : 'Perdida';
          const fl = propio ? '<path d="M14.5 4.5h5v5M19.5 4.5 13.5 10.5"/>' : '<path d="M13.5 5.5v5h5M13.5 10.5l6-6"/>';
          cuerpo += `<button type="button" class="cllm2${ok ? '' : propio ? ' sin' : ' per'}" data-rell="${vid ? 'video' : 'voz'}" aria-label="Volver a llamar"><span class="cllc"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${vid ? '<rect x="2.5" y="8" width="11" height="10" rx="2"/><path d="m13.5 11.5 4-2.5v8l-4-2.5"/>' : '<path d="M5 6.5h3l1.5 3.8-1.9 1.2a9 9 0 0 0 5 5l1.2-1.9 3.7 1.5v3a1.3 1.3 0 0 1-1.4 1.3A14 14 0 0 1 3.7 7.9 1.3 1.3 0 0 1 5 6.5z"/>'}${fl}</svg></span><span class="cllt"><b>${tit}</b><small>${sub}</small></span></button>`; }
        if (m.lista) cuerpo += `<a class="clist" href="${cx.linkLista(m.lista.id)}">${ICO.lista}<span><b>${esc(m.lista.titulo)}</b><small>Abrir lista</small></span></a>`;
        if (m.texto) cuerpo += `<div class="ctxt">${marca(m.texto, BUS)}<span class="bsp" style="width:@ESP@px"></span></div>` + previaHTML(m.texto, cid);
      }
      const solo = !m.borrado && !m.texto && !m.unaVez && (m.foto || m.video), stk = !m.borrado && m.sticker;
      const R0 = Object.entries(m.reac || {}), RC = new Map(); R0.forEach(([u, e]) => RC.set(e, (RC.get(e) || 0) + 1));
      const reac = !m.borrado && R0.length ? `<div class="creac">${[...RC].map(([e, n]) => `<button type="button" class="${(m.reac || {})[me.uid] === e ? 'mia' : ''}" data-rx="${esc(e)}" aria-label="Reacción ${esc(e)}">${esc(e)}${n > 1 ? `<small>${n}</small>` : ''}</button>`).join('')}</div>` : '';
      const tick = propio && !m.borrado ? (m.pend || !m.t ? '<i class="tk" title="Enviando">' + fig('reloj') + '</i>' : palomita(ms(m.t), MK)) : '';
      const meta = `${m.exp ? '<i class="ctemp" title="Mensaje temporal">' + fig('temporal') + '</i> ' : ''}${m.prog && !m.borrado ? '<i class="ctemp" title="Mensaje programado">' + fig('reloj') + '</i> ' : ''}${favs.has(m.id) ? fig('estrella', 'fgs') + ' ' : ''}${m.editado && !m.borrado ? 'Editado · ' : ''}${new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}${tick}`;
      const esp = Math.round(meta.replace(/<[^>]+>/g, '').length * 6.4 + (tick ? 16 : 0) + 14);
      cuerpo = cuerpo.replace('@ESP@', esp);
      items.push(['m:' + m.id, `<div class="bm${propio ? ' yo' : ''}${!propio && grupo ? ' gav' : ''}${sigue ? ' sigue' : ''}${ultimo ? ' cola' : ''}${SEL && SEL.has(m.id) ? ' sel' : ''}" data-mid="${esc(m.id)}">${nom ? `<button type="button" class="bn2" data-pu="${esc(m.de)}">${esc(m.deNombre || persona(m.de).nombre)}</button>` : ''}${!propio && ultimo && grupo ? `<span class="bav">${avatar(persona(m.de), 28)}</span>` : ''}<div class="bb${solo ? ' med' : ''}${stk ? ' stk' : ''}">${cuerpo}<span class="bt2">${meta}</span>${!m.borrado && !m.unaVez && !stk && (m.foto || m.video || m.archivo || m.lista || /https?:\/\//.test(m.texto || '')) ? `<button type="button" class="cfw" data-fw="${esc(m.id)}" aria-label="Reenviar" title="Reenviar">${GI.fwd}</button>` : ''}</div>${reac}<i class="rsw" aria-hidden="true">↩</i></div>`]);
    }
    if (c && c.temp && !BUS) items.unshift(['temp:' + c.temp, `<div class="cdia ctmp"><span>${fig('temporal')} Mensajes temporales: se borran después de ${esc(tempTxt(c.temp))}</span></div>`]);
    PROG.filter(p => p.cid === cid).sort((a, b) => a.cuando - b.cuando).forEach(p => items.push(['prog:' + p.id + ':' + p.cuando, `<div class="bm yo cprog" data-prog="${esc(p.id)}"><div class="bb"><div class="ctxt">${textoHTML(p.texto)}</div><span class="bt2">${fig('reloj')} ${esc(cuandoTxt(p.cuando))}</span></div></div>`]));
    if (escr.length && !BUS) items.push(['esc:' + escr.join(','), `<div class="bm tecl" aria-label="Escribiendo"><div class="bb"><span class="tdots"><i></i><i></i><i></i></span></div></div>`]);
    PEND.forEach(x => items.push(['p:' + x.k, `<div class="bm yo"><div class="bb pend"><div class="ctxt">${fig('espera')} ${esc(x.tipo === 'audio' ? 'Nota de voz' : x.tipo === 'foto' ? 'Foto' : x.tipo === 'video' ? 'Video' : x.nombre || 'Archivo')}${x.texto ? ': ' + esc(x.texto) : ''}</div><small class="cpend">Sin señal: se manda sola al volver la señal</small></div></div>`]));
    html = items.map(x => x[1]).join('');
    $('cmsgs').classList.toggle('selm', !!SEL);
    if (box.dataset.h !== html) {
      const alto0 = box.scrollHeight, arriba0 = box.scrollTop, ult = L.length ? L[L.length - 1] : null;
      const listo0 = box.dataset.listo === '1', nuevos0 = new Set([...box.children].map(e => e.dataset.k));
      if (!items.length) box.innerHTML = `<div class="vacio chv"><b>${BUS ? 'Ningún mensaje coincide.' : 'Escribe el primer mensaje.'}</b></div>`;
      else acomodar(box, items, box.dataset.listo === '1');
      box.dataset.h = html; box.dataset.listo = '1';
      if (box.dataset.arriba === '1') { box.dataset.arriba = ''; box.scrollTop = arriba0 + (box.scrollHeight - alto0); }   // cargó anteriores: se queda donde estaba
      else if (abajo || !vistoHasta || (ult && ult.de === me.uid && ult.id !== ULTID)) { box.scrollTop = fondo(box); NUEVOS = 0; if (vConv.alFondo) vConv.alFondo(); if (listo0 && vistoHasta) subir(box, box.scrollTop - arriba0, nuevos0); }
      else if (ult && ult.id !== ULTID && ULTID) NUEVOS++;
      ULTID = ult ? ult.id : '';
    }
    const nb = $('cnuevos'); if (nb) { nb.hidden = !NUEVOS; nb.querySelector('b').textContent = NUEVOS; }
    if (c && noLeido(c) && !document.hidden) api.leerChat(cid);
    vistoHasta = MSG.length;
  }
  function accionesMsg(cid, mid, a) {
    const m = (MSG || []).find(x => x.id === mid), c = chatDe(cid); if (!m || !c) return;
    const propio = m.de === yo().uid, fav = (mio(c, 'fav') || []).includes(mid), FJ = fijadosDe(c), fijo = FJ.some(x => x.id === mid);
    const edita = propio && m.texto && !m.borrado && Date.now() - ms(m.t) < 15 * 60000;
    const mia = (m.reac || {})[yo().uid];
    const L = m.borrado ? [] : [
      { i: 'resp', t: 'Responder', f: () => responder(m) },
      !m.unaVez && { i: 'fwd', t: 'Reenviar', f: () => reenviar([m]) },
      { i: 'leido', t: 'Seleccionar', f: () => { SEL = new Set(); togSel(cid, mid); } },
      propio && { i: 'info', t: 'Info del mensaje', f: () => infoMsg(cid, m) },
      m.sticker && { i: 'star', t: 'Guardar sticker', f: () => { guardaStk(m.sticker.src); toast('Guardado en tus stickers.'); } },
      m.texto && { i: 'copiar', t: 'Copiar', f: async () => { try { await navigator.clipboard.writeText(m.texto); toast('Copiado.'); } catch (e) { toast('No se pudo copiar.'); } } },
      { i: 'star', t: fav ? 'Quitar de destacados' : 'Destacar', f: () => api.listaChat(cid, 'fav', mid, !fav).then(() => toast(fav ? 'Quitado de destacados.' : 'Mensaje destacado.')) },
      { i: 'pin', t: fijo ? 'Dejar de fijar' : 'Fijar en el chat', f: () => {
        if (fijo) return api.fijarMsgs(cid, FJ.filter(x => x.id !== mid)).then(() => toast('Mensaje desfijado.'));
        const nv = [...FJ, { id: mid, texto: previa(m).slice(0, 120), deNombre: m.deNombre || persona(m.de).nombre }];
        return api.fijarMsgs(cid, nv.slice(-3)).then(() => { FIJI = Math.min(nv.length, 3) - 1; toast(nv.length > 3 ? 'Fijado. Se quitó el fijado más viejo (máximo 3).' : 'Mensaje fijado.'); });
      } },
      edita && { i: 'lapiz', t: 'Editar', f: () => editar(cid, m) },
    ];
    L.push({ i: 'borrar', t: 'Borrar para mí', dan: true, f: () => api.listaChat(cid, 'oc', mid, true).then(() => toast('Mensaje borrado para ti.')) });
    if (propio && !m.borrado) L.push({ i: 'borrar', t: 'Borrar para todos', dan: true, f: () => api.borrarParaTodos(cid, mid, esUlt(mid)).then(() => toast('Mensaje borrado para todos.')) });
    menuPop(a, L.filter(Boolean), m.borrado ? null : { mia, f: e => api.reaccionar(cid, mid, mia === e ? null : e) });
  }
  // ---- Mensajes temporales ----
  const puedeTemp = c => c && (c.tipo !== 'grupo' || esAdminG(c));
  function elegirTemp(cid) {
    const c = chatDe(cid), d = $('dlg'), act = +(c && c.temp || 0);
    d.innerHTML = `<div class="dh"><h2>Mensajes temporales</h2><p class="sub">Los mensajes nuevos de este chat se borran solos para todos después del tiempo que elijas. Los que ya estaban no cambian.</p></div><div class="db">
      <div class="sons">${TEMPS.map(([v, t]) => `<button type="button" class="son" data-v="${v}" aria-pressed="${act === v}">${t}</button>`).join('')}</div>
      <div class="acc"><button class="btn" type="button" id="tpx">Cerrar</button></div></div>`;
    d.showModal(); $('tpx').onclick = () => d.close();
    d.querySelector('.sons').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; d.close();
      api.tempChat(cid, v).then(() => { api.enviarMsg(cid, { texto: v ? `Activé los mensajes temporales: se borran después de ${tempTxt(v)}.` : 'Desactivé los mensajes temporales.' }).catch(() => {}); toast(v ? 'Mensajes temporales activados.' : 'Mensajes temporales desactivados.'); }).catch(err => toast(err.message)); };
  }
  // ---- Foto o video de una sola vista ----
  function verUnaVez(cid, mid) {
    const m = (MSG || []).find(x => x.id === mid); if (!m || !(m.foto || m.video)) return;
    const v = document.createElement('div'); v.className = 'gal uv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Foto de una sola vista');
    const src = api.urlFoto((m.foto || m.video).id, cid);
    v.innerHTML = `<header class="gtop"><button type="button" class="gbt" data-g="x" aria-label="Cerrar">${SVGX}</button><div class="gti"><b>${esc(m.deNombre || persona(m.de).nombre)}</b><small>Una sola vista · al cerrarla ya no se puede abrir</small></div><span class="c1i grande" aria-hidden="true">1</span></header>
      <div class="gtr uvm">${m.foto ? `<img src="${esc(src)}" alt="" draggable="false">` : `<video src="${esc(src)}" autoplay playsinline controlslist="nodownload noplaybackrate" disablepictureinpicture></video>`}</div>`;
    v.oncontextmenu = e => e.preventDefault();
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add('on'));
    const cierra = () => { v.classList.remove('on'); setTimeout(() => v.remove(), 170); api.marcarVisto(cid, mid); document.removeEventListener('keydown', tecla); };
    const tecla = e => { if (e.key === 'Escape') cierra(); };
    document.addEventListener('keydown', tecla);
    v.querySelector('[data-g="x"]').onclick = cierra;
  }
  // ---- Mensajes programados ----
  const cuandoTxt = t => { const d = new Date(t), hoy = new Date(), man = new Date(Date.now() + 864e5), h = d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === hoy.toDateString() ? 'Hoy ' + h : d.toDateString() === man.toDateString() ? 'Mañana ' + h : d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + h; };
  const aLocal = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  function programarDlg(cid, p) {
    const ta = $('ctx'), d = $('dlg'), texto0 = p ? p.texto : (ta && ta.value.trim()) || '';
    const a9 = (dias, h = 9) => { const x = new Date(); x.setDate(x.getDate() + dias); x.setHours(h, 0, 0, 0); return +x; };
    const lunes = () => { const x = new Date(); const k = (8 - x.getDay()) % 7 || 7; x.setDate(x.getDate() + k); x.setHours(9, 0, 0, 0); return +x; };
    const rap = [['En 1 hora', Date.now() + 36e5], ['Hoy 6:00 p. m.', a9(0, 18)], ['Mañana 9:00', a9(1)], ['Lunes 9:00', lunes()]].filter(x => x[1] > Date.now() + 60000);
    d.innerHTML = `<div class="dh"><h2>${p ? 'Cambiar mensaje programado' : 'Programar mensaje'}</h2><p class="sub">Se manda solo a la hora que elijas${api.demo ? '' : ', aunque tengas la app cerrada'}.</p></div><form class="db" id="pgf">
      <textarea id="pgt" class="edt" rows="3" placeholder="Escribe el mensaje" required>${esc(texto0)}</textarea>
      <div class="chips pgr">${rap.map(([t, v]) => `<button type="button" class="chip" data-t="${v}">${t}</button>`).join('')}</div>
      <label class="pgl">Fecha y hora<input type="datetime-local" id="pgc" required value="${aLocal(p ? p.cuando : rap.length ? rap[0][1] : Date.now() + 36e5)}" min="${aLocal(Date.now())}"></label>
      <p class="err" id="pge"></p>
      <div class="acc"><button class="btn" type="button" id="pgx">Cancelar</button><button class="btn pri">${p ? 'Guardar' : 'Programar'}</button></div></form>`;
    d.showModal(); $('pgx').onclick = () => d.close();
    d.querySelector('.pgr').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; $('pgc').value = aLocal(+b.dataset.t); d.querySelectorAll('.pgr .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
    $('pgf').onsubmit = async e => {
      e.preventDefault(); const texto = $('pgt').value.trim(), cuando = +new Date($('pgc').value);
      if (!texto) { $('pge').textContent = 'Escribe el mensaje.'; return; }
      if (!cuando || cuando < Date.now() + 30000) { $('pge').textContent = 'Elige una hora que todavía no pase.'; return; }
      try {
        if (p) await api.cambiarProgramado(p.id, { texto, cuando }); else { await api.programar(cid, { texto, cuando, ...(RESP ? { resp: RESP } : {}) }); if (ta && ta.value.trim() === texto0) { ta.value = ''; ta.dispatchEvent(new Event('input')); } RESP = null; const cr = $('crep'); if (cr) cr.hidden = true; }
        d.close(); toast((p ? 'Cambiado: ' : 'Programado: ') + cuandoTxt(cuando));
      } catch (err) { $('pge').textContent = err.message; }
    };
  }
  function menuProgramado(cid, id, a) {
    const p = PROG.find(x => x.id === id); if (!p) return;
    menuPop(a, [
      { i: 'enviar', t: 'Mandar ahora', f: () => api.mandarProgramados([{ ...p, cuando: 0 }]) },
      { i: 'lapiz', t: 'Cambiar texto u hora', f: () => programarDlg(cid, p) },
      { i: 'borrar', t: 'Borrar', dan: true, f: () => api.borrarProgramado(id).then(() => toast('Mensaje programado borrado.')) },
    ]);
  }
  const esUlt = mid => { const L = MSG || []; return !!L.length && L[L.length - 1].id === mid; };
  function editar(cid, m) {
    const d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>Editar mensaje</h2><p class="sub">Puedes editarlo durante 15 minutos después de mandarlo.</p></div><form class="db" id="edf">
      <textarea id="edt" class="edt" rows="4">${esc(m.texto)}</textarea><p class="err" id="ede"></p>
      <div class="acc"><button class="btn" type="button" id="edx">Cancelar</button><button class="btn pri" id="edok">Guardar</button></div></form>`;
    d.showModal(); $('edx').onclick = () => d.close(); setTimeout(() => $('edt').focus(), 50);
    $('edf').onsubmit = async e => { e.preventDefault(); const t = $('edt').value.trim(); if (!t) { $('ede').textContent = 'El mensaje no puede quedar vacío.'; return; }
      try { await api.editarMsg(cid, m.id, t); d.close(); } catch (err) { $('ede').textContent = err.message; } };
  }
  function alSalirConv() { pararGrabacion(true); SEL = null; quitarBarra(); cerrarInfo(true); cerrarPop(); if (paraMsgs) { paraMsgs(); paraMsgs = null; } cidAbierto = ''; RESP = null; document.body.classList.remove('enconv'); teclado(false); }
  // En Android, el teclado se dibuja ENCIMA del chat y el chat se recorta al mismo tiempo (env(keyboard-inset-height)).
  // Antes la app se encogía primero y por un instante se veía blanco el hueco donde luego aparecía el teclado.
  function teclado(encima) {
    if (window.tcNativa) return;
    try { if ('virtualKeyboard' in navigator) { navigator.virtualKeyboard.overlaysContent = !!encima; document.documentElement.classList.toggle('tecl-encima', !!encima); } } catch (e) {}
  }
  // Info del chat (como WhatsApp): se abre tocando el nombre arriba. Foto grande, multimedia y ajustes en renglones.
  const II = {
    tel: '<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
    vid: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3z"/>',
    salir: '<path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15"/><path d="M10 16.5 14.5 12 10 7.5M14.5 12H4"/>',
    fwd: '<path d="M14 5l6 6-6 6"/><path d="M20 11H9a5 5 0 0 0-5 5v3"/>',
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
    reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4.2l2.6 1.6M9.5 2.5h5"/>',
    temp: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/><path d="M12 3.5V2M20.5 12H22"/>',
    enviar: '<path d="M4 12 20 4l-5 16-3.5-6.5z"/><path d="m11.5 13.5 4-4"/>',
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
  let INFO = '', INFOG = false, INFOF = false, INFOM = null;
  function abrirInfo(cid) {
    if (INFO) return; INFO = cid; INFOG = false;
    // abierta desde la lista de chats (sin entrar al chat): sus mensajes se leen aparte para fotos y archivos
    INFOF = cidAbierto !== cid; INFOM = null;
    if (INFOF && api.msgsChat) api.msgsChat(cid, 300).then(L => { INFOM = L || []; pintaInfo(cid); }).catch(() => {});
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
  const fechaInfo = t => { const d = new Date(ms(t)); return d.toDateString() === new Date().toDateString() ? 'hoy' : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }); };
  function pintaInfo(cid) {
    const v = $('cinfo'), c = chatDe(cid); if (!v || INFO !== cid) return;
    if (!c) { cerrarInfo(); return; }
    const me = yo(), grupo = c.tipo === 'grupo', o = grupo ? null : otroDe(c);
    const L = (INFOF ? (INFOM || []).filter(m => !vencido(m)) : visibles(c)).filter(m => !m.borrado), med = L.filter(m => m.foto || m.video || m.archivo || m.lista || /https?:\/\//.test(m.texto || ''));
    const fotos = L.filter(m => m.foto && !m.unaVez).slice(-8).reverse(), nfav = (mio(c, 'fav') || []).length, h = hastaSil(c);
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
        <div class="iacts">${grupo || INFOF ? act('ia1', 'msg', 'Mensaje') : ''}${grupo ? '' : act('ia5', 'tel', 'Llamar') + act('ia6', 'vid', 'Video')}${act('ia2', silenciado(c) ? 'bell' : 'mute', silenciado(c) ? 'Activar' : 'Silenciar')}${INFOF && !grupo ? '' : act('ia3', 'lupa', 'Buscar')}${grupo ? act('ia4', 'media', 'Multimedia') : ''}</div></div>
      ${grupo ? `<div class="isec">
        <button type="button" class="irow idesc" id="idesc"${esAdminG(c) ? '' : ' disabled'}><span class="itx">${c.desc ? `<span class="idt">${textoHTML(c.desc)}</span>` : `<b class="iadd">${esAdminG(c) ? 'Agregar descripción del grupo' : 'Sin descripción'}</b>`}<small>Descripción</small></span></button>
        ${esAdminG(c) ? fila('i11', 'msg', 'Solo administradores pueden escribir', c.soloAdmins ? 'Activado: los demás solo leen' : 'Desactivado: todos pueden escribir', sw(!!c.soloAdmins)) : ''}
        ${esAdminG(c) ? fila('i12', 'fondo', 'Cambiar foto del grupo', '') : ''}</div>` : `<div class="isec icard"><div class="icr"><b>${esc(o.puesto || (o.jefe ? 'Encargado' : 'Colaborador'))}</b><small>Puesto</small></div>${o.info ? `<div class="icr"><b class="iinfo">${figPre(esc(o.info))}</b><small>Info${o.infoT ? ' · ' + esc(fechaInfo(o.infoT)) : ''}</small></div>` : ''}</div>`}
      <div class="isec"><button type="button" class="imed" id="imed"><span>Fotos, videos y archivos</span><b>${med.length || ''}<i aria-hidden="true">›</i></b></button>
        ${fotos.length ? `<div class="istrip">${fotos.map(m => `<button type="button" data-foto="${esc(m.foto.id)}"><img src="${esc(api.urlFoto(m.foto.id, cid))}" alt="Foto" loading="lazy"></button>`).join('')}</div>` : ''}</div>
      <div class="isec">
        ${fila('i1', 'star', 'Mensajes destacados', '', nfav ? `<span class="ival">${nfav}</span>` : '')}
        ${fila('i2', 'bell', 'Silenciar avisos', silTxt)}
        ${fila('i3', 'nota', 'Sonido de este chat', sonTxt)}
        ${fila('i4', 'fondo', 'Fondo del chat', 'Para todos tus chats en este celular')}
        ${puedeTemp(c) || c.temp ? fila('i13', 'temp', 'Mensajes temporales', c.temp ? 'Se borran después de ' + tempTxt(c.temp) : 'Desactivados') : ''}
      </div>
      <div class="isec">
        ${fila('i5', 'pin', 'Anclar chat', 'Aparece hasta arriba de tus chats', sw(!!mio(c, 'fijo')))}
        ${fila('i6', 'arch', 'Archivar chat', 'Se guarda en Archivados', sw(!!mio(c, 'archivado')))}
        ${fila('i9', 'star', 'Agregar a favoritos', 'Sale en el filtro Favoritos', sw(!!mio(c, 'favorito')))}
      </div>
      ${grupo ? `<div class="isec"><div class="iq">${(c.miembros || []).length} miembros</div>
        ${esAdminG(c) ? fila('i7', 'grupo', 'Agregar o quitar miembros', '') : ''}
        ${(c.miembros || []).map(persona).sort((a, b) => (a.uid === me.uid) - (b.uid === me.uid) || a.nombre.localeCompare(b.nombre)).map(p => `<button type="button" class="imem imb" data-mb="${esc(p.uid)}">${avatar(p, 40)}<span><b>${esc(p.uid === me.uid ? 'Tú' : p.nombre)}</b><small>${esc(p.puesto || (p.jefe ? 'Encargado' : ''))}</small></span>${adminDe(c, p.uid) ? '<em class="iadm">Admin</em>' : ''}</button>`).join('')}</div>` : ''}
      ${(() => { const LS = [...new Map(L.filter(m => m.lista).map(m => [m.lista.id, m.lista])).values()];
        return LS.length ? `<div class="isec"><div class="iq">Listas compartidas · ${LS.length}</div>${LS.slice(-6).reverse().map(l => `<a class="irow" href="${cx.linkLista(l.id)}"><span class="iic">${ICO.lista}</span><span class="itx"><b>${esc(l.titulo)}</b></span></a>`).join('')}</div>` : ''; })()}
      ${grupo ? '' : (() => { const G = (CH || []).filter(g => g.tipo === 'grupo' && (g.miembros || []).includes(o.uid) && (g.miembros || []).includes(me.uid));
        return G.length ? `<div class="isec"><div class="iq">Grupos en común · ${G.length}</div>${G.map(g => `<a class="irow" href="#chat=${encodeURIComponent(g.id)}"><span class="iic">${iic('grupo')}</span><span class="itx"><b>${esc(g.nombre || 'Grupo')}</b><small>${(g.miembros || []).length} miembros</small></span></a>`).join('')}</div>` : ''; })()}
      <div class="isec">${grupo && !me.jefe ? fila('i10', 'salir', 'Salir del grupo', '', '', ' dan') : ''}${fila('i8', 'vaciar', 'Vaciar chat', '', '', ' dan')}</div>`;
    $('ix').onclick = () => cerrarInfo();
    $('iav').onclick = () => { if (grupo) { if (c.foto) verImagen(c.foto, nombreChat(c)); else if (esAdminG(c)) fotoGrupo(c); return; } if (!fotoG) return; if (big) verImagen(o.foto, o.nombre); else { INFOG = true; pintaInfo(cid); } };
    if ($('idesc') && esAdminG(c)) $('idesc').onclick = () => descGrupo(c);
    if ($('i11')) $('i11').onclick = () => api.editarGrupo(cid, { soloAdmins: !c.soloAdmins }).then(() => toast(c.soloAdmins ? 'Todos pueden escribir.' : 'Ahora solo los administradores pueden escribir.')).catch(e => toast(e.message));
    if ($('i12')) $('i12').onclick = () => fotoGrupo(c);
    v.querySelectorAll('[data-mb]').forEach(b => b.onclick = () => menuMiembro(c, b.dataset.mb, b));
    if ($('ia1')) $('ia1').onclick = () => { const f = INFOF; cerrarInfo(); if (f) location.hash = 'chat=' + encodeURIComponent(cid); };
    if ($('ia5')) $('ia5').onclick = () => { cerrarInfo(); llamar(cid, 'voz'); };
    if ($('ia6')) $('ia6').onclick = () => { cerrarInfo(); llamar(cid, 'video'); };
    $('ia2').onclick = () => silenciado(c) ? api.silenciarChat(cid, false).then(() => toast('Avisos activados.')).catch(e => toast(e.message)) : elegirSilencio(cid);
    if ($('ia3')) $('ia3').onclick = () => { const f = INFOF; cerrarInfo(); if (f) location.hash = 'chat=' + encodeURIComponent(cid); setTimeout(() => { if ($('cbus')) { $('cbus').hidden = false; $('cbq').focus(); } }, f ? 450 : 60); };
    if ($('ia4')) $('ia4').onclick = () => multimedia(cid);
    $('ixm').onclick = () => menuPop($('ixm'), [
      { i: 'pin', t: mio(c, 'fijo') ? 'Desanclar chat' : 'Anclar chat', f: () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true) },
      { i: 'corazon', t: mio(c, 'favorito') ? 'Quitar de favoritos' : 'Agregar a favoritos', f: () => api.ajusteChat(cid, 'favorito', mio(c, 'favorito') ? undefined : true) },
      { i: 'arch', t: mio(c, 'archivado') ? 'Sacar de archivados' : 'Archivar chat', f: () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true) },
      { i: 'nota', t: 'Sonido de este chat', f: () => sonidoChat(cid) },
      { i: 'fondo', t: 'Fondo del chat', f: elegirFondo },
      grupo && esAdminG(c) && { i: 'grupo', t: 'Editar grupo y miembros', f: () => editorGrupo(c) },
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
    if ($('i13')) $('i13').onclick = () => puedeTemp(c) ? elegirTemp(cid) : toast('Solo los administradores del grupo lo cambian.');
    $('i5').onclick = () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true).catch(e => toast(e.message));
    $('i6').onclick = () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true).catch(e => toast(e.message));
    $('i9').onclick = () => api.ajusteChat(cid, 'favorito', mio(c, 'favorito') ? undefined : true).catch(e => toast(e.message));
    if ($('i7')) $('i7').onclick = () => editorGrupo(c);
    $('i8').onclick = () => vaciar(cid);
    if ($('i10')) $('i10').onclick = () => salirDe(cid);
  }
  function menuChat(cid) {
    const c = chatDe(cid), me = yo(); if (!c) return;
    const mas = [
      { i: 'nota', t: 'Sonido de este chat', f: () => sonidoChat(cid) },
      { i: 'pin', t: mio(c, 'fijo') ? 'Desanclar chat' : 'Anclar chat', f: () => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true).then(() => toast(mio(c, 'fijo') ? 'Chat desanclado.' : 'Chat anclado arriba.')) },
      { i: 'arch', t: mio(c, 'archivado') ? 'Sacar de archivados' : 'Archivar chat', f: () => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true).then(() => toast(mio(c, 'archivado') ? 'Chat fuera de archivados.' : 'Chat archivado.')) },
      esAdminG(c) && { i: 'grupo', t: 'Editar grupo y miembros', f: () => editorGrupo(c) },
      { i: 'vaciar', t: 'Vaciar chat', dan: true, f: () => vaciar(cid) },
    ].filter(Boolean);
    menuPop($('chmenu'), [
      { i: 'info', t: c.tipo === 'grupo' ? 'Info del grupo' : 'Ver contacto', f: () => abrirInfo(cid) },
      { i: 'lupa', t: 'Buscar', f: () => { $('cbus').hidden = false; $('cbq').focus(); } },
      { i: 'media', t: 'Fotos, videos y archivos', f: () => multimedia(cid) },
      { i: 'star', t: 'Mensajes destacados', f: () => destacados(cid) },
      { i: 'bell', t: silenciado(c) ? 'Activar avisos' : 'Silenciar avisos', f: () => silenciado(c) ? api.silenciarChat(cid, false).then(() => toast('Avisos activados.')) : elegirSilencio(cid) },
      { i: 'reloj', t: 'Programar mensaje', f: () => programarDlg(cid) },
      puedeTemp(c) && { i: 'temp', t: 'Mensajes temporales', f: () => elegirTemp(cid) },
      { i: 'fondo', t: 'Fondo del chat', f: elegirFondo },
      { i: 'mas2', t: 'Más', sub: mas },
    ].filter(Boolean));
  }
  const TC = () => window.tcNativa && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Tc;
  function sonidoChat(cid) {
    const d = $('dlg'), act = pref('sonido:' + cid), c0 = chatDe(cid);
    d.innerHTML = `<div class="dh"><h2>Sonido de este chat</h2><p class="sub">Suena cuando llega un mensaje con la app abierta. Tócalo para escucharlo.</p></div><div class="db">
      <div class="sons"><button type="button" class="son" data-v="" aria-pressed="${!act}">Igual que los demás chats</button>${SONIDOS.map(([k, n]) => `<button type="button" class="son" data-v="${k}" aria-pressed="${act === k}">${n}</button>`).join('')}</div>
      ${TC() ? '<div class="sep"></div><p class="nota" style="margin:0 0 8px">Con la app cerrada suena el sonido que elijas en Android (cualquier sonido de tu celular).</p><button class="btn pri" type="button" id="snand" style="width:100%">' + fig('campana') + ' Elegir sonido de Android para este chat</button>' : ''}
      <div class="sep"></div><button class="btn" type="button" id="snx" style="width:100%">Listo</button></div>`;
    d.showModal(); $('snx').onclick = () => d.close();
    if ($('snand')) $('snand').onclick = () => { d.close(); TC().abrirSonido({ cid, nombre: c0 ? nombreChat(c0) : 'Chat' }); };
    d.querySelector('.sons').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; setPref('sonido:' + cid, b.dataset.v); pintaInfo(cid); tono(b.dataset.v || pref('sonido', 'clasico')); d.querySelectorAll('.son').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  }
  async function destacados(cid) {
    const c = chatDe(cid), ids = mio(c, 'fav') || [], d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>${fig('estrella')} Mensajes destacados</h2></div><div class="db"><div id="dsl" class="dsl"><div class="cargando"><span class="spin"></span>Cargando…</div></div>
      <div class="sep"></div><button class="btn" type="button" id="dsx" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('dsx').onclick = () => d.close();
    if (!ids.length) { $('dsl').innerHTML = '<p class="nota">Todavía no destacas mensajes. Toca un mensaje y elige Destacar.</p>'; return; }
    const ya = new Map((MSG || []).map(m => [m.id, m])), faltan = ids.filter(i => !ya.has(i));
    const L = [...ids.filter(i => ya.has(i)).map(i => ya.get(i)), ...(faltan.length ? await api.leerMsgs(cid, faltan) : [])].sort((a, b) => ms(b.t) - ms(a.t));
    $('dsl').innerHTML = L.map(m => `<button type="button" class="dsi" data-m="${esc(m.id)}"><b>${esc(m.de === yo().uid ? 'Tú' : m.deNombre || persona(m.de).nombre)} · ${esc(horaCorta(ms(m.t)))}</b><span>${esc(m.borrado ? 'Mensaje eliminado' : previa(m))}</span></button>`).join('') || '<p class="nota">Los mensajes destacados ya no existen.</p>';
    $('dsl').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { d.close(); irA(b.dataset.m); } };
  }
  function multimedia(cid) {
    const c = chatDe(cid), L = visibles(c).filter(m => !m.borrado), d = $('dlg');
    const fotos = L.filter(m => (m.foto || m.video) && !m.unaVez), arch = L.filter(m => m.archivo || m.lista), links = L.filter(m => /https?:\/\//.test(m.texto || ''));
    d.innerHTML = `<div class="dh"><h2>Fotos, videos y archivos</h2><p class="sub">De los últimos mensajes de este chat.</p></div><div class="db">
      ${fotos.length ? `<div class="q">Fotos y videos · ${fotos.length}</div><div class="mgr">${fotos.map(m => m.foto ? `<button type="button" data-foto="${esc(m.foto.id)}"><img src="${esc(api.urlFoto(m.foto.id, cid))}" alt="" loading="lazy"></button>` : `<a href="${esc(api.urlFoto(m.video.id, cid))}" target="_blank" rel="noopener" class="mvid">${fig('video')}</a>`).join('')}</div>` : ''}
      ${arch.length ? `<div class="q">Archivos y listas · ${arch.length}</div>${arch.map(m => m.archivo ? `<a class="carch" href="${esc(api.urlFoto(m.archivo.id, cid))}" target="_blank" rel="noopener">${ICO.doc}<span><b>${esc(m.archivo.nombre)}</b><small>${mb(m.archivo.bytes || 0)}</small></span></a>` : `<a class="clist" href="${cx.linkLista(m.lista.id)}">${ICO.lista}<span><b>${esc(m.lista.titulo)}</b><small>Abrir lista</small></span></a>`).join('')}` : ''}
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
      ${yo().jefe ? `<div class="q">Privacidad (solo jefes y administradores)</div>${tg('cplect', 'Confirmaciones de lectura', 'Si la apagas, nadie ve las palomitas azules de tus lecturas y tú tampoco ves las de los demás.', priv(yo().uid).lect !== false)}${tg('cpvis', 'En línea y última vez', 'Si la apagas, nadie ve cuándo estás en línea y tú tampoco lo ves de los demás.', priv(yo().uid).visto !== false)}` : ''}
      ${TC() ? '' : '<p class="nota">Con la app cerrada, el aviso usa el sonido del celular. Para cambiarlo: Ajustes del celular → Notificaciones → Chrome → Sonido.</p>'}</div>
      ${TC() ? `<div class="pset"><div class="q" style="margin-top:4px">Avisos con la app cerrada</div><p class="sub" style="margin-top:0">Elige cualquier sonido de tu celular. Cada chat puede tener el suyo (en la info del chat → Sonido de este chat).</p>
        <button class="btn" type="button" data-and="mensajes" style="width:100%">${fig('campana')} Sonido de mensajes</button>
        <button class="btn" type="button" data-and="listas" style="width:100%;margin-top:8px">${fig('lista')} Sonido de listas nuevas</button>
        ${yo().jefe ? '<button class="btn" type="button" data-and="sinavance" style="width:100%;margin-top:8px">' + fig('reloj') + ' Sonido de listas sin avance</button>' : ''}
        <button class="btn" type="button" data-and="llamadas_tc" style="width:100%;margin-top:8px">${fig('llamada')} Timbre de llamadas</button>
        ${tg('cocu', 'Ocultar el texto en la pantalla bloqueada', 'Con el celular bloqueado solo dice «Nuevo mensaje».', false)}
        <button class="btn" type="button" id="cbat" style="width:100%;margin-top:8px">${fig('bateria')} Revisar ahorro de batería</button><p class="nota" id="cbatn"></p></div>` : ''}
      <div class="pset"><div class="q" style="margin-top:4px">Tamaño de letra del chat</div>${op('letra', pref('letra', 'n'), [['n', 'Normal'], ['g', 'Grande'], ['mg', 'Muy grande']])}
      <div class="q">Tecla Enter</div>${op('enter', pref('enter'), [['', 'Automático'], ['1', 'Envía el mensaje'], ['0', 'Hace salto de línea']])}
      <div class="q">Fondo de los chats</div><button class="btn" type="button" id="cfond" style="width:100%">${fig('paleta')} Elegir fondo</button></div>`;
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
    const pv = () => ({ lect: !!(root.querySelector('#cplect') || {}).checked, visto: !!(root.querySelector('#cpvis') || {}).checked });
    ['cplect', 'cpvis'].forEach(id => { const x = root.querySelector('#' + id); if (x) x.onchange = () => api.privacidad(pv()).then(() => toast('Privacidad guardada.')).catch(err => toast(err.message)); });
    const T = TC(); if (!T) return;
    root.querySelectorAll('[data-and]').forEach(b => b.onclick = () => T.abrirSonido({ canal: b.dataset.and }));
    T.ajustes({}).then(r => { const x = root.querySelector('#cocu'); if (x) x.checked = !!r.ocultar; }).catch(() => {});
    root.querySelector('#cocu').onchange = e => T.ajustes({ ocultar: e.target.checked });
    const nb = root.querySelector('#cbatn');
    T.bateria().then(b => { nb.innerHTML = b.libre ? fig('ok') + ' Android no está limitando la app: los avisos llegan a tiempo.' : fig('alerta') + ' Android está ahorrando batería con esta app: los avisos pueden llegar tarde.'; }).catch(() => {});
    root.querySelector('#cbat').onclick = () => T.pedirBateria();
  }
  // Adjuntar (como WhatsApp): una hoja que sale arriba de la barra de escribir
  const svgA = d => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ADJ = [
    ['doc', 'Documento', '#5E4FD1', '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'],
    ['cam', 'Cámara', '#D93E6C', '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.6"/>'],
    ['gal', 'Galería', '#A445C9', '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9" r="1.8"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>'],
    ['vid', 'Video', '#E06A2B', '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10.5 5-3v9l-5-3z"/>'],
    ['ubi', 'Ubicación', '#16936F', '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'],
    ['con', 'Contacto', '#1E7FD6', '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c0-3.6 3.1-6.2 7-6.2s7 2.6 7 6.2"/>'],
    ['enc', 'Encuesta', '#C99300', '<path d="M5 20V10M12 20V4M19 20v-7"/>'],
    ['lis', 'Lista', '#011B51', '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>'],
    ['eve', 'Evento', '#0E8A8A', '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3"/>'],
    ['stk', 'Sticker', '#E0457B', '<path d="M20 12.5V6.5A2.5 2.5 0 0 0 17.5 4h-11A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h6z"/><path d="M12.5 20a7.5 7.5 0 0 0 7.5-7.5h-5a2.5 2.5 0 0 0-2.5 2.5zM9 10h.01M15 10h.01M9 14.5c1.5 1 3 1 4 .5"/>'],
  ];
  function cerrarAdj() { const s0 = document.querySelector('.ajsh'); if (!s0) return; s0.classList.remove('on'); setTimeout(() => s0.remove(), 160); const b0 = $('cad'); if (b0) b0.setAttribute('aria-expanded', 'false'); }
  function adjuntar(cid) {
    if (document.querySelector('.ajsh')) { cerrarAdj(); return; }
    const cv = document.querySelector('.conv'); if (!cv) return;
    $('cemo').hidden = true;
    const sh = document.createElement('div'); sh.className = 'ajsh';
    sh.innerHTML = `<div class="ajbg"></div><div class="ajp" role="menu" aria-label="Adjuntar">${ADJ.map(([k, t, col, ic]) => `<button type="button" class="ajb" role="menuitem" data-a="${k}"><span style="background:${col}">${svgA(ic)}</span>${t}</button>`).join('')}</div>`;
    sh.style.bottom = ($('cin').offsetHeight || 60) + 'px';
    cv.appendChild(sh); $('cad').setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => sh.classList.add('on'));
    sh.querySelector('.ajb').focus({ preventScroll: true });
    sh.onkeydown = e => { if (e.key === 'Escape') { cerrarAdj(); $('cad').focus(); } };
    sh.onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b) { cerrarAdj(); return; }
      const k = b.dataset.a, abre = { doc: 'cfa', cam: 'cff', gal: 'cfg', vid: 'cfv' }[k];
      if (abre) $(abre).click();   // tiene que ser en el mismo toque para que el celular abra la cámara o los archivos
      cerrarAdj();
      if (k === 'ubi') mandarUbicacion(cid); else if (k === 'con') mandarContacto(cid); else if (k === 'enc') crearEncuesta(cid); else if (k === 'lis') compartirLista(cid); else if (k === 'eve') crearEvento(cid); else if (k === 'stk') stickers(cid);
    };
  }
  addEventListener('hashchange', cerrarAdj);
  // Antes de mandar: pantalla completa con la foto, el video o el archivo y un comentario (como WhatsApp)
  const SVGX = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  async function previaArchivo(cid, file) {
    if (file.size > MAXB) { toast(`Pesa ${mb(file.size)}; el máximo es 20 MB.`); return; }
    const tipo = file.type.startsWith('image/') ? 'foto' : file.type.startsWith('video/') ? 'video' : 'archivo';
    const url = URL.createObjectURL(file), v = document.createElement('div');
    v.className = 'gal pfv2'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Mandar ' + tipo);
    const vista = tipo === 'foto' ? `<img src="${url}" alt="">` : tipo === 'video' ? `<video src="${url}" controls playsinline></video>`
      : `<div class="pfdoc">${ICO.doc}<b>${esc(file.name || 'archivo')}</b><small>${mb(file.size)}</small></div>`;
    v.innerHTML = `<header class="gtop"><button type="button" class="gbt" data-g="x" aria-label="Cancelar">${SVGX}</button><div class="gti"><b>${esc(chatDe(cid) ? nombreChat(chatDe(cid)) : '')}</b><small>${tipo === 'archivo' ? 'Archivo' : tipo === 'foto' ? 'Foto' : 'Video'} · ${mb(file.size)} · calidad original</small></div></header>
      <div class="pfm">${vista}</div>
      <form class="pfbar" novalidate>${tipo !== 'archivo' ? '<button type="button" class="p1v" id="p1v" aria-pressed="false" aria-label="Una sola vista" title="Una sola vista">1</button>' : ''}<input id="pfc" placeholder="Agrega un comentario…" autocomplete="off" aria-label="Comentario"><button class="gsend" aria-label="Enviar">${ICO.enviar}</button></form><p class="pferr" id="pfe" role="alert"></p>`;
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add('on'));
    const cierra = () => { v.classList.remove('on'); setTimeout(() => v.remove(), 160); URL.revokeObjectURL(url); };
    v.querySelector('[data-g="x"]').onclick = cierra;
    v.onkeydown = e => { if (e.key === 'Escape') cierra(); };
    let unaVez = false;
    if ($('p1v')) $('p1v').onclick = () => { unaVez = !unaVez; $('p1v').setAttribute('aria-pressed', String(unaVez)); $('pfc').disabled = unaVez; $('pfc').placeholder = unaVez ? 'Una sola vista: sin comentario' : 'Agrega un comentario…'; toast(unaVez ? 'Se podrá ver una sola vez.' : 'Se verá normal.'); };
    v.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const bt = v.querySelector('.gsend'); if (bt.disabled) return; bt.disabled = true; bt.classList.add('sub');
      try {
        const x = { tipo, nombre: file.name || '', ct: file.type || '', texto: unaVez ? '' : $('pfc').value.trim(), ...(unaVez ? { unaVez: true } : {}) }; if (RESP) { x.resp = RESP; RESP = null; $('crep').hidden = true; }
        if (tipo === 'foto') { try { const b = await createImageBitmap(file); x.w = b.width; x.h = b.height; b.close && b.close(); } catch (z) {} }
        const r = await api.mandarArchivo(cid, file, x);
        cierra();
        if (r && r.enCola) { toast('Sin señal: se manda sola al volver la señal.'); cargarPend(cid); }
      } catch (err) { $('pfe').textContent = err.message; bt.disabled = false; bt.classList.remove('sub'); }
    };
  }
  // ===== Visor de fotos y videos: se deslizan todas las del chat (como WhatsApp) =====
  const GI = {
    dl: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    fwd: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5l6 6-6 6"/><path d="M20 11H9a5 5 0 0 0-5 5v3"/></svg>',
    ir: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 15.5z"/></svg>',
    ant: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    sig: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
  };
  const filtra = (c, L) => { const oc = new Set(mio(c, 'oc') || []), hasta = ms(mio(c, 'borrado')); return L.filter(m => !oc.has(m.id) && !(hasta && ms(m.t) && ms(m.t) <= hasta)); };
  const aMedia = (L, cid) => L.filter(m => !m.borrado && !m.unaVez && (m.foto || m.video)).map(m => ({ k: m.id, fid: (m.foto || m.video).id, src: api.urlFoto((m.foto || m.video).id, cid), tipo: m.foto ? 'foto' : 'video', m }));
  function verFoto(id, mid) {
    const cid = cidAbierto, c = chatDe(cid);
    let L = c ? aMedia(visibles(c), cid) : [];
    const x0 = L.find(x => x.k === mid) || L.find(x => x.fid === id);
    if (!x0) L = [{ k: id, fid: id, src: api.urlFoto(id, cid), tipo: 'foto', m: null }];
    const g = galeria(L, x0 ? x0.k : id, cid);
    // si el chat tiene mensajes más viejos, se traen para poder deslizar todas las fotos
    if (c && HAYMAS && api.msgsChat) api.msgsChat(cid, 2000).then(T => { const L2 = aMedia(filtra(c, T)); if (L2.length > L.length && GAL === g) g.cambia(L2); }).catch(() => {});
  }
  let GAL = null;
  function cerrarGal(desdeAtras) {
    const g = GAL; if (!g) return; GAL = null;
    g.v.querySelectorAll('video').forEach(x => { try { x.pause(); } catch (e) {} });
    g.v.classList.remove('on'); setTimeout(() => g.v.remove(), 170); document.removeEventListener('keydown', g.tecla);
    if (!desdeAtras) { try { if (history.state && history.state.gal) history.back(); } catch (e) {} }
  }
  addEventListener('popstate', () => { if (GAL) cerrarGal(true); });
  function galeria(L0, kIni, cid, op = {}) {
    cerrarGal();
    const v = document.createElement('div'); v.className = 'gal'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Fotos y videos'); v.tabIndex = -1;
    const conMsg = !!cid;
    v.innerHTML = `<header class="gtop"><button type="button" class="gbt" data-g="x" aria-label="Cerrar">${ICO.atras}</button><div class="gti"><b id="gnm"></b><small id="gfe"></small></div>
      ${conMsg ? `<button type="button" class="gbt" data-g="ir" aria-label="Ver en el chat" title="Ver en el chat">${GI.ir}</button><button type="button" class="gbt" data-g="fwd" aria-label="Reenviar" title="Reenviar">${GI.fwd}</button>` : ''}<button type="button" class="gbt" data-g="dl" aria-label="Descargar" title="Descargar">${GI.dl}</button></header>
      <div class="gtr" id="gtr"></div><button type="button" class="gnav gp" data-g="ant" aria-label="Anterior">${GI.ant}</button><button type="button" class="gnav gn" data-g="sig" aria-label="Siguiente">${GI.sig}</button>
      <footer class="gbot"><p class="gcap" id="gcap"></p><div class="gths" id="gths"></div></footer>`;
    document.body.appendChild(v);
    const tr = v.querySelector('.gtr'), ths = v.querySelector('.gths');
    let L = L0, i = -1;
    const fecha = t => t ? new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
    const pinta = k => {
      tr.innerHTML = L.map((x, j) => `<div class="gsl" data-j="${j}">${x.tipo === 'video' ? `<video src="${esc(x.src)}" controls playsinline preload="none"></video>` : `<img src="${esc(x.src)}" alt="Foto" loading="lazy" draggable="false">`}</div>`).join('');
      ths.innerHTML = L.length > 1 ? L.map((x, j) => `<button type="button" data-t="${j}" aria-label="Foto ${j + 1}">${x.tipo === 'video' ? '<span>▶</span>' : `<img src="${esc(x.src)}" alt="" loading="lazy">`}</button>`).join('') : '';
      v.classList.toggle('una', L.length < 2);
      const j = Math.max(0, L.findIndex(x => x.k === k)); i = -1;
      tr.scrollLeft = j * tr.clientWidth; muestra(j);
    };
    const muestra = j => {
      if (j === i || !L[j]) return; i = j; const x = L[j], m = x.m;
      $('gnm').textContent = m ? (m.de === yo().uid ? 'Tú' : m.deNombre || persona(m.de).nombre) : (op.titulo || '');
      $('gfe').textContent = [m ? fecha(ms(m.t)) : '', L.length > 1 ? `${j + 1} de ${L.length}` : ''].filter(Boolean).join('  ·  ');
      $('gcap').textContent = m && m.texto ? m.texto : ''; $('gcap').hidden = !(m && m.texto);
      tr.querySelectorAll('video').forEach((vd, n) => { if (+vd.parentNode.dataset.j !== j) try { vd.pause(); } catch (e) {} });
      const vd = tr.querySelector(`.gsl[data-j="${j}"] video`); if (vd) vd.preload = 'metadata';
      ths.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', +b.dataset.t === j));
      const tb = ths.querySelector(`[data-t="${j}"]`); if (tb) tb.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      v.querySelector('.gp').disabled = j === 0; v.querySelector('.gn').disabled = j === L.length - 1;
    };
    const ir = j => { j = Math.max(0, Math.min(L.length - 1, j)); tr.scrollTo({ left: j * tr.clientWidth, behavior: 'smooth' }); muestra(j); };
    let tsc = 0; tr.addEventListener('scroll', () => { clearTimeout(tsc); tsc = setTimeout(() => muestra(Math.round(tr.scrollLeft / tr.clientWidth)), 60); }, { passive: true });
    addEventListener('resize', () => { if (GAL && GAL.v === v) tr.scrollLeft = i * tr.clientWidth; });
    // tocar la foto esconde o muestra las barras; doble toque acerca
    let ult = 0;
    tr.addEventListener('click', e => {
      if (e.target.closest('video')) return;
      const ahora = Date.now(), sl = e.target.closest('.gsl');
      if (ahora - ult < 300 && sl && e.target.tagName === 'IMG' && e.target.style.transform && window.tcSinZoom) { clearTimeout(tr.tt); window.tcSinZoom(e.target); }
      else if (ahora - ult < 300 && sl && e.target.tagName === 'IMG') { clearTimeout(tr.tt); sl.classList.toggle('gz'); tr.classList.toggle('fija', sl.classList.contains('gz')); if (sl.classList.contains('gz')) { const r = e.target.getBoundingClientRect(); sl.scrollLeft = (e.clientX - r.left) * 2 - sl.clientWidth / 2; sl.scrollTop = (e.clientY - r.top) * 2 - sl.clientHeight / 2; } ult = 0; return; }
      ult = ahora; clearTimeout(tr.tt); tr.tt = setTimeout(() => v.classList.toggle('limpio'), 280);
    });
    ths.onclick = e => { const b = e.target.closest('[data-t]'); if (b) ir(+b.dataset.t); };
    v.querySelector('.gtop').onclick = async e => {
      const b = e.target.closest('[data-g]'); if (!b) return; const x = L[i], m = x && x.m, k = b.dataset.g;
      if (k === 'x') { cerrarGal(); return; }
      if (k === 'ir' && m) { cerrarGal(); setTimeout(() => irA(m.id), 200); return; }
      if (k === 'fwd' && m) { reenviar([m]); return; }
      if (k === 'dl' && x) {
        b.classList.add('sub');
        try { const bl = await (await fetch(x.src)).blob(), nom = (x.tipo === 'video' ? 'video-' : 'foto-') + String(x.fid || x.k).slice(0, 8) + (x.tipo === 'video' ? '.mp4' : '.jpg');
          await window.tcGuardar(bl, nom); if (!window.tcNativa) toast('Descargada en tu celular.'); }
        catch (z) { window.open(x.src, '_blank'); }
        b.classList.remove('sub');
      }
    };
    v.querySelector('.gp').onclick = () => ir(i - 1); v.querySelector('.gn').onclick = () => ir(i + 1);
    const tecla = e => { if (e.key === 'Escape') cerrarGal(); else if (e.key === 'ArrowLeft') ir(i - 1); else if (e.key === 'ArrowRight') ir(i + 1); };
    document.addEventListener('keydown', tecla);
    try { history.pushState({ gal: 1 }, ''); } catch (e) {}
    const g = { v, tecla, cambia: L2 => { const k = L[i] && L[i].k; L = L2; pinta(k); } };
    GAL = g;
    requestAnimationFrame(() => { v.classList.add('on'); pinta(kIni); v.focus({ preventScroll: true }); });
    return g;
  }
  // ===== Grupos: foto, descripción, administradores =====
  function fotoGrupo(c) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const bm = await createImageBitmap(f), lado = Math.min(bm.width, bm.height), cv = document.createElement('canvas'); cv.width = cv.height = 192;   // chica: va dentro del chat y se manda a todos con cada cambio
        cv.getContext('2d').drawImage(bm, (bm.width - lado) / 2, (bm.height - lado) / 2, lado, lado, 0, 0, 192, 192);
        await api.editarGrupo(c.id, { foto: cv.toDataURL('image/jpeg', 0.8) }); toast('Foto del grupo cambiada.');
      } catch (e) { toast('No se pudo usar esa imagen.'); }
    };
    inp.click();
  }
  function descGrupo(c) {
    const d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>Descripción del grupo</h2><p class="sub">La ven todos los miembros. Sirve para reglas, horarios o avisos fijos.</p></div><form class="db" id="dgf" novalidate>
      <textarea id="dgt" class="edt" rows="5" maxlength="500" placeholder="Ej.: Grupo del turno matutino. Avisos de recolección y devoluciones.">${esc(c.desc || '')}</textarea><p class="nota" id="dgn"></p>
      <div class="acc"><button class="btn" type="button" id="dgx">Cancelar</button><button class="btn pri" id="dgok">Guardar</button></div></form>`;
    d.showModal(); $('dgx').onclick = () => d.close();
    const cuenta = () => { $('dgn').textContent = (500 - $('dgt').value.length) + ' letras disponibles'; }; cuenta(); $('dgt').oninput = cuenta;
    $('dgf').onsubmit = async e => { e.preventDefault(); d.close(); try { await api.editarGrupo(c.id, { desc: $('dgt').value.trim() }); toast('Descripción guardada.'); } catch (err) { toast(err.message); } };
  }
  function menuMiembro(c, u, a) {
    const me = yo(), p = persona(u); if (u === me.uid) return;
    const adm = adminDe(c, u), puedo = esAdminG(c), admins = (c.admins || []).filter(x => x !== u);
    menuPop(a, [
      { i: 'msg', t: 'Mandar mensaje a ' + p.nombre.split(' ')[0], f: async () => { cerrarInfo(); location.hash = 'chat=' + await api.abrirDM(u); } },
      { i: 'info', t: 'Ver contacto', f: async () => { const id = await api.abrirDM(u); cerrarInfo(); location.hash = 'chat=' + id; setTimeout(() => abrirInfo(id), 300); } },
      puedo && !p.jefe && c.admin !== u && { i: 'star', t: adm ? 'Quitar como administrador' : 'Hacer administrador', f: () => api.editarGrupo(c.id, { admins: adm ? admins : [...admins, u] }).then(() => toast(adm ? p.nombre.split(' ')[0] + ' ya no es administrador.' : p.nombre.split(' ')[0] + ' ahora es administrador.')) },
      puedo && !p.jefe && { i: 'salir', t: 'Sacar del grupo', dan: true, f: () => api.editarGrupo(c.id, { miembros: (c.miembros || []).filter(x => x !== u), admins }).then(() => toast(p.nombre.split(' ')[0] + ' salió del grupo.')) },
    ].filter(Boolean));
  }
  // ===== Funciones de chat completas =====
  const REACS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '✅', '👀'];
  const EMOJIS = '😀 😁 😂 🤣 😊 😍 😘 😎 🤔 😅 😉 🙂 🙃 😴 😢 😭 😡 😱 🤯 🥳 🤗 🙄 😬 🤝 👍 👎 👏 🙌 🙏 💪 👌 ✌️ 🤞 👋 👀 ❤️ 💙 💚 💛 🧡 💜 🔥 ✨ 🎉 ✅ ❌ ⚠️ ❓ ❗ 📦 👟 👠 👕 🏬 🚚 📋 📍 ⏰ ☕ 🍕 🌮'.split(' ');
  const durTxt = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let SEL = null, PEND = [];
  async function cargarPend(cid) { try { PEND = api.pendientesChat ? await api.pendientesChat(cid) : []; } catch (e) { PEND = []; } if (cidAbierto === cid) { $('cmsgs') && ($('cmsgs').dataset.h = ''); dConv(cid); } }
  addEventListener('online', () => setTimeout(() => { if (cidAbierto) cargarPend(cidAbierto); }, 6000));
  addEventListener('tc:pase', () => { if (cidAbierto && $('cmsgs')) { $('cmsgs').dataset.h = ''; dConv(cidAbierto); } });   // primer pase del celular: se vuelven a pedir los archivos del chat abierto
  // seleccionar varios mensajes
  function togSel(cid, mid) {
    if (!SEL) SEL = new Set();
    if (SEL.has(mid)) SEL.delete(mid); else SEL.add(mid);
    if (!SEL.size) SEL = null;
    if (!SEL || SEL.size !== 1) quitarBarra();
    pintaSel(cid); $('cmsgs').dataset.h = ''; dConv(cid);
  }
  // Mantener presionado un mensaje (como WhatsApp): se selecciona y sale arriba la barra para reaccionar
  function quitarBarra() { const b = document.getElementById('rbar'); if (b) { b.classList.remove('on'); setTimeout(() => b.remove(), 140); } }
  function barraReac(cid, mid) {
    quitarBarra();
    const box = $('cmsgs'), bm = box && box.querySelector(`.bm[data-mid="${CSS.escape(mid)}"]`), bb = bm && bm.querySelector('.bb');
    const m = (MSG || []).find(x => x.id === mid); if (!bb || !m || m.borrado) return;
    const mia = (m.reac || {})[yo().uid];
    const bar = document.createElement('div'); bar.className = 'reacbar'; bar.id = 'rbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Reaccionar');
    const pinta = todos => {
      bar.classList.toggle('todos', !!todos);
      bar.innerHTML = todos ? `<div class="rgr">${EMOJIS.map(e => `<button type="button" data-re="${e}" aria-label="Reaccionar ${e}">${e}</button>`).join('')}</div>`
        : REACS.slice(0, 7).map(e => `<button type="button" data-re="${e}" class="${mia === e ? 'on' : ''}" aria-label="Reaccionar ${e}">${e}</button>`).join('') + '<button type="button" class="rmas" data-re="+" aria-label="Más emojis">+</button>';
      const r = bb.getBoundingClientRect(), top0 = (document.querySelector('.conv .ch') || box).getBoundingClientRect().bottom, w = bar.offsetWidth, h = bar.offsetHeight;
      let top = r.top - h - 10; if (top < top0 + 8) top = Math.min(r.bottom + 10, innerHeight - h - 80);
      let left = bm.classList.contains('yo') ? r.right - w : r.left; left = Math.max(8, Math.min(left, innerWidth - w - 8));
      bar.style.top = Math.max(top0 + 8, top) + 'px'; bar.style.left = left + 'px';
    };
    document.body.appendChild(bar); pinta(false);
    requestAnimationFrame(() => bar.classList.add('on'));
    bar.onclick = e => {
      const b = e.target.closest('[data-re]'); if (!b) return; const v = b.dataset.re;
      if (v === '+') { pinta(true); return; }
      api.reaccionar(cid, mid, mia === v ? null : v).catch(err => toast(err.message));
      try { navigator.vibrate && navigator.vibrate(15); } catch (z) {}
      SEL = null; quitarBarra(); pintaSel(cid); $('cmsgs').dataset.h = ''; dConv(cid);
    };
    // se quita sólo si de verdad se desplaza la conversación (el redibujo mueve el scroll unos píxeles)
    const y0 = box.scrollTop, t0 = Date.now();
    const fuera = () => { if (Date.now() - t0 < 450 || Math.abs(box.scrollTop - y0) < 40) return; quitarBarra(); box.removeEventListener('scroll', fuera); };
    box.addEventListener('scroll', fuera, { passive: true });
  }
  function pintaSel(cid) {
    let b = $('cselb');
    if (!SEL) { if (b) b.remove(); quitarBarra(); return; }
    const hd = document.querySelector('.conv .ch');
    if (!b) { b = document.createElement('div'); b.className = 'cselb'; b.id = 'cselb'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Mensajes seleccionados'); hd.after(b); }
    b.style.height = hd.offsetHeight + 'px';
    const M = (MSG || []).filter(m => SEL.has(m.id)), todosMios = M.every(m => m.de === yo().uid && !m.borrado), uno = M.length === 1 ? M[0] : null;
    const bt = (k, ic, t) => `<button type="button" class="lk mo" data-s="${k}" aria-label="${t}" title="${t}">${iic(ic)}</button>`;
    b.innerHTML = `<button type="button" class="lk mo" data-s="x" aria-label="Cancelar selección">${ICO.atras}</button><b>${SEL.size}</b><span class="esp"></span>
      ${uno && !uno.borrado ? bt('r', 'resp', 'Responder') : ''}${M.some(m => m.texto) ? bt('c', 'copiar', 'Copiar') : ''}${bt('e', 'star', 'Destacar')}${uno && uno.de === yo().uid && !uno.borrado ? bt('i', 'info', 'Info del mensaje') : ''}${bt('f', 'fwd', 'Reenviar')}${bt('b', 'borrar', 'Borrar')}`;
    b.onclick = async e => {
      const k = e.target.closest('[data-s]'); if (!k) return; const s0 = k.dataset.s;
      if (s0 === 'x') { SEL = null; pintaSel(cid); $('cmsgs').dataset.h = ''; dConv(cid); return; }
      if (s0 === 'c') { const t = M.filter(m => m.texto).map(m => (M.length > 1 ? `[${m.deNombre || persona(m.de).nombre}] ` : '') + m.texto).join('\n'); try { await navigator.clipboard.writeText(t); toast('Copiado.'); } catch (z) { toast('No se pudo copiar.'); } }
      if (s0 === 'f') { reenviar(M); }
      if (s0 === 'r' && uno) responder(uno);
      if (s0 === 'i' && uno) infoMsg(cid, uno);
      if (s0 === 'e') { for (const m of M) await api.listaChat(cid, 'fav', m.id, true).catch(() => {}); toast('Mensajes destacados.'); }
      if (s0 === 'b') {
        const d = $('dlg');
        d.innerHTML = `<div class="dh"><h2>¿Borrar ${M.length} ${M.length === 1 ? 'mensaje' : 'mensajes'}?</h2></div><div class="db"><div class="acc" style="flex-direction:column">
          ${todosMios ? '<button class="btn dan pri" type="button" id="sbt">Borrar para todos</button>' : ''}<button class="btn dan" type="button" id="sbm">Borrar para mí</button><button class="btn" type="button" id="sbx">Cancelar</button></div></div>`;
        d.showModal(); $('sbx').onclick = () => d.close();
        $('sbm').onclick = async () => { d.close(); for (const m of M) await api.listaChat(cid, 'oc', m.id, true).catch(() => {}); toast('Borrados para ti.'); };
        if ($('sbt')) $('sbt').onclick = async () => { d.close(); for (const m of M) await api.borrarParaTodos(cid, m.id, esUlt(m.id)).catch(() => {}); toast('Borrados para todos.'); };
      }
      SEL = null; pintaSel(cid); $('cmsgs').dataset.h = ''; dConv(cid);
    };
  }
  // reenviar uno o varios mensajes a otros chats o personas
  function reenviar(M) {
    M = M.filter(m => !m.borrado && !m.unaVez); if (!M.length) { toast('Las fotos de una sola vista no se reenvían.'); return; }
    const d = $('dlg'), me = yo(), sel = new Set();
    const chats = [...(CH || [])].sort((a, b) => ms(b.ult && b.ult.t) - ms(a.ult && a.ult.t));
    const conDM = new Set(chats.filter(c => c.tipo !== 'grupo').map(c => (c.miembros || []).find(u => u !== me.uid)));
    const gente = (DIR || []).filter(p => p.uid !== me.uid && p.activo !== false && !conDM.has(p.uid));
    d.innerHTML = `<div class="dh"><h2>Reenviar a…</h2><p class="sub">${M.length} ${M.length === 1 ? 'mensaje' : 'mensajes'}</p></div><div class="db"><div class="pls" id="fwl">
      ${chats.map(c => `<label class="pli"><input type="checkbox" value="c:${esc(c.id)}">${avChat(c, 38)}<span><b>${esc(nombreChat(c))}</b><small>${c.tipo === 'grupo' ? 'Grupo' : esc(otroDe(c).puesto || '')}</small></span></label>`).join('')}
      ${gente.map(p => `<label class="pli"><input type="checkbox" value="p:${esc(p.uid)}">${avatar(p, 38)}<span><b>${esc(p.nombre)}</b><small>${esc(p.puesto || '')}</small></span></label>`).join('')}</div>
      <div class="acc" style="margin-top:12px"><button class="btn" type="button" id="fwx">Cancelar</button><button class="btn pri" type="button" id="fwok" disabled>Reenviar</button></div></div>`;
    d.showModal(); sinTeclado(); $('fwx').onclick = () => d.close();
    $('fwl').onchange = e => { const v = e.target.value; if (e.target.checked) sel.add(v); else sel.delete(v); $('fwok').disabled = !sel.size; $('fwok').textContent = sel.size ? `Reenviar a ${sel.size}` : 'Reenviar'; };
    $('fwok').onclick = async () => {
      $('fwok').disabled = true; $('fwok').textContent = 'Reenviando…';
      try {
        for (const v of sel) {
          const cid = v.startsWith('c:') ? v.slice(2) : await api.abrirDM(v.slice(2));
          for (const m of M) { const x = { fwd: true }; for (const k of ['texto', 'foto', 'video', 'archivo', 'lista', 'audio', 'ubic', 'contacto']) if (m[k]) x[k] = m[k]; if (m.encuesta) x.texto = 'Encuesta: ' + m.encuesta.p + '\n' + m.encuesta.o.map(o => '• ' + o).join('\n'); await api.enviarMsg(cid, x); }
        }
        d.close(); toast(sel.size === 1 ? 'Reenviado.' : `Reenviado a ${sel.size} chats.`);
      } catch (err) { toast(err.message); $('fwok').disabled = false; $('fwok').textContent = 'Reenviar'; }
    };
  }
  // info del mensaje: quién lo leyó
  function infoMsg(cid, m) {
    const c = chatDe(cid); if (!c) return;
    const t = ms(m.t), otros = (c.miembros || []).filter(u => u !== yo().uid), hora = x => x ? new Date(x).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
    const leyeron = otros.filter(u => !sinLect(u) && ms((c.leido || {})[u]) >= t), lleg = otros.filter(u => !leyeron.includes(u) && Math.max(ms((c.ent || {})[u]) || 0, ms((c.leido || {})[u]) || 0) >= t), falta = otros.filter(u => !leyeron.includes(u) && !lleg.includes(u));
    const d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>Info del mensaje</h2><p class="sub">Enviado ${esc(hora(t))}</p></div><div class="db">
      <div class="q">✓✓ Leído por ${leyeron.length}</div>${leyeron.map(u => `<div class="imem">${avatar(persona(u), 36)}<span><b>${esc(persona(u).nombre)}</b><small>${esc(hora(ms(c.leido[u])))}</small></span></div>`).join('') || '<p class="nota">Nadie todavía.</p>'}
      ${lleg.length ? `<div class="q">✓✓ Le llegó · ${lleg.length}</div>${lleg.map(u => `<div class="imem">${avatar(persona(u), 36)}<span><b>${esc(persona(u).nombre)}</b>${sinLect(u) ? '<small>No muestra cuándo lee</small>' : ''}</span></div>`).join('')}` : ''}
      ${falta.length ? `<div class="q">✓ Enviado, todavía no le llega · ${falta.length}</div>${falta.map(u => `<div class="imem">${avatar(persona(u), 36)}<span><b>${esc(persona(u).nombre)}</b></span></div>`).join('')}` : ''}
      <div class="sep"></div><button class="btn" type="button" id="imx" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('imx').onclick = () => d.close();
  }
  // menciones @ en grupos
  function menciones(cid) {
    const c = chatDe(cid), box = $('cmenl'), ta = $('ctx'); if (!box) return;
    if (!c || c.tipo !== 'grupo') { box.hidden = true; return; }
    const m = ta.value.slice(0, ta.selectionStart).match(/(?:^|\s)@([^\s@]*)$/); if (!m) { box.hidden = true; return; }
    const q = buscable(m[1]), P = (c.miembros || []).filter(u => u !== yo().uid).map(persona).filter(p => !q || buscable(p.nombre).includes(q)).slice(0, 6);
    box.innerHTML = P.map(p => `<button type="button" class="pli" data-mn="${esc(p.nombre.split(' ')[0])}">${avatar(p, 30)}<span><b>${esc(p.nombre)}</b></span></button>`).join('');
    box.hidden = !P.length;
  }
  // nota de voz
  let REC = null;
  // ---- Notas de voz: onda en vivo, revisar antes de mandar, mantener presionado ----
  let REV = null;
  const ondaDe = (cv, B, avance = -1) => {
    if (!cv) return; const w = cv.clientWidth || 200, h = cv.height, x = cv.getContext('2d'), dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.style.height = h + 'px'; } x.setTransform(dpr, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
    const paso = 4.5, n = Math.floor(w / paso), V = avance < 0 ? B.slice(-n) : (() => { const R = []; for (let i = 0; i < n; i++) R.push(B[Math.floor(i * B.length / n)] || 0); return R; })();
    V.forEach((v, i) => { const bh = Math.max(3, Math.min(h - 4, v * (h - 4))), px = (avance < 0 ? w - (V.length - i) * paso : i * paso); x.fillStyle = avance < 0 || i / V.length > avance ? 'rgba(255,255,255,.55)' : '#fff'; x.beginPath(); x.roundRect(px, (h - bh) / 2, 2.6, bh, 1.3); x.fill(); });
  };
  async function grabar(cid, modo = 'libre') {
    if (REC || REV) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Este celular no permite grabar desde la app.'); return; }
    let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { toast('La app no tiene permiso de usar el micrófono. Actívalo en los permisos del navegador.'); return; }
    const tipo = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(st, tipo ? { mimeType: tipo } : undefined), partes = [], t0 = Date.now(), B = [];
    let an = null, ac = null; try { ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaStreamSource(st); an = ac.createAnalyser(); an.fftSize = 512; src.connect(an); } catch (e) {}
    const buf = an ? new Uint8Array(an.fftSize) : null;
    REC = { mr, st, t0, cid, modo, B, ac, fin: 'enviar', iv: setInterval(() => {
      const g = $('cgt'); if (g) g.textContent = durTxt((Date.now() - t0) / 1000);
      if (an) { an.getByteTimeDomainData(buf); let s2 = 0; for (const v of buf) s2 += (v - 128) * (v - 128); B.push(Math.min(1, Math.sqrt(s2 / buf.length) / 38)); } else B.push(0.2 + Math.random() * 0.4);
      ondaDe($('cgw'), B); if (Date.now() - t0 > 5 * 60000) pararGrabacion(false); }, 90) };
    mr.ondataavailable = e => { if (e.data && e.data.size) partes.push(e.data); };
    mr.onstop = async () => {
      const r = REC; REC = null; clearInterval(r.iv); r.st.getTracks().forEach(t => t.stop()); try { r.ac && r.ac.close(); } catch (e) {}
      const dur = (Date.now() - r.t0) / 1000, blob = new Blob(partes, { type: mr.mimeType || 'audio/webm' });
      if (r.fin === 'cancelar' || dur < 0.8) { cerrarGrab(); return; }
      if (r.fin === 'revisar') { revisar(r.cid, blob, dur, r.B); return; }
      cerrarGrab(); mandarAudio(r.cid, blob, dur, r.B);
    };
    mr.start(200); const cg = $('cgra'); cg.hidden = false; cg.className = 'cgra ' + (modo === 'sostener' ? 'sost' : 'libre'); $('cin').classList.add('grabando');
    $('cgt').textContent = '0:00'; $('cgs').textContent = ''; $('cgh').textContent = modo === 'sostener' ? 'Desliza ← para cancelar · suelta para enviar' : 'Toca enviar · o el cuadro para escucharla antes';
    $('cgx').onclick = () => { if (REV) { REV.cierra(); return; } pararGrabacion(true); };
    $('cgok').onclick = () => { if (REV) { const v = REV; REV.cierra(); mandarAudio(v.cid, v.blob, v.dur, v.B); return; } pararGrabacion(false); };
    $('cgst').onclick = () => { if (REV) { REV.toca(); return; } if (REC) { REC.fin = 'revisar'; try { REC.mr.stop(); } catch (e) {} } };
  }
  function revisar(cid, blob, dur, B) {
    const url = URL.createObjectURL(blob), au = new Audio(url), cg = $('cgra'); cg.className = 'cgra revisa'; $('cgh').textContent = 'Escúchala y mándala, o bórrala'; $('cgt').textContent = durTxt(dur);
    let raf = 0; const pinta = () => { ondaDe($('cgw'), B, au.duration ? au.currentTime / au.duration : 0); if (!au.paused) raf = requestAnimationFrame(pinta); };
    au.onended = () => { cg.classList.remove('suena'); cancelAnimationFrame(raf); pinta(); };
    REV = { cid, blob, dur, B, toca: () => { if (au.paused) { au.play().catch(() => {}); cg.classList.add('suena'); pinta(); } else { au.pause(); cg.classList.remove('suena'); } },
      cierra: () => { au.pause(); cancelAnimationFrame(raf); URL.revokeObjectURL(url); REV = null; cerrarGrab(); } };
    pinta();
  }
  // reproductor de notas de voz: la onda se llena al avanzar; tocar la onda salta a ese punto; 1× / 1.5× / 2×
  let AU = null;
  function notaVoz(el, vel) {
    if (vel) { const v = { '1×': 1.5, '1.5×': 2, '2×': 1 }[vel.textContent] || 1; vel.textContent = v + '×'; if (AU && AU.el === el) AU.a.playbackRate = v; return; }
    if (AU && AU.el === el) { if (AU.a.paused) { AU.a.play().catch(() => {}); el.classList.add('suena'); } else { AU.a.pause(); el.classList.remove('suena'); } return; }
    if (AU) { AU.a.pause(); AU.el.classList.remove('suena'); }
    const a = new Audio(el.dataset.au), bars = [...el.querySelectorAll('.cau-o i')], t = el.querySelector('.cau-t'), total = t.textContent;
    a.playbackRate = parseFloat(el.querySelector('.cau-v').textContent) || 1;
    AU = { el, a }; el.classList.add('suena', 'carga');
    const pinta = () => { const p = a.duration ? a.currentTime / a.duration : 0; const k = Math.round(p * bars.length); bars.forEach((b, i) => b.classList.toggle('on', i < k)); t.textContent = a.paused && !a.currentTime ? total : durTxt(a.currentTime); if (!a.paused) requestAnimationFrame(pinta); };
    a.onplaying = () => { el.classList.remove('carga'); pinta(); };
    a.onended = () => { el.classList.remove('suena'); bars.forEach(b => b.classList.remove('on')); t.textContent = total; if (AU && AU.el === el) AU = null; };
    el.querySelector('.cau-o').onclick = ev => { ev.stopPropagation(); const r = ev.currentTarget.getBoundingClientRect(); if (a.duration) a.currentTime = a.duration * Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); pinta(); };
    a.play().catch(() => { el.classList.remove('suena', 'carga'); toast('No se pudo reproducir la nota de voz.'); });
  }
  function cerrarGrab() { const cg = $('cgra'); if (cg) { cg.hidden = true; cg.className = 'cgra'; } const ci = $('cin'); if (ci) ci.classList.remove('grabando'); }
  const ondaTxt = B => { if (!B || !B.length) return ''; const n = 40, mx = Math.max(0.05, ...B); let o = ''; for (let i = 0; i < n; i++) { const a = Math.floor(i * B.length / n), b = Math.max(a + 1, Math.floor((i + 1) * B.length / n)); let v = 0; for (let k = a; k < b; k++) v = Math.max(v, B[k] || 0); o += Math.min(9, Math.round(v / mx * 9)); } return o; };
  async function mandarAudio(cid, blob, dur, B) {
    try { const x = await api.mandarArchivo(cid, blob, { tipo: 'audio', ct: blob.type, dur: Math.round(dur), onda: ondaTxt(B), nombre: 'nota-de-voz.' + (blob.type.includes('mp4') ? 'm4a' : 'webm') }); if (x && x.enCola) { toast('Sin señal: la nota de voz se manda al volver la señal.'); cargarPend(cid); } }
    catch (err) { toast('No se pudo mandar la nota de voz: ' + err.message); }
  }
  function pararGrabacion(cancelar) { if (REV && cancelar) { REV.cierra(); return; } if (!REC) return; REC.fin = cancelar ? 'cancelar' : 'enviar'; try { REC.mr.stop(); } catch (e) {} }
  // ubicación
  function mandarUbicacion(cid) {
    if (!navigator.geolocation) { toast('Este celular no permite compartir la ubicación.'); return; }
    toast('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(async p => {
      try { await api.enviarMsg(cid, { ubic: { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0) } }); } catch (err) { toast(err.message); }
    }, e => toast(e.code === 1 ? 'La app no tiene permiso de ver tu ubicación. Actívalo en los permisos del navegador.' : 'No se pudo saber tu ubicación.'), { enableHighAccuracy: true, timeout: 15000 });
  }
  // tarjeta de contacto (alguien del equipo)
  function mandarContacto(cid) {
    const d = $('dlg'), P = (DIR || []).filter(p => p.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre));
    d.innerHTML = `<div class="dh"><h2>Mandar contacto</h2></div><div class="db"><div class="pls" id="ctl">${P.map(p => `<button type="button" class="pli" data-u="${esc(p.uid)}">${avatar(p, 38)}<span><b>${esc(p.nombre)}</b><small>${esc(p.puesto || '')}</small></span></button>`).join('')}</div>
      <div class="sep"></div><button class="btn" type="button" id="ctx2" style="width:100%">Cancelar</button></div>`;
    d.showModal(); sinTeclado(); $('ctx2').onclick = () => d.close();
    $('ctl').onclick = async e => { const b = e.target.closest('[data-u]'); if (!b) return; const p = persona(b.dataset.u); d.close(); try { await api.enviarMsg(cid, { contacto: { uid: p.uid, nombre: p.nombre, puesto: p.puesto || '' } }); } catch (err) { toast(err.message); } };
  }
  // encuestas
  function crearEncuesta(cid) {
    const d = $('dlg'); let n = 2;
    const op = k => `<label class="f">Opción ${k + 1}<input data-op="${k}" maxlength="80" autocomplete="off"></label>`;
    d.innerHTML = `<div class="dh"><h2>${fig('encuesta')} Encuesta</h2></div><form class="db" id="enf" novalidate>
      <label class="f">Pregunta<input id="enp" maxlength="140" autocomplete="off" placeholder="¿Qué día hacemos el inventario?"></label>
      <div id="eno">${op(0)}${op(1)}</div><button class="lk" type="button" id="ena">+ Agregar opción</button>
      <label class="tog"><input type="checkbox" id="enm"><span><b>Se pueden elegir varias</b></span></label>
      <p class="err" id="ene"></p><div class="acc"><button class="btn" type="button" id="enx">Cancelar</button><button class="btn pri" id="enok">Mandar</button></div></form>`;
    d.showModal(); $('enx').onclick = () => d.close();
    $('ena').onclick = () => { if (n >= 10) return; $('eno').insertAdjacentHTML('beforeend', op(n++)); };
    $('enf').onsubmit = async e => {
      e.preventDefault(); const p = $('enp').value.trim(), o = [...d.querySelectorAll('[data-op]')].map(x => x.value.trim()).filter(Boolean);
      if (!p) { $('ene').textContent = 'Escribe la pregunta.'; return; }
      if (o.length < 2) { $('ene').textContent = 'Pon al menos dos opciones.'; return; }
      d.close(); try { await api.enviarMsg(cid, { encuesta: { p, o, multi: $('enm').checked } }); } catch (err) { toast(err.message); }
    };
  }
  // ---- Eventos: tarjeta con fecha, "Voy / No voy" y recordatorio 15 minutos antes ----
  function crearEvento(cid) {
    const d = $('dlg'), m9 = new Date(); m9.setDate(m9.getDate() + 1); m9.setHours(9, 0, 0, 0);
    d.innerHTML = `<div class="dh"><h2>Nuevo evento</h2><p class="sub">A todos les llega un recordatorio 15 minutos antes.</p></div><form class="db" id="evf" novalidate>
      <label class="f">Qué<input id="evt" maxlength="80" autocomplete="off" placeholder="Inventario de temporada"></label>
      <label class="pgl">Cuándo<input type="datetime-local" id="evc" value="${aLocal(+m9)}" min="${aLocal(Date.now())}"></label>
      <label class="f">Dónde (opcional)<input id="evl" maxlength="80" autocomplete="off" placeholder="Bodega Veracruz"></label>
      <label class="f">Nota (opcional)<input id="evn" maxlength="200" autocomplete="off"></label>
      <p class="err" id="eve"></p><div class="acc"><button class="btn" type="button" id="evx">Cancelar</button><button class="btn pri">Mandar</button></div></form>`;
    d.showModal(); $('evx').onclick = () => d.close();
    $('evf').onsubmit = async e => {
      e.preventDefault(); const titulo = $('evt').value.trim(), cuando = +new Date($('evc').value);
      if (!titulo) { $('eve').textContent = 'Escribe de qué es el evento.'; return; }
      if (!cuando || cuando < Date.now()) { $('eve').textContent = 'Elige una fecha que todavía no pase.'; return; }
      d.close(); try { await api.enviarMsg(cid, { evento: { titulo, cuando, lugar: $('evl').value.trim(), nota: $('evn').value.trim() } }); } catch (err) { toast(err.message); }
    };
  }
  function eventoHTML(m, me) {
    const e = m.evento, A = m.asisten || {}, mio2 = A[me.uid], d = new Date(+e.cuando), paso = +e.cuando < Date.now();
    const si = Object.keys(A).filter(u => A[u] === 'si'), no = Object.keys(A).filter(u => A[u] === 'no');
    const nombres = L => L.map(u => esc(u === me.uid ? 'Tú' : persona(u).nombre.split(' ')[0])).join(', ');
    return `<div class="cev${paso ? ' paso' : ''}"><div class="cevf"><small>${d.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '')}</small></div>
      <div class="cevt"><b>${esc(e.titulo)}</b><small>${fig('reloj')} ${d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}${e.lugar ? ' · ' + fig('ubicacion') + ' ' + esc(e.lugar) : ''}</small>${e.nota ? `<span>${esc(e.nota)}</span>` : ''}</div></div>
      ${paso ? '<small class="cevn">Ya pasó</small>' : `<div class="cevb"><button type="button" class="${mio2 === 'si' ? 'on' : ''}" data-ev="si">✓ Voy</button><button type="button" class="${mio2 === 'no' ? 'on no' : ''}" data-ev="no">No voy</button></div>`}
      ${si.length || no.length ? `<small class="cevn">${si.length ? `Van: ${nombres(si)}` : ''}${si.length && no.length ? ' · ' : ''}${no.length ? `No van: ${nombres(no)}` : ''}</small>` : ''}`;
  }
  // recordatorio con la app abierta (con la app cerrada lo manda el servicio)
  function revisarEventos() {
    if (!CH) return; const ahora = Date.now();
    for (const c of CH) for (const e of c.eventos || []) {
      if (e.cuando - ahora > 15 * 60000 || e.cuando < ahora - 60000) continue;
      const k = 'ev:' + e.mid; if (pref(k)) continue; setPref(k, '1');
      const txt = `${e.titulo} · ${new Date(e.cuando).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}`;
      tono('pop'); toast('Recordatorio: ' + txt); if (cx.notificar) cx.notificar('Recordatorio: ' + e.titulo, 'Empieza a las ' + new Date(e.cuando).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) + ' · ' + nombreChat(c), '#chat=' + encodeURIComponent(c.id), 'ev-' + e.mid);
    }
  }
  // ---- Stickers propios: de una foto (recorte redondo con borde blanco) o de una frase (etiqueta de la marca) ----
  const STK_K = 'stickers', FRASES = ['¡Listo!', 'Gracias', 'Voy', 'En camino', 'Ya llegó', 'Buen día', 'Revisando…', '¡Excelente!', 'Un momento', 'Va'];
  const misStk = () => { try { return JSON.parse(pref(STK_K, '[]')); } catch (e) { return []; } };
  const favStk = () => { try { return JSON.parse(pref('stkfav', '[]')); } catch (e) { return []; } };
  const togFavStk = src => { const L = favStk(), ya = L.includes(src); setPref('stkfav', JSON.stringify(ya ? L.filter(x => x !== src) : [src, ...L].slice(0, 30))); return !ya; };
  // Hoja que sube desde abajo (se cierra tocando afuera, con la X o deslizándola hacia abajo)
  function hoja(html, alAbrir) {
    const bg = document.createElement('div'); bg.className = 'hojabg';
    const h = document.createElement('div'); h.className = 'hoja'; h.setAttribute('role', 'dialog');
    h.innerHTML = `<div class="hjm" aria-hidden="true"></div><button type="button" class="hjx" aria-label="Cerrar">${SVGX}</button>${html}`;
    document.body.append(bg, h); requestAnimationFrame(() => { bg.classList.add('on'); h.classList.add('on'); });
    const cierra = () => { h.classList.remove('on'); bg.classList.remove('on'); h.style.transform = ''; setTimeout(() => { h.remove(); bg.remove(); }, 260); removeEventListener('hashchange', cierra); };
    bg.onclick = cierra; h.querySelector('.hjx').onclick = cierra; addEventListener('hashchange', cierra);
    let y0 = 0, dy = 0;
    h.addEventListener('touchstart', e => { if (h.scrollTop > 0) { y0 = -1; return; } y0 = e.touches[0].clientY; dy = 0; h.style.transition = 'none'; }, { passive: true });
    h.addEventListener('touchmove', e => { if (y0 < 0) return; dy = Math.max(0, e.touches[0].clientY - y0); h.style.transform = `translateY(${dy}px)`; }, { passive: true });
    h.addEventListener('touchend', () => { h.style.transition = ''; if (y0 >= 0 && dy > 90) cierra(); else h.style.transform = ''; y0 = 0; });
    if (alAbrir) alAbrir(h, cierra);
    return cierra;
  }
  function hojaSticker(cid, src) {
    const fav = favStk().includes(src), mio2 = misStk().includes(src);
    const op = (k, ic, t) => `<button type="button" class="hjo" data-o="${k}"><span>${ic}</span>${t}</button>`;
    const I = {
      star: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
      starOn: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
      add: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="6.5" width="13" height="13" rx="3"/><path d="M8 3.5h9.5a3 3 0 0 1 3 3V16M10 13h0M17 16v5M14.5 18.5h5"/></svg>',
      edit: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/></svg>',
      nuevo: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12.5V7A3.5 3.5 0 0 0 16.5 3.5h-9A3.5 3.5 0 0 0 4 7v9.5A3.5 3.5 0 0 0 7.5 20H12z"/><path d="M12 20a8 8 0 0 0 8-8h-4.5A3.5 3.5 0 0 0 12 15.5z"/></svg>',
      ver: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>',
    };
    hoja(`<div class="hjst"><img src="${esc(src)}" alt="Sticker"></div><p class="hjsub">${mio2 ? 'Está en tus stickers' : 'Sticker de este chat'}</p><div class="hjl">
      ${op('fav', fav ? I.starOn : I.star, fav ? 'Quitar de favoritos' : 'Agregar a favoritos')}
      ${mio2 ? '' : op('guardar', I.add, 'Guardar en mis stickers')}
      ${op('editar', I.edit, 'Editar: ponerle texto')}
      ${op('crear', I.nuevo, 'Crear el tuyo')}
      ${op('ver', I.ver, 'Ver mis stickers')}</div>`, (h, cierra) => {
      h.querySelector('.hjl').onclick = e => { const b = e.target.closest('[data-o]'); if (!b) return; const k = b.dataset.o;
        if (k === 'fav') { const on = togFavStk(src); if (on && !misStk().includes(src)) guardaStk(src); toast(on ? 'Agregado a favoritos.' : 'Quitado de favoritos.'); cierra(); }
        else if (k === 'guardar') { guardaStk(src); toast('Guardado en tus stickers.'); cierra(); }
        else if (k === 'editar') { cierra(); editarSticker(cid, src); }
        else if (k === 'crear') { cierra(); stickers(cid, 'crear'); }
        else if (k === 'ver') { cierra(); stickers(cid, 'mios'); } };
    });
  }
  // Editar: escribir un texto encima del sticker (sale uno nuevo; el original no cambia)
  function editarSticker(cid, src) {
    hoja(`<div class="hjst"><canvas id="ske" width="320" height="320"></canvas></div><form class="sfr hjf" id="skf"><input id="skt" maxlength="30" placeholder="Escribe un texto" autocomplete="off"><button class="btn pri sm">Listo</button></form>`, (h, cierra) => {
      const cv = h.querySelector('#ske'), g = cv.getContext('2d'), im = new Image(), fam = getComputedStyle(document.body).fontFamily;
      const pinta = () => { g.clearRect(0, 0, 320, 320); g.drawImage(im, 0, 0, 320, 320); const t = h.querySelector('#skt').value.trim(); if (!t) return;
        let fs = 46; g.font = `900 ${fs}px ${fam}`; while (g.measureText(t).width > 290 && fs > 20) { fs -= 2; g.font = `900 ${fs}px ${fam}`; }
        g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.fillStyle = '#fff'; g.fillText(t, 160, 300 - fs * 0.2); g.shadowColor = 'transparent'; };
      im.onload = pinta; im.src = src;
      h.querySelector('#skt').oninput = pinta;
      h.querySelector('#skf').onsubmit = e => { e.preventDefault(); if (!h.querySelector('#skt').value.trim()) return; const n = aSrc(cv); guardaStk(n); cierra(); api.enviarMsg(cid, { sticker: { src: n } }).catch(err => toast(err.message)); };
      setTimeout(() => h.querySelector('#skt').focus(), 300);
    });
  }
  const guardaStk = src => { const L = misStk().filter(x => x !== src); L.unshift(src); setPref(STK_K, JSON.stringify(L.slice(0, 40))); };
  const colorAc = () => getComputedStyle(document.documentElement).getPropertyValue('--blk').trim() || '#011B51';
  const lienzo = () => { const c = document.createElement('canvas'); c.width = c.height = 320; return [c, c.getContext('2d')]; };
  const aSrc = c => { const w = c.toDataURL('image/webp', 0.86); return w.startsWith('data:image/webp') ? w : c.toDataURL('image/png'); };
  function stkFrase(t, color) {
    const [c, g] = lienzo(), fam = getComputedStyle(document.body).fontFamily;
    g.translate(160, 160); g.rotate(-0.07);
    let fs = 64, L; const ajusta = () => { g.font = `800 ${fs}px ${fam}`; const pal = t.split(' '); L = ['']; for (const p of pal) { const n = (L[L.length - 1] + ' ' + p).trim(); if (g.measureText(n).width > 230 && L[L.length - 1]) L.push(p); else L[L.length - 1] = n; } };
    ajusta(); while ((L.length * fs * 1.1 > 200 || L.some(x => g.measureText(x).width > 250)) && fs > 26) { fs -= 4; ajusta(); }
    const h = L.length * fs * 1.12 + 56, w = Math.min(290, Math.max(...L.map(x => g.measureText(x).width)) + 64);
    const caja = (pad, r) => { g.beginPath(); g.roundRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2, r + pad); };
    g.shadowColor = 'rgba(1,27,81,.28)'; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = color; caja(0, 26); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    L.forEach((x, i) => g.fillText(x, 0, (i - (L.length - 1) / 2) * fs * 1.12 + 2));
    return aSrc(c);
  }
  async function stkFoto(file) {
    const b = await createImageBitmap(file), [c, g] = lienzo(), lado = Math.min(b.width, b.height);
    g.save(); g.shadowColor = 'rgba(1,27,81,.28)'; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = '#000'; g.beginPath(); g.arc(160, 158, 140, 0, 7); g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(160, 158, 140, 0, 7); g.clip();
    g.drawImage(b, (b.width - lado) / 2, (b.height - lado) / 2, lado, lado, 20, 18, 280, 280); g.restore();
    return aSrc(c);
  }
  // Crear sticker: cámara, solo texto o una foto de la galería → editor (recorte automático, texto, lápiz, emojis)
  function crearSticker(cid) {
    const b = (k, ic, t) => `<label class="hjcb" data-k="${k}">${k === 'txt' ? '' : `<input type="file" accept="image/*"${k === 'cam' ? ' capture="environment"' : ''} hidden>`}<span>${ic}</span>${t}</label>`;
    hoja(`<h3 class="hjt">Crear sticker</h3><div class="hjcr">${b('cam', '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.6"/></svg>', 'Cámara')}${b('txt', '<b style="font-size:21px">Aa</b>', 'Texto')}${b('gal', IC2.gal, 'Galería')}</div>
      <p class="hjsub">Con una foto, el objeto se recorta solo. Luego le puedes poner texto, dibujar o agregar emojis.</p>`, (h, cierra) => {
      const abre = foto => { cierra(); import('./stickers.js').then(m => m.editorSticker({ foto, toast, emojis: EMOJIS, misStk, alListo: src => { guardaStk(src); api.enviarMsg(cid, { sticker: { src } }).catch(err => toast(err.message)); } })).catch(() => toast('No se pudo abrir el editor.')); };
      h.querySelectorAll('input[type=file]').forEach(i => i.onchange = () => { const f = i.files[0]; if (f) abre(f); });
      h.querySelector('[data-k="txt"]').onclick = () => abre(null);
    });
  }
  function stickers(cid, ir) {
    if (ir === 'crear') return crearSticker(cid);
    const d = $('dlg'); let tab = ir === 'crear' || ir === 'mios' ? 'mios' : favStk().length ? 'fav' : misStk().length ? 'mios' : 'frases';
    const pinta = () => {
      const L = tab === 'fav' ? favStk() : tab === 'mios' ? misStk() : FRASES.map(f => stkFrase(f, colorAc()));
      d.innerHTML = `<div class="dh"><h2>Stickers</h2></div><div class="db">
        <div class="chips stab" role="tablist">${favStk().length ? `<button type="button" class="chip" role="tab" data-t="fav" aria-selected="${tab === 'fav'}" aria-pressed="${tab === 'fav'}">${fig('estrella')} Favoritos</button>` : ''}<button type="button" class="chip" role="tab" data-t="mios" aria-selected="${tab === 'mios'}" aria-pressed="${tab === 'mios'}">Mis stickers</button><button type="button" class="chip" role="tab" data-t="frases" aria-selected="${tab === 'frases'}" aria-pressed="${tab === 'frases'}">Frases</button></div>
        <div class="sgr">${tab === 'mios' ? `<button type="button" class="snew" id="stcr"><span>＋</span><small>Crear sticker</small></button>` : ''}${L.map(x => `<button type="button" class="sit" data-s="${esc(x)}"><img src="${esc(x)}" alt="Sticker"></button>`).join('')}</div>
        ${tab === 'frases' ? `<form class="sfr" id="sfr"><input id="sft" maxlength="40" placeholder="Escribe tu frase" autocomplete="off"><button class="btn pri sm">Crear</button></form>` : L.length ? '' : '<p class="nota">Crea stickers con tus fotos o guarda los que te manden (mantén presionado uno y elige “Guardar sticker”).</p>'}
        <div class="acc"><button class="btn" type="button" id="stx">Cerrar</button></div></div>`;
      $('stx').onclick = () => d.close();
      d.querySelector('.stab').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; pinta(); } };
      d.querySelector('.sgr').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; d.close(); manda(b.dataset.s); };
      if ($('stcr')) $('stcr').onclick = () => { d.close(); crearSticker(cid); };
      if ($('sfr')) $('sfr').onsubmit = e => { e.preventDefault(); const t = $('sft').value.trim(); if (!t) return; const src = stkFrase(t, colorAc()); guardaStk(src); d.close(); manda(src); };
    };
    const manda = src => { if (src.length > 180000) { toast('Ese sticker pesa mucho.'); return; } if (tab === 'frases') guardaStk(src); api.enviarMsg(cid, { sticker: { src } }).catch(err => toast(err.message)); };
    pinta(); d.showModal();
    if (ir === 'crear') { d.close(); crearSticker(cid); }
  }
  function encuestaHTML(m, me) {
    const e = m.encuesta, V = m.votos || {}, mis = V[me.uid] || [], tot = Object.keys(V).length;
    const cuenta = e.o.map((_, k) => Object.values(V).filter(v => (v || []).includes(k)).length), mx = Math.max(1, ...cuenta);
    return `<div class="cenc"><b>${fig('encuesta')} ${esc(e.p)}</b><small>${e.multi ? 'Elige una o varias' : 'Elige una'} · ${tot} ${tot === 1 ? 'voto' : 'votos'}</small>` +
      e.o.map((o, k) => `<button type="button" class="ceop${mis.includes(k) ? ' on' : ''}" data-vo="${k}"><span class="cec">${mis.includes(k) ? '✓' : ''}</span><span class="cet">${esc(o)}</span><b>${cuenta[k]}</b><i style="width:${Math.round(cuenta[k] / mx * 100)}%"></i></button>`).join('') +
      (tot ? `<small class="cevs">${Object.keys(V).map(u => esc(u === me.uid ? 'Tú' : persona(u).nombre.split(' ')[0])).join(', ')}</small>` : '') + '</div>';
  }
  function votarEn(cid, mid, k) {
    const m = (MSG || []).find(x => x.id === mid); if (!m || !m.encuesta) return;
    const mis = ((m.votos || {})[yo().uid] || []).slice(), i = mis.indexOf(k);
    const nuevo = m.encuesta.multi ? (i >= 0 ? mis.filter(x => x !== k) : [...mis, k]) : (i >= 0 ? [] : [k]);
    api.votar(cid, mid, nuevo).catch(err => toast(err.message));
  }
  // salir de un grupo
  function salirDe(cid) {
    const c = chatDe(cid), d = $('dlg');
    d.innerHTML = `<div class="dh"><h2>¿Salir de «${esc(c ? c.nombre || 'Grupo' : 'Grupo')}»?</h2><p class="sub">Ya no recibirás sus mensajes. El encargado puede volver a agregarte.</p></div><div class="db">
      <div class="acc"><button class="btn" type="button" id="sgx">Cancelar</button><button class="btn dan pri" type="button" id="sgok">Salir</button></div></div>`;
    d.showModal(); $('sgx').onclick = () => d.close();
    $('sgok').onclick = async () => { d.close(); try { await api.salirGrupo(cid); cerrarInfo(); location.hash = 'chat'; toast('Saliste del grupo.'); } catch (err) { toast(err.message); } };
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
  // Algo compartido hacia la app (desde la galería, WhatsApp, etc.): se elige a qué chat mandarlo
  function compartirEntrante(L) {
    L = (L || []).filter(Boolean); if (!L.length) return;
    if (!CH || !DIR) { setTimeout(() => compartirEntrante(L), 800); return; }
    const d = $('dlg'), me = yo(), chats = [...CH].sort((a, b) => ms(b.ult && b.ult.t) - ms(a.ult && a.ult.t));
    const n = L.length, txt = L.find(x => x.texto);
    d.innerHTML = `<div class="dh"><h2>Mandar a…</h2><p class="sub">${n === 1 && txt ? 'Texto compartido' : n + (n === 1 ? ' archivo compartido' : ' archivos compartidos')}</p></div><div class="db"><div class="pls" id="shl">
      ${chats.map(c => `<button type="button" class="pli" data-c="${esc(c.id)}">${avChat(c, 38)}<span><b>${esc(nombreChat(c))}</b><small>${c.tipo === 'grupo' ? 'Grupo' : esc(otroDe(c).puesto || '')}</small></span></button>`).join('') || '<p class="nota">Todavía no tienes chats.</p>'}</div>
      <div class="sep"></div><button class="btn" type="button" id="shx" style="width:100%">Cancelar</button></div>`;
    d.showModal(); sinTeclado(); $('shx').onclick = () => d.close();
    $('shl').onclick = async e => {
      const b = e.target.closest('[data-c]'); if (!b) return; const cid = b.dataset.c; d.close();
      location.hash = 'chat=' + encodeURIComponent(cid);
      for (const x of L) {
        try {
          if (x.texto) { await api.enviarMsg(cid, { texto: String(x.texto).slice(0, 4000) }); continue; }
          const bin = atob(x.datos), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          const blob = new Blob([u8], { type: x.tipo || 'application/octet-stream' }), tipo = /^image\//.test(x.tipo) ? 'foto' : /^video\//.test(x.tipo) ? 'video' : 'archivo';
          const z = { tipo, nombre: x.nombre || '', ct: x.tipo || '' };
          if (tipo === 'foto') { try { const bm = await createImageBitmap(blob); z.w = bm.width; z.h = bm.height; } catch (q) {} }
          const r = await api.mandarArchivo(cid, blob, z); if (r && r.enCola) cargarPend(cid);
        } catch (err) { toast(err.message); }
      }
    };
  }
  return { persona, alEntrar, noLeidos, vChats, dChats, vConv, dConv, alSalirConv, abierto: () => cidAbierto, ajustesHTML, ajustesBind, compartirEntrante, enLinea: uid => enLinea(persona(uid)), escribirA: async uid => { location.hash = 'chat=' + encodeURIComponent(await api.abrirDM(uid)); } };
}
