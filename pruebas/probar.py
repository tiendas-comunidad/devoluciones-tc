"""Pruebas automáticas de la app (modo de prueba, sin tocar datos reales).

Revisa con cada usuario de prueba (jefe y colaboradores), en celular y computadora:
  - que ninguna pantalla tenga errores de JavaScript,
  - que no haya textos o números que se salgan de su recuadro (encimados),
  - los flujos principales: marcar una pieza, chat, ropa (escanear y acomodar), Gestión, metas y salud.

Uso:  python3 pruebas/probar.py [url]      (por defecto http://localhost:8767/)
Sale con código 1 si algo falla y deja capturas en pruebas/fallas/.
"""
import asyncio, sys, os, json
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8767/').rstrip('/') + '/'
DEMO = BASE + 'index.html?demo=1'
OUT = os.path.join(os.path.dirname(__file__), 'fallas'); os.makedirs(OUT, exist_ok=True)
FALLAS = []

# Textos que no caben en su recuadro (en una sola línea) = se enciman con lo de al lado
ENCIMADOS = """() => { const r = [];
  document.querySelectorAll('main *, #v2 *, .runo *').forEach(e => {
    if (!e.offsetParent || e.children.length || !e.textContent.trim()) return;
    const cs = getComputedStyle(e); if (cs.overflow !== 'visible' || cs.textOverflow === 'ellipsis') return;
    if (e.scrollWidth > e.clientWidth + 2 && cs.whiteSpace === 'nowrap' && cs.display !== 'inline') r.push(e.textContent.trim().slice(0, 30));
  }); return r.slice(0, 5); }"""

RUTAS = {
  'encargado': ['', '#recibir', '#personas', '#reportes', '#productividad', '#finalizadas', '#chat', '#ropa', '#salud', '#perfil', '#buscar'],
  'juan': ['', '#recoleccion', '#ropa', '#finalizadas', '#chat', '#perfil'],
  'ana': ['', '#recoleccion', '#ropa', '#chat'],
}

def falla(quien, que):
    FALLAS.append(f'{quien}: {que}'); print('  ✗', quien, que)

async def entrar(pg, u):
    await pg.goto(DEMO); await pg.wait_for_timeout(900)
    await pg.fill('#lu', u); await pg.fill('#lc', '123456'); await pg.click('#lb'); await pg.wait_for_timeout(1500)

async def pantallas(b, u, ancho):
    movil = ancho < 600
    ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=movil, has_touch=movil)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, u)
    for r in RUTAS[u]:
        await pg.goto(DEMO + r); await pg.wait_for_timeout(1300)
        quien = f'{u} {ancho}px {r or "#"}'
        enc = await pg.evaluate(ENCIMADOS)
        if enc: falla(quien, 'texto encimado: ' + ', '.join(enc)); await pg.screenshot(path=f'{OUT}/{u}_{ancho}_{(r or "#").strip("#") or "inicio"}.png')
        if errs: falla(quien, 'error JS: ' + errs[0]); errs.clear()
    await ctx.close()

