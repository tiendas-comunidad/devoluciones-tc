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

  // ---- lista de conversaciones ----
  let verArch = false;
  function vChats() {
    cx.main.innerHTML = `<section class="wrap narrow"><div class="thead"><div><h1>Chat</h1></div>
      <div class="acc"><a class="btn" href="#perfil=chats" aria-label="Ajustes de chat" title="Ajustes de chat">⚙</a><button class="btn" type="button" id="chn">${ICO.nuevo}Nuevo chat</button>${yo().jefe ? `<button class="btn" type="button" id="chg">${ICO.nuevo}Grupo</button>` : ''}</div></div>
      <div class="srch" style="margin:0 0 12px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="chq" type="search" placeholder="Buscar chat" aria-label="Buscar chat" autocomplete="off"></div>
      <div id="chl" class="chl"></div></section>`;
    $('chn').onclick = elegirPersona;
    if ($('chg')) $('chg').onclick = () => editorGrupo(null);
    $('chq').oninput = dChats;
    $('chl').onclick = e => {
      const m = e.target.closest('[data-cm]'); if (m) { e.stopPropagation(); menuFila(m.dataset.cm); return; }
      if (e.target.closest('#charc')) { verArch = !verArch; dChats(); return; }
      const r = e.target.closest('[data-ir]'); if (r) location.hash = 'chat=' + encodeURIComponent(r.dataset.ir);
    };
    $('chl').oncontextmenu = e => { const r = e.target.closest('[data-ir]'); if (r) { e.preventDefault(); menuFila(r.dataset.ir); } };
  }
  function filaChat(c) {
    const u = c.ult || {}, nl = noLeido(c), quien = c.tipo === 'grupo' && u.de ? (u.de === yo().uid ? 'Tú' : String(u.deNombre || '').split(' ')[0]) + ': ' : (u.de === yo().uid ? 'Tú: ' : '');
    const vacio = ms(mio(c, 'borrado')) >= ms(u.t);
    return `<div class="chi${nl ? ' nl' : ''}" data-ir="${esc(c.id)}" role="link" tabindex="0">${avChat(c, 50)}<div class="chm"><div class="chr"><b>${esc(nombreChat(c))}</b><span>${u.t && !vacio ? horaCorta(ms(u.t)) : ''}</span></div>
      <div class="chr"><small>${esc(vacio ? '' : quien + (u.texto || (c.tipo === 'grupo' ? (c.miembros || []).length + ' miembros' : '')))}</small>${silenciado(c) ? '<i class="chs" title="Silenciado">🔕</i>' : ''}${mio(c, 'fijo') ? '<i class="chs" title="Anclado">📌</i>' : ''}${nl ? '<i class="chd" aria-label="Sin leer"></i>' : ''}</div></div>
      <button type="button" class="chx" data-cm="${esc(c.id)}" aria-label="Opciones de ${esc(nombreChat(c))}">⋯</button></div>`;
  }
  function dChats() {
    const box = $('chl'); if (!box) return;
    if (!CH || !DIR) { box.innerHTML = '<div class="cargando"><span class="spin"></span>Cargando…</div>'; return; }
    const q = (($('chq') && $('chq').value) || '').trim().toLowerCase();
    const T = c => ms(c.ult && c.ult.t) || ms(c.creado);
    const L = [...CH].filter(c => (c.tipo === 'grupo' || c.ult) && (!q || nombreChat(c).toLowerCase().includes(q))).sort((a, b) => (!!mio(b, 'fijo') - !!mio(a, 'fijo')) || T(b) - T(a));
    const A = L.filter(c => !mio(c, 'archivado')), R = L.filter(c => mio(c, 'archivado'));
    box.innerHTML = (A.length ? A.map(filaChat).join('') : (R.length ? '' : `<div class="vacio"><b>${q ? 'Ningún chat coincide.' : 'Todavía no tienes conversaciones.'}</b>${q ? '' : 'Toca "Nuevo chat" para escribirle a alguien del equipo.'}</div>`))
      + (R.length ? `<button type="button" class="charc" id="charc">📦 Archivados · ${R.length}<span>${verArch ? 'Ocultar' : 'Ver'}</span></button>${verArch ? R.map(filaChat).join('') : ''}` : '');
  }
  // Opciones de un chat (en la lista o en la conversación)
  function menuFila(cid) {
    const c = chatDe(cid), d = $('dlg'); if (!c) return;
    const b = (id, t) => `<button class="btn" type="button" id="${id}" style="width:100%;margin-top:8px">${t}</button>`;
    d.innerHTML = `<div class="dh"><h2>${esc(nombreChat(c))}</h2></div><div class="db" style="padding-top:0">
      ${b('fa1', mio(c, 'fijo') ? '📌 Desanclar chat' : '📌 Anclar arriba')}${b('fa2', silenciado(c) ? '🔔 Activar avisos' : '🔕 Silenciar…')}
      ${b('fa3', noLeido(c) ? '✓ Marcar como leído' : '● Marcar como no leído')}${b('fa4', mio(c, 'archivado') ? '📤 Sacar de archivados' : '📦 Archivar chat')}
      ${b('fa5', '🧹 Vaciar chat (solo para mí)')}
      <div class="sep"></div><button class="btn" type="button" id="fax" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('fax').onclick = () => d.close();
    const hecho = (p, t) => { d.close(); Promise.resolve(p).then(() => t && toast(t)).catch(e => toast(e.message)); };
    $('fa1').onclick = () => hecho(api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true), mio(c, 'fijo') ? 'Chat desanclado.' : 'Chat anclado arriba.');
    $('fa2').onclick = () => { if (silenciado(c)) hecho(api.silenciarChat(cid, false), 'Avisos activados.'); else { d.close(); elegirSilencio(cid); } };
    $('fa3').onclick = () => hecho(noLeido(c) ? api.leerChat(cid) : api.ajusteChat(cid, 'nl', true));
    $('fa4').onclick = () => hecho(api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true), mio(c, 'archivado') ? 'Chat fuera de archivados.' : 'Chat archivado.');
    $('fa5').onclick = () => { d.close(); vaciar(cid); };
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
    pinta(); d.showModal(); $('pq').oninput = pinta; $('pcer').onclick = () => d.close();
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
    d.showModal(); $('gc').onclick = () => d.close();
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
  const irA = mid => { const box = $('cmsgs'), t = box && box.querySelector(`[data-mid="${CSS.escape(mid)}"]`); if (!t) { toast('Ese mensaje ya no está entre los últimos cargados.'); return; } t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1400); };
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
    cidAbierto = cid; MSG = null; vistoHasta = 0; RESP = null; BUS = '';
    if (paraMsgs) paraMsgs(); paraMsgs = api.watchMsgs(cid, v => { MSG = v; dConv(cid); }, err => { const m = $('cmsgs'); if (m) m.innerHTML = `<div class="aviso err">${esc(err)}</div>`; });
    document.body.classList.add('enconv');
    cx.main.innerHTML = `<section class="conv lt-${pref('letra', 'n')}"><header class="ch"><a class="lk mo" href="#chat" aria-label="Regresar al chat">${ICO.atras}</a><div id="chh" class="chh"></div>
      <button class="lk mo" type="button" id="chmenu" aria-label="Opciones del chat">${ICO.mas}</button></header>
      <div class="cbus" id="cbus" hidden><input id="cbq" type="search" placeholder="Buscar en este chat" aria-label="Buscar en este chat" autocomplete="off"><span id="cbn"></span><button type="button" class="lk mo" id="cbx" aria-label="Cerrar búsqueda">✕</button></div>
      <div class="cfij" id="cfij" hidden></div>
      <div class="cmsgs" id="cmsgs"><div class="cargando"><span class="spin"></span>Cargando…</div></div>
      <div class="crep" id="crep" hidden></div>
      <form class="cin" id="cin"><button class="lk mo" type="button" id="cad" aria-label="Adjuntar">${ICO.clip}</button><button class="lk mo" type="button" id="cfo" aria-label="Tomar foto">${ICO.foto}</button>
        <textarea id="ctx" rows="1" placeholder="Escribe un mensaje" aria-label="Mensaje"></textarea><button class="btn pri cenv" id="cenv" aria-label="Enviar">${ICO.enviar}</button>
        <input type="file" id="cff" accept="image/*" capture="environment" hidden><input type="file" id="cfv" accept="video/*" capture="environment" hidden>
        <input type="file" id="cfg" accept="image/*,video/*" hidden><input type="file" id="cfa" hidden></form></section>`;
    ponFondo();
    const ta = $('ctx');
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
    const conEnter = () => { const v = pref('enter'); return v ? v === '1' : !/Android|iPhone|iPad/i.test(navigator.userAgent); };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && conEnter()) { e.preventDefault(); $('cin').requestSubmit(); } };
    $('cbq').oninput = () => { BUS = $('cbq').value.trim().toLowerCase(); $('cmsgs').dataset.h = ''; dConv(cid); };
    $('cbx').onclick = () => { BUS = ''; $('cbq').value = ''; $('cbus').hidden = true; $('cmsgs').dataset.h = ''; dConv(cid); };
    $('cfij').onclick = e => { if (e.target.closest('#cfx')) { api.fijarMsg(cid, null).catch(err => toast(err.message)); return; } const c = chatDe(cid); if (c && c.fijado) irA(c.fijado.id); };
    $('cin').onsubmit = async e => {
      e.preventDefault(); const t = ta.value.trim(); if (!t) return;
      const resp = RESP; ta.value = ''; ta.style.height = 'auto'; RESP = null; $('crep').hidden = true;
      try { await api.enviarMsg(cid, { texto: t, ...(resp ? { resp } : {}) }); } catch (err) { toast(err.message); ta.value = t; }
    };
    ['cff', 'cfv', 'cfg', 'cfa'].forEach(k => { $(k).onchange = () => { const f = $(k).files[0]; $(k).value = ''; if (f) previaArchivo(cid, f); }; });
    $('cfo').onclick = () => $('cff').click();
    $('cad').onclick = () => adjuntar(cid);
    $('chmenu').onclick = () => menuChat(cid);
    const box = $('cmsgs');
    // fotos que ya se borraron (pasan 30 días): se cambia por un aviso
    box.addEventListener('error', e => { const im = e.target; if (!/^(IMG|VIDEO)$/.test(im.tagName)) return; const b = im.closest('.cfoto,.cvid'); if (b) b.outerHTML = '<div class="fvenc">📷 Foto vencida (se borran a los 30 días)</div>'; }, true);
    box.onclick = e => {
      const im = e.target.closest('[data-foto]'); if (im) { verFoto(im.dataset.foto); return; }
      const q = e.target.closest('[data-ir]'); if (q) { irA(q.dataset.ir); return; }
      if (e.target.closest('a,video,button')) return;
      const bm = e.target.closest('.bm'); if (bm) accionesMsg(cid, bm.dataset.mid);
    };
    // deslizar un mensaje hacia la derecha = responder (como WhatsApp)
    let tx = 0, ty = 0, el = null, dx = 0;
    box.addEventListener('touchstart', e => { el = e.target.closest('.bm'); tx = e.touches[0].clientX; ty = e.touches[0].clientY; dx = 0; }, { passive: true });
    box.addEventListener('touchmove', e => { if (!el) return; const x = e.touches[0].clientX - tx, y = e.touches[0].clientY - ty; if (Math.abs(y) > 30 && dx < 10) { el = null; return; } dx = Math.max(0, Math.min(80, x)); el.style.transform = `translateX(${dx}px)`; el.classList.toggle('arr', dx > 55); }, { passive: true });
    box.addEventListener('touchend', () => { if (!el) return; const m = el; m.style.transform = ''; m.classList.remove('arr'); if (dx > 55) { const x = (MSG || []).find(y => y.id === m.dataset.mid); if (x) responder(x); } el = null; });
    clearInterval(vConv.t); vConv.t = setInterval(() => { if (cidAbierto === cid) dConv(cid); else clearInterval(vConv.t); }, 30000);
    dConv(cid);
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
    if (!MSG) return;
    const box = $('cmsgs'), abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    const otros = c ? (c.miembros || []).filter(u => u !== me.uid) : [], leidoTodos = otros.length ? Math.min(...otros.map(u => ms((c.leido || {})[u]) || 0)) : 0;
    const favs = new Set(mio(c, 'fav') || []);
    let L = visibles(c); const total = L.length;
    if (BUS) L = L.filter(m => String(m.texto || (m.archivo && m.archivo.nombre) || '').toLowerCase().includes(BUS));
    if ($('cbn')) $('cbn').textContent = BUS ? `${L.length} de ${total}` : '';
    let dia = '', html = '', ant = '';
    for (const m of L) {
      const t = ms(m.t) || Date.now(), dd = diaLargo(t);
      if (dd !== dia) { dia = dd; ant = ''; html += `<div class="cdia"><span>${esc(dd)}</span></div>`; }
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
      const tick = propio && !m.borrado ? (m.t && ms(m.t) <= leidoTodos ? '<i class="tk lei" title="Leído">✓✓</i>' : m.t ? '<i class="tk" title="Enviado">✓</i>' : '<i class="tk" title="Enviando">🕓</i>') : '';
      const meta = `${favs.has(m.id) ? '⭐ ' : ''}${m.editado && !m.borrado ? 'Editado · ' : ''}${new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}${tick}`;
      const esp = Math.round(meta.replace(/<[^>]+>/g, '').length * 6.4 + (tick ? 16 : 0) + 14);
      cuerpo = cuerpo.replace('@ESP@', esp);
      html += `<div class="bm${propio ? ' yo' : ''}" data-mid="${esc(m.id)}">${nom ? `<div class="bn2">${esc(m.deNombre || persona(m.de).nombre)}</div>` : ''}<div class="bb${solo ? ' med' : ''}">${cuerpo}<span class="bt2">${meta}</span></div><i class="rsw" aria-hidden="true">↩</i></div>`;
    }
    if (box.dataset.h !== html) { box.innerHTML = html || `<div class="vacio chv"><b>${BUS ? 'Ningún mensaje coincide.' : 'Escribe el primer mensaje.'}</b></div>`; box.dataset.h = html; if (abajo || !vistoHasta) box.scrollTop = box.scrollHeight; }
    if (c && noLeido(c) && !document.hidden) api.leerChat(cid);
    vistoHasta = MSG.length;
  }
  function accionesMsg(cid, mid) {
    const m = (MSG || []).find(x => x.id === mid), c = chatDe(cid); if (!m || !c) return;
    const d = $('dlg'), propio = m.de === yo().uid, fav = (mio(c, 'fav') || []).includes(mid), edita = propio && m.texto && !m.borrado && Date.now() - ms(m.t) < 15 * 60000;
    const b = (id, t, cl = '') => `<button class="btn ${cl}" type="button" id="${id}" style="width:100%;margin-top:8px">${t}</button>`;
    d.innerHTML = `<div class="dh"><h2>Mensaje</h2><p class="sub">${esc((m.borrado ? 'Mensaje eliminado' : previa(m)).slice(0, 80))}</p></div><div class="db" style="padding-top:0">
      ${m.borrado ? '' : b('mar', '↩ Responder') + (m.texto ? b('mac', '📋 Copiar texto') : '') + b('maf', fav ? '☆ Quitar de destacados' : '⭐ Destacar') + b('map', c.fijado && c.fijado.id === mid ? '📌 Dejar de fijar' : '📌 Fijar en el chat') + (edita ? b('mae', '✏️ Editar') : '')}
      ${b('mam', '🗑️ Borrar para mí')}${propio && !m.borrado ? b('mat', '🗑️ Borrar para todos', 'dan') : ''}
      <div class="sep"></div><button class="btn" type="button" id="max" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('max').onclick = () => d.close();
    const hecho = (p, t) => { d.close(); Promise.resolve(p).then(() => t && toast(t)).catch(e => toast(e.message)); };
    if ($('mar')) $('mar').onclick = () => { d.close(); responder(m); };
    if ($('mac')) $('mac').onclick = async () => { d.close(); try { await navigator.clipboard.writeText(m.texto); toast('Copiado.'); } catch (e) { toast('No se pudo copiar.'); } };
    if ($('maf')) $('maf').onclick = () => hecho(api.listaChat(cid, 'fav', mid, !fav), fav ? 'Quitado de destacados.' : 'Mensaje destacado ⭐');
    if ($('map')) $('map').onclick = () => hecho(api.fijarMsg(cid, c.fijado && c.fijado.id === mid ? null : { id: mid, texto: previa(m).slice(0, 120), deNombre: m.deNombre || persona(m.de).nombre }), 'Listo.');
    if ($('mae')) $('mae').onclick = () => { d.close(); editar(cid, m); };
    $('mam').onclick = () => hecho(api.listaChat(cid, 'oc', mid, true), 'Mensaje borrado para ti.');
    if ($('mat')) $('mat').onclick = () => hecho(api.borrarParaTodos(cid, mid), 'Mensaje borrado para todos.');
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
  function alSalirConv() { if (paraMsgs) { paraMsgs(); paraMsgs = null; } cidAbierto = ''; RESP = null; document.body.classList.remove('enconv'); }
  function menuChat(cid) {
    const c = chatDe(cid), me = yo(), d = $('dlg'); if (!c) return;
    const b = (id, t, cl = '') => `<button class="btn ${cl}" type="button" id="${id}" style="width:100%;margin-top:8px">${t}</button>`;
    const h = hastaSil(c);
    d.innerHTML = `<div class="dh"><h2>${esc(nombreChat(c))}</h2>${silenciado(c) ? `<p class="sub">🔕 Silenciado${h ? ' hasta ' + new Date(h).toLocaleString('es-MX', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''}</p>` : ''}</div><div class="db" style="padding-top:0">
      ${b('m1', '🔍 Buscar en el chat')}${b('m2', '⭐ Mensajes destacados')}${b('m3', '🖼️ Fotos, videos y archivos')}
      ${b('m4', silenciado(c) ? '🔔 Activar avisos' : '🔕 Silenciar…')}${b('m5', '🎵 Sonido de este chat')}${b('m6', '🎨 Fondo del chat')}
      ${b('m7', mio(c, 'fijo') ? '📌 Desanclar chat' : '📌 Anclar chat arriba')}${b('m8', mio(c, 'archivado') ? '📤 Sacar de archivados' : '📦 Archivar chat')}
      ${c.tipo === 'grupo' && me.jefe ? b('m9', '👥 Editar grupo y miembros') : ''}${b('m10', '🧹 Vaciar chat (solo para mí)', 'dan')}
      <div class="sep"></div><button class="btn" type="button" id="mcer" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('mcer').onclick = () => d.close();
    const cierra = f => () => { d.close(); f(); };
    $('m1').onclick = cierra(() => { $('cbus').hidden = false; $('cbq').focus(); });
    $('m2').onclick = cierra(() => destacados(cid));
    $('m3').onclick = cierra(() => multimedia(cid));
    $('m4').onclick = cierra(() => { if (silenciado(c)) api.silenciarChat(cid, false).then(() => toast('Avisos activados.')).catch(e => toast(e.message)); else elegirSilencio(cid); });
    $('m5').onclick = cierra(() => sonidoChat(cid));
    $('m6').onclick = cierra(elegirFondo);
    $('m7').onclick = cierra(() => api.ajusteChat(cid, 'fijo', mio(c, 'fijo') ? undefined : true).catch(e => toast(e.message)));
    $('m8').onclick = cierra(() => api.ajusteChat(cid, 'archivado', mio(c, 'archivado') ? undefined : true).then(() => toast(mio(c, 'archivado') ? 'Chat fuera de archivados.' : 'Chat archivado.')).catch(e => toast(e.message)));
    if ($('m9')) $('m9').onclick = cierra(() => editorGrupo(c));
    $('m10').onclick = cierra(() => vaciar(cid));
  }
  function sonidoChat(cid) {
    const d = $('dlg'), act = pref('sonido:' + cid);
    d.innerHTML = `<div class="dh"><h2>Sonido de este chat</h2><p class="sub">Suena cuando llega un mensaje con la app abierta. Tócalo para escucharlo.</p></div><div class="db">
      <div class="sons"><button type="button" class="son" data-v="" aria-pressed="${!act}">Igual que los demás chats</button>${SONIDOS.map(([k, n]) => `<button type="button" class="son" data-v="${k}" aria-pressed="${act === k}">${n}</button>`).join('')}</div>
      <div class="sep"></div><button class="btn" type="button" id="snx" style="width:100%">Listo</button></div>`;
    d.showModal(); $('snx').onclick = () => d.close();
    d.querySelector('.sons').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; setPref('sonido:' + cid, b.dataset.v); tono(b.dataset.v || pref('sonido', 'clasico')); d.querySelectorAll('.son').forEach(x => x.setAttribute('aria-pressed', x === b)); };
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
      <p class="nota">Con la app cerrada, el aviso usa el sonido del celular. Para cambiarlo: Ajustes del celular → Notificaciones → Chrome (o Devoluciones) → Sonido.</p></div>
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
