// Chat del equipo: conversaciones 1 a 1 (cualquiera con cualquiera), grupos (los crea el encargado), fotos en calidad
// original, compartir listas y avisos. Rutas: #chat (conversaciones) y #chat=<id> (una conversación).
export function crearChat(cx) {
  const { api, $, esc, avatar, toast, ms } = cx;
  let CH = null, DIR = null, MSG = null, cidAbierto = '', paraMsgs = null, vistoHasta = 0;
  const yo = () => cx.ME();
  const persona = uid => (DIR || []).find(p => p.uid === uid) || { uid, nombre: '—' };
  const noLeido = c => !!(c.ult && c.ult.de && c.ult.de !== yo().uid && ms(c.ult.t) > ms((c.leido || {})[yo().uid]));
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
    stop.push(api.watchChats((v, e) => { if (v) CH = v; pintar(); }));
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
  function vChats() {
    cx.main.innerHTML = `<section class="wrap narrow"><div class="thead"><div><h1>Chat</h1><p class="sub">Habla con tu equipo y comparte fotos y listas.</p></div>
      <div class="acc"><button class="btn" type="button" id="chn">${ICO.nuevo}Nuevo chat</button>${yo().jefe ? `<button class="btn" type="button" id="chg">${ICO.nuevo}Nuevo grupo</button>` : ''}</div></div>
      <div id="chl" class="chl"></div></section>`;
    $('chn').onclick = elegirPersona;
    if ($('chg')) $('chg').onclick = () => editorGrupo(null);
  }
  function dChats() {
    const box = $('chl'); if (!box) return;
    if (!CH || !DIR) { box.innerHTML = '<div class="cargando"><span class="spin"></span>Cargando…</div>'; return; }
    const L = [...CH].filter(c => c.tipo === 'grupo' || c.ult).sort((a, b) => (ms(b.ult && b.ult.t) || ms(b.creado)) - (ms(a.ult && a.ult.t) || ms(a.creado)));
    box.innerHTML = L.length ? L.map(c => {
      const u = c.ult || {}, nl = noLeido(c), quien = c.tipo === 'grupo' && u.de ? (u.de === yo().uid ? 'Tú' : String(u.deNombre || '').split(' ')[0]) + ': ' : (u.de === yo().uid ? 'Tú: ' : '');
      return `<a class="chi${nl ? ' nl' : ''}" href="#chat=${encodeURIComponent(c.id)}">${avChat(c, 50)}<div class="chm"><div class="chr"><b>${esc(nombreChat(c))}</b><span>${u.t ? horaCorta(ms(u.t)) : ''}</span></div>
        <div class="chr"><small>${esc(quien + (u.texto || (c.tipo === 'grupo' ? (c.miembros || []).length + ' miembros' : '')))}</small>${nl ? '<i class="chd" aria-label="Sin leer"></i>' : (c.silencio || {})[yo().uid] ? '<i class="chs" title="Silenciado">🔕</i>' : ''}</div></div></a>`;
    }).join('') : `<div class="vacio"><b>Todavía no tienes conversaciones.</b>Toca "Nuevo chat" para escribirle a alguien del equipo.</div>`;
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
  function vConv(cid) {
    cidAbierto = cid; MSG = null; vistoHasta = 0;
    if (paraMsgs) paraMsgs(); paraMsgs = api.watchMsgs(cid, v => { MSG = v; dConv(cid); }, err => { const m = $('cmsgs'); if (m) m.innerHTML = `<div class="aviso err">${esc(err)}</div>`; });
    document.body.classList.add('enconv');
    cx.main.innerHTML = `<section class="conv"><header class="ch"><a class="lk mo" href="#chat" aria-label="Regresar al chat">${ICO.atras}</a><div id="chh" class="chh"></div>
      <button class="lk mo" type="button" id="chmenu" aria-label="Opciones del chat">${ICO.mas}</button></header>
      <div class="cmsgs" id="cmsgs"><div class="cargando"><span class="spin"></span>Cargando…</div></div>
      <form class="cin" id="cin"><button class="lk mo" type="button" id="cfo" aria-label="Mandar foto">${ICO.foto}</button><button class="lk mo" type="button" id="cli" aria-label="Compartir una lista">${ICO.lista}</button>
        <textarea id="ctx" rows="1" placeholder="Escribe un mensaje" aria-label="Mensaje"></textarea><button class="btn pri cenv" id="cenv" aria-label="Enviar">${ICO.enviar}</button>
        <input type="file" id="cff" accept="image/*" hidden></form></section>`;
    const ta = $('ctx');
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !/Android|iPhone|iPad/i.test(navigator.userAgent)) { e.preventDefault(); $('cin').requestSubmit(); } };
    $('cin').onsubmit = async e => {
      e.preventDefault(); const t = ta.value.trim(); if (!t) return;
      ta.value = ''; ta.style.height = 'auto';
      try { await api.enviarMsg(cid, { texto: t }); } catch (err) { toast(err.message); ta.value = t; }
    };
    $('cfo').onclick = () => $('cff').click();
    $('cff').onchange = () => { const f = $('cff').files[0]; $('cff').value = ''; if (f) previaFoto(cid, f); };
    $('cli').onclick = () => compartirLista(cid);
    $('chmenu').onclick = () => menuChat(cid);
    // fotos que ya se borraron (pasan 30 días): se cambia por un aviso
    $('cmsgs').addEventListener('error', e => { const im = e.target; if (im.tagName !== 'IMG') return; const b = im.closest('.cfoto'); if (b) b.outerHTML = '<div class="fvenc">📷 Foto vencida (se borran a los 30 días)</div>'; }, true);
    $('cmsgs').onclick = e => {
      const im = e.target.closest('[data-foto]'); if (im) { verFoto(im.dataset.foto); return; }
      const mine = e.target.closest('.bm.yo'); if (mine && !e.target.closest('a')) { const b = mine.querySelector('.bbor'); if (b) b.hidden = !b.hidden; }
      const del = e.target.closest('[data-del]'); if (del) api.borrarMsg(cid, del.dataset.del).catch(err => toast(err.message));
    };
    dConv(cid);
  }
  function dConv(cid) {
    if (cid !== cidAbierto || !$('cmsgs')) return;
    const c = chatDe(cid), me = yo();
    if (CH && !c) { $('cmsgs').innerHTML = '<div class="vacio"><b>Esta conversación ya no existe.</b><a href="#chat">Regresar al chat</a></div>'; return; }
    if (c) {
      const sub = c.tipo === 'grupo' ? (c.miembros || []).map(u => u === me.uid ? 'Tú' : persona(u).nombre.split(' ')[0]).join(', ') : (otroDe(c).puesto || (otroDe(c).jefe ? 'Encargado' : ''));
      const h = `${avChat(c, 38)}<div><b>${esc(nombreChat(c))}</b><small>${esc(sub)}${(c.silencio || {})[me.uid] ? ' · 🔕' : ''}</small></div>`;
      if ($('chh').dataset.h !== h) { $('chh').innerHTML = h; $('chh').dataset.h = h; }
    }
    if (!MSG) return;
    const box = $('cmsgs'), abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    let dia = '', html = '', ant = '';
    for (const m of MSG) {
      const t = ms(m.t) || Date.now(), dd = diaLargo(t);
      if (dd !== dia) { dia = dd; ant = ''; html += `<div class="cdia"><span>${esc(dd)}</span></div>`; }
      const mio = m.de === me.uid, grupo = c && c.tipo === 'grupo', nom = !mio && grupo && ant !== m.de;
      ant = m.de;
      let cuerpo = '';
      if (m.foto) cuerpo += `<button type="button" class="cfoto" data-foto="${esc(m.foto.id)}"><img src="${esc(api.urlFoto(m.foto.id))}" alt="Foto" loading="lazy"${m.foto.w ? ` width="${m.foto.w}" height="${m.foto.h}"` : ''}></button>`;
      if (m.lista) cuerpo += `<a class="clist" href="${cx.linkLista(m.lista.id)}">${ICO.lista}<span><b>${esc(m.lista.titulo)}</b><small>Abrir lista</small></span></a>`;
      if (m.texto) cuerpo += `<div class="ctxt">${textoHTML(m.texto)}</div>`;
      html += `<div class="bm${mio ? ' yo' : ''}">${nom ? `<div class="bn2">${esc(m.deNombre || persona(m.de).nombre)}</div>` : ''}<div class="bb">${cuerpo}<span class="bt2">${new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}</span></div>${mio ? `<button type="button" class="bbor" data-del="${esc(m.id)}" hidden>Borrar mensaje</button>` : ''}</div>`;
    }
    if (box.dataset.h !== html) { box.innerHTML = html || '<div class="vacio chv"><b>Escribe el primer mensaje.</b></div>'; box.dataset.h = html; if (abajo || !vistoHasta) box.scrollTop = box.scrollHeight; }
    if (c && noLeido(c) && !document.hidden) api.leerChat(cid);
    vistoHasta = MSG.length;
  }
  function alSalirConv() { if (paraMsgs) { paraMsgs(); paraMsgs = null; } cidAbierto = ''; document.body.classList.remove('enconv'); }
  function menuChat(cid) {
    const c = chatDe(cid), me = yo(), d = $('dlg'); if (!c) return;
    const sil = !!(c.silencio || {})[me.uid];
    d.innerHTML = `<div class="dh"><h2>${esc(nombreChat(c))}</h2></div><div class="db">
      <button class="btn" type="button" id="msil" style="width:100%">${sil ? 'Activar avisos de este chat' : 'Silenciar este chat'}</button>
      ${c.tipo === 'grupo' && me.jefe ? '<button class="btn" type="button" id="medi" style="width:100%;margin-top:8px">Editar grupo y miembros</button>' : ''}
      <div class="sep"></div><button class="btn" type="button" id="mcer" style="width:100%">Cerrar</button></div>`;
    d.showModal(); $('mcer').onclick = () => d.close();
    $('msil').onclick = async () => { d.close(); try { await api.silenciarChat(cid, !sil); toast(sil ? 'Avisos activados.' : 'Chat silenciado.'); } catch (e) { toast(e.message); } };
    if ($('medi')) $('medi').onclick = () => { d.close(); editorGrupo(c); };
  }
  async function previaFoto(cid, file) {
    const d = $('dlg'), url = URL.createObjectURL(file);
    d.innerHTML = `<div class="dh"><h2>Mandar foto</h2><p class="sub">Va en calidad original (${(file.size / 1048576).toFixed(1)} MB). Se borra sola a los 30 días.</p></div><form class="db" id="pff" novalidate>
      <img class="pfim" src="${url}" alt="">
      <label class="f">Comentario (opcional)<input id="pfc" autocomplete="off"></label><p class="err" id="pfe" role="alert"></p>
      <div class="acc"><button class="btn" type="button" id="pfx">Cancelar</button><button class="btn pri" id="pfok">Enviar foto</button></div></form>`;
    d.showModal(); $('pfx').onclick = () => { d.close(); URL.revokeObjectURL(url); };
    $('pff').onsubmit = async e => {
      e.preventDefault(); $('pfok').disabled = true; $('pfok').textContent = 'Subiendo…';
      try {
        let w = 0, h = 0; try { const b = await createImageBitmap(file); w = b.width; h = b.height; b.close && b.close(); } catch (x) {}
        const r = await api.subirFoto(file);
        await api.enviarMsg(cid, { foto: { id: r.id, w, h, bytes: file.size }, texto: $('pfc').value.trim() });
        d.close(); URL.revokeObjectURL(url);
      } catch (err) { $('pfe').textContent = err.message; $('pfok').disabled = false; $('pfok').textContent = 'Enviar foto'; }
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
  return { alEntrar, noLeidos, vChats, dChats, vConv, dConv, alSalirConv, abierto: () => cidAbierto };
}