async def flujos(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'juan')
    # marcar una pieza en una lista de calzado
    # la lista se abre encima de la app (iframe): se prueba que abra y luego se entra directo a su página
    await pg.click('text=WILLIAMS'); await pg.wait_for_timeout(2300)
    if not await pg.is_visible('#lemb'): falla('lista', 'no se abrió encima de la app')
    href = await pg.evaluate("document.querySelector('#lemb iframe').src.replace('&emb=1','')")
    await pg.goto(href); await pg.wait_for_timeout(2300)
    await pg.evaluate("location.hash='#5'"); await pg.wait_for_timeout(800)
    await pg.locator('#v2 button:visible', has_text='Ubicado').first.click(); await pg.wait_for_timeout(1000)
    await pg.evaluate("location.hash='#5'"); await pg.wait_for_timeout(600)
    if await pg.evaluate("!!document.querySelector('.rbit')"): falla('lista', 'el historial del ID ya no debe aparecer en la pantalla del colaborador')
    # encimados en el detalle de varios IDs
    for i in range(0, 16):
        await pg.evaluate(f"location.hash='#{i}'"); await pg.wait_for_timeout(120)
        enc = await pg.evaluate("() => [...document.querySelectorAll('#blocks .lq b')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)")
        if enc: falla('lista detalle', f'#{i} números encimados: {enc}')
    # chat
    await pg.goto(DEMO + '#chat'); await pg.wait_for_timeout(1200)
    await pg.click('#chn'); await pg.wait_for_timeout(600); await pg.click('#pls [data-u]'); await pg.wait_for_timeout(900)
    await pg.fill('#ctx', 'prueba automática'); await pg.click('#cenv'); await pg.wait_for_timeout(700)
    if not await pg.evaluate("[...document.querySelectorAll('#cmsgs .bm')].some(b => b.textContent.includes('prueba automática'))"): falla('chat', 'el mensaje no apareció')
    # info del perfil y abrir la info del chat directo desde la foto (sin entrar al chat)
    await pg.goto(DEMO + '#perfil=datos'); await pg.wait_for_timeout(900)
    await pg.click('.infs [data-s] >> nth=2'); await pg.click('#binf'); await pg.wait_for_timeout(600)
    await pg.goto(DEMO + '#chat'); await pg.wait_for_timeout(1000)
    await pg.click('[data-av] >> nth=0'); await pg.wait_for_timeout(400); await pg.click('.pfv [data-x=i]'); await pg.wait_for_timeout(700)
    if not await pg.evaluate("!!document.getElementById('cinfo')") or 'chat=' in pg.url: falla('chat', 'la info no abre directo desde la foto')
    await pg.evaluate("history.back()"); await pg.wait_for_timeout(400)
    # ropa: escanear en "computadora" y acomodar una por una
    await pg.goto(DEMO + '#ropa'); await pg.wait_for_timeout(1300)
    await pg.evaluate("document.querySelector('[data-rm=pc]').click()"); await pg.wait_for_timeout(500)
    if not await pg.is_visible('#rini'): falla('ropa', 'no sale Iniciar devolución')
    else: await pg.click('#rini'); await pg.wait_for_timeout(400)
    for c in ['131258006$', '131258006$', '121375414$']:
        await pg.fill('#rmi', c); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
    if 'No tienes permiso' in await pg.evaluate("document.getElementById('rbody').innerText"): falla('ropa', 'error de permiso al escanear')
    await pg.evaluate("document.querySelector('[data-rm=cel]').click()"); await pg.wait_for_timeout(700)
    await pg.click('#runob'); await pg.wait_for_timeout(700)
    await pg.click('#runk'); await pg.wait_for_timeout(900)
    if not await pg.evaluate("!!document.querySelector('.runo')"): falla('ropa', 'una por una no abrió')
    if errs: falla('flujos', 'error JS: ' + errs[0])
    await ctx.close()
    # jefe: Gestión, metas, salud, bitácora
    ctx = await b.new_context(viewport={'width': 1300, 'height': 860})
    pj = await ctx.new_page(); errs = []; pj.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pj, 'encargado')
    if not await pj.evaluate("!!document.getElementById('gmod')"): falla('monitor', 'no salen las pestañas de módulos')
    await pj.click('[data-gsb=ropa]'); await pj.wait_for_timeout(900)
    await pj.click('[data-gsb=cal]'); await pj.wait_for_timeout(600)
    if await pj.is_visible('#metasb'):
        await pj.click('#metasb'); await pj.wait_for_timeout(400); await pj.click('#mtx')
    await pj.click('.monr .mxrad >> nth=0'); await pj.wait_for_timeout(500); await pj.evaluate("[...document.querySelectorAll('[data-ac=reas]')].find(x => x.offsetParent).click()"); await pj.wait_for_timeout(500)
    if not await pj.evaluate("!!document.querySelector('.sp-p')"): falla('monitor', 'Reasignar no abre el selector de personas')
    await pj.keyboard.press('Escape'); await pj.wait_for_timeout(300)
    await pj.evaluate("[...document.querySelectorAll('[data-ac=bit]')].find(x => x.offsetParent).click()"); await pj.wait_for_timeout(900)
    if not await pj.evaluate("!!document.getElementById('bitl')"): falla('monitor', 'no abre la bitácora')
    if errs: falla('jefe', 'error JS: ' + errs[0])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for u in RUTAS:
            for ancho in (390, 1300):
                print('·', u, ancho); await pantallas(b, u, ancho)
        print('· flujos'); await flujos(b)
        await b.close()
    print('\nRESULTADO:', 'TODO BIEN ✓' if not FALLAS else f'{len(FALLAS)} falla(s)')
    for f in FALLAS: print(' -', f)
    sys.exit(1 if FALLAS else 0)

asyncio.run(main())
