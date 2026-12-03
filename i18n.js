// Idioma de la app: Español (original) o English. Se carga en <head> de index.html y lista.html.
// Con English, traduce en pantalla los textos (y placeholder/title/aria-label) en cuanto aparecen; los datos (marcas, modelos,
// nombres, títulos de listas) no se tocan. Cambiar de idioma se guarda en este aparato (tc:idioma).
(function () {
  var ls = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  var idioma = ls('tc:idioma') === 'en' ? 'en' : 'es';
  window.tcIdioma = function (v) {
    if (v === undefined) return idioma;
    v = v === 'en' ? 'en' : 'es';
    try { if (v === 'en') localStorage.setItem('tc:idioma', 'en'); else localStorage.removeItem('tc:idioma'); } catch (e) {}
    if (v !== idioma) location.reload();
    return v;
  };
  window.tcT = function (s) { return idioma === 'en' ? tr(s) : s; };
  if (idioma !== 'en') return;
  document.documentElement.lang = 'en';

  // ---- frases completas ----
  var D = {
    'Devoluciones TC': 'TC Returns', 'Devoluciones': 'Returns', 'Lista': 'List', 'Cargando…': 'Loading…', 'Cargando listas…': 'Loading lists…', 'Cargando tus listas…': 'Loading your lists…',
    'Sin señal. Lo que marques se guarda en el celular y se sube solo al volver la señal.': 'No signal. What you mark is saved on the phone and uploads by itself when the signal is back.',
    'Modo de prueba: datos de ejemplo guardados solo en este navegador.': 'Test mode: sample data saved only in this browser.',
    'Modo de prueba. Usuarios:': 'Test mode. Users:', 'y': 'and', '; contraseña': '; password',
    // entrar
    'Entra con tu usuario (iniciales y número de nómina) y tu contraseña.': 'Sign in with your username (initials and payroll number) and your password.',
    'Usuario': 'Username', 'Contraseña': 'Password', 'Entrar': 'Sign in', 'Entrando…': 'Signing in…',
    '¿Olvidaste tu contraseña? Pídele a tu jefe que te ponga una nueva.': 'Forgot your password? Ask your manager to set a new one.',
    'Escribe tu usuario y tu contraseña.': 'Enter your username and password.', 'Usuario o contraseña incorrectos.': 'Wrong username or password.',
    'Usuario desactivado': 'User deactivated', 'Tu usuario no tiene listas activas. Habla con el encargado.': 'Your user has no active lists. Talk to your manager.',
    // navegación
    'Secciones': 'Sections', 'Gestión': 'Dashboard', 'Finalizadas': 'Finished', 'Asignar': 'Assign', 'Asignar devolución': 'Assign return', 'Equipo': 'Team',
    'Colaboradores': 'Team members', 'Reportes': 'Reports', 'Buscar': 'Search', 'Buscar ID': 'Find ID', 'Mis listas': 'My lists', 'Mi perfil': 'My profile',
    'Salir': 'Sign out', 'Inicio': 'Start', 'Encargado': 'Manager', 'Colaborador': 'Team member', 'Encargado · Mi perfil': 'Manager · My profile',
    'Colaborador · Mi perfil': 'Team member · My profile', 'Cambiar a modo oscuro': 'Switch to dark mode', 'Cambiar a modo claro': 'Switch to light mode',
    'Buscar un ID en todas las listas': 'Find an ID in all lists', 'Con bodegas por consolidar': 'With warehouse items to consolidate', 'Listas sin avance': 'Lists with no progress',
    // gestión
    'El avance se actualiza solo mientras cada persona marca.': 'Progress updates live as each person marks.',
    'lista activa': 'active list', 'listas activas': 'active lists', 'pieza por revisar': 'piece to check', 'piezas por revisar': 'pieces to check',
    'persona marcando ahora': 'person marking now', 'personas marcando ahora': 'people marking now', 'Marcando ahora': 'Marking now',
    'Sin marcas todavía': 'No marks yet', 'Sin iniciar': 'Not started', 'Ver lista': 'View list', 'Más opciones': 'More options', 'Ver listas archivadas': 'View archived lists',
    'No hay listas activas.': 'No active lists.', 'Completa': 'Complete', 'Faltan': 'Missing', 'pieza': 'piece', 'piezas': 'pieces', 'con fotos': 'with photos',
    'Transcurrido': 'Elapsed', 'Activo': 'Active', 'Fin': 'End', 'Total': 'Total', 'Ubicado': 'Located', 'Bodega': 'Warehouse', 'No ubicado': 'Not located',
    'Pendientes': 'Pending', 'pendientes': 'pending', 'Bodegas': 'Warehouse list', 'Apoyo': 'Support', 'Nueva': 'New',
    'Pasarla a otra persona': 'Hand it to someone else', 'Archivar': 'Archive', 'Borrar': 'Delete', 'Sí, borrar todo': 'Yes, delete everything', 'Sí, borrar': 'Yes, delete',
    'Cerrar': 'Close', 'Cancelar': 'Cancel', 'No hay otros colaboradores activos.': 'There are no other active team members.',
    'Listas archivadas': 'Archived lists', 'Ya no aparecen en los celulares. Puedes regresarlas o borrarlas.': 'They no longer show on phones. You can restore or delete them.',
    'No hay listas archivadas.': 'No archived lists.', 'Regresar': 'Restore', 'completa': 'complete',
    'Lista archivada.': 'List archived.', 'Lista borrada.': 'List deleted.', 'La lista regresó a Gestión (sin fotos).': 'The list went back to the Dashboard (without photos).',
    // finalizadas
    'Listas que tus colaboradores ya terminaron, con su resultado. Toca Ubicado, Bodega o No ubicado para ver qué piezas marcaron así.': 'Lists your team already finished, with their result. Tap Located, Warehouse or Not located to see which pieces were marked that way.',
    'Bodegas por consolidar': 'Warehouse items to consolidate', 'Sin bodegas': 'No warehouse items', 'Consolidar todas': 'Consolidate all', 'Elegir listas': 'Choose lists',
    'Consolidar bodegas': 'Consolidate warehouse items', 'Elige las listas': 'Choose the lists', 'Continuar': 'Continue', 'Marcar todas': 'Select all', 'Quitar todas': 'Clear all',
    'Todavía no eliges ninguna.': "You haven't chosen any yet.", '¿A quién se la mandas?': 'Who do you send it to?', 'Elige a quién': 'Choose who',
    'Reabrir para corregir': 'Reopen to fix', 'Sí, reabrirla': 'Yes, reopen it', 'Ver en Gestión': 'View in Dashboard', 'Listo': 'Done',
    'La lista vuelve a Mis listas del colaborador para que corrija sus marcas; después la termina otra vez.': "The list goes back to the team member's My lists so they can fix their marks; then they finish it again.",
    'No hay bodegas pendientes por consolidar.': 'No warehouse items left to consolidate.', 'Todavía no hay listas finalizadas.': 'No finished lists yet.',
    'Cuando un colaborador termine una lista, aparece aquí con su resultado.': 'When a team member finishes a list, it shows up here with its result.',
    'Las listas que ya terminaste. Puedes abrirlas, pero ya no se pueden cambiar.': "Lists you already finished. You can open them, but they can't be changed.",
    'Todavía no terminas ninguna lista.': "You haven't finished any list yet.", 'Cuando termines una, aparece aquí.': 'When you finish one, it shows up here.',
    'Finalizada': 'Finished', 'Activa': 'Active', 'Archivada': 'Archived', 'Leyendo listas…': 'Reading lists…', 'Sin internet: conéctate para consolidar.': 'No internet: connect to consolidate.',
    'Las listas finalizadas no tienen piezas en Bodega.': 'The finished lists have no pieces in Warehouse.',
    // asignar
    'En Devoluciones TC usa el botón': 'In TC Returns use the button', 'Enviar a la app': 'Send to the app',
    'y la lista llega aquí. También puedes subir el HTML de una lista que ya descargaste.': 'and the list arrives here. You can also upload the HTML of a list you already downloaded.',
    'Subir lista (HTML)': 'Upload list (HTML)', 'o arrástrala aquí': 'or drag it here', 'Descartar': 'Discard', 'Quitar de aquí': 'Remove from here',
    'Sin internet: conéctate para mandar la lista.': 'No internet: connect to send the list.', 'sin fotos': 'no photos', 'desde Devoluciones TC': 'from TC Returns',
    'Este archivo no es una lista de Devoluciones TC.': 'This file is not a TC Returns list.', 'La lista llegó vacía.': 'The list arrived empty.',
    // colaboradores
    'Cada colaborador entra con su usuario y solo ve las listas que le mandas.': 'Each team member signs in with their user and only sees the lists you send them.',
    'Agregar colaborador': 'Add team member', 'Agregando…': 'Adding…', 'Nombre': 'Name', 'Mínimo 6 caracteres': 'At least 6 characters', 'Desactivar': 'Deactivate', 'Activar': 'Activate',
    'Si alguien olvida su contraseña, créale un usuario nuevo, pásale sus listas y desactiva el anterior.': 'If someone forgets their password, create a new user, hand over their lists and deactivate the old one.',
    'Llena nombre, usuario y contraseña.': 'Fill in name, username and password.', 'El usuario solo lleva letras sin acento, números o punto, sin espacios.': 'The username can only have plain letters, numbers or dots, no spaces.',
    'La contraseña debe tener al menos 6 caracteres.': 'The password must have at least 6 characters.', 'Ese usuario ya existe. Elige otro nombre de usuario.': 'That user already exists. Choose another username.',
    'Ese nombre de usuario no es válido. Usa letras, números o punto, sin espacios.': 'That username is not valid. Use letters, numbers or dots, no spaces.',
    'Todavía no hay colaboradores.': 'No team members yet.', 'Agrega a quienes van a llenar listas.': 'Add the people who will fill lists.', 'desactivado': 'deactivated',
    // perfil
    'Agregar foto': 'Add photo', 'Cambiar foto': 'Change photo', 'Cambiar mi foto': 'Change my photo', 'Foto de perfil': 'Profile photo', 'Elegir foto': 'Choose photo', 'Quitar foto': 'Remove photo',
    'Foto guardada.': 'Photo saved.', 'Foto quitada.': 'Photo removed.', 'Guardando…': 'Saving…', 'Sin internet: conéctate para guardar la foto.': 'No internet: connect to save the photo.',
    'Color de la app': 'App color', 'Los colores de Ubicado, Bodega y No ubicado no cambian.': "The Located, Warehouse and Not located colors don't change.",
    'Azul marino': 'Navy blue', 'Azul cielo': 'Sky blue', 'Índigo': 'Indigo', 'Morado': 'Purple', 'Lavanda': 'Lavender', 'Rosa': 'Pink', 'Cereza': 'Cherry', 'Coral': 'Coral',
    'Ámbar': 'Amber', 'Menta': 'Mint', 'Turquesa': 'Turquoise', 'Verde bosque': 'Forest green', 'Grafito': 'Graphite', 'Café': 'Brown', 'Color libre': 'Custom color',
    'Pantalla': 'Display', 'Modo': 'Mode', 'Claro': 'Light', 'Oscuro': 'Dark', 'Automático': 'Automatic', 'Tamaño de letra': 'Text size', 'Normal': 'Normal', 'Grande': 'Large', 'Muy grande': 'Extra large',
    'Vista de las listas': 'List view', 'Tarjetas grandes': 'Large cards', 'Compacta (más piezas)': 'Compact (more pieces)', 'Vibrar al marcar una pieza': 'Vibrate when marking a piece',
    'Solo en celulares que lo permiten (Android).': 'Only on phones that allow it (Android).', 'Modo, letra, vista y vibración se guardan en este celular o computadora.': 'Mode, text size, view and vibration are saved on this phone or computer.',
    'Las listas se verán compactas.': 'Lists will look compact.', 'Las listas se verán con tarjetas grandes.': 'Lists will use large cards.',
    'Idioma': 'Language', 'Avisos': 'Alerts', 'Avisarme si una lista lleva sin avance': 'Alert me if a list has no progress for', '1 hora': '1 hour',
    'Te avisa cuando te llega una lista nueva. Funcionan mientras la app esté abierta, aunque estés en otra app.': 'Alerts you when a new list arrives. They work while the app is open, even if you are in another app.',
    'Te avisa cuando una lista se queda sin avance. Funcionan mientras la app esté abierta, aunque estés en otra app.': 'Alerts you when a list stops progressing. They work while the app is open, even if you are in another app.',
    'Activar avisos en este aparato': 'Turn on alerts on this device', '✓ Avisos activados': '✓ Alerts on', 'Avisos bloqueados (actívalos en el navegador)': 'Alerts blocked (allow them in the browser)',
    'Este navegador no permite avisos': "This browser doesn't support alerts", 'Avisos activados': 'Alerts on', 'Así se verán los avisos de Devoluciones.': 'This is how Returns alerts will look.',
    'Cuenta': 'Account', 'Cambiar contraseña': 'Change password', 'Cerrar sesión': 'Sign out', 'Contraseña actual': 'Current password', 'Contraseña nueva': 'New password',
    'Repite la nueva': 'Repeat the new one', 'Guardar contraseña': 'Save password', 'Contraseña cambiada.': 'Password changed.',
    'La contraseña nueva debe tener al menos 6 caracteres.': 'The new password must have at least 6 characters.', 'Las contraseñas nuevas no coinciden.': "The new passwords don't match.",
    // reportes
    'Cómo va el equipo: listas terminadas, piezas y tiempos.': 'How the team is doing: finished lists, pieces and times.', 'Actualizar': 'Refresh', 'Descargar Excel': 'Download Excel',
    'Periodo': 'Period', 'Hoy': 'Today', 'Este mes': 'This month', 'Todo': 'All', 'lista terminada': 'finished list', 'listas terminadas': 'finished lists', 'piezas revisadas': 'pieces checked',
    'piezas por hora (promedio)': 'pieces per hour (average)', 'tiempo promedio por lista': 'average time per list', 'Por colaborador': 'By team member', 'Piezas/hora': 'Pieces/hour',
    'Promedio por lista': 'Average per list', 'Tiempo activo': 'Active time', 'Listas del periodo': 'Lists in this period', 'Ver': 'View',
    'No hay listas terminadas en este periodo.': 'No finished lists in this period.', 'Elige otro periodo arriba.': 'Choose another period above.', 'Preparando…': 'Preparing…',
    // buscar
    'Encuentra en qué devolución está una pieza y cómo la marcaron, en todas las listas (activas, finalizadas y archivadas).': 'Find which return a piece is in and how it was marked, across all lists (active, finished and archived).',
    'Escribe o escanea el ID': 'Type or scan the ID', 'ID a buscar': 'ID to find', 'Buscando…': 'Searching…', 'Ver en la lista': 'View in the list', 'Sin marcar': 'Not marked',
    'Revisa el número o prueba escaneando la etiqueta.': 'Check the number or try scanning the label.', 'Escanear código de barras': 'Scan barcode',
    // listas (colaborador)
    'Buscar por nombre o movimiento': 'Search by name or movement', 'Buscar lista': 'Search list', 'No tienes listas por ahora.': "You don't have lists right now.",
    'Cuando el encargado te mande una, aparece aquí sola.': 'When your manager sends you one, it shows up here by itself.', 'Ninguna lista coincide.': 'No list matches.',
    'Prueba con otro nombre o movimiento.': 'Try another name or movement.', 'Instalar en el celular': 'Install on the phone',
    'Para tenerla como app en el iPhone: botón Compartir → Agregar a inicio.': 'To have it as an app on iPhone: Share button → Add to Home Screen.',
    // la lista
    'DEVOLUCIÓN': 'RETURN', 'Generada': 'Created', 'Buscar ID…': 'Find ID…', 'Ubicación': 'Location', 'Ubicación principal': 'Main location', 'Otras ubicaciones': 'Other locations',
    'Ubicación de las piezas': 'Location of the pieces', 'Quitar filtros': 'Clear filters', 'Pasillo': 'Aisle', 'Cara': 'Side', 'Tramo': 'Section', 'Nivel': 'Level', 'más': 'more',
    'Sin ubicación': 'No location', 'Sin ubicación registrada': 'No location on record', 'Guardado ✓': 'Saved ✓', 'Sin señal · guardado en el celular': 'No signal · saved on the phone',
    'No se guardó': 'Not saved', 'Escanear': 'Scan', 'Escanear código': 'Scan code', 'Apunta al código de barras de la pieza': "Point at the piece's barcode",
    'Apunta al código de barras': 'Point at the barcode', 'Preparando la cámara…': 'Preparing the camera…', 'No se pudo abrir la cámara.': "Couldn't open the camera.",
    'La app no tiene permiso de usar la cámara. Actívalo en los permisos del navegador.': "The app isn't allowed to use the camera. Allow it in the browser permissions.",
    'Terminar devolución': 'Finish return', 'Terminando…': 'Finishing…', 'Revisar antes de terminar': 'Review before finishing', '¡Lista completa!': 'List complete!',
    'Lista finalizada': 'List finished', 'Copiar resumen': 'Copy summary', 'Compartir resumen por WhatsApp': 'Share summary on WhatsApp', 'Imprimir': 'Print', 'Reiniciar marcas': 'Reset marks',
    'Deshacer': 'Undo', 'Anterior': 'Previous', 'Siguiente': 'Next', 'Mostrar imagen': 'Show image', 'Sin renglones para mostrar.': 'No rows to show.', 'Abriendo la lista…': 'Opening the list…',
    'Copiar lista de Bodega': 'Copy Warehouse list', 'Copiar lista de Ubicado': 'Copy Located list', 'Copiar lista de No ubicado': 'Copy Not located list',
    'Compartir Bodega por WhatsApp': 'Share Warehouse on WhatsApp', 'Compartir Ubicado por WhatsApp': 'Share Located on WhatsApp', 'Compartir No ubicado por WhatsApp': 'Share Not located on WhatsApp',
    'Ubic.': 'Loc.', 'No ubic.': 'Not loc.', 'Pieza': 'Piece', 'Marca': 'Brand', 'Modelo': 'Model', 'Color': 'Color', 'Catálogo': 'Catalog', 'Estatus': 'Status', 'Talla': 'Size', 'Tienda': 'Store', 'Pedido': 'Order',
    'Pa': 'Ai', 'Ca': 'Sd', 'Tr': 'Sc', 'Niv': 'Lv', 'Cant': 'Qty', 'Gestión ': 'Dashboard ',
    'Esta lista se borró.': 'This list was deleted.', 'Esta lista ya no existe o no está asignada a ti.': "This list no longer exists or isn't assigned to you.",
    'El encargado quitó esta lista de tu celular. Lo que marcaste ya está guardado.': 'Your manager removed this list from your phone. What you marked is already saved.',
    'Esta lista ya no está asignada a ti. Lo que marcaste ya está guardado.': "This list is no longer assigned to you. What you marked is already saved.",
    'No se pudo abrir la lista': "Couldn't open the list", 'Falta el número de la lista.': 'The list number is missing.', 'Todavía faltan piezas por marcar.': 'There are still pieces left to mark.',
    // errores
    'Demasiados intentos. Espera unos minutos y vuelve a probar.': 'Too many attempts. Wait a few minutes and try again.',
    'No hay internet. Para entrar necesitas señal; después la lista funciona sin ella.': 'No internet. You need signal to sign in; after that the list works without it.',
    'No hay conexión con el servidor. Revisa el internet.': "Can't reach the server. Check the internet.", 'Este usuario está desactivado.': 'This user is deactivated.',
    'No tienes permiso para esto. Si crees que es un error, avisa al encargado.': "You don't have permission for this. If you think it's a mistake, tell your manager.",
    'Por seguridad, sal y vuelve a entrar, y repite el cambio.': 'For security, sign out, sign in again and repeat the change.', 'Algo salió mal.': 'Something went wrong.',
    'Tienes listas recibidas sin mandar. ¿Salir de todos modos?': "You have received lists you haven't sent. Sign out anyway?",
    'Por consolidar': 'To consolidate',
    'Mi puesto': 'My position', 'Mis datos': 'My details', 'Chat': 'Chat', "Chats": "Chats", "Sonido, vibración, letra y fondo": "Sound, vibration, text and wallpaper", "Ajustes de chat": "Chat settings", "Grupo": "Group", "Buscar chat": "Search chat", "Ningún chat coincide.": "No chat matches.", "📌 Desanclar chat": "📌 Unpin chat", "📌 Anclar arriba": "📌 Pin to top", "📌 Anclar chat arriba": "📌 Pin chat to top", "🔔 Activar avisos": "🔔 Turn on alerts", "🔕 Silenciar…": "🔕 Mute…", "✓ Marcar como leído": "✓ Mark as read", "● Marcar como no leído": "● Mark as unread", "📤 Sacar de archivados": "📤 Unarchive", "📦 Archivar chat": "📦 Archive chat", "🧹 Vaciar chat (solo para mí)": "🧹 Clear chat (only for me)", "Chat desanclado.": "Chat unpinned.", "Chat anclado arriba.": "Chat pinned to top.", "Chat fuera de archivados.": "Chat unarchived.", "Chat archivado.": "Chat archived.", "Silenciar chat": "Mute chat", "No te llegarán avisos ni sonidos de este chat. Los mensajes sí llegan.": "You won't get alerts or sounds from this chat. Messages still arrive.", "8 horas": "8 hours", "1 día": "1 day", "1 semana": "1 week", "Siempre": "Always", "Silenciado.": "Muted.", "Vaciar chat": "Clear chat", "Se borran de tu celular los mensajes de este chat. Los demás los siguen viendo.": "Messages in this chat are removed from your phone. Others still see them.", "Vaciar": "Clear", "Chat vaciado.": "Chat cleared.", "Buscar en este chat": "Search in this chat", "Cerrar búsqueda": "Close search", "Quitar mensaje fijado": "Unpin message", "Mensaje fijado": "Pinned message", "Ningún mensaje coincide.": "No message matches.", "Eliminaste este mensaje": "You deleted this message", "Se eliminó este mensaje": "This message was deleted", "Mensaje eliminado": "Deleted message", "Leído": "Read", "Enviado": "Sent", "Enviando": "Sending", "📋 Copiar texto": "📋 Copy text", "☆ Quitar de destacados": "☆ Unstar", "⭐ Destacar": "⭐ Star", "📌 Dejar de fijar": "📌 Unpin", "📌 Fijar en el chat": "📌 Pin in chat", "✏️ Editar": "✏️ Edit", "🗑️ Borrar para mí": "🗑️ Delete for me", "🗑️ Borrar para todos": "🗑️ Delete for everyone", "Quitado de destacados.": "Removed from starred.", "Mensaje destacado ⭐": "Message starred ⭐", "Mensaje borrado para ti.": "Message deleted for you.", "Mensaje borrado para todos.": "Message deleted for everyone.", "Editar mensaje": "Edit message", "Puedes editarlo durante 15 minutos después de mandarlo.": "You can edit it for 15 minutes after sending.", "El mensaje no puede quedar vacío.": "The message cannot be empty.", "🔍 Buscar en el chat": "🔍 Search in chat", "⭐ Mensajes destacados": "⭐ Starred messages", "🖼️ Fotos, videos y archivos": "🖼️ Photos, videos and files", "🎵 Sonido de este chat": "🎵 This chat’s sound", "🎨 Fondo del chat": "🎨 Chat wallpaper", "👥 Editar grupo y miembros": "👥 Edit group and members", "Sonido de este chat": "This chat’s sound", "Suena cuando llega un mensaje con la app abierta. Tócalo para escucharlo.": "Plays when a message arrives with the app open. Tap to hear it.", "Igual que los demás chats": "Same as other chats", "Clásico": "Classic", "Burbuja": "Bubble", "Campana": "Bell", "Doble toque": "Double tap", "Cristal": "Crystal", "Sin sonido": "No sound", "Todavía no destacas mensajes. Toca un mensaje y elige ⭐ Destacar.": "No starred messages yet. Tap a message and choose ⭐ Star.", "Los mensajes destacados ya no existen.": "The starred messages no longer exist.", "Fotos, videos y archivos": "Photos, videos and files", "De los últimos mensajes de este chat.": "From the latest messages in this chat.", "Todavía no hay fotos, archivos ni enlaces en este chat.": "No photos, files or links in this chat yet.", "Sonido de los mensajes": "Message sound", "Con la app abierta. Tócalo para escucharlo.": "With the app open. Tap to hear it.", "Vibrar con mensajes nuevos": "Vibrate on new messages", "Sonido suave dentro del chat abierto": "Soft sound inside the open chat", "Un “pop” cuando te escriben en el chat que tienes abierto.": "A “pop” when someone writes in the chat you have open.", "Con la app cerrada, el aviso usa el sonido del celular. Para cambiarlo: Ajustes del celular → Notificaciones → Chrome (o Devoluciones) → Sonido.": "With the app closed, alerts use the phone’s sound. To change it: phone Settings → Notifications → Chrome (or Returns) → Sound.", "Tamaño de letra del chat": "Chat text size", "Tecla Enter": "Enter key", "Envía el mensaje": "Sends the message", "Hace salto de línea": "Adds a new line", "Fondos de los chats": "Chat wallpapers", "Fondo de los chats": "Chat wallpaper", "🎨 Elegir fondo": "🎨 Choose wallpaper", "Ese mensaje ya no está entre los últimos cargados.": "That message is no longer among the latest loaded.", "Editado": "Edited", "Listo.": "Done.", 'Adjuntar': 'Attach', 'Tomar foto': 'Take photo', 'Grabar video': 'Record video', 'Galería': 'Gallery', 'Archivo': 'File', 'Lista': 'List', 'Máximo 20 MB por archivo. Fotos, videos y archivos se borran solos a los 30 días.': 'Max 20 MB per file. Photos, videos and files are deleted automatically after 30 days.', 'Mandar video': 'Send video', 'Mandar archivo': 'Send file', '↩ Responder': '↩ Reply', 'Copiar texto': 'Copy text', 'Copiado.': 'Copied.', 'Cancelar respuesta': 'Cancel reply', '🎨 Fondo del chat': '🎨 Chat wallpaper', 'Fondo del chat': 'Chat wallpaper', 'Se guarda en este celular para todos tus chats.': 'Saved on this phone for all your chats.', 'Predeterminado': 'Default', 'Puntos': 'Dots', 'Rayas': 'Stripes', 'Atardecer': 'Sunset', 'Noche': 'Night', 'Mi imagen': 'My image', 'en línea': 'online', 'Foto de evidencia': 'Evidence photo', '📷 Tomar foto de evidencia (opcional)': '📷 Take evidence photo (optional)', 'Subiendo foto…': 'Uploading photo…', 'Cambiar foto': 'Change photo', 'Quitar': 'Remove', 'Minimizar': 'Minimize', 'Mostrar': 'Show', 'Mensaje': 'Message', 'Habla con tu equipo y comparte fotos y listas.': 'Talk with your team and share photos and lists.', 'Nuevo chat': 'New chat', 'Nuevo grupo': 'New group', 'Todavía no tienes conversaciones.': "You don't have conversations yet.", 'Toca "Nuevo chat" para escribirle a alguien del equipo.': 'Tap "New chat" to write to someone on the team.', '¿A quién le escribes?': 'Who are you writing to?', 'Buscar persona': 'Search person', 'Editar grupo': 'Edit group', 'Nombre del grupo': 'Group name', 'Miembros': 'Members', 'Crear grupo': 'Create group', 'Borrar grupo': 'Delete group', 'Sí, borrar el grupo': 'Yes, delete the group', 'Ponle nombre al grupo.': 'Give the group a name.', 'Elige al menos a una persona.': 'Choose at least one person.', 'Grupo guardado.': 'Group saved.', 'Grupo borrado.': 'Group deleted.', 'Escribe un mensaje': 'Type a message', 'Mensaje': 'Message', 'Enviar': 'Send', 'Mandar foto': 'Send photo', 'Compartir una lista': 'Share a list', 'Opciones del chat': 'Chat options', 'Regresar al chat': 'Back to chat', 'Esta conversación ya no existe.': 'This conversation no longer exists.', 'Escribe el primer mensaje.': 'Write the first message.', 'Borrar mensaje': 'Delete message', 'Silenciar este chat': 'Mute this chat', 'Activar avisos de este chat': 'Turn on alerts for this chat', 'Editar grupo y miembros': 'Edit group and members', 'Chat silenciado.': 'Chat muted.', 'Avisos activados.': 'Alerts on.', 'Comentario (opcional)': 'Comment (optional)', 'Enviar foto': 'Send photo', 'Subiendo…': 'Uploading…', 'Descargar original': 'Download original', 'Abrir lista': 'Open list', 'Solo la pueden abrir quienes la tienen asignada y el encargado.': 'Only the assigned person and the manager can open it.', 'No tienes listas para compartir.': 'You have no lists to share.', 'Ayer': 'Yesterday', 'Tú': 'You', 'Sin leer': 'Unread', 'Silenciado': 'Muted', 'activa': 'active', 'finalizada': 'finished', 'Foto': 'Photo', '📷 Foto vencida (se borran a los 30 días)': '📷 Expired photo (deleted after 30 days)', 'En todas las listas: activas, finalizadas y archivadas.': 'Across all lists: active, finished and archived.', 'ID de la pieza': 'Piece ID', 'Excel': 'Excel', 'Más opciones': 'More options', 'Sin iniciar': 'Not started', 'activo': 'active', 'Toca a una persona para ver su ficha.': 'Tap a person to see their profile.', '+ Agregar': '+ Add', 'Buscar por nombre, nómina o puesto': 'Search by name, payroll no. or position', 'Buscar colaborador': 'Search team member', 'Nadie coincide.': 'No one matches.', 'Prueba con otro nombre o nómina.': 'Try another name or payroll no.', 'Toca + Agregar para dar de alta a quienes van a llenar listas.': 'Tap + Add to register the people who will fill lists.', '‹ Equipo': '‹ Team', 'El usuario se arma solo: iniciales + nómina. Dale el usuario y la contraseña a la persona para que entre.': 'The username is built automatically: initials + payroll no. Give the username and password to the person so they can sign in.', 'Piezas, tiempos y récords': 'Pieces, times and records', 'Editar datos': 'Edit details', 'Nombre, apellidos, puesto y nómina': 'Name, last names, position and payroll no.', 'Restablecer contraseña': 'Reset password', 'Si la olvidó, ponle una nueva': 'If they forgot it, set a new one', 'Hacer administrador': 'Make admin', 'Quitar permisos de administrador': 'Remove admin permissions', 'Vuelve a ser colaborador normal': 'Goes back to regular team member', 'Podrá gestionar todo cuando tú no estés': 'Can manage everything when you are away', 'Activar de nuevo': 'Activate again', 'Desactivar le quita el acceso; sus listas y estadísticas se guardan.': 'Deactivating removes their access; their lists and stats are kept.', 'Al activarla puede volver a entrar con su usuario.': 'Once activated they can sign in again with their username.', 'No encontré a esta persona.': "I couldn't find this person.", 'Regresar a Equipo': 'Back to Team', 'Desactivado': 'Deactivated', 'Mis estadísticas': 'My stats', 'Estadísticas': 'Stats', 'Tus piezas, tiempos y récords': 'Your pieces, times and records', 'piezas procesadas': 'pieces processed', 'piezas por hora': 'pieces per hour', 'Piezas por día': 'Pieces per day', 'Piezas por mes': 'Pieces per month', 'Toca una barra para ver el número.': 'Tap a bar to see the number.', 'Récords del periodo': 'Records for the period', 'Récords': 'Records', 'Lista más rápida': 'Fastest list', 'Lista más larga': 'Longest list', 'Más piezas en una lista': 'Most pieces in one list', 'Mejor ritmo': 'Best pace', 'Mejor día': 'Best day', 'Sin listas terminadas en este periodo.': 'No finished lists in this period.', 'Cuando termines una lista, aquí verás tus números.': 'When you finish a list, your numbers will show here.', 'Los tiempos van de la primera a la última pieza marcada de cada lista. "Piezas por hora" usa solo el tiempo activo (sin pausas).': 'Times go from the first to the last piece marked in each list. "Pieces per hour" uses only active time (no breaks).', '‹ Colaboradores': '‹ Team members', 'Configuración': 'Settings', 'Seguridad': 'Security', 'Apariencia': 'Appearance', 'Pantalla': 'Display', 'Nombre, apellidos, puesto, nómina y foto': 'Name, last names, position, payroll no. and photo', 'Tu nombre, puesto, nómina y foto': 'Your name, position, payroll no. and photo', 'Apariencia, pantalla, idioma y avisos': 'Appearance, display, language and alerts', 'Contraseña y acceso': 'Password and access', 'Color de la app y modo claro u oscuro': 'App color and light or dark mode', 'Tamaño de letra, vista de listas y vibración': 'Text size, list view and vibration', 'Idioma de la app': 'App language', 'Listas sin avance': 'Lists without progress', 'Listas nuevas': 'New lists', 'Activados': 'On', 'Desactivados': 'Off', 'Bloqueados': 'Blocked', 'No disponibles': 'Not available', 'Escribe tu contraseña actual y una nueva': 'Enter your current password and a new one', 'Usuario para entrar': 'Sign-in username', 'Tipo de cuenta': 'Account type', 'Jefe (todos los permisos)': 'Manager (all permissions)', 'Si alguien de tu equipo olvida su contraseña, ve a Equipo → Editar.': 'If someone on your team forgets their password, go to Team → Edit.', 'Si algún dato está mal, pídele a tu jefe que lo corrija.': 'If any detail is wrong, ask your manager to fix it.', 'Apariencia, pantalla e idioma se guardan en este celular o computadora (el color también en tu cuenta).': 'Appearance, display and language are saved on this phone or computer (the color also on your account).', '‹ Mi perfil': '‹ My profile', '‹ Configuración': '‹ Settings', '‹ Seguridad': '‹ Security', 'Nombre': 'Name', 'Usuario': 'Username', 'Color de la app': 'App color', 'Modo': 'Mode', 'Guardar mis datos': 'Save my details', 'El usuario para entrar no cambia aquí.': 'Your sign-in username does not change here.', 'Puesto guardado.': 'Position saved.', 'Jefe Operativo': 'Operations Manager', '¿Olvidó su contraseña?': 'Forgot their password?',
    'Escribe una contraseña nueva y dásela. Después la puede cambiar en Mi perfil.': 'Type a new password and give it to them. They can change it later in My profile.',
    'Contraseña nueva (mínimo 6)': 'New password (min. 6)', 'Restablecer': 'Reset', 'Si alguien olvida su contraseña, toca Editar en su nombre y ponle una nueva.': 'If someone forgets their password, tap Edit on their name and set a new one.',
    'No hay conexión con el servicio.': "Can't reach the service.", 'Falta un último paso de configuración (la llave de Firebase en Cloudflare).': 'One last setup step is missing (the Firebase key in Cloudflare).',
    'Nombre(s)': 'First name(s)', 'Apellidos': 'Last names', 'Puesto': 'Position', 'Editar': 'Edit', 'Editar colaborador': 'Edit team member', 'Guardar': 'Save', 'Datos guardados.': 'Details saved.',
    'Llena nombre(s), apellidos, usuario y contraseña.': 'Fill in first name(s), last names, username and password.', 'Llena nombre(s) y apellidos.': 'Fill in first name(s) and last names.', 'Nómina': 'Payroll no.', 'Administrador': 'Admin', 'Hacer admin': 'Make admin', 'Quitar admin': 'Remove admin', 'Hacer administrador': 'Make admin', 'Quitar administrador': 'Remove admin', 'Quitar permisos': 'Remove permissions', 'Va a poder hacer todo lo que tú haces: asignar y reasignar listas, ver Gestión, Finalizadas, Reportes y tiempos, consolidar, agregar y editar colaboradores y restablecer contraseñas.': 'They will be able to do everything you do: assign and reassign lists, see Management, Finished, Reports and times, consolidate, add and edit team members and reset passwords.', 'Lo único que no puede es dar o quitar permisos de administrador. Ya no verá la pantalla de colaborador; le aparece la vista de jefe la próxima vez que abra la app.': 'The only thing they cannot do is grant or remove admin permissions. They will see the manager view the next time they open the app.', 'Vuelve a ser colaborador normal: solo verá las listas que le mandes.': 'They go back to being a regular team member: they will only see the lists you send them.', 'El cambio se aplica la próxima vez que abra la app.': 'The change applies the next time they open the app.', 'Llena nombre(s), apellidos, nómina, usuario y contraseña.': 'Fill in first name(s), last names, payroll no., username and password.', 'La nómina solo lleva números.': 'The payroll number can only have digits.', 'Ya hay un colaborador con esa nómina.': 'There is already a team member with that payroll number.',
    'El usuario para entrar no cambia. Las listas que ya tiene conservan el nombre anterior.': 'The sign-in username does not change. Lists they already have keep the previous name.',
    'Auxiliar de devoluciones': 'Returns assistant', 'Auxiliar de bodega': 'Warehouse assistant', 'Almacenista': 'Storekeeper', 'Supervisor': 'Supervisor',
    'Te avisa cuando una lista se queda sin avance.': 'Alerts you when a list stops progressing.', 'Te avisa cuando te llega una lista nueva.': 'Alerts you when a new list arrives.',
    'Te llegan aunque tengas la app cerrada. En iPhone, primero agrega la app a la pantalla de inicio.': 'They arrive even with the app closed. On iPhone, first add the app to the Home Screen.',
    'Funcionan mientras la app esté abierta, aunque estés en otra app.': 'They work while the app is open, even if you are in another app.',
    'Se creó': 'Created', 'como': 'as', 'apoyo': 'support', 'Solo para consulta: ya no se pueden cambiar las marcas.': 'View only: marks can no longer be changed.', 'Español': 'Español',
    'Listas': 'Lists', 'Piezas': 'Pieces', 'Piezas por hora': 'Pieces per hour', 'Promedio por lista (min)': 'Average per list (min)', 'Tiempo activo (min)': 'Active time (min)',
    'Terminó': 'Finished', 'Inicio (1a pieza)': 'Start (1st piece)', 'Fin (última pieza)': 'End (last piece)', 'Total (min)': 'Total (min)', 'Activo (min)': 'Active (min)',
    'Bodegas en': 'Warehouse items in', 'Sin listas en el periodo': 'No lists in this period', 'IDs': 'IDs', 'Pendiente': 'Pending', 'Sí': 'Yes', 'hace un momento': 'just now', 'Lista nueva': 'New list',
  };
  // ---- frases con partes variables (números, nombres) ----
  var P = [
    [/^hace (\d+) min$/, '$1 min ago'], [/^hace (\d+) horas?$/, function (m, n) { return n + (n === '1' ? ' hour' : ' hours') + ' ago'; }],
    [/^hace (\d+) días?$/, function (m, n) { return n + (n === '1' ? ' day' : ' days') + ' ago'; }],
    [/^menos de 1 min$/, 'less than 1 min'], [/^(\d[\d,.]*) (piezas?|pz)$/, function (m, n, w) { return n + (w === 'pz' ? ' pcs' : n === '1' ? ' piece' : ' pieces'); }],
    [/^(\d[\d,.]*) IDs?$/, '$1 IDs'], [/^(\d+) listas?$/, function (m, n) { return n + (n === '1' ? ' list' : ' lists'); }],
    [/^(\d+) (lista activa|listas activas)$/, function (m, n) { return n + (n === '1' ? ' active list' : ' active lists'); }],
    [/^Faltan (\d[\d,.]*) piezas? por marcar para terminar$/, '$1 pieces left to mark before finishing'], [/^Faltan (\d[\d,.]*) pz$/, '$1 pcs left'],
    [/^Faltan (\d[\d,.]*) de (\d[\d,.]*) piezas?$/, '$1 of $2 pieces missing'], [/^faltan (\d+) de (\d+)$/, '$1 of $2 missing'], [/^faltaron (\d[\d,.]*) pz$/, '$1 pcs were missing'],
    [/^Filtrando: (.+)$/, function (m, x) { return 'Filtering: ' + tr(x); }], [/^Pasillo (.+)$/, 'Aisle $1'], [/^Nivel (.+)$/, 'Level $1'], [/^Bodega (\d+)$/, 'Warehouse $1'],
    [/^Ubicado (\d+)$/, 'Located $1'], [/^Nómina (\d+)$/, 'Payroll $1'], [/^Silenciado por (.+)\.$/, function (m, x) { return 'Muted for ' + tr(x) + '.'; }], [/^📦 Archivados · (\d+)$/, '📦 Archived · $1'], [/^(\d+) de (\d+)$/, '$1 of $2'], [/^Fotos y videos · (\d+)$/, 'Photos and videos · $1'], [/^Archivos y listas · (\d+)$/, 'Files and lists · $1'], [/^Enlaces · (\d+)$/, 'Links · $1'], [/^últ\. vez (.+)$/, function (m, x) { return 'last seen ' + x.replace('hoy a las', 'today at').replace('ayer a las', 'yesterday at').replace(' a las ', ' at '); }], [/^Pesa (.+); el máximo es 20 MB\.$/, 'It is $1; the maximum is 20 MB.'], [/^Va en calidad original \((.+) MB\)\. Se borra sola a los 30 días\.$/, 'Sent in original quality ($1 MB). It is deleted automatically after 30 days.'], [/^(\d+) miembros$/, '$1 members'], [/^Tú: (.*)$/, function (m, x) { return 'You: ' + x; }], [/^Hola, (.+)\.$/, 'Hi, $1.'], [/^Abrir (.+)$/, 'Open $1'], [/^Activos · (\d+)$/, 'Active · $1'], [/^Desactivados · (\d+)$/, 'Deactivated · $1'], [/^(.+) quedó desactivado\.$/, '$1 was deactivated.'], [/^(.+) está activo otra vez\.$/, '$1 is active again.'], [/^Sí, desactivar a (.+)$/, 'Yes, deactivate $1'], [/^(.+) ya es administrador\.$/, '$1 is now an admin.'], [/^(.+) ya no es administrador\.$/, '$1 is no longer an admin.'], [/^Usuario: (.+)$/, function (m, x) { return 'User: ' + tr(x); }], [/^Copiar ID (.+)$/, 'Copy ID $1'],
    [/^Juntar sus (\d+) piezas? de bodega$/, 'Include its $1 warehouse pieces'], [/^Crear lista y mandarla a (.+)$/, 'Create the list and send it to $1'],
    [/^Cambiar foto de (.+)$/, 'Change photo of $1'], [/^Asignada a (.+)$/, 'Assigned to $1'], [/^Últimos (\d+) días$/, 'Last $1 days'],
    [/^Hola, (.+)\. Aquí aparecen las listas que te manda el encargado\.$/, "Hi, $1. Here are the lists your manager sends you."],
    [/^(.+) hizo alguna de estas listas\.$/, '$1 did some of these lists.'], [/^De (\d+) listas? finalizadas?\.$/, 'From $1 finished lists.'],
    [/^(.+) marcó (.+)$/, function (m, a, b) { return a + ' marked ' + tr(b); }], [/^Última marca (.+)$/, function (m, b) { return 'Last mark ' + tr(b); }],
    [/^terminó (.+)$/, function (m, b) { return 'finished ' + tr(b); }], [/^Terminada (.+)$/, function (m, b) { return 'Finished ' + tr(b); }],
    [/^Sin avance desde hace (.+)$/, 'No progress for $1'], [/^No encontré el ID (.+)\.$/, "I couldn't find ID $1."],
    [/^(\d+) listas? tienen? el ID$/, function (m, n) { return n + (n === '1' ? ' list has ID' : ' lists have ID'); }],
    [/^(\d[\d,.]*) piezas? en bodega por consolidar$/, '$1 warehouse pieces to consolidate'],
    [/^(\d+) listas? finalizadas? tienen? bodegas por consolidar →$/, '$1 finished lists have warehouse items to consolidate →'],
    [/^listas? finalizadas? tienen? bodegas por consolidar →$/, 'finished lists have warehouse items to consolidate →'],
    [/^(listas? llevan?) más de (\d+) min sin avance: (.+)$/, function (m, a, n, x) { return (/llevan/.test(a) ? 'lists have' : 'list has') + ' had no progress for over ' + n + ' min: ' + x; }],
    [/^Continuar con (\d+) listas?$/, 'Continue with $1 lists'], [/^Te llegó una lista nueva: (.+)$/, 'You got a new list: $1'],
    [/^La lista regresó a Mis listas de (.+) para que la corrija\.$/, "The list went back to $1's My lists to be fixed."],
    [/^Lista pasada a (.+?)( como apoyo)?\.$/, function (m, a, b) { return 'List handed to ' + a + (b ? ' as support' : '') + '.'; }],
    [/^Foto de (.+) guardada\.$/, 'Photo of $1 saved.'], [/^Listo: (.+) entra con el usuario «(.+)»\.$/, 'Done: $1 signs in with the username «$2».'],
    [/^Enviar a (.+)$/, 'Send to $1'], [/^Mandando a (.+)…$/, 'Sending to $1…'], [/^Enviada a (.+)\. Ya le aparece en su celular\.$/, 'Sent to $1. It already shows on their phone.'],
    [/^(\d+) (ubicaciones|ubicación) más$/, function (m, n) { return n + (n === '1' ? ' more location' : ' more locations'); }], [/^Preparando la búsqueda en listas anteriores \((\d+) de (\d+)\)…$/, 'Preparing search in older lists ($1 of $2)…'],
    [/^(\d+) min$/, '$1 min'], [/^(\d+) h (\d+) min$/, '$1 h $2 min'],
    [/^No se guardó la última marca: (.+)$/, function (m, x) { return 'The last mark was not saved: ' + tr(x); }], [/^No se pudo terminar: (.+)$/, function (m, x) { return "Couldn't finish: " + tr(x); }],
    [/^El código (.+) no está en esta lista\.$/, 'Code $1 is not in this list.'], [/^Ver las piezas marcadas como (.+)$/, function (m, x) { return 'See the pieces marked as ' + tr(x); }],
    [/^Ubicado (\d+), Bodega (\d+), No ubicado (\d+), faltan (\d+) de (\d+) piezas$/, 'Located $1, Warehouse $2, Not located $3, $4 of $5 pieces missing'],
    [/^Sin avance: (.+)$/, 'No progress: $1'], [/^Listo: (.+) ya puede entrar con la contraseña nueva\.$/, 'Done: $1 can now sign in with the new password.'], [/^No se pudo cambiar la contraseña: (.+)$/, "Couldn't change the password: $1"], [/^No se pudieron activar los avisos con la app cerrada: (.+)$/, "Couldn't turn on alerts with the app closed: $1"],
    [/^(\d[\d,.]*) piezas? en bodega de (\d+) listas?(?: elegidas?)?: (.+)\. Se creará una lista nueva con todas\.$/, '$1 warehouse pieces from $2 lists: $3. A new list will be created with all of them.'],
    [/^Archivar la quita del celular de (.+) y de Gestión; las marcas se guardan, las fotos se borran para ahorrar espacio\.$/, "Archiving removes it from $1's phone and from the Dashboard; marks are kept, photos are deleted to save space."],
    [/^En curso ahora: (\d+) listas? activas? con (\S+) piezas por revisar \(se cuentan cuando las terminen\)\.$/, 'In progress now: $1 active lists with $2 pieces to check (they count once finished).'],
    [/^Marca abajo las listas cuyas bodegas quieres juntar\.\s*(.*)$/, function (m, x) { return 'Check below the lists whose warehouse items you want to combine. ' + tr(x); }],
    [/^(\d[\d,.]*) piezas? en bodega\.$/, '$1 warehouse pieces.'], [/^\((\d+) IDs?, (\d[\d,.]*) piezas?\) y se mandó a$/, '($1 IDs, $2 pieces) and sent to'],
    [/^bodegas de (.+)$/, 'warehouse items from $1'], [/^(.+) no hizo estas listas: se marcará como apoyo con las bodegas de (.+)\.$/, "$1 didn't do these lists: it will be marked as support with $2's warehouse items."],
    [/^Lista finalizada por (.+) el (.+)$/, 'List finished by $1 on $2'], [/^(.+) no marca nada desde hace (.+)\.$/, '$1 has not marked anything for $2.'],
  ];
  var hecho = new WeakMap();
  function tr(s) {
    var t = String(s), k = t.trim(); if (!k) return t;
    var pre = t.slice(0, t.indexOf(k)), post = t.slice(t.indexOf(k) + k.length);
    if (D.hasOwnProperty(k)) return pre + D[k] + post;
    for (var i = 0; i < P.length; i++) if (P[i][0].test(k)) return pre + k.replace(P[i][0], P[i][1]) + post;
    if (k.indexOf(' · ') > 0) { var sg = k.split(' · '), c = false; sg = sg.map(function (x) { var y = tr(x); if (y !== x) c = true; return y; }); if (c) return pre + sg.join(' · ') + post; }
    return t;
  }
  function nodo(n) {
    if (n.nodeType === 3) {
      var v = n.nodeValue; if (!v || !v.trim() || hecho.get(n) === v) return;
      var p = n.parentNode; if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA')) return;
      var t = tr(v); hecho.set(n, t); if (t !== v) n.nodeValue = t;
    } else if (n.nodeType === 1) {
      if (n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE') return;
      ['placeholder', 'title', 'aria-label'].forEach(function (a) { var v = n.getAttribute(a); if (v) { var t = tr(v); if (t !== v) n.setAttribute(a, t); } });
      for (var c = n.firstChild; c; c = c.nextSibling) nodo(c);
    }
  }
  var origConfirm = window.confirm; window.confirm = function (m) { return origConfirm.call(window, tr(m)); };
  var origAlert = window.alert; window.alert = function (m) { return origAlert.call(window, tr(m)); };
  function arrancar() {
    nodo(document.body); document.title = tr(document.title);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === 'characterData') nodo(m.target);
        else if (m.type === 'attributes') { var t = m.target, v = t.getAttribute(m.attributeName); if (v) { var x = tr(v); if (x !== v) t.setAttribute(m.attributeName, x); } }
        else m.addedNodes.forEach(nodo);
      });
      var tt = tr(document.title); if (tt !== document.title) document.title = tt;
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  }
  if (document.body) arrancar(); else document.addEventListener('DOMContentLoaded', arrancar);
})();
