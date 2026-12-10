// Figuras propias de Tiendas Comunidad: reemplazan a los emojis en toda la app.
// Mismo trazo en todas (24×24, línea redondeada de 1.9 y un relleno suave del mismo color), así se ven como de la familia.
const R = 'fill="currentColor" fill-opacity=".16"';   // relleno suave (duotono)
const P = {
  // momentos del día (saludos)
  madrugada: `<path ${R} d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A7 7 0 0 1 15.5 3.5z"/><path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A7 7 0 0 1 15.5 3.5z"/><path d="M19 4.5v3M17.5 6h3"/>`,
  sol: `<circle ${R} cx="12" cy="12" r="4.3"/><circle cx="12" cy="12" r="4.3"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>`,
  tarde: `<path d="M9 3.8v1.6M3.8 9h1.6M5.3 5.3l1.1 1.1M12.7 5.3l-1.1 1.1"/><path d="M6.4 11.2A3.8 3.8 0 0 1 12.7 7.6"/><path ${R} d="M8.5 20h9.3a3.7 3.7 0 0 0 .5-7.4 5 5 0 0 0-9.5-.4A3.9 3.9 0 0 0 8.5 20z"/><path d="M8.5 20h9.3a3.7 3.7 0 0 0 .5-7.4 5 5 0 0 0-9.5-.4A3.9 3.9 0 0 0 8.5 20z"/>`,
  luna: `<path ${R} d="M20 14.6A8.3 8.3 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z"/><path d="M20 14.6A8.3 8.3 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z"/><path d="M16.5 4.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>`,
  // trabajo
  calzado: `<path ${R} d="M3 16.5V9.6c0-.6.5-1 1-.9 1.8.4 3.3-.2 4.2-1.6l.5-.8 3 3.2c1.6 1.7 3.8 2.6 6.1 2.7 1.8.1 3.2 1.5 3.2 3.3v1H3z"/><path d="M3 16.5V9.6c0-.6.5-1 1-.9 1.8.4 3.3-.2 4.2-1.6l.5-.8 3 3.2c1.6 1.7 3.8 2.6 6.1 2.7 1.8.1 3.2 1.5 3.2 3.3v1H3zM3 19.5h18M10.5 10.6l1.8-1.6M12.8 12.2l1.7-1.4"/>`,
  ropa: `<path ${R} d="M8.5 3.5 3 6.5l1.8 4.2L7 9.8V20.5h10V9.8l2.2.9L21 6.5l-5.5-3a3.5 3.5 0 0 1-7 0z"/><path d="M8.5 3.5 3 6.5l1.8 4.2L7 9.8V20.5h10V9.8l2.2.9L21 6.5l-5.5-3a3.5 3.5 0 0 1-7 0z"/>`,
  tienda: `<path ${R} d="M4 10v10.5h16V10"/><path d="M4 10v10.5h16V10M3 10l1.8-6.5h14.4L21 10M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9.5 20.5v-5h5v5"/>`,
  caja: `<path ${R} d="M12 3 3.5 7.3v9.4L12 21l8.5-4.3V7.3z"/><path d="M12 3 3.5 7.3v9.4L12 21l8.5-4.3V7.3zM3.5 7.3 12 11.6l8.5-4.3M12 11.6V21M7.8 5.1l8.5 4.3"/>`,
  lista: `<rect ${R} x="5" y="4" width="14" height="17" rx="2.5"/><rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 3h6v3H9zM8.5 11h7M8.5 14.5h7M8.5 18h4"/>`,
  meta: `<circle ${R} cx="10.5" cy="13.5" r="8"/><circle cx="10.5" cy="13.5" r="8"/><circle cx="10.5" cy="13.5" r="4.3"/><circle cx="10.5" cy="13.5" r="1.2" fill="currentColor"/><path d="M10.5 13.5 19.2 4.8M19.2 4.8V1.8M19.2 4.8h3M17.4 6.6V3.8M17.4 6.6h2.8"/>`,
  historial: `<path ${R} d="M12 3.5a8.5 8.5 0 1 1-8.1 11"/><path d="M3.5 4.5v4.6h4.6M3.9 9.1A8.5 8.5 0 1 1 3.9 14.5M12 7.5V12l3 2"/>`,
  salud: `<path ${R} d="M12 20.5s-8.5-4.7-8.5-10.8A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 8.5 2.9c0 6.1-8.5 10.8-8.5 10.8z"/><path d="M12 20.5s-8.5-4.7-8.5-10.8A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 8.5 2.9c0 6.1-8.5 10.8-8.5 10.8z"/><path d="M6.5 12.5h3l1.5-2.5 2 4.5 1.5-2h3"/>`,
  llave: `<circle ${R} cx="8" cy="15" r="4.5"/><circle cx="8" cy="15" r="4.5"/><path d="M11.3 11.7 20 3M16.5 6.5l2.5 2.5M14.5 8.5l1.8 1.8"/>`,
  alerta: `<path ${R} d="M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0zM12 9.5v4.5"/><circle cx="12" cy="17.2" r=".9" fill="currentColor"/>`,
  ok: `<circle ${R} cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="m8 12.3 2.8 2.8L16.3 9.5"/>`,
  no: `<circle ${R} cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>`,
  prohibido: `<circle ${R} cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>`,
  mensaje: `<path ${R} d="M4 5.5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-4.5 3.5V17.5H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z"/><path d="M4 5.5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-4.5 3.5V17.5H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1zM7.5 10h9M7.5 13.5h5.5"/>`,
  ajustes: `<circle ${R} cx="12" cy="12" r="3.3"/><circle cx="12" cy="12" r="3.3"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/>`,
  rayo: `<path ${R} d="M13.5 2.5 4.5 13.5h6l-1 8 9-11h-6z"/><path d="M13.5 2.5 4.5 13.5h6l-1 8 9-11h-6z"/>`,
  reloj: `<circle ${R} cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`,
  temporal: `<circle ${R} cx="12" cy="13.5" r="7.5"/><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5V6"/>`,
  espera: `<path ${R} d="M6.5 3.5h11c0 4-2.5 6-5.5 8.5-3-2.5-5.5-4.5-5.5-8.5z"/><path d="M6 3.5h12M6 20.5h12M6.5 3.5c0 4 2.5 6 5.5 8.5 3-2.5 5.5-4.5 5.5-8.5M6.5 20.5c0-4 2.5-6 5.5-8.5 3 2.5 5.5 4.5 5.5 8.5"/>`,
  subida: `<path ${R} d="M3.5 20.5 9 14l4 3.5 7.5-9V20.5z"/><path d="M3.5 17 9 11l4 3.5 7.5-9M15.5 5.5h5v5"/>`,
  trofeo: `<path ${R} d="M7 3.5h10v5a5 5 0 0 1-10 0z"/><path d="M7 3.5h10v5a5 5 0 0 1-10 0zM7 5.5H4a3 3 0 0 0 3 4M17 5.5h3a3 3 0 0 1-3 4M12 13.5v3.5M8 20.5h8M9.5 17h5"/>`,
  estrella: `<path ${R} d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>`,
  fiesta: `<path ${R} d="m3.5 20.5 4.2-11.7 7.5 7.5z"/><path d="m3.5 20.5 4.2-11.7 7.5 7.5zM13 3.5c0 2-1 3-3 3M20.5 11c-2 0-3 1-3 3M15 9l5-5M17.5 3.5v1.5M20.5 7h-1.5"/>`,
  // chat
  foto: `<path ${R} d="M4 7.5h3l1.5-2.5h7L17 7.5h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"/><path d="M4 7.5h3l1.5-2.5h7L17 7.5h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.5"/>`,
  imagen: `<rect ${R} x="3.5" y="3.5" width="17" height="17" rx="3"/><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9" r="1.8"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>`,
  video: `<rect ${R} x="2.5" y="6" width="13.5" height="12" rx="2.5"/><rect x="2.5" y="6" width="13.5" height="12" rx="2.5"/><path d="m16 10.2 5.5-3v9.6l-5.5-3z"/>`,
  llamada: `<path ${R} d="M5 3.5h3.5l1.8 4.6-2.4 1.6a11 11 0 0 0 6.4 6.4l1.6-2.4 4.6 1.8V19a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.1A1.5 1.5 0 0 1 5 3.5z"/><path d="M5 3.5h3.5l1.8 4.6-2.4 1.6a11 11 0 0 0 6.4 6.4l1.6-2.4 4.6 1.8V19a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.1A1.5 1.5 0 0 1 5 3.5z"/>`,
  audio: `<rect ${R} x="9" y="2.5" width="6" height="11.5" rx="3"/><rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M8.5 21.5h7"/>`,
  encuesta: `<rect ${R} x="3.5" y="3.5" width="17" height="17" rx="3"/><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 16.5V12M12 16.5V7.5M16 16.5v-6"/>`,
  ubicacion: `<path ${R} d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.6"/>`,
  contacto: `<circle ${R} cx="12" cy="8" r="4"/><circle cx="12" cy="8" r="4"/><path ${R} d="M4.5 20.5a7.5 7.5 0 0 1 15 0z"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0z"/>`,
  archivo: `<path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>`,
  documento: `<path ${R} d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4"/>`,
  sticker: `<path ${R} d="M20.5 12.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v12A2.5 2.5 0 0 0 6 20.5h6.5z"/><path d="M20.5 12.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v12A2.5 2.5 0 0 0 6 20.5h6.5zM12.5 20.5v-4a4 4 0 0 1 4-4h4M8.5 9.5h.01M14.5 9.5h.01M8.5 14c1 1 2.3 1.5 3.5 1.2"/>`,
  calendario: `<rect ${R} x="3.5" y="5" width="17" height="15.5" rx="2.5"/><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3"/>`,
  pin: `<path ${R} d="M9 3.5h6l-1 5.5 3.5 3.5h-11L10 9z"/><path d="M9 3.5h6l-1 5.5 3.5 3.5h-11L10 9zM12 12.5v8"/>`,
  campana: `<path ${R} d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>`,
  silencio: `<path ${R} d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0M4 4l16 16"/>`,
  bateria: `<rect ${R} x="2.5" y="7" width="17" height="10" rx="2.5"/><rect x="2.5" y="7" width="17" height="10" rx="2.5"/><path d="M21.5 10.5v3M6 10v4M9.5 10v4"/>`,
  paleta: `<path ${R} d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-1 1.4-2.2-.7-1.4.3-2.8 1.8-2.8h1.8a3.5 3.5 0 0 0 3.5-3.5c0-4.7-3.8-8.5-8.5-8.5z"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-1 1.4-2.2-.7-1.4.3-2.8 1.8-2.8h1.8a3.5 3.5 0 0 0 3.5-3.5c0-4.7-3.8-8.5-8.5-8.5z"/><circle cx="7.8" cy="11" r="1" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor"/><circle cx="15" cy="7.8" r="1" fill="currentColor"/>`,
  actualizar: `<path d="M20 11.5A8 8 0 0 0 5.6 6.8L4 8.5M4 4v4.5h4.5M4 12.5a8 8 0 0 0 14.4 4.7L20 15.5M20 20v-4.5h-4.5"/>`,
  libro: `<path ${R} d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 1h13v-3M8.5 7.5h6"/>`,
  regla: `<rect ${R} x="2.5" y="8" width="19" height="8" rx="1.5"/><rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6.5 8v3M10.5 8v4.5M14.5 8v3M18.5 8v4.5"/>`,
  tijeras: `<circle cx="6.5" cy="7" r="2.8"/><circle cx="6.5" cy="17" r="2.8"/><path d="M8.8 8.6 20 17M8.8 15.4 20 7"/>`,
  equipo: `<circle ${R} cx="9" cy="8" r="3.5"/><circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6 6 0 0 1 3 5.5"/>`,
};
// Emoji de sistema → figura (sirve también para textos viejos guardados con emoji)
const MAPA = {
  '📋': 'lista', '📷': 'foto', '🎥': 'video', '📹': 'video', '📞': 'llamada', '🎤': 'audio', '📊': 'encuesta', '📍': 'ubicacion', '👤': 'contacto',
  '📎': 'archivo', '🏷️': 'sticker', '🏷': 'sticker', '📅': 'calendario', '⏱': 'temporal', '⏱️': 'temporal', '🕓': 'reloj', '🕘': 'reloj', '🕑': 'historial', '⏳': 'espera',
  '🚫': 'prohibido', '⭐': 'estrella', '📌': 'pin', '🔔': 'campana', '🔕': 'silencio', '🔋': 'bateria', '🎨': 'paleta', '🖼️': 'imagen', '🖼': 'imagen', '📦': 'caja',
  '🏬': 'tienda', '⚠️': 'alerta', '⚠': 'alerta', '✅': 'ok', '❌': 'no', '🔑': 'llave', '🎯': 'meta', '🩺': 'salud', '💬': 'mensaje', '⚙': 'ajustes', '⚙️': 'ajustes',
  '⚡': 'rayo', '🚀': 'subida', '🏆': 'trofeo', '🌙': 'luna', '☀️': 'sol', '☀': 'sol', '🌤️': 'tarde', '🌤': 'tarde', '👟': 'calzado', '👕': 'ropa', '🔄': 'actualizar',
  '📚': 'libro', '📏': 'regla', '📄': 'documento', '✂': 'tijeras', '✂️': 'tijeras', '🎉': 'fiesta',
};
const EMO = Object.keys(MAPA).sort((a, b) => b.length - a.length);
export function fig(n, cls = '') {
  const p = P[n] || P.ok;
  return `<svg class="fg${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}
// Texto (ya escapado) que empieza con un emoji de sistema: el emoji se cambia por su figura
export function figPre(htmlEsc) {
  const s = String(htmlEsc || '');
  for (const e of EMO) if (s.startsWith(e)) return fig(MAPA[e]) + ' ' + s.slice(e.length).replace(/^️?\s*/, '');
  return s;
}
// Para textos simples (avisos del celular, títulos, mensajes guardados): sin emoji de sistema al inicio
export function sinEmoji(t) {
  let s = String(t || '');
  for (const e of EMO) if (s.startsWith(e)) return s.slice(e.length).replace(/^️?\s*/, '');
  return s;
}
export const FIGURAS = Object.keys(P);
