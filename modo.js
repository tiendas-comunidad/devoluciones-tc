// Modo claro (sol) / oscuro (luna) / automático (como el celular), y el color de cada persona.
// Se carga en <head> antes de pintar. Cambia las reglas "prefers-color-scheme: dark" de las hojas de estilo:
// claro = nunca se usan, oscuro = siempre se usan, automático = como estaban.
(function () {
  var orig = new WeakMap(), modo = '';
  try { modo = localStorage.getItem('tc:modo') || ''; } catch (e) {}
  try { var t = localStorage.getItem('tc:tema'); if (t) document.documentElement.dataset.tema = t; } catch (e) {}
  function recorrer(reglas) {
    for (var i = 0; i < reglas.length; i++) {
      var r = reglas[i];
      if (r.media && r.cssRules) {
        if (!orig.has(r)) { if (!/prefers-color-scheme\s*:\s*dark/.test(r.media.mediaText)) { recorrer(r.cssRules); continue; } orig.set(r, r.media.mediaText); }
        r.media.mediaText = modo === 'oscuro' ? 'all' : modo === 'claro' ? 'not all' : orig.get(r);
      }
    }
  }
  function aplicar() {
    for (var i = 0; i < document.styleSheets.length; i++) { try { recorrer(document.styleSheets[i].cssRules); } catch (e) {} }
    var de = document.documentElement;
    de.style.colorScheme = modo === 'oscuro' ? 'dark' : modo === 'claro' ? 'light' : '';
    if (modo) de.dataset.modo = modo; else delete de.dataset.modo;
  }
  window.tcModo = function (m) {
    if (m === undefined) return modo;
    modo = m === 'claro' || m === 'oscuro' ? m : '';
    try { if (modo) localStorage.setItem('tc:modo', modo); else localStorage.removeItem('tc:modo'); } catch (e) {}
    aplicar();
    return modo;
  };
  // ¿Se ve oscuro ahora? (para el botón sol/luna)
  window.tcOscuro = function () { return modo ? modo === 'oscuro' : matchMedia('(prefers-color-scheme: dark)').matches; };
  aplicar();
  document.addEventListener('DOMContentLoaded', aplicar);
  addEventListener('load', aplicar);
  var ls = document.querySelectorAll('link[rel=stylesheet]');
  for (var j = 0; j < ls.length; j++) ls[j].addEventListener('load', aplicar);
})();
