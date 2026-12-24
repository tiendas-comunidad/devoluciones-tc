"""Pruebas automáticas de la app (modo de prueba, sin tocar datos reales).

Revisa con cada usuario de prueba (jefe y colaboradores), en celular y computadora:
  - que ninguna pantalla tenga errores de JavaScript,
  - que no haya textos o números que se salgan de su recuadro (encimados),
  - los flujos principales: marcar una pieza, chat, ropa (escanear y acomodar), Gestión, metas y salud,
  - el guardado de marcas de la conexión real (api-firebase.js) con un Firestore simulado en memoria.

Uso:  python3 pruebas/probar.py [url]      (por defecto http://localhost:8767/)
Sale con código 1 si algo falla y deja capturas en pruebas/fallas/.
"""
import asyncio, sys, os, json, re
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
  'encargado': ['', '#recibir', '#personas', '#solicitudes', '#reportes', '#productividad', '#finalizadas', '#chat', '#ropa', '#salud', '#perfil', '#buscar'],
  'juan': ['', '#recoleccion', '#circuito', '#ropa', '#finalizadas', '#chat', '#perfil'],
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
    href = await pg.evaluate("document.querySelector('#lemb iframe').contentWindow.location.href.replace('&emb=1','')")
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

async def fechaTeclado(b):
    """Monitor: Desde y Hasta se escriben completas con el teclado, aunque la pantalla se actualice a la mitad (11 y 12 sirven en día/mes y mes/día)."""
    ctx = await b.new_context(viewport={'width': 1300, 'height': 860}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'encargado')
    val = lambda q: pg.evaluate("q => [document.querySelector(q).value, document.activeElement === document.querySelector(q)]", q)
    refresca = "() => document.getElementById('mfq').oninput({ target: { value: '' } })"   # vuelve a pintar el Monitor como cuando llega un avance
    for m, tab in (('calzado', '[data-gsb=cal]'), ('ropa', '[data-gsb=ropa]'), ('boutique', '[data-gm=bou]'), ('pedidos', '[data-gm=ped]')):
        await pg.click(tab); await pg.wait_for_timeout(500)
        for k, d in (('d0', '11'), ('d1', '12')):
            q = f'.mxp [data-mxd={k}]'
            await pg.locator(q).click(position={'x': 12, 'y': 12}); await pg.keyboard.type(d + d, delay=30)
            await pg.evaluate(refresca); await pg.keyboard.type('20', delay=30); await pg.evaluate(refresca); await pg.keyboard.type('26', delay=30); await pg.wait_for_timeout(200)
            v = await val(q)
            if v != [f'2026-{d}-{d}', True]: falla('fecha con teclado', f'{m} {k}: quedó {v}')
        await pg.click('[data-mxx=lim]'); await pg.wait_for_timeout(200)
        if (await val('.mxp [data-mxd=d0]'))[0]: falla('fecha con teclado', f'{m}: Limpiar no borró la fecha')
        await pg.locator('.mxp [data-mxd=d0]').click(position={'x': 12, 'y': 12}); await pg.keyboard.type('111120', delay=30); await pg.click('h1'); await pg.wait_for_timeout(200)
        if (await val('.mxp [data-mxd=d0]'))[0]: falla('fecha con teclado', f'{m}: un año a medias se quedó en el filtro')
    if errs: falla('fecha con teclado', 'error JS: ' + errs[0])
    await ctx.close()

# Datos de Recolección Boutique para la prueba: dos tiendas piden el mismo ID y talla; una bodega tiene existencia (solo en el navegador de prueba)
INYECTA = r"""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K) || 'null'); if (!d) return false;
  const loc = {'1226349': ['07','A','4','C','NAVE 2'], '1261749': ['08','A','2','A','NAVE 2']};
  const lista = (t, rows) => ({ titulo: 'RECOLECCIÓN BOUTIQUE', mov: '', key: 'Recolección ' + t, fecha: new Date().toISOString(), ids: rows.length, res: { tot: rows.reduce((a, r) => a + r[2], 0), U: 0, B: 0, N: 0, pend: rows.reduce((a, r) => a + r[2], 0), ids: rows.length, idsPend: rows.length },
    nfotos: 0, np: 1, nf: 0, tipo: 'rec', tienda: t, cat: 'Calzado', folios: rows.map(r => r[3]), asignado: 'u_juan', asignadoNombre: 'Juan Pérez', estado: 'activa', creadaMin: 60, creadaPor: 'Encargado', ultMin: null, ultPor: '', marcas: {}, im: {},
    D: { t: 'RECOLECCIÓN BOUTIQUE', modo: 'rec', tienda: t, cat: 'Calzado', c: ['ID','TALLA','PIEZAS','TIENDA','PEDIDO','MARCA','MODELO','COLOR'], r: rows.map(r => [r[0], r[1], String(r[2]), t, r[3], 'MARCA', '2303', 'CAMEL']), f: rows.map(() => 1), s: rows.map(() => ''), u: rows.map(() => ''), l: rows.map(r => [loc[r[0]]]), cv: rows.map(() => null), im: {} } });
  d.listas.l_t1 = lista('MERIDA', [['1226349','22',2,'4417'], ['1261749','25',1,'4420']]); d.listas.l_t2 = lista('CELAYA', [['1226349','22',1,'8820']]);
  d.inventario = { fecha: '2026-12-16 08:00', n: 1, por: 'Encargado', txt: '1226349|2:22=3\n1261749|2:25=1' };
  localStorage.setItem(K, JSON.stringify(d)); return true; }"""

# piezas de Boutique que lleva hoy Juan en su productividad
HECHAS_JUAN = "(Object.entries(JSON.parse(localStorage.getItem('tcdemo:v2')).prod || {}).filter(([k]) => k.startsWith('u_juan_')).sort().pop() || ['', {}])[1].bou || 0"

async def circuito(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'juan')
    if not await pg.evaluate(INYECTA): falla('circuito', 'no se pudieron preparar los datos de prueba'); await ctx.close(); return
    await pg.goto(DEMO + '#recoleccion'); await pg.reload(); await pg.wait_for_timeout(1800)
    fol = await pg.evaluate("[...document.querySelectorAll('#mias .fol')].map(x => x.textContent)")
    if not any('4417' in x for x in fol): falla('boutique', 'las tarjetas no dicen el folio')
    if await pg.evaluate("document.body.innerText.includes('Recolección Boutique · ')"): falla('boutique', 'la tarjeta repite "Recolección Boutique"')
    await pg.click('[data-tf=CELAYA]'); await pg.wait_for_timeout(300)
    if await pg.locator('#mias .lcard').count() != 1: falla('boutique', 'el filtro por tienda no filtra')
    await pg.goto(DEMO + '#circuito'); await pg.wait_for_timeout(2200)
    if not await pg.is_visible('#cq') or not await pg.is_visible('#cesc'): falla('circuito', 'faltan buscador o escáner')
    await pg.fill('#cq', '8820'); await pg.wait_for_timeout(300)
    if await pg.locator('.cc').count() != 1: falla('circuito', 'buscar por folio no filtra')
    await pg.fill('#cq', ''); await pg.wait_for_timeout(300)
    await pg.locator('[data-a=u\\+]').first.click(); await pg.wait_for_timeout(500)   # surtir una
    await pg.locator('[data-a=n\\+]').first.click(); await pg.wait_for_timeout(500)   # no encontrado -> hay bodega
    if not await pg.is_visible('.sbv [data-m=ex0]'): falla('circuito', 'no salió la ventana de motivo al negar')
    else: await pg.click('.sbv [data-m=nf]'); await pg.wait_for_timeout(900)
    if not await pg.is_visible('.sbv'): falla('circuito', 'no salió la ventana de existencia en bodega')
    else:
        antes = await pg.evaluate(HECHAS_JUAN); await pg.click('.sbv [data-b=Tapanco]'); await pg.wait_for_timeout(1000)
        pide = await pg.evaluate(HECHAS_JUAN)
        if pide >= antes: falla('circuito', f'lo solicitado a bodega no debe contar como hecho: {antes} -> {pide}')
        if 'Tapanco' not in ' '.join(await pg.locator('.cb').all_inner_texts()): falla('circuito', 'no quedó solicitado a Tapanco')
        if not await pg.evaluate("(JSON.parse(localStorage.getItem('tcdemo:v2')).avisos || JSON.stringify(JSON.parse(localStorage.getItem('tcdemo:v2')))).toString().includes('Solicitud a Tapanco')"): falla('circuito', 'no se avisó al encargado')
        await pg.locator('[data-a=b2u]').first.click(); await pg.wait_for_timeout(600)
        if await pg.evaluate(HECHAS_JUAN) != antes: falla('circuito', 'al llegar de bodega la pieza debe contar')
        if await pg.locator('.cb').count() != 0: falla('circuito', 'Ya llegó no pasó la pieza a surtida')
    if not await pg.is_visible('.ctp'): falla('circuito', 'no sale el pie con las tiendas')
    if errs: falla('circuito', 'error JS: ' + errs[0])
    await ctx.close()

# Monitor Boutique del jefe: elegir varios / todos y resolver una solicitud a bodega (Negado con motivo; no cuenta dos veces)
async def solicitudes(b):
    ctx = await b.new_context(viewport={'width': 1300, 'height': 860})
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'encargado')
    await pg.evaluate(INYECTA)
    await pg.evaluate("() => { const K='tcdemo:v2', d=JSON.parse(localStorage.getItem(K)); const l=d.listas.l_t1; l.marcas['0']={m:{B:2},sol:{b:'Recepción',q:2,t:Date.now(),pn:'Juan Pérez'}}; l.marcas['1']={m:{U:1}}; l.res={...l.res,U:1,B:2,pend:0}; localStorage.setItem(K,JSON.stringify(d)); }")
    await pg.reload(); await pg.wait_for_timeout(1800)
    await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(900)
    if not await pg.is_visible('.monh .mxall'): falla('seleccion', 'no sale el círculo de Elegir todos'); await ctx.close(); return
    await pg.click('.monh .mxall'); await pg.wait_for_timeout(300)
    if await pg.evaluate("document.querySelectorAll('.monr .mxrad.on').length !== document.querySelectorAll('.monr .mxrad').length || !document.querySelectorAll('.monr .mxrad').length"): falla('seleccion', 'Elegir todos no marca todas las filas')
    await pg.evaluate("[...document.querySelectorAll('[data-ac=cerrar]')].find(x => x.offsetParent).click()"); await pg.wait_for_timeout(400)
    if 'Cerrar 2' not in (await pg.inner_text('#dlg h2')): falla('seleccion', 'cerrar varios no pide confirmar con el total')
    await pg.click('#acc-no'); await pg.click('.monh .mxall'); await pg.wait_for_timeout(300)
    if await pg.locator('.monr .mxrad.on').count(): falla('seleccion', 'volver a tocar Elegir todos no quita la selección')
    pct = await pg.evaluate("[...document.querySelectorAll('.monn .monr')].find(r => r.textContent.includes('MERIDA')).querySelectorAll('.d')[4].querySelector('small').textContent")
    if pct.strip() != '33%': falla('porcentaje', 'la fila debe mostrar solo lo surtido (1 de 3 = 33%), muestra ' + pct)
    await pg.get_by_text('Resumen', exact=True).first.click(); await pg.wait_for_timeout(400)
    kpi = await pg.inner_text('#kpis .kpi >> nth=0')
    if '3 pz' not in kpi or '25% de avance' not in kpi: falla('solicitudes', 'Por surtir debe incluir lo solicitado a bodega (2 + 1 sin marcar de 4): ' + ' '.join(kpi.split()))
    hechas = await pg.evaluate(HECHAS_JUAN)
    await pg.click('[data-vsol]'); await pg.wait_for_timeout(1500)
    if not await pg.locator('.svac').count(): falla('solicitudes', 'no salen las acciones del jefe'); await ctx.close(); return
    await pg.click('[data-svs=neg] >> nth=0'); await pg.wait_for_timeout(300)
    if not await pg.is_visible('.svmo button >> nth=0'): falla('solicitudes', 'Negado no despliega los motivos')
    await pg.click('[data-svm=nf]'); await pg.wait_for_timeout(1200)
    r = await pg.evaluate("(() => { const l = JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_t1; return [l.res.B, l.res.N, l.res.U, l.marcas['0'].sol.est] })()")
    if await pg.evaluate(HECHAS_JUAN) != hechas + 2: falla('solicitudes', 'al resolver la solicitud, las piezas deben contar para el colaborador')
    if r != [0, 2, 1, 'neg']: falla('solicitudes', 'Negado no movió las piezas de Solicitado a Negado: ' + str(r))
    dup = await pg.evaluate("import('./api.js').then(m => m.api.resolverSolicitud('l_t1', '0', 'ent')).then(() => 'ok', e => e.message)")
    if dup == 'ok': falla('solicitudes', 'una pieza ya resuelta se pudo contar otra vez')
    if errs: falla('seleccion', 'error JS: ' + errs[0])
    await ctx.close()

# Desde los avisos: Gestionar abre esa solicitud (o dice cómo terminó), Abrir la lista cierra la ventana y la ventana cerrada no se vuelve a abrir
async def avisosClics(b):
    ctx = await b.new_context(viewport={'width': 1300, 'height': 860})
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), t = Date.now(), A = d.listas.l_t1, B = d.listas.l_t2;
      A.marcas['0'] = { m: { U: 0, B: 2, N: 0 }, sol: { b: 'Tapanco', q: 2, t: t - 1000, pn: 'Juan Pérez' } }; A.marcas['1'] = { m: { U: 0, B: 1, N: 0 }, sol: { b: 'Recepción', q: 1, t: t - 2000, pn: 'Juan Pérez' } }; A.res = { ...A.res, B: 3, pend: 0 };
      B.marcas['0'] = { m: { U: 0, B: 0, N: 1 }, sol: { b: 'Tapanco', q: 1, t: t - 3000, pn: 'Juan Pérez', est: 'neg', mot: 'nf' } }; B.res = { ...B.res, N: 1, pend: 0 };
      const av = (lid, i, id, n) => ({ tipo: 'sol', lid, i, titulo: `Solicitud a Tapanco: ID ${id} talla 22`, cuerpo: `ID ${id} · Talla 22 · 1 pieza`, t: t - n, visto: false });
      d.avisosbod = { a1: av('l_t1', 0, '1226349', 1), a2: av('l_t1', 1, '1261749', 2), a3: av('l_t2', 0, '1226349', 3) }; localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.reload(); await pg.wait_for_timeout(1800)
    async def gestionar(a):
        await pg.click('[data-acc=avi]'); await pg.wait_for_timeout(300); return await gestionar2(a)
    async def gestionar2(a):
        if not await pg.locator(f'[data-avt={a}]').count(): await pg.click('[data-avtab=v]'); await pg.wait_for_timeout(200)
        if not await pg.is_visible(f'[data-avg={a}]'): await pg.click(f'[data-avt={a}]')
        await pg.click(f'[data-avg={a}]'); await pg.wait_for_timeout(1000); return await pg.inner_text('#svl')
    await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(400)
    x = await gestionar('a2')
    if 'Folio 4420' not in x or '4417' in x: falla('avisos', 'debe decir solo el folio de la pieza')
    if await pg.locator('.svc').count() != 1 or '1261749' not in x: falla('avisos', 'Gestionar no abrió la solicitud de ese aviso: ' + ' '.join(x.split())[:120])
    await pg.evaluate("document.querySelector('[data-svs=sol]').click(); document.getElementById('svx').click()"); await pg.wait_for_timeout(1200)
    if await pg.evaluate("document.getElementById('dlg').open"): falla('avisos', 'la ventana cerrada se volvió a abrir sola')
    if await pg.evaluate("(() => { const a = JSON.parse(localStorage.getItem('tcdemo:v2')).avisosbod.a2; return a.visto && a.est })()") != 'sol': falla('avisos', 'al gestionar, el aviso no guardó cómo quedó')
    if '1 nuevo' not in await pg.inner_text('[data-acc=avi]'): falla('avisos', 'solo el aviso pendiente debe contar como nuevo: ' + ' '.join((await pg.inner_text('[data-acc=avi]')).split()))
    await pg.click('[data-gm=ped]'); await pg.wait_for_timeout(400)
    if '1 nuevo' in await pg.inner_text('[data-acc=avi]'): falla('avisos', 'un aviso de Boutique cuenta en Pedidos')
    await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(400)
    # Una solicitud ya resuelta dice que está resuelta, sin Gestionar, y deja ver cómo quedó
    await pg.click('[data-acc=avi]'); await pg.wait_for_timeout(300)
    if not await pg.locator('[data-avt=a3]').count(): await pg.click('[data-avtab=v]'); await pg.wait_for_timeout(200)
    x = await pg.locator('.avc', has=pg.locator('[data-avt=a3]')).inner_text()
    if 'RESUELTA' not in x.upper() or 'Gestionar' in x: falla('avisos', 'un aviso resuelto no debe ofrecer Gestionar: ' + ' '.join(x.split())[:120])
    x = await gestionar2('a3')
    if 'quedó como negada' not in x or 'No encontrado' not in x or await pg.locator('.svc').count(): falla('avisos', 'una solicitud resuelta debe decir cómo terminó: ' + ' '.join(x.split())[:120])
    await pg.click('#svt'); await pg.wait_for_timeout(1000)
    if await pg.locator('.svc', has_text='MERIDA').count() != 2: falla('avisos', 'Ver todas las pendientes no muestra las dos de MERIDA')
    await pg.click('#svx'); await gestionar('a2'); await pg.click('.svli a'); await pg.wait_for_timeout(2500)
    if await pg.evaluate("document.getElementById('dlg').open") or not await pg.is_visible('#lemb'): falla('avisos', 'Abrir la lista debe cerrar la ventana y mostrar la lista')
    elif '1261749' not in await pg.frame_locator('#lemb iframe').locator('#v2').inner_text(): falla('avisos', 'la lista no abrió en la pieza de la solicitud')
    for _ in range(3):
        if await pg.locator('#lemb').count(): await pg.go_back(); await pg.wait_for_timeout(700)
    if await pg.locator('#lemb').count() or not await pg.is_visible('#acc3, #gmod'): falla('avisos', 'Atrás no regresa de la lista al Monitor')
    # La devolución no son solicitudes; al cerrar un folio se avisa y sus solicitudes no se pierden
    await pg.click('#avbb'); await pg.wait_for_timeout(300)
    if '3 pz' not in await pg.inner_text('#avsolb'): falla('avisos', 'las piezas de devolución se cuentan como solicitudes: ' + await pg.inner_text('#avsolb'))
    await pg.click('#avsolb'); await pg.wait_for_timeout(1000)
    if await pg.locator('.svc').count() != await pg.locator('.svc', has_text='MERIDA').count(): falla('avisos', 'salen piezas de devolución como solicitudes a bodega')
    await pg.click('#svx'); await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(500)
    await pg.locator('.monr', has_text='MERIDA').locator('.mxrad').click(); await pg.evaluate("[...document.querySelectorAll('[data-ac=cerrar]')].find(x => x.offsetParent).click()"); await pg.wait_for_timeout(400)
    if not await pg.is_visible('#acc-sol') or '3 piezas solicitadas' not in await pg.inner_text('#acc-sol'): falla('avisos', 'al cerrar no avisa de las solicitudes sin resolver')
    await pg.click('#acc-si'); await pg.wait_for_timeout(1500)
    if '3 pz en cerrados' not in await pg.inner_text('[data-acc=sol]'): falla('avisos', 'el Monitor no muestra las solicitudes de folios cerrados: ' + ' '.join((await pg.inner_text('[data-acc=sol]')).split()))
    await pg.click('[data-acc=sol]'); await pg.wait_for_timeout(600); await pg.click('#svc'); await pg.wait_for_timeout(1000)
    if await pg.locator('.svc').count() != 2: falla('avisos', 'no salen las solicitudes del folio cerrado')
    else:
        await pg.click('[data-svs=ent] >> nth=0'); await pg.wait_for_timeout(1500)
        r = await pg.evaluate("(() => { const r = JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_t1.res; return [r.U, r.B] })()")
        if r != [2, 1] or await pg.locator('.svc').count() != 1: falla('avisos', 'no se pudo resolver una solicitud de un folio cerrado: ' + str(r))
    if errs: falla('avisos', 'error JS: ' + errs[0])
    await ctx.close()

# Colaborador: ve si su solicitud se entregó o se negó, puede volver a pedir una negada y, si cambia de bodega, el jefe solo ve el último aviso
async def solicitudColaborador(b):
    async def abre(m, sol, quien='juan', url='lista.html?id=l_t1&demo=1#0'):
        ctx = await b.new_context(viewport={'width': 390, 'height': 860}); pg = await ctx.new_page()
        await entrar(pg, quien); await pg.evaluate(INYECTA)
        await pg.evaluate("""([m, sol]) => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), l = d.listas.l_t1; l.marcas['0'] = { m, sol: { b: 'Tapanco', q: 2, t: Date.now(), pn: 'Juan Pérez', ...sol } };
          l.res = { ...l.res, U: m.U, B: m.B, N: m.N, pend: 3 - m.U - m.B - m.N }; localStorage.setItem(K, JSON.stringify(d)); }""", [m, sol])
        await pg.goto(BASE + url); await pg.wait_for_timeout(1800); return ctx, pg
    for m, sol, si, no in (({'U': 2, 'B': 0, 'N': 0}, {'est': 'ent'}, 'Entregado por Tapanco', 'Solicitado a'), ({'U': 0, 'B': 0, 'N': 2}, {'est': 'neg', 'mot': 'nf'}, 'Negado por Tapanco', 'Solicitado a'),
                           ({'U': 0, 'B': 2, 'N': 0}, {'est': 'sol'}, 'Tu jefe ya la pidió', 'Negado por'), ({'U': 2, 'B': 0, 'N': 0}, {}, '', 'Solicitado a')):
        ctx, pg = await abre(m, sol); x = ' '.join(await pg.locator('.recb').all_inner_texts())
        if si not in x or no in x: falla('solicitud colaborador', f'{sol}: ' + ' '.join(x.split())[:140])
        await ctx.close()
    ctx, pg = await abre({'U': 0, 'B': 0, 'N': 0}, {'est': 'neg', 'mot': 'nf'})
    await pg.locator('#v2 button:visible', has_text='Negar').first.click(); await pg.wait_for_timeout(500); await pg.click('.sbv [data-m=nf]'); await pg.wait_for_timeout(1000)
    if not await pg.is_visible('.sbv .sbo'): falla('solicitud colaborador', 'tras una negada ya no ofrece pedirla a otra bodega')
    await ctx.close()
    ctx, pg = await abre({'U': 0, 'B': 2, 'N': 0}, {}, 'encargado', 'index.html?demo=1')
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), av = (b, n) => ({ tipo: 'sol', lid: 'l_t1', i: 0, titulo: 'Solicitud a ' + b, cuerpo: 'ID 1226349 · Talla 22 · 2 piezas', t: Date.now() - n, visto: false });
      d.avisosbod = { x1: av('Tapanco', 9000), x2: av('Recepción', 1000) }; localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.reload(); await pg.wait_for_timeout(1800); await pg.click('#mav'); await pg.wait_for_timeout(200); await pg.click('[data-at=avi]'); await pg.wait_for_timeout(300)
    if await pg.locator('.avc').count() != 1 or not await pg.locator('[data-avt=x2]').count(): falla('avisos', 'si cambia de bodega, solo debe quedar el último aviso')
    await ctx.close()

# Compartir una solicitud a bodega: imagen + mensaje con la bodega, en el celular, en la app de Android y en la computadora
async def compartirSol(b):
    for modo in ('celular', 'android', 'computadora'):
        cel = modo != 'computadora'
        ctx = await b.new_context(viewport={'width': 390 if cel else 1300, 'height': 860}, is_mobile=cel, has_touch=cel); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("""window.__c = []; navigator.canShare = () => true; navigator.share = async d => { window.__c.push({ text: d.text, tipo: d.files[0].type, n: d.files[0].size }); };
          window.open = u => { window.__c.push({ url: u }); return null; }; navigator.clipboard.write = async L => { const x = await L[0].getType('image/png'); window.__c.push({ tipo: x.type, n: x.size }); };""")
        await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
        await pg.evaluate("() => { const K='tcdemo:v2', d=JSON.parse(localStorage.getItem(K)), l=d.listas.l_t1; l.marcas['0']={m:{U:0,B:2,N:0},sol:{b:'Tapanco',q:2,t:Date.now(),pn:'Juan Pérez'}}; l.res={...l.res,B:2,pend:1}; localStorage.setItem(K,JSON.stringify(d)); }")
        await pg.reload(); await pg.wait_for_timeout(1500)
        if modo == 'android': await pg.evaluate("() => { window.tcNativa = true; window.Capacitor = { Plugins: { Filesystem: { writeFile: async o => ({ uri: 'file:///cache/' + o.path }) }, Share: { share: async o => { window.__c.push({ text: o.text, archivo: o.files[0], total: o.files.length }); } } } }; }")
        await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(300); await pg.click('#mav' if cel else '[data-acc=sol]'); await pg.wait_for_timeout(1000)
        await pg.click('[data-svp]'); await pg.wait_for_timeout(1500); r = await pg.evaluate('window.__c')
        from urllib.parse import unquote
        txt = unquote(r[-1].get('url', '')) if modo == 'computadora' and r else (r[0].get('text') or '' if r else '')
        if cel and not re.fullmatch(r'Buen[ao]s (días|tardes|noches), me apoyan con esta solicitud, por favor\.', txt): falla('compartir ' + modo, f'el mensaje debe ir corto: {txt!r}')
        for x in ('a bodega Tapanco, por favor.', 'ID 1226349 · Talla 22 · 2 piezas'):
            if not cel and x not in txt: falla('compartir ' + modo, f'al mensaje le falta "{x}": {txt!r}')
        for x in ('Merida', 'Folio', 'Juan'):
            if x.lower() in txt.lower(): falla('compartir ' + modo, f'el mensaje no debe llevar "{x}": {txt!r}')
        if modo == 'android' and (not r or r[0].get('archivo') != 'file:///cache/solicitud-1226349.png' or r[0].get('total') != 1): falla('compartir android', 'no manda una sola imagen: ' + str(r))
        if modo != 'android' and (not r or r[0].get('tipo') != 'image/png' or r[0].get('n', 0) < 5000): falla('compartir ' + modo, 'no manda la imagen: ' + str(r))
        tallas = {'23.0': '23', '23': '23', '23.5': '23.5', '100.0': '100', 'M': 'M', 'XL': 'XL', '48': '', '48.0': '', ' 48 ': '', 'PZA': '', 'pza.': '', 'Pzas': '', 'PZ': '', 'Pieza': '', '': ''}
        ver = await pg.evaluate("async L => { const m = await import('./solbod.js'); return Object.fromEntries(L.map(t => [t, m.tallaCompartir(t)])); }", list(tallas))
        if ver != tallas: falla('compartir ' + modo, 'tallas mal: ' + str({k: v for k, v in ver.items() if v != tallas[k]}))
        if errs: falla('compartir ' + modo, 'error JS: ' + errs[0])
        await ctx.close()

# Compartir todas las pendientes de una vez: quedan solicitadas solo si no se cancela, se puede deshacer y siguen así hasta Entregado
async def compartirTodas(b):
    for modo in ('celular', 'android', 'computadora'):
        q = 'compartir todas ' + modo; cel = modo != 'computadora'
        ctx = await b.new_context(viewport={'width': 390 if cel else 1300, 'height': 860}, is_mobile=cel, has_touch=cel); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("""window.__c = []; window.__no = false; navigator.canShare = () => true; navigator.share = async d => { if (window.__no) throw new DOMException('x', 'AbortError'); window.__c.push({ text: d.text, n: (d.files || []).length }); };
          window.open = u => { window.__c.push({ url: decodeURIComponent(u) }); return null; }; navigator.clipboard.write = async L => { await L[0].getType('image/png'); window.__c.push({ n: 1 }); };""")
        await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
        # l_t1: 10 pendientes de Bodega ropa y una ya solicitada; l_t2: una de Tapanco, con la talla como número con .0
        await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), A = d.listas.l_t1, B = d.listas.l_t2, t = Date.now(), s = (b, q, est) => ({ m: { U: 0, B: q, N: 0 }, sol: { b, q, t, pn: 'Juan Pérez', ...(est ? { est } : {}) } });
          const fila = A.D.r[0], n = 11; A.D.r = Array.from({ length: n }, (_, i) => { const r = [...fila]; r[0] = String(1300000 + i); return r; }); for (const k of ['f', 's', 'u', 'l', 'cv']) if (Array.isArray(A.D[k])) A.D[k] = Array.from({ length: n }, () => A.D[k][0]);
          A.marcas = Object.fromEntries(A.D.r.map((r, i) => [i, s('Bodega ropa', 1, i === 10 ? 'sol' : '')])); A.res = { ...A.res, tot: n, U: 0, B: n, N: 0, pend: 0, ids: n, idsPend: 0 };
          B.marcas['0'] = s('Tapanco', 1); B.res = { ...B.res, B: 1, pend: 0 }; localStorage.setItem(K, JSON.stringify(d)); }""")
        await pg.reload(); await pg.wait_for_timeout(1500)
        if modo == 'android': await pg.evaluate("() => { window.tcNativa = true; window.Capacitor = { Plugins: { Filesystem: { writeFile: async o => ({ uri: 'file:///cache/' + o.path }) }, Share: { share: async o => { if (window.__no) throw new Error('Share canceled'); window.__c.push({ text: o.text, n: new Set(o.files || []).size }); } } } }; }")
        est = lambda: pg.evaluate("() => { const L = JSON.parse(localStorage.getItem('tcdemo:v2')).listas; return [...Object.values(L.l_t1.marcas), L.l_t2.marcas['0']].filter(m => m.sol && m.sol.est === 'sol').length; }")
        await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(300); await pg.click('#mav' if cel else '[data-acc=sol]'); await pg.wait_for_timeout(1000)
        x = await pg.inner_text('#svl')
        if await pg.locator('.svgp').count() != 2 or await pg.locator('.svc').count() != 12: falla(q, 'no salen las 12 solicitudes en dos bodegas')
        if '.0' in x: falla(q, 'la talla sale con .0')
        if '11 piezas' not in await pg.inner_text('#svta'): falla(q, 'el botón no cuenta solo las pendientes: ' + await pg.inner_text('#svta'))
        if cel:
            await pg.evaluate('window.__no = true'); await pg.click('#svta'); await pg.wait_for_timeout(1500)
            if await est() != 1 or await pg.locator('#svun').count() or await pg.is_disabled('#svta'): falla(q, 'al cancelar no debe marcar nada')
            await pg.evaluate('window.__no = false')
        await pg.click('#svta'); await pg.wait_for_timeout(2500); r = await pg.evaluate('window.__c')
        if await est() != 12: falla(q, f'no quedaron todas solicitadas: {await est()}')
        if cel and (len(r) != 1 or r[0].get('n') != 3 or 'estas solicitudes' not in (r[0].get('text') or '')): falla(q, 'no manda todo en un solo envío: ' + str(r))
        if not cel:
            t = next((c['url'] for c in r if 'url' in c), '')
            if not all(str(1300000 + i) in t for i in range(10)) or '1300010' in t or 'Tapanco' not in t: falla(q, 'el mensaje no lleva todas las pendientes: ' + t[:300])
        if 'Volver a compartir' not in await pg.inner_text('#svta'): falla(q, 'sin pendientes debe ofrecer volver a compartir')
        await pg.click('#svun'); await pg.wait_for_timeout(1500)
        # Una sola bodega y solo texto: manda y marca nada más esa
        await pg.click('[data-svf=txt]'); await pg.evaluate('window.__c = []'); await pg.locator('.svgp', has_text='Tapanco').locator('[data-svb]').click(); await pg.wait_for_timeout(1800); r = await pg.evaluate('window.__c')
        t = r[0].get('text') or r[0].get('url') or '' if r else ''
        if len(r) != 1 or r[0].get('n') or 'Tapanco' not in t or '1300000' in t or await est() != 2: falla(q, f'compartir una bodega en texto: {await est()} {r}')
        await pg.click('#svun'); await pg.wait_for_timeout(1500); await pg.click('[data-svf=img]')
        if await est() != 1 or '11 piezas' not in await pg.inner_text('#svta'): falla(q, f'Deshacer no regresa solo las recién marcadas: {await est()}')
        await pg.click('#svta'); await pg.wait_for_timeout(2500); await pg.click('#svx'); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(300); await pg.click('#mav' if cel else '[data-acc=sol]'); await pg.wait_for_timeout(1000)
        if await pg.locator('.sves.on').count() != 12: falla(q, 'al volver a abrir no siguen solicitadas')
        await pg.click('[data-svs=ent] >> nth=0'); await pg.wait_for_timeout(1500)
        if await pg.locator('.svc').count() != 11: falla(q, 'Entregado no la quita de la lista')
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()

# Solicitado a bodega: al tocar un botón cambia solo esa tarjeta; la ventana no pasa por «Cargando…», no vuelve a leer y no se mueve
async def solicitadoSinRecargar(b):
    for ancho in (390, 1300):
        q = f'solicitado sin recargar {ancho}'; cel = ancho < 600
        ctx = await b.new_context(viewport={'width': ancho, 'height': 760}, is_mobile=cel, has_touch=cel); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
        await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), A = d.listas.l_t1, B = d.listas.l_t2, t = Date.now(), s = (b, q) => ({ m: { U: 0, B: q, N: 0 }, sol: { b, q, t, pn: 'Juan Pérez' } });
          const fila = A.D.r[0], n = 8; A.D.r = Array.from({ length: n }, (_, i) => { const r = [...fila]; r[0] = String(1300000 + i); return r; }); for (const k of ['f', 's', 'u', 'l', 'cv']) if (Array.isArray(A.D[k])) A.D[k] = Array.from({ length: n }, () => A.D[k][0]);
          A.marcas = Object.fromEntries(A.D.r.map((r, i) => [i, s('Bodega ropa', 1)])); A.res = { ...A.res, tot: n, U: 0, B: n, N: 0, pend: 0, ids: n, idsPend: 0 };
          B.marcas['0'] = s('Tapanco', 1); B.res = { ...B.res, B: 1, pend: 0 }; localStorage.setItem(K, JSON.stringify(d)); }""")
        await pg.reload(); await pg.wait_for_timeout(1500); await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(300); await pg.click('#mav' if cel else '[data-acc=sol]'); await pg.wait_for_timeout(1000)
        # se marca cada tarjeta y la ventana: lo que se vuelva a dibujar pierde la marca
        await pg.evaluate("""() => { const c = document.getElementById('svl'); c.__yo = 1; window.__car = 0; document.querySelectorAll('.svc').forEach(x => { x.__yo = 1; });
          new MutationObserver(() => { if (document.getElementById('dlg').textContent.includes('Cargando')) window.__car++; }).observe(document.getElementById('dlg'), { childList: true, subtree: true }); c.scrollTop = 150; }""")
        async def toca(k, sel, faltan, n, ok, tx):
            await pg.evaluate("([k, s]) => [...document.querySelectorAll('.svc')].find(x => x.querySelector('.svid').textContent === k).querySelector(s).click()", [k, sel]); await pg.wait_for_timeout(600)
            r = await pg.evaluate("() => { const c = document.getElementById('svl'), T = [...document.querySelectorAll('.svc')]; return [!!c.__yo, window.__car, c.scrollTop, T.filter(x => !x.__yo).length, T.length, document.querySelectorAll('.sves.on').length]; }")
            if r != [True, 0, 150, faltan, n, ok]: falla(q, f'{sel} en {k}: ventana, Cargando, posición, tarjetas nuevas, tarjetas y solicitadas = {r}')
            t = await pg.inner_text('#svta')
            if tx not in t: falla(q, f'{sel}: el botón de arriba dice {t}')
        await toca('1300002', '[data-svs=sol]', 1, 9, 1, 'Compartir todo · 8 piezas')
        await toca('1300002', '[data-svs=pen]', 1, 9, 0, 'Compartir todo · 9 piezas')
        await toca('1300003', '[data-svs=ent]', 1, 8, 0, 'Compartir todo · 8 piezas')
        await toca('1300004', '[data-svm=nf]', 1, 7, 0, 'Compartir todo · 7 piezas')
        if '6 piezas' not in await pg.locator('.svgp', has_text='Bodega ropa').locator('h3').inner_text(): falla(q, 'el encabezado de la bodega no baja su total')
        await toca('1226349', '[data-svs=ent]', 1, 6, 0, 'Compartir todo · 6 piezas')
        if await pg.locator('.svgp').count() != 1 or await pg.locator('[data-svb]').count(): falla(q, 'la bodega ya sin piezas sigue a la vista')
        m = await pg.evaluate("() => { const l = JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_t1; return [l.marcas['2'].sol.est || '', l.marcas['3'].m.U, l.marcas['4'].m.N, l.res.B]; }")
        if m[1:] != [1, 1, 6] or m[0] == 'sol': falla(q, f'no se guardó lo que se tocó: {m}')
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()

# Mismos totales en Terminadas y Por colaborador, búsqueda sin acentos, palabras de cada proceso y Circuito cuando solo falta la bodega
async def totalesYTextos(b):
    ctx = await b.new_context(viewport={'width': 1300, 'height': 860}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); q = 'totales y textos'
    await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), t = Date.now();
      for (const [k, tipo, cer] of [['l_t1', 'rec', false], ['l_t2', 'ped', true]]) { const l = d.listas[k], M = {}; let n = 0; l.D.r.forEach((r, i) => { M[i] = { m: { U: +r[2], B: 0, N: 0 }, t, h: [{ m: { U: +r[2] }, pn: 'Juan Pérez', t }] }; n += +r[2]; });
        Object.assign(l, { tipo, marcas: M, estado: 'finalizada', terminada: t, t0: t - 6e5, t1: t, act: 6e5, cerradaPorJefe: cer, porConsolidar: tipo === 'ped', res: { ...l.res, U: n, pend: 0, idsPend: 0 } }); }
      const c = Object.values(d.listas).find(l => !l.tipo && l.asignado === 'u_juan'); Object.assign(c, { estado: 'finalizada', terminada: t, cerradaPorJefe: true, porConsolidar: false, res: { tot: 9, U: 9, B: 0, N: 0, pend: 0 } });
      d.ropa = { r1: { de: 'u_pedro', deNombre: 'Pedro Ruiz', estado: 'terminada', creada: t - 6e5, act: t, fin: t, n: 5, ok: 4 }, r2: { de: 'u_juan', deNombre: 'Juan P.', estado: 'terminada', creada: t - 6e5, act: t, fin: t, n: 1, ok: 1 } };
      c.asignadoNombre = 'Juan Pérez Antes';
      localStorage.setItem(K, JSON.stringify(d)); }""")
    async def piezas(ruta, pro):
        await pg.goto(DEMO + ruta); await pg.wait_for_timeout(500); await pg.evaluate("p => localStorage.setItem('tc:hf', JSON.stringify({ pro: p, per: 'todo' }))", pro); await pg.reload(); await pg.wait_for_timeout(1500)
        t = await pg.inner_text('.rsum .rsc.r1'); return [int(x.replace(',', '')) for x in re.findall(r'[\d,]+(?= piezas?)', t)] or t
    for pro, n in (('bou', 3), ('ped', 1)):
        f = await piezas('#finalizadas', pro)
        if f != [n]: falla(q, f'Terminadas de {pro}: {f}, se esperaban {n} piezas')
        if pro == 'bou' and 'Por revisar' not in await pg.inner_text('#tlist'): falla(q, 'la lista procesada no dice Por revisar')
        if pro == 'ped' and 'Ubicado' in await pg.inner_text('#tlist'): falla(q, 'Pedidos usa palabras de devolución')
    f, c = await piezas('#finalizadas', 'gen'), await pg.evaluate("document.querySelector('.rsum .rsc.r1 em')?.textContent || ''")
    if f != [14] or c != 'Calzado 9 · Ropa 5': falla(q, f'el resumen de Calzado y ropa no suma la ropa: {f} {c}')
    if await pg.locator('#cbtn').count(): falla(q, 'un Pedido cerrado antes sale por consolidar en Calzado')
    r2 = await pg.evaluate("document.querySelector('.rsum .rsc.r2')?.textContent || ''")
    if '10 piezas en 2' not in r2: falla(q, 'una persona que cambió de nombre se cuenta dos veces: ' + r2)
    await pg.evaluate("localStorage.setItem('tc:fvis', 'l')"); await pg.reload(); await pg.wait_for_timeout(1500)
    if not await pg.locator('#tlist table').count() or not await pg.locator('#tlist [data-rses]').count(): falla(q, 'la vista de tabla no muestra la ropa que suma arriba')
    await pg.evaluate("localStorage.setItem('tc:fvis', 't')")
    await pg.reload(); await pg.wait_for_timeout(1500)
    alto = await pg.evaluate("Math.max(...[...document.querySelectorAll('#tlist [data-rses]')].map(x => x.parentElement.querySelector('.lt b').getBoundingClientRect().height))")
    if alto > 50: falla(q, f'el nombre de la tarjeta de ropa sale letra por letra ({alto:.0f} px de alto)')
    await pg.goto(DEMO + '#personas'); await pg.reload(); await pg.wait_for_timeout(1300)
    for t in ('perez', 'PÉREZ'):
        await pg.fill('#pq', t); await pg.wait_for_timeout(400)
        if 'Juan' not in await pg.inner_text('main'): falla(q, f'buscar «{t}» no encuentra a Juan Pérez')
    if errs: falla(q, 'error JS: ' + errs[0])
    await ctx.close()
    ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True); pg = await ctx.new_page()
    await entrar(pg, 'juan'); await pg.evaluate(INYECTA)
    await pg.evaluate("() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)); for (const k of ['l_t1', 'l_t2']) d.listas[k].D.r.forEach((r, i) => { d.listas[k].marcas[i] = { m: { U: 0, B: +r[2], N: 0 }, t: Date.now() }; }); localStorage.setItem(K, JSON.stringify(d)); }")
    await pg.goto(DEMO + '#circuito'); await pg.reload(); await pg.wait_for_timeout(2500)
    t = await pg.inner_text('#cfal') + ' | ' + await pg.inner_text('#cres')
    if not t.startswith('Ya recorriste todo | 4 piezas esperan a bodega'): falla(q, 'Circuito con todo solicitado dice: ' + t)
    await ctx.close()

# Doble toque en «Terminar y enviar»: el segundo toque no debe caer en los botones de abajo ni cambiar la última marca
async def dobleToque(b):
    for ms in (60, 150, 260, 420):
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await entrar(pg, 'juan')
        n = await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), l = d.listas.l_martinez, q = l.D.c.findIndex(c => /^(PIEZAS|PZAS?|CANT)/i.test(c)); let U = 0; l.marcas = {};
          l.D.r.forEach((r, i) => { const x = q < 0 ? 1 : +r[q] || 1; U += x; l.marcas[i] = { m: { U: x, B: 0, N: 0 }, t: Date.now(), por: 'u_juan' }; });
          l.asignado = 'u_juan'; l.estado = 'activa'; l.res = { ...l.res, tot: U, U, B: 0, N: 0, pend: 0, idsPend: 0 }; localStorage.setItem(K, JSON.stringify(d)); return l.D.r.length; }""")
        antes = await pg.evaluate("() => JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_martinez.marcas")
        await pg.goto(BASE + f'lista.html?demo=1&id=l_martinez#{n - 1}'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const t = [...document.querySelectorAll('button')].find(x => /Terminar devolución|Finalizar recolección/.test(x.textContent)); t.click(); }"); await pg.wait_for_timeout(700)
        c = await pg.locator('.tcb .si').bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] / 2
        await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(ms); await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(2200)
        l = await pg.evaluate("() => JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_martinez")
        if l['estado'] != 'finalizada' or l['res']['pend']: falla(f'doble toque {ms} ms', f"la lista quedó {l['estado']} con {l['res']['pend']} pendientes")
        if {k: v['m'] for k, v in l['marcas'].items()} != {k: v['m'] for k, v in antes.items()}: falla(f'doble toque {ms} ms', 'el segundo toque cambió una marca')
        if errs: falla(f'doble toque {ms} ms', 'error JS: ' + errs[0])
        await ctx.close()

# Lista encima de la app: lo de la lista no se cruza con lo de abajo (doble toque al terminar, versión nueva mientras se escanea, llamadas y avisos)
async def listaEncima(b):
    raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); app = open(os.path.join(raiz, 'app.js'), encoding='utf-8').read()
    fuente = app.replace("location.protocol === 'https:'", 'true') + '\nwindow.__irA = irA;\n'
    async def conPuerta(ruta): await ruta.fulfill(body=fuente, content_type='text/javascript')
    async def nuevo(u):
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); await ctx.route(re.compile(r'/app\.js'), conPuerta)
        await ctx.add_init_script("""const sw = new EventTarget(); sw.controller = { postMessage: () => sw.dispatchEvent(Object.assign(new Event('message'), { data: { v: 'tc-v9999' } })) }; sw.getRegistration = async () => null; sw.register = async () => Object.assign(new EventTarget(), { update: async () => {} });
          Object.defineProperty(navigator, 'serviceWorker', { value: sw }); window.Capacitor = { isNativePlatform: () => true, Plugins: { BarcodeScanner: { isGoogleBarcodeScannerModuleAvailable: async () => ({ available: true }), scan: async () => { window.__scan = 1; return { barcodes: [{ rawValue: '0' }] }; } } } };""")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await entrar(pg, u); return ctx, pg, errs
    async def abierta(pg):
        await pg.frame_locator('#lemb iframe').locator('#carga').wait_for(state='hidden', timeout=7000); await pg.wait_for_timeout(300); return pg.frame_locator('#lemb iframe')
    # doble toque en Terminar: el segundo no debe caer en la app de abajo cuando la lista ya se cerró
    ctx, pg, errs = await nuevo('juan')
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), l = d.listas.l_martinez, q = l.D.c.findIndex(c => /^(PIEZAS|PZAS?|CANT)/i.test(c)); let U = 0; l.marcas = {};
      l.D.r.forEach((r, i) => { const x = q < 0 ? 1 : +r[q] || 1; U += x; l.marcas[i] = { m: { U: x, B: 0, N: 0 }, t: Date.now(), por: 'u_juan' }; });
      l.asignado = 'u_juan'; l.estado = 'activa'; l.res = { ...l.res, tot: U, U, B: 0, N: 0, pend: 0, idsPend: 0 }; localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.reload(); await pg.wait_for_function("document.querySelector('.lemb.prep iframe')"); await pg.evaluate("window.__cl = []; addEventListener('click', e => { if (e.isTrusted && e.target.closest('a,button')) window.__cl.push(e.target.closest('a,button').outerHTML.slice(0, 80)); }, true)")
    await pg.evaluate("document.querySelector('main a[href*=l_martinez]').click()"); f = await abierta(pg)
    await f.locator('#term').evaluate('x => x.click()'); await pg.wait_for_timeout(700); c = await f.locator('.tcb .si').bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] / 2
    await pg.touchscreen.tap(x, y); await pg.wait_for_function("!document.getElementById('lemb')", timeout=5000); await pg.wait_for_timeout(40); await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(700)
    if await pg.evaluate('window.__cl.length'): falla('lista encima', 'el segundo toque de Terminar cayó en la app de abajo: ' + str(await pg.evaluate('window.__cl')))
    await ctx.close()
    # versión nueva lista mientras se trabaja en una lista: el escáner oculta la app un momento y no debe recargarse; al salir de la lista sí
    ctx, pg, e2 = await nuevo('juan'); errs += e2; await pg.wait_for_function("document.querySelector('.lemb.prep iframe')")
    await pg.evaluate("window.__misma = 1; document.querySelector('main a[href*=\"lista.html\"]').click()"); f = await abierta(pg)
    oculta = "() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }"
    await pg.evaluate("navigator.serviceWorker.dispatchEvent(new Event('controllerchange'))"); await pg.wait_for_timeout(500)
    if await pg.locator('#lemb').count(): await f.locator('.escfab').click(); await pg.evaluate(oculta); await pg.wait_for_timeout(1200)
    if not await pg.evaluate("window.__misma === 1 && window.__scan === 1 && !!document.getElementById('lemb')"): falla('lista encima', 'al escanear con una versión nueva pendiente se recargó la app y se perdió la lista')
    # una llamada que entra se ve encima de la lista
    z = await pg.evaluate("() => { const v = document.createElement('div'); v.className = 'llv on'; document.body.appendChild(v); const r = document.elementFromPoint(195, 400) === v; v.remove(); return r; }")
    if not z: falla('lista encima', 'la lista tapa la llamada que entra')
    if await pg.locator('#lemb').count(): await pg.evaluate("history.back()")
    await pg.wait_for_timeout(500); await pg.evaluate(oculta); await pg.wait_for_timeout(1500)
    if await pg.evaluate("window.__misma === 1"): falla('lista encima', 'ya sin lista, la versión nueva no se aplicó al salir de la app')
    await ctx.close()
    # un aviso abre una lista aunque haya una ventana abierta: la lista queda encima y no tapada
    ctx, pg, e3 = await nuevo('encargado'); errs += e3; await pg.wait_for_function("document.querySelector('.lemb.prep iframe')")
    await pg.evaluate("document.getElementById('dlg').innerHTML = '<p>x</p>'; document.getElementById('dlg').showModal(); window.__irA('lista.html?id=l_martinez&demo=1')"); await abierta(pg)
    if await pg.evaluate("document.getElementById('dlg').open || document.elementFromPoint(195, 400).tagName !== 'IFRAME'"): falla('lista encima', 'la ventana abierta tapa la lista que abrió el aviso')
    if errs: falla('lista encima', 'error JS: ' + errs[0])
    await ctx.close()

# Recolección: Solicitar solo se habilita si otra bodega tiene la talla; sin inventario se distingue y se puede volver a consultar
async def solicitarExistencia(b):
    async def abre(inv, quien='juan', url='lista.html?id=l_t1&demo=1', ancho=390, extra=''):
        ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=ancho < 600, has_touch=ancho < 600); pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        await entrar(pg, quien); await pg.evaluate(INYECTA)
        await pg.evaluate("([inv, extra]) => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)); if (inv) d.inventario.txt = inv; else delete d.inventario; if (extra) Object.assign(d.listas.l_t1.marcas, JSON.parse(extra)); localStorage.setItem(K, JSON.stringify(d)); }", [inv, extra])
        await pg.goto(BASE + url); await pg.wait_for_timeout(1800); return ctx, pg
    bot = lambda i: f'.cd[data-i="{i}"] .bt [data-k=B]'
    # 1226349 talla 22 en Tapanco; 1261749 talla 25 solo en piso de venta y otra talla en Bodega ropa
    INV = '1226349|2:22=3\n1261749|0:25=4|3:26=2'
    ctx, pg = await abre(INV)
    if await pg.is_disabled(bot(0)) or 'Sin' in await pg.inner_text(bot(0)): falla('solicitar existencia', 'con existencia en otra bodega debe estar habilitado')
    if not await pg.is_disabled(bot(1)) or 'Sin existencia' not in await pg.inner_text(bot(1)): falla('solicitar existencia', 'sin existencia en otra bodega debe salir gris y decir por qué: ' + await pg.inner_text(bot(1)))
    if await pg.locator('.bt [data-k=U]:disabled, .bt [data-k=N]:disabled').count(): falla('solicitar existencia', 'Surtir y Negar no deben bloquearse')
    await pg.click(bot(0)); await pg.wait_for_timeout(700)
    if not await pg.is_visible('.sbv [data-b=Tapanco]'): falla('solicitar existencia', 'con existencia no abre la ventana de bodegas')
    else:
        await pg.click('.sbv [data-b=Tapanco]'); await pg.wait_for_timeout(900)
        await pg.evaluate("() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)); d.inventario.txt = '9|2:22=3'; localStorage.setItem(K, JSON.stringify(d)); }"); await pg.reload(); await pg.wait_for_timeout(1800)
        if await pg.is_disabled(bot(0)) or 'Solicitado' not in await pg.inner_text(bot(0)): falla('solicitar existencia', 'lo ya solicitado debe poder quitarse aunque se acabe la existencia')
    if pg.errs: falla('solicitar existencia', 'error JS: ' + pg.errs[0])
    await ctx.close()
    ctx, pg = await abre(INV, url='lista.html?id=l_t1&demo=1#1')
    if not await pg.is_disabled('#dst .big[data-k=B]') or 'Sin existencia' not in await pg.inner_text('#dst .big[data-k=B]'): falla('solicitar existencia', 'en la pieza no se bloquea sin existencia')
    await ctx.close()
    ctx, pg = await abre(None)
    if await pg.is_disabled(bot(1)) or 'Sin inventario' not in await pg.inner_text(bot(1)): falla('solicitar existencia', 'sin inventario debe decir Sin inventario y poder tocarse')
    await pg.click(bot(1)); await pg.wait_for_timeout(700)
    if 'No hay inventario' not in await pg.inner_text('#toast') or await pg.get_attribute(bot(1), 'aria-pressed') == 'true': falla('solicitar existencia', 'sin inventario no debe marcarla ni decir que no hay existencia')
    await pg.evaluate("inv => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)); d.inventario = { fecha: '2026-12-16 08:00', n: 1, por: 'Encargado', txt: inv }; localStorage.setItem(K, JSON.stringify(d)); }", INV); await pg.reload(); await pg.wait_for_timeout(1800)
    if not await pg.is_disabled(bot(1)): falla('solicitar existencia', 'al cargarse el inventario no se actualiza')
    if pg.errs: falla('solicitar existencia', 'error JS: ' + pg.errs[0])
    await ctx.close()
    ctx, pg = await abre(INV, quien='encargado')   # el encargado queda como estaba
    if await pg.is_disabled(bot(1)) or 'Sin' in await pg.inner_text(bot(1)): falla('solicitar existencia', 'el botón del encargado no debía cambiar')
    # al encargado se le avisa que no hay existencia, pero puede solicitar
    await pg.click(bot(1)); await pg.wait_for_timeout(700)
    if 'Ninguna otra bodega' not in ((await pg.inner_text('.sbv')) if await pg.locator('.sbv').count() else ''): falla('solicitar existencia', 'no le avisa al encargado que no hay existencia')
    else:
        await pg.click('.sbv [data-k="0"]'); await pg.wait_for_timeout(500)
        if await pg.get_attribute(bot(1), 'aria-pressed') == 'true': falla('solicitar existencia', 'el encargado canceló y de todos modos se marcó')
        await pg.click(bot(1)); await pg.wait_for_timeout(700); await pg.click('.sbv [data-k="1"]'); await pg.wait_for_timeout(700)
        if await pg.get_attribute(bot(1), 'aria-pressed') != 'true': falla('solicitar existencia', 'el encargado no pudo solicitar de todos modos')
    await pg.click(bot(0)); await pg.wait_for_timeout(700)
    if await pg.locator('.sbv').count() or await pg.get_attribute(bot(0), 'aria-pressed') != 'true': falla('solicitar existencia', 'con existencia, el encargado debe marcar como siempre')
    if pg.errs: falla('solicitar existencia', 'error JS: ' + pg.errs[0])
    await ctx.close()
    # fecha del inventario al elegir la bodega: siempre se dice, y el aviso solo sale si no es de hoy
    for dias, esp in ((0, ''), (1, 'Inventario de ayer'), (3, 'Inventario de hace 3 días')):
        ctx, pg = await abre(INV)
        await pg.evaluate("n => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), h = new Date(); h.setDate(h.getDate() - n); d.inventario.fecha = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')} 08:00`; localStorage.setItem(K, JSON.stringify(d)); }", dias)
        await pg.reload(); await pg.wait_for_timeout(1800); await pg.click(bot(0)); await pg.wait_for_timeout(700); x = await pg.inner_text('.sbv')
        if 'Según el inventario del ' not in x or (esp not in x if esp else 'pudo cambiar' in x): falla('solicitar existencia', f'fecha del inventario de hace {dias} días: ' + ' '.join(x.split()))
        await ctx.close()
    ctx, pg = await abre(INV)
    ed = await pg.evaluate("async () => { const m = await import('./solbod.js'), h = new Date(2026, 11, 23, 15); return ['2026-12-23 08:00', '21/12/2026', '2026-12-31', '', 'xx', '2026-11-30'].map(f => { const e = m.edadInv(f, h); return e.del + '|' + e.dias; }); }")
    if ed != [' del 23 dic|0', ' del 21 dic|2', ' del 31 dic|0', '|0', '|0', ' del 30 nov|23']: falla('solicitar existencia', 'edad del inventario: ' + str(ed))
    await ctx.close()
    ctx, pg = await abre(INV, ancho=1300)
    if await pg.locator('tr[data-i="1"] td.bx [data-k=B]').count() and not await pg.is_disabled('tr[data-i="1"] td.bx [data-k=B]'): falla('solicitar existencia', 'en la tabla no se bloquea')
    await ctx.close()

# % surtido de Boutique y Pedidos: sobre todo lo pedido. Con 100 pedidas, 70 surtidas, 20 negadas y 10 solicitadas es 70% (no 88%), y falta 10%
async def porcentajeSurtido(b):
    for ancho in (390, 1300):
        ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=ancho < 600, has_touch=ancho < 600)
        pg = await ctx.new_page(); await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
        await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), res = { tot: 100, U: 70, B: 10, N: 20, pend: 0 };
          d.listas.l_t1.res = { ...res }; d.listas.l_t2.res = { ...res }; d.listas.l_t2.tipo = 'ped'; localStorage.setItem(K, JSON.stringify(d)); }""")
        await pg.reload(); await pg.wait_for_timeout(1800)
        for cat in ('bou', 'ped'):
            await pg.click(f'[data-gm={cat}]'); await pg.wait_for_timeout(700)
            quien = f'porcentaje {cat} {ancho}px'
            tot = await pg.inner_text('.mtot'); fila = await pg.evaluate("document.querySelector('.monn .monr').innerText")
            for donde, txt in (('totales', tot), ('fila', fila)):
                if '70%' not in txt: falla(quien, f'{donde}: el % surtido debe ser 70% de lo pedido: ' + ' '.join(txt.split()))
                if '88%' in txt or '12%' in txt: falla(quien, f'{donde}: calcula sobre el total sin negadas')
            if '10%' not in tot: falla(quien, 'totales: lo que falta debe ser 10%: ' + ' '.join(tot.split()))
        await ctx.close()

# App de Android: la hora y la señal van oscuras si el encabezado es claro, y claras si es oscuro
async def barraEstado(b):
    for modo, claro in (('claro', True), ('oscuro', False)):
        ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True); pg = await ctx.new_page()
        await entrar(pg, 'juan'); await pg.evaluate("m => localStorage.setItem('tc:modo', m)", modo); await pg.goto(DEMO + '#recoleccion'); await pg.reload(); await pg.wait_for_timeout(1500)
        r = await pg.evaluate("""async () => { let r = null; window.tcNativa = window.tcNativa || {}; window.Capacitor = { Plugins: { Tc: { barras: async x => { r = x; } } } };
          window.tcBarras(); await new Promise(o => setTimeout(o, 400)); return r; }""")
        if not r or r['estClara'] != claro: falla('barra de estado ' + modo, 'la hora no se distingue del fondo: ' + str(r))
        await ctx.close()

# Monitor en el celular: con folios elegidos los botones no quedan bajo el menú, nada se encima con la hora y, en el APK, el folio abre encima y al volver el Monitor sigue en el mismo lugar
async def monitorCelular(b):
    ctx = await b.new_context(viewport={'width': 407, 'height': 904}, is_mobile=True, has_touch=True)
    await ctx.add_init_script("window.Capacitor = { isNativePlatform: () => true, Plugins: {} }")
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': 32, 'bottom': 24}})
    await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)); for (let i = 0; i < 20; i++) d.listas['l_m' + i] = { ...d.listas.l_t2, tienda: 'TIENDA ' + i, folios: [String(9000 + i)] }; localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.reload(); await pg.wait_for_timeout(1800); await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(400)
    if 'n exist.' in (await pg.inner_text('#grupos')).replace('Sin exist.', ''): falla('monitor celular', 'volvió a salir "En exist."')
    await pg.click('.monr .mxrad >> nth=1'); await pg.evaluate("scrollTo(0, 1200)"); await pg.wait_for_timeout(900)
    r = await pg.evaluate("""() => { const caja = s => document.querySelector(s).getBoundingClientRect(), tapa = document.elementFromPoint(60, 16);
      return { barra: caja('.mxfix').bottom, menu: caja('#nav').top, oculto: document.body.classList.contains('topoculto'), franja: tapa === document.body, libres: [...document.querySelectorAll('.mxfix .mxb')].every(x => { const q = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(q.left + q.width / 2, q.bottom - 3)); }) }; }""")
    if r['barra'] > r['menu'] or not r['libres']: falla('monitor celular', 'el menú tapa los botones de los folios elegidos: ' + str(r))
    if not r['oculto'] or not r['franja']: falla('monitor celular', 'el contenido se encima con la hora: ' + str(r))
    lugar = "h => { const a = [...document.querySelectorAll('.monr a.cov')].find(x => x.getAttribute('href') === h); return a ? a.getBoundingClientRect().top : null; }"
    await pg.evaluate("document.querySelector('#mbq').click()"); await pg.fill('#mfq', 'TIENDA'); await pg.wait_for_timeout(300); await pg.evaluate("scrollTo(0, 1200)"); await pg.wait_for_timeout(500)
    await pg.wait_for_function("document.querySelector('.lemb.prep iframe')")
    h = await pg.evaluate("[...document.querySelectorAll('.monr a.cov')].find(x => x.getBoundingClientRect().top > 200).getAttribute('href')"); antes = await pg.evaluate(lugar, h)
    # la lista abre encima (sin salir de la página), usa el puente de Android de la app y al volver el Monitor sigue igual
    await pg.evaluate("window.__misma = 1"); toca = "h => [...document.querySelectorAll('.monr a.cov')].find(x => x.getAttribute('href') === h).click()"
    for vez in ('botón', 'atrás'):
        await pg.evaluate(toca, h)
        try: await pg.frame_locator('#lemb iframe').locator('#carga').wait_for(state='hidden', timeout=6000)
        except Exception: falla('monitor celular', f'el folio no abrió ({vez})'); break
        if not await pg.evaluate("document.querySelector('#lemb iframe').contentWindow.Capacitor === window.Capacitor"): falla('monitor celular', 'la lista no usa el puente nativo de la app: el escáner y la cámara no contestarían')
        if vez == 'botón': await pg.frame_locator('#lemb iframe').locator('#aback').click()
        else: await pg.evaluate("history.back()")
        await pg.wait_for_timeout(200); luego = await pg.evaluate(lugar, h)
        if not await pg.evaluate("window.__misma === 1 && !document.getElementById('lemb')"): falla('monitor celular', f'al volver se cargó todo otra vez ({vez})')
        if luego is None or abs(luego - antes) > 3 or await pg.input_value('#mfq') != 'TIENDA': falla('monitor celular', f'al volver del folio se perdió el lugar o la búsqueda ({vez}): {antes} → {luego}')
        await pg.wait_for_timeout(1500)
    # un aviso que lleva a otra pantalla quita la lista de encima
    await pg.evaluate(toca, h); await pg.frame_locator('#lemb iframe').locator('#carga').wait_for(state='hidden', timeout=6000)
    alto = await pg.frame_locator('#lemb iframe').locator('#aback').bounding_box()
    if alto['y'] > 60: falla('monitor celular', f'el margen de la hora salió doble en la lista: {alto}')
    await pg.evaluate("location.hash = '#chat'"); await pg.wait_for_timeout(500)
    if await pg.locator('#lemb').count(): falla('monitor celular', 'la lista tapa la pantalla a la que llevó un aviso')
    if errs: falla('monitor celular', 'error JS: ' + errs[0])
    await ctx.close()

# Monitor: primero quien no avanza, tiempo y ritmo por folio, Ropa con filtros y Exportar, y en el celular tres renglones antes de la gente
async def monitorOrden(b):
    DATOS = r"""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), t = Date.now(), mi = 6e4, base = d.listas.l_t1, P = { u_juan: 'Juan Pérez', u_ana: 'Ana López' };
      const mk = (tienda, fo, u, res, ult, t0, act) => ({ ...base, tienda, folios: [fo], asignado: u, asignadoNombre: P[u], res: { tot: 60, ids: 30, idsPend: 0, ...res }, creada: t - 200 * mi, creadaMin: undefined, ult: ult == null ? null : t - ult * mi, ultMin: undefined, t0: t0 == null ? null : t - t0 * mi, act: act * mi });
      for (const k of Object.keys(d.listas)) if (d.listas[k].tipo === 'rec') delete d.listas[k];
      d.listas.l_a = mk('CELAYA', '7001', 'u_juan', { U: 20, N: 10, B: 0, pend: 30 }, 2, 60, 30);
      d.listas.l_b = mk('MERIDA', '7002', 'u_ana', { U: 10, N: 0, B: 5, pend: 45 }, 40, 100, 0);
      d.listas.l_c = mk('TOLUCA', '7003', 'u_ana', { U: 10, N: 0, B: 0, pend: 50 }, 90, 120, 20);
      d.ropa = { r1: { de: 'u_juan', deNombre: 'Juan Pérez', creada: t - 60 * mi, act: t - mi, estado: 'activa', tanda: 1, n: 64, ok: 38, tact: 30 * mi, esc: {} }, r2: { de: 'u_ana', deNombre: 'Ana López', creada: t - 130 * mi, act: t - 47 * mi, estado: 'activa', tanda: 1, n: 41, ok: 12, tact: 33 * mi, esc: {} } };
      localStorage.setItem(K, JSON.stringify(d)); }"""
    async def pon(ancho):
        ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=ancho < 600, has_touch=ancho < 600, accept_downloads=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await entrar(pg, 'encargado'); await pg.evaluate(INYECTA); await pg.evaluate(DATOS); await pg.reload(); await pg.wait_for_timeout(1500); await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(500)
        return ctx, pg, errs
    ctx, pg, errs = await pon(1300)
    F = await pg.evaluate("[...document.querySelectorAll('.monn .monr')].map(r => [...r.querySelectorAll('.d')].map(x => x.innerText.replace(/\\s+/g, ' ').trim()))")
    if [f[0][:4] for f in F] != ['7003', '7002', '7001']: falla('monitor orden', 'primero debe salir quien lleva más rato sin avanzar: ' + str([f[0] for f in F]))
    else:
        if 'Sin avance 1 h 30 min' not in F[0][1] or 'Procesando' not in F[2][1] or F[1][2] != '5 en bodega': falla('monitor orden', 'el estatus de cada folio está mal: ' + str([f[1] for f in F]))
        barra = await pg.evaluate("[...document.querySelectorAll('.monn .monr')].pop().querySelector('.d .tb').innerHTML")
        if 'width:33%' not in barra or 'width:17%' not in barra: falla('monitor orden', 'la barra de avance no lleva 20 surtidas y 10 negadas de 60: ' + barra)
        # 30 piezas procesadas y 20 surtidas en 30 min activos; sin tiempo activo cuenta el general, de la primera a la última marca (10 pz en 60 min)
        if F[2][7] != '30 min de 58 min' or F[2][8] != '60 proc. 40 surtidas': falla('monitor ritmo', 'tiempo o piezas por hora mal: ' + str(F[2][7:]))
        if not F[1][8].startswith('10 proc.'): falla('monitor ritmo', 'sin tiempo activo debe usar el general: ' + str(F[1][7:]))
    if await pg.evaluate("(() => { const m = document.querySelector('.monw'); return m.scrollWidth > m.clientWidth + 1; })()"): falla('monitor orden', 'la tabla se sale de la pantalla en la computadora')
    if await pg.is_visible('#mhoy') or await pg.is_visible('#mav') or await pg.is_visible('.mb3'): falla('monitor orden', 'los botones del celular salen en la computadora')
    # Ropa: mismos filtros y Exportar, solo con lo que se ve
    await pg.click('[data-gsb=ropa]'); await pg.wait_for_timeout(500)
    if await pg.locator('.mxp [data-mxx=exp]').count() != 1 or await pg.locator('.mxp [data-mxx=imp]').count() != 1: falla('monitor ropa', 'faltan Exportar o Imprimir')
    else:
        if 'Ana' not in await pg.inner_text('.mon .monr >> nth=0'): falla('monitor ropa', 'primero debe salir quien no avanza')
        enc = ' '.join((await pg.inner_text('.mropa .monh')).split()); nums = await pg.evaluate("['mk', 'mh', 'mfa'].map(k => document.querySelector('.mropa .monr .' + k + ' b').textContent)")
        if enc != 'Colaborador Avance Escaneadas Procesadas Faltan General Activo Ritmo' or nums != ['41', '12', '29']: falla('monitor ropa', f'las columnas dicen {enc} y Ana lleva {nums}')
        await pg.evaluate("(() => { const s = [...document.querySelectorAll('.mxp select')].find(x => [...x.options].some(o => o.value === 'u_juan')); s.value = 'u_juan'; s.dispatchEvent(new Event('change', { bubbles: true })); })()"); await pg.wait_for_timeout(500)
        async with pg.expect_download() as d: await pg.click('.mxp [data-mxx=exp]')
        txt = open(await (await d.value).path(), encoding='utf-8-sig').read()
        if 'Juan Pérez' not in txt or 'Ana' in txt or '"Escaneadas","Procesadas","Faltan"' not in txt or '"64","38","26","59%"' not in txt: falla('monitor ropa', 'Exportar no respeta el filtro o las cuentas: ' + txt)
    if errs: falla('monitor orden', 'error JS: ' + errs[0])
    await ctx.close()
    ctx, pg, errs = await pon(390)
    top = await pg.evaluate("document.querySelector('.monr').getBoundingClientRect().top - document.querySelector('.thead h1').getBoundingClientRect().top")
    if top > 250: falla('monitor celular', f'la primera persona sale muy abajo ({round(top)} px)')
    if await pg.is_visible('#mfq') or await pg.is_visible('#mfp') or await pg.is_visible('.fyr'): falla('monitor celular', 'buscar o filtros salen abiertos solos')
    if '5 pz por resolver' not in await pg.inner_text('#mav'): falla('monitor celular', 'el renglón de pendientes no dice lo que falta: ' + await pg.inner_text('#mav'))
    if await pg.inner_text('#mbe') != 'Activas 3': falla('monitor celular', 'el botón de estatus dice ' + await pg.inner_text('#mbe'))
    await pg.click('#mbe'); await pg.wait_for_timeout(300); await pg.get_by_role('option', name='Cerradas').click(); await pg.wait_for_timeout(500)
    if not (await pg.inner_text('#mbe')).startswith('Cerradas'): falla('monitor celular', 'no cambia a Cerradas')
    await pg.click('#mbe'); await pg.wait_for_timeout(300); await pg.get_by_role('option', name='Activas').click(); await pg.wait_for_timeout(500)
    await pg.click('#mbq'); await pg.fill('#mfq', 'MERIDA'); await pg.wait_for_timeout(500)
    if await pg.locator('.monr:visible').count() != 1: falla('monitor celular', 'Buscar no filtra')
    await pg.click('#mbq'); await pg.wait_for_timeout(400)
    if await pg.locator('.monr:visible').count() != 3 or await pg.is_visible('#mfq'): falla('monitor celular', 'cerrar Buscar debe quitar la búsqueda')
    await pg.click('#mbf'); await pg.wait_for_timeout(400)
    if not await pg.is_visible('#mfp') or not await pg.is_visible('.fyr'): falla('monitor celular', 'Filtros no abre fechas, folio y recolectores juntos')
    await pg.click('#mbf'); await pg.click('#mhoy'); await pg.wait_for_timeout(300)
    if not await pg.is_visible('#eqh .prr') or not await pg.is_visible('#eqm'): falla('monitor celular', 'las piezas de hoy no abren el equipo y las metas')
    await pg.click('#eqx'); await pg.click('#mav'); await pg.wait_for_timeout(600)
    if not await pg.evaluate("document.getElementById('dlg').open"): falla('monitor celular', 'el renglón de pendientes no abre nada')
    if errs: falla('monitor celular', 'error JS: ' + errs[0])
    await ctx.close()

# Folios activos donde ya no queda nada por surtir: dicen cómo terminaron, cuántas no hubo. El tiempo se detiene en la última marca, también si faltan piezas
async def monitorTerminados(b):
    ctx = await b.new_context(viewport={'width': 1300, 'height': 860}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), t = Date.now(), mi = 6e4, base = d.listas.l_t1;
      const mk = (fo, U, N, pend, h, f, act) => ({ ...base, folios: [fo], res: { tot: U + N + pend, U, B: 0, N, pend, ids: 1, idsPend: 0 }, creada: t - 400 * mi, creadaMin: undefined, ultMin: undefined, t0: t - h * mi, t1: t - (h - f) * mi, ult: t - (h - f) * mi, act: act * mi });
      for (const k of Object.keys(d.listas)) if (d.listas[k].tipo === 'rec') delete d.listas[k];
      Object.assign(d.listas, { l_a: mk('7001', 1, 0, 0, 328, 0, 0), l_b: mk('7002', 0, 1, 0, 302, 0, 0), l_c: mk('7003', 5, 5, 0, 325, 38, 14), l_d: mk('7004', 4, 1, 5, 60, 58, 20) }); localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.reload(); await pg.wait_for_timeout(1500); await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(500)
    ver = lambda: pg.evaluate("Object.fromEntries([...document.querySelectorAll('.monn .monr')].map(r => [...r.querySelectorAll('.d')].map(x => x.innerText.replace(/\\s+/g, ' ').trim())).map(f => [f[0].slice(0, 4), [f[1], f[4], f[5], f[6], f[7]]]))")
    F = await ver()
    for fo, est, resto in (('7001', 'Surtido completo', ['1 100%', '0 0%', '0 0%', '< 1 min en total']), ('7002', 'Nada surtido', ['0 0%', '1 100%', '0 0%', '< 1 min en total']), ('7003', 'Surtido en parte', ['5 50%', '5 50%', '0 0%', '14 min de 38 min']), ('7004', 'Procesando', ['4 40%', '1 10%', '5 50%', '20 min de 58 min'])):
        if est not in F[fo][0] or F[fo][1:] != resto: falla('monitor terminados', f'{fo}: {F[fo]}')
    for v, esp in (('todo', ['7001']), ('parte', ['7003', '7004']), ('nada', ['7002'])):
        await pg.evaluate("v => { const s = [...document.querySelectorAll('[data-mxs=su]')].find(x => x.offsetParent); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }", v); await pg.wait_for_timeout(400)
        if sorted(await ver()) != esp: falla('monitor terminados', f'el filtro {v} deja {sorted(await ver())}')
    if errs: falla('monitor terminados', 'error JS: ' + errs[0])
    await ctx.close()

# El tiempo total no cuenta lo que se espera a bodega: ni mientras falta la pieza ni cuando llega y se marca (en la lista y en Recolección)
async def esperaNoCuenta(b):
    for donde in ('lista', 'recoleccion'):
        q = 'espera de bodega ' + donde; ctx, pg, errs = await abre(b, 'juan'); await pg.evaluate(INYECTA)
        # trabajó de hace 70 a hace 60 min; desde entonces solo espera 2 piezas de Tapanco
        await cambia(pg, """const t = Date.now(), mi = 6e4, l = d.listas.l_t1; delete d.listas.l_t2;
          l.marcas = { 0: { m: { U: 0, B: 2, N: 0 }, t: t - 60 * mi, sol: { b: 'Tapanco', q: 2, t: t - 60 * mi, pn: 'Juan Pérez' } }, 1: { m: { U: 1 }, t: t - 70 * mi } };
          Object.assign(l, { t0: t - 70 * mi, t1: t - 60 * mi, act: 8 * mi, ult: t - 60 * mi, ultMin: undefined, res: { ...l.res, U: 1, B: 2, N: 0, pend: 0, idsPend: 0 } })""")
        lee = lambda: cambia(pg, "const l = d.listas.l_t1; return [l.res.U, l.res.B, Math.round((l.t1 - l.t0) / 6e4), Math.round((l.res.esp || 0) / 6e4), Math.round(l.act / 6e4)]")
        if donde == 'lista':
            await pg.goto(LISTA('l_t1')); await pg.wait_for_function('!!(window.__lista && window.__lista.mark)', timeout=9000)
            await pg.evaluate("window.__lista.mark(0, 'B', 'all')"); await pg.wait_for_timeout(500); await pg.evaluate("window.__lista.mark(0, 'U', 'all')"); await pg.wait_for_timeout(500)
        else:
            await pg.goto(DEMO + '#recoleccion'); await pg.reload(); await pg.wait_for_timeout(1800); await pg.click('[data-mt=bou]'); await pg.wait_for_timeout(500)
            await pg.click('[data-esp]'); await pg.wait_for_timeout(700); await pg.click('[data-ec=b2u] >> nth=0'); await pg.wait_for_timeout(700)
        r = await lee()
        if r != [3, 0, 70, 60, 8]: falla(q, f'surtidas, en bodega, minutos de reloj, de espera y trabajados: {r}')
        if donde == 'lista':
            await pg.evaluate("document.getElementById('term').click()"); await pg.wait_for_timeout(900); await pg.get_by_text('Terminar y enviar').click(); await pg.wait_for_timeout(1500)
            if await cambia(pg, "return d.listas.l_t1.estado + Math.round((d.listas.l_t1.res.esp || 0) / 6e4)") != 'finalizada60': falla(q, 'al finalizar se perdió la espera')
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()
        # así lo ve el encargado: 10 min en total, no 1 h 10
        ctx, pg, errs = await abre(b, 'encargado', 1300); await pg.evaluate(INYECTA)
        await cambia(pg, """const t = Date.now(), mi = 6e4, l = d.listas.l_t1; delete d.listas.l_t2; Object.assign(l, { t0: t - 70 * mi, t1: t, act: 8 * mi, ult: t, ultMin: undefined, res: { ...l.res, U: 3, B: 0, N: 0, pend: 0, esp: 60 * mi } })""")
        await pg.reload(); await pg.wait_for_timeout(1500); await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(500)
        t = ' '.join((await pg.locator('.monn .monr .d >> nth=7').inner_text()).split())
        if t != '8 min de 10 min': falla(q, 'el Monitor dice ' + t)
        await ctx.close()

# Recolección: dos cifras (por buscar y esperan a bodega) y la ventana con cada pieza, de la más vieja a la más nueva, con respuesta y Deshacer
async def esperanBodega(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); q = 'esperan a bodega'
    await entrar(pg, 'juan'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), t = Date.now(), so = (b, q, m, x) => ({ b, q, t: t - m * 6e4, pn: 'Juan Pérez', ...x });
      d.listas.l_t1.marcas = { 0: { m: { U: 0, B: 2, N: 0 }, sol: so('Tapanco', 2, 15) } }; d.listas.l_t1.res = { ...d.listas.l_t1.res, B: 2, pend: 1 };
      d.listas.l_t2.marcas = { 0: { m: { U: 0, B: 1, N: 0 }, sol: so('Recepción', 1, 99, { est: 'sol' }) } }; d.listas.l_t2.res = { ...d.listas.l_t2.res, B: 1, pend: 0 };
      d.listas.l_p = JSON.parse(JSON.stringify(d.listas.l_t2)); Object.assign(d.listas.l_p, { tipo: 'ped', tienda: '', marcas: { 0: { m: { U: 0, B: 1, N: 0 }, sol: so('Bodega 3', 1, 5) } } }); localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.goto(DEMO + '#recoleccion'); await pg.reload(); await pg.wait_for_timeout(1800); await pg.click('[data-mt=bou]'); await pg.wait_for_timeout(500)
    txt = lambda s: pg.evaluate("s => document.querySelector(s).innerText.replace(/\\s+/g, ' ').trim()", s)
    datos = lambda: pg.evaluate("() => { const L = JSON.parse(localStorage.getItem('tcdemo:v2')).listas; return ['l_t1', 'l_t2', 'l_p'].map(k => { const m = L[k].marcas[0]; return [m.m.U || 0, m.m.B || 0, m.m.N || 0, L[k].res.B || 0, m.sol ? m.sol.b : '']; }); }")
    c = await txt('#espb')
    if c != 'Por buscar 1 en 1 pasillo Esperan a bodega 3 Más vieja: 1 h 39 min': falla(q, 'las dos cifras dicen: ' + c)
    await pg.click('[data-esp]'); await pg.wait_for_timeout(300)
    F = await pg.evaluate("[...document.querySelectorAll('.espc')].map(x => x.innerText.replace(/\\s+/g, ' '))")
    if len(F) != 2 or 'CELAYA' not in F[0] or 'Tu jefe ya la pidió' not in F[0] or 'MERIDA' not in F[1] or 'Sin respuesta todavía' not in F[1]: falla(q, 'la ventana debe traer las dos de Boutique, primero la más vieja: ' + str(F)); await ctx.close(); return
    h0 = await pg.evaluate(HECHAS_JUAN)
    await pg.click('.espc >> nth=0 >> [data-ec=b2u]'); await pg.wait_for_timeout(300); await pg.click('.espc >> nth=1 >> [data-ec=b2n]'); await pg.wait_for_timeout(500); d = await datos()
    if d[1] != [1, 0, 0, 0, ''] or d[0] != [0, 0, 2, 0, '']: falla(q, 'Ya llegó o No la tienen no se guardó: ' + str(d))
    if await pg.evaluate(HECHAS_JUAN) - h0 != 3: falla(q, 'las tres piezas resueltas deben contar en su productividad')
    if await pg.locator('.espc').count() != 2 or await txt('#esps') != 'Ya no espera nada.': falla(q, 'lo contestado debe quedarse en su lugar con Deshacer')
    await pg.click('.espc >> nth=1 >> [data-ec=des]'); await pg.wait_for_timeout(500); d = await datos()
    if d[0] != [0, 2, 0, 2, 'Tapanco'] or await pg.evaluate(HECHAS_JUAN) - h0 != 1: falla(q, 'Deshacer no la regresó a esperar a bodega: ' + str(d))
    await pg.click('#espx'); await pg.wait_for_timeout(300)
    if 'Esperan a bodega 2 Más vieja: 15 min' not in await txt('#espb'): falla(q, 'al cerrar no se actualizan las cifras: ' + await txt('#espb'))
    await pg.click('[data-mt=ped]'); await pg.wait_for_timeout(300)
    if 'Esperan a bodega 1' not in await txt('#espb'): falla(q, 'Pedidos lleva su propia cuenta: ' + await txt('#espb'))
    await pg.click('[data-esp]'); await pg.wait_for_timeout(300); await pg.click('[data-ec=b2u]'); await pg.wait_for_timeout(500)
    if (await datos())[2][:2] != [1, 0] or await pg.evaluate(HECHAS_JUAN) - h0 != 1: falla(q, 'en Pedidos no se guarda o se suma a Boutique')
    await pg.click('#espx'); await pg.wait_for_timeout(200); await pg.click('[data-mt=bou]'); await pg.click('#espb a'); await pg.wait_for_timeout(600)
    if not await pg.is_visible('.circ'): falla(q, 'Por buscar no lleva al Circuito')
    if errs: falla(q, 'error JS: ' + errs[0])
    await ctx.close()

# Buscar: personas, folios, tiendas y listas mientras se escribe (sin importar acentos), el ID al tocar Buscar, y las viejas solo si se piden
async def buscador(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); q = 'buscador'
    await entrar(pg, 'encargado'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), t = Date.now(), c = (o, x) => ({ ...JSON.parse(JSON.stringify(o)), ...x });
      d.listas.l_t1.idx = ['1226349', '1261749']; d.listas.l_fin = c(d.listas.l_t2, { tienda: 'TOLUCA', folios: ['7788'], estado: 'finalizada', terminada: t - 864e5, asignado: 'u_ana', asignadoNombre: 'Ana López' });
      localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.goto(DEMO + '#buscar'); await pg.reload(); await pg.wait_for_timeout(1500)
    if await pg.evaluate("document.activeElement.id === 'bi'"): falla(q, 'el teclado se abre solo en el celular')
    async def busca(t): await pg.fill('#bi', t); await pg.wait_for_timeout(250); return ' '.join((await pg.inner_text('#br')).split())
    t = await busca('lopez')
    if not t.startswith('Personas AL Ana López') or 'TOLUCA · 7788 Ana López, terminó hace 1 día' not in t: falla(q, 'sin acento no encuentra a Ana López y sus listas: ' + t)
    t = await busca('4420')
    if 'MERIDA · 4420, 4417' not in t or 'Personas' in t or 'Buscar el ID 4420' not in t: falla(q, 'no encuentra el folio: ' + t)
    t = await busca('zzz')
    if 'Ninguno coincide' not in t or 'escribe su ID completo' not in t: falla(q, 'sin resultados no lo dice: ' + t)
    await pg.fill('#bi', '1226349'); await pg.click('#bf [type=submit]'); await pg.wait_for_timeout(700); t = ' '.join((await pg.inner_text('#br')).split())
    if not t.startswith('IDs 3 listas tienen el ID 1226349') or not await pg.locator('.bid a[href*="l_t1"]').count(): falla(q, 'la búsqueda por ID dejó de servir: ' + t)
    await busca('merida')
    if await pg.locator('.bid').count(): falla(q, 'al escribir otra cosa se quedan los resultados del ID anterior')
    await pg.click('[data-bvie]'); await pg.wait_for_timeout(500)
    if await pg.locator('[data-bvie]').count() or await pg.locator('.bfi[href*="l_t1"]').count() != 1: falla(q, 'las listas anteriores no se agregan o salen repetidas')
    await busca('ana'); await pg.click('.bfi[href^="#persona="]'); await pg.wait_for_timeout(500); await pg.go_back(); await pg.wait_for_timeout(500)
    if await pg.input_value('#bi') != 'ana' or not await pg.locator('.bfi').count(): falla(q, 'al regresar se pierde lo que se buscó')
    if errs: falla(q, 'error JS: ' + errs[0])
    await ctx.close()

# Circuito: al abrir solo sale lo pendiente; lo ya listo y las tiendas van en su pestaña, y la tarjeta recién marcada no brinca
async def circuitoPendientes(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'juan'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const k = 'tcdemo:v2', D = JSON.parse(localStorage.getItem(k)), l = D.listas.l_t1, n = 24; l.D.r = []; l.D.l = [];
      for (let i = 0; i < n; i++) { l.D.r.push([String(1300000 + i), '24', '1', 'MERIDA', '4417', 'MARCA', '2303', 'CAMEL']); l.D.l.push([[i < 8 ? '01' : '20', 'A', String(i), 'A', 'NAVE B']]); }
      for (const c of ['f', 's', 'u', 'cv']) l.D[c] = l.D.r.map(() => c === 'f' ? 1 : c === 'cv' ? null : ''); l.marcas = {}; for (let i = 0; i < 8; i++) l.marcas[i] = { m: { U: 1 }, t: Date.now() }; l.marcas[9] = { m: { B: 1 }, t: Date.now() };
      delete D.listas.l_t2; localStorage.setItem(k, JSON.stringify(D)); }""")
    await pg.goto(DEMO + '#circuito'); await pg.reload(); await pg.wait_for_timeout(2500)
    if await pg.inner_text('#cfal') != 'Faltan 15 piezas': falla('circuito', 'el total que falta está mal: ' + await pg.inner_text('#cfal'))
    sec = await pg.evaluate("[...document.querySelectorAll('.cp')].map(x => x.dataset.s + x.querySelectorAll('.cc').length)")
    if sec != ['pas15', 'bod1']: falla('circuito', 'Pendientes debe traer 15 por surtir y 1 que espera a bodega: ' + str(sec))
    # surtir una arriba, bajar y surtir otra: la primera se retira y la segunda no se mueve de su lugar
    await pg.locator('[data-a=u\\+]').first.click(); await pg.wait_for_timeout(400)
    if await pg.locator('.cp[data-s=pas] .cc').count() != 15: falla('circuito', 'la tarjeta recién surtida desapareció bajo el dedo')
    await pg.evaluate("scrollTo(0, 1100)"); await pg.wait_for_timeout(500)
    m = await pg.evaluate("""async () => { const c = [...document.querySelectorAll('.cc')].find(x => x.getBoundingClientRect().top > 200), k = c.dataset.k, a = c.getBoundingClientRect().top;
      c.querySelector('[data-a="u+"]').click(); await new Promise(r => setTimeout(r, 600));
      return [a, [...document.querySelectorAll('.cc')].find(x => x.dataset.k === k).getBoundingClientRect().top, document.querySelectorAll('.cp[data-s=pas] .cc').length, document.body.classList.contains('topoculto')]; }""")
    if abs(m[0] - m[1]) > 2 or m[2] != 14 or not m[3]: falla('circuito', 'la lista brincó al surtir: ' + str(m))
    await pg.evaluate("scrollTo(0, 0)"); await pg.click('[data-m=lis]'); await pg.wait_for_timeout(300)
    if await pg.locator('.cc').count() != 10: falla('circuito', 'Listo no trae las 10 piezas terminadas')
    await pg.click('[data-m=tda]'); await pg.wait_for_timeout(300)
    if 'faltan 13' not in await pg.inner_text('.ctp'): falla('circuito', 'Tiendas no dice lo que falta')
    if errs: falla('circuito', 'error JS: ' + errs[0])
    await ctx.close()

# Historial: desactivar a alguien no cambia los días pasados (piezas, metas y porcentajes); sale con la etiqueta Inactivo y ya no se le puede asignar trabajo
async def historialInactivos(b):
    # metas por fecha: el modo de prueba solo guarda la vigente, así que aquí se le agregan las de días anteriores (como config/metas_AAAAMMDD)
    fuente = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api-demo.js'), encoding='utf-8').read()
    vieja = 'return { metas: DB.metas || {} };'
    if fuente.count(vieja) != 1: falla('historial inactivos', 'cambió metasHistorial en api-demo.js: hay que ajustar esta prueba'); return
    async def conMetas(ruta): await ruta.fulfill(body=fuente.replace(vieja, 'return { metas: DB.metas || {}, ...(DB.metasDia || {}) };'), content_type='text/javascript')
    for ancho in (390, 1300):
        ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=ancho < 600, has_touch=ancho < 600)
        await ctx.route(re.compile(r'/api-demo\.js'), conMetas)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); quien = f'historial inactivos {ancho}px'
        await entrar(pg, 'encargado')
        # Hace 4 días regía la meta general 100 y Juan tenía 150; hace 3 cambió a 90 y Juan 60; ayer y hoy hay otras que no deben afectar lo pasado
        juan, ana = await pg.evaluate("""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), id = n => Object.keys(d.usuarios).find(k => d.usuarios[k].usuario === n), j = id('juan'), a = id('ana');
          const hace = n => { const t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - n); return t; }, dia = n => { const t = hace(n); return t.getFullYear() + String(t.getMonth() + 1).padStart(2, '0') + String(t.getDate()).padStart(2, '0'); };
          d.prod = {}; for (const [n, pj, pa] of [[4, 120, 80], [2, 90, 45]]) { d.prod[j + '_' + dia(n)] = { uid: j, n: 'Juan', d: dia(n), pz: pj }; d.prod[a + '_' + dia(n)] = { uid: a, n: 'Ana', d: dia(n), pz: pa }; }
          d.metasDia = { ['metas_' + dia(5)]: { general: 100, por: { [j]: 150 } }, ['metas_' + dia(3)]: { general: 90, por: { [j]: 60 } }, ['metas_' + dia(1)]: { general: 500, por: { [j]: 700 } } }; d.metas = { general: 800, por: { [j]: 900 } };
          const L = Object.values(d.listas).filter(l => l.asignado === j && !l.tipo), t = +hace(2); Object.assign(L[0], { estado: 'finalizada', terminada: t, t0: t - 36e5, t1: t, act: 36e5, porConsolidar: true, res: { tot: 90, U: 80, B: 10, N: 0, pend: 0 } });
          localStorage.setItem(K, JSON.stringify(d)); localStorage.setItem('tc:hf', JSON.stringify({ pro: 'cal', per: 'semana' })); return [j, a]; }""")
        async def ver(ruta):
            await pg.goto(DEMO + ruta); await pg.reload(); await pg.wait_for_timeout(1500)
        # cada día: [piezas y meta del día, cuántos cumplieron, [persona, piezas, % y meta]…]
        async def dias():
            await ver('#productividad')
            return await pg.evaluate("""() => { const x = e => e.textContent.replace(/\\s+/g, ' ').trim(); return [...document.querySelectorAll('.prom')].map(d => [x(d.querySelector('.prmv')), x(d.querySelector('.prmt small')),
              ...[...d.querySelectorAll('.prr')].map(r => [r.querySelector('.prn b').firstChild.textContent.trim(), x(r.querySelector('.prv b')), x(r.querySelector('.prv small'))])]); }""")
        # abre el selector de verdad (Historial > Terminadas > Consolidar bodegas > Elegir persona) y lee sus opciones
        async def opciones():
            await ver('#finalizadas'); await pg.click('#cbtn'); await pg.wait_for_timeout(300); await pg.click('#cons [data-pick]'); await pg.wait_for_timeout(500)
            return await pg.evaluate("[...document.querySelectorAll('.sp-w .sp-i .sp-t > span')].map(x => x.textContent.trim())")
        nj, na = await pg.evaluate("u => { const d = JSON.parse(localStorage.getItem('tcdemo:v2')); return u.map(k => d.usuarios[k].nombre); }", [juan, ana])
        espera = [['135de 150', '1 de 2 cumplieron su meta', ['Juan', '90', '150% de 60'], ['Ana', '45', '50% de 90']],
                  ['200de 250', '0 de 2 cumplieron su meta', ['Juan', '120', '80% de 150'], ['Ana', '80', '80% de 100']]]
        antes = await dias()
        for a, e in zip(antes, espera):
            if a != e: falla(quien, f'metas de días pasados mal calculadas: {a}, se esperaba {e}')
        if len(antes) != 2: falla(quien, f'deben salir 2 días: {antes}')
        if await pg.locator('.tg.ina').count(): falla(quien, 'etiqueta Inactivo en alguien activo')
        ops = await opciones()
        if nj not in ops or na not in ops: falla(quien, f'el selector para asignar debe ofrecer a los activos: {ops}')
        await pg.evaluate("u => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)); d.usuarios[u].activo = false; localStorage.setItem(K, JSON.stringify(d)); }", juan)
        desp = await dias()
        if desp != antes: falla(quien, f'al desactivar cambiaron piezas, metas o porcentajes de días pasados: {antes} -> {desp}')
        if await pg.locator('.prr .tg.ina').count() != 2: falla(quien, 'Por día no marca a la persona inactiva en sus dos días')
        if await pg.locator(f'select[data-hf=col] option[value="{juan}"]').count() != 1: falla(quien, 'el filtro Colaborador no ofrece a la persona inactiva')
        else:
            await pg.evaluate("u => { const s = document.querySelector('select[data-hf=col]'); s.value = u; s.dispatchEvent(new Event('change', { bubbles: true })); }", juan); await pg.wait_for_timeout(900)
            r = await pg.evaluate("[...document.querySelectorAll('.prom .prmv')].map(x => x.textContent.replace(/\\s+/g, ' ').trim())")
            if r != ['90de 60', '120de 150']: falla(quien, f'el filtro por la persona inactiva no muestra sus piezas y metas: {r}')
            await pg.evaluate("localStorage.setItem('tc:hf', JSON.stringify({ pro: 'cal', per: 'semana' }))")
        await ver('#reportes')
        if await pg.locator('.rcol .tg.ina').count() != 1: falla(quien, 'Por colaborador no marca a la persona inactiva')
        enc = await pg.evaluate(ENCIMADOS)
        if enc: falla(quien, 'texto encimado: ' + ', '.join(enc))
        ops = await opciones()
        if nj in ops: falla(quien, f'el selector para asignar ofrece a la persona inactiva: {ops}')
        if na not in ops: falla(quien, f'el selector para asignar perdió a quien sigue activa: {ops}')
        if errs: falla(quien, 'error JS: ' + errs[0])
        await ctx.close()

# Circuito: el mismo pasillo no debe salir partido en dos (una pieza sin nave va con la nave de ese pasillo)
async def pasillosJuntos(b):
    ctx = await b.new_context(viewport={'width': 390, 'height': 860}, is_mobile=True, has_touch=True)
    pg = await ctx.new_page(); await entrar(pg, 'juan'); await pg.evaluate(INYECTA)
    await pg.evaluate("""() => { const k = 'tcdemo:v2', D = JSON.parse(localStorage.getItem(k)); const a = D.listas.l_t1; a.D.l = [[['10','A','1','A','NAVE B']], [['07','A','2','A','NAVE A']]];
      const c = D.listas.l_t2; c.D.l = null; c.D.c = ['ID','TALLA','PIEZAS','TIENDA','PEDIDO','MARCA','MODELO','COLOR','PASILLO','CARA','TRAMO','NIVEL']; c.D.r = c.D.r.map(r => [...r, '10', 'B', '3', 'C']); localStorage.setItem(k, JSON.stringify(D)); }""")
    await pg.goto(DEMO + '#circuito'); await pg.reload(); await pg.wait_for_timeout(2500)
    sec = await pg.evaluate("[...document.querySelectorAll('.cph b')].map(x => x.textContent)")
    if sec != ['Nave A · Pasillo 07', 'Nave B · Pasillo 10']: falla('circuito', 'el pasillo 10 salió partido o mal agrupado: ' + str(sec))
    await ctx.close()

# Guardado de marcas con la conexión real. El modo de prueba usa api-demo.js, así que un error de api-firebase.js no se veía aquí.
# Se carga el api-firebase.js verdadero con un Firestore en memoria que respeta las reglas de set(): merge mezcla los mapas
# por dentro, mergeFields reemplaza completos los campos nombrados (y arrayUnion empieza de cero, así se perdería la bitácora)
# y sin opciones se reemplaza todo el documento.
FIRESTORE_SIMULADO = r"""
const DOCS = globalThis.__docs = {}, esMapa = v => !!v && typeof v === 'object' && !Array.isArray(v) && !v.__op;
const valor = (v, antes) => v && v.__op === 'union' ? [...(antes || []), ...v.v] : v && v.__op === 'inc' ? (antes || 0) + v.v : v && v.__op === 'hora' ? Date.now()
  : esMapa(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, valor(x)])) : v;
const mezcla = (a, b) => { const o = { ...(a || {}) }; for (const [k, v] of Object.entries(b)) o[k] = esMapa(v) && Object.keys(v).length ? mezcla(esMapa(o[k]) ? o[k] : {}, v) : valor(v, o[k]); return o; };
const pon = (r, d, op = {}) => { const a = DOCS[r.ruta] || {};
  if (op.mergeFields) { const o = { ...a }; for (const k of op.mergeFields) { if (!(k in d)) throw new Error('mergeFields pide un campo que no viene: ' + k); o[k] = valor(d[k]); } DOCS[r.ruta] = o; }
  else DOCS[r.ruta] = op.merge ? mezcla(a, d) : mezcla({}, d); };
const cambia = (r, d) => { const o = { ...(DOCS[r.ruta] || {}) }; for (const [k, v] of Object.entries(d)) o[k] = valor(v, o[k]); DOCS[r.ruta] = o; };
export const doc = (c, ...p) => ({ ruta: p.length ? p.join('/') : c.ruta + '/n' + (globalThis.__nd = (globalThis.__nd || 0) + 1) }), collection = doc, addDoc = async (c, d) => pon(doc(c), d), arrayUnion = (...v) => ({ __op: 'union', v }), increment = v => ({ __op: 'inc', v }), serverTimestamp = () => ({ __op: 'hora' });
const foto = r => ({ id: r.ruta.split('/').pop(), exists: () => r.ruta in DOCS, data: () => DOCS[r.ruta] });
export const getDoc = async r => foto(r);
export const getDocs = async r => { const docs = Object.keys(DOCS).filter(k => k.startsWith(r.ruta + '/')).map(k => foto({ ruta: k })); return { docs, forEach: f => docs.forEach(f) }; };
const conSenal = f => async r => { if (globalThis.__sinSenal) throw Object.assign(new Error('offline'), { code: 'unavailable' }); return f(r); };
export const getDocFromServer = conSenal(getDoc), getDocsFromServer = conSenal(getDocs);
export const runTransaction = async (_, f) => { const L = [], v = await f({ get: async r => foto(r), set: (...a) => L.push(() => pon(...a)), update: (...a) => L.push(() => cambia(...a)) }); L.forEach(x => x()); return v; };
export const query = r => r;
export const setDoc = async (r, d, op) => pon(r, d, op), updateDoc = async (r, d) => cambia(r, d);
export const writeBatch = () => { const L = []; return { set: (...a) => L.push(() => pon(...a)), update: (...a) => L.push(() => cambia(...a)), delete: r => L.push(() => { delete DOCS[r.ruta]; }), commit: async () => { if (globalThis.__rechaza) throw Object.assign(new Error('x'), { code: 'permission-denied' }); L.forEach(f => f()); } }; };
"""

async def guardadoReal(b):
    raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    fuente = open(os.path.join(raiz, 'api-firebase.js'), encoding='utf-8').read()
    ctx = await b.new_context(service_workers='block'); pg = await ctx.new_page()
    def responde(cuerpo):
        async def r(ruta): await ruta.fulfill(body=cuerpo, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'})
        return r
    # cada módulo de Firebase se cambia por uno simulado que exporta todos los nombres que pide api-firebase.js
    for nombres, modulo in re.findall(r"import \{([^}]*)\} from '(https://www\.gstatic\.com/[^']+)'", fuente):
        cuerpo = FIRESTORE_SIMULADO if 'firestore' in modulo else ''
        for n in [x.strip() for x in nombres.split(',') if x.strip()]:
            if not re.search(r'\b' + n + r' = ', cuerpo): cuerpo += f'export const {n} = () => ({{}});\n'
        await pg.route(modulo, responde(cuerpo))
    await pg.route('**/api-firebase.js*', responde(fuente + "\nME = { uid: 'ana', nombre: 'Ana' }; auth.currentUser = { uid: 'ana', getIdToken: async () => 't' };\n"))
    await pg.goto(BASE + 'version.json')
    casos = [
        ('No ubicado a Bodega', [{'N': 2}, {'B': 2}]),
        ('Bodega a Ubicado', [{'B': 2}, {'U': 2}]),
        ('Ubicado a No ubicado', [{'U': 1}, {'N': 1}]),
        ('repartir en dos estados', [{'U': 2}, {'U': 1, 'N': 1}]),
        ('quitar la marca', [{'U': 2}, {}]),
    ]
    for n, (nombre, pasos) in enumerate(casos):
        r = await pg.evaluate("""async ([i, pasos]) => { const api = await import('/api-firebase.js'), k = 'listas/L/marcas/' + i;
          globalThis.__docs[k] = { ev: { id: 'foto' }, def: { id: 'd' } };
          for (const m of pasos) await api.marcar('L', { [i]: m }, null, null, null);
          const d = globalThis.__docs[k]; return { m: d.m, bitacora: (d.h || []).map(e => e.m), extras: !!(d.ev && d.def) }; }""", [n, pasos])
        if {k: v for k, v in r['m'].items() if v} != pasos[-1] or (not pasos[-1] and r['m']): falla('guardado', f'{nombre}: debía quedar {pasos[-1]} y quedó {r["m"]}')
        if r['bitacora'] != pasos: falla('guardado', f'{nombre}: la bitácora quedó {r["bitacora"]}')
        if not r['extras']: falla('guardado', f'{nombre}: se perdió la foto o el defecto del renglón')
    # una solicitud nueva reemplaza a la anterior: no hereda que el jefe ya la había negado
    s = await pg.evaluate("""async () => { const api = await import('/api-firebase.js'), k = 'listas/L/marcas/9'; globalThis.__docs[k] = { m: { U: 0, B: 2, N: 0 }, sol: { b: 'TAPANCO', q: 2, est: 'neg', mot: 'nf' } };
      await api.extraMarca('L', 9, 'sol', { b: 'BODEGA 3', q: 2 }); return [globalThis.__docs[k].sol, globalThis.__docs[k].m.B]; }""")
    if s != [{'b': 'BODEGA 3', 'q': 2}, 2]: falla('guardado', f'la solicitud nueva heredó datos de la anterior: {s}')
    # el jefe resuelve una solicitud: la pieza se suma a quien lleva la lista (una sola vez), y Recalcular da lo mismo
    p = await pg.evaluate("""async () => { const api = await import('/api-firebase.js'), D = globalThis.__docs; for (const k in D) delete D[k];
      D['listas/P'] = { asignado: 'juan', asignadoNombre: 'Juan', tipo: 'ped', res: { tot: 3, U: 0, B: 3, N: 0, pend: 0 } };
      const t = Date.now(); D['listas/P/marcas/0'] = { m: { U: 0, B: 2, N: 0 }, h: [{ m: { N: 2 }, pn: 'Juan', t: t - 2000 }, { m: { B: 2 }, pn: 'Juan', t: t - 1000 }] };
      D['listas/P/marcas/1'] = { m: { U: 0, B: 1, N: 0 }, h: [{ m: { B: 1 }, pn: 'Juan', t: t - 1000 }] };
      await api.resolverSolicitud('P', 0, 'ent'); await api.resolverSolicitud('P', 0, 'ent').catch(() => {});
      const k = Object.keys(D).filter(x => x.startsWith('prod/')), a = k.map(x => [x.split('_')[0], D[x].pz, D[x].ped]);
      k.forEach(x => delete D[x]); const m0 = new Date().setHours(0, 0, 0, 0), rc = await api.calcularDia({ L: [{ id: 'P', tipo: 'ped' }], ropaIds: [], nombres: { Juan: 'juan' }, ini: m0, fin: m0 + 864e5 }); await api.guardarDia('hoy', Object.entries(rc.R).map(([uid, q]) => ({ uid, n: '', antes: {}, queda: q })));
      const no = await api.guardarDia('hoy', [{ uid: 'juan', n: '', antes: { pz: 1 }, queda: { pz: 1 } }]); if (no.join() !== 'juan') throw new Error('Recalcular pisó piezas nuevas');   // ya decía 2, no 1
      return [a, Object.keys(D).filter(x => x.startsWith('prod/')).map(x => [x.split('_')[0], D[x].pz, D[x].ped]), D['listas/P'].res]; }""")
    # productividad: cada apertura guarda su total por lista (repetir la escritura no suma de más), se lee junto con lo guardado antes,
    # lo rechazado no cuenta y Recalcular deja justo lo elegido sin perder lo que se marque después
    t = await pg.evaluate("""async () => { const api = await import('/api-firebase.js'), D = globalThis.__docs; for (const k in D) delete D[k];
      const h = new Date(), dia = h.getFullYear() + String(h.getMonth() + 1).padStart(2, '0') + String(h.getDate()).padStart(2, '0'), k = 'prod/ana_' + dia;
      D[k] = { uid: 'ana', d: dia, pz: 10, act: 5000, cal: 10 };   // guardado por una versión anterior
      const lee = async () => (await api.prodRango('0')).map(x => [x.pz, x.act, x.cal, x.bou || 0, 's' in x])[0], m = (l, i, pr) => api.marcar(l, { [i]: { U: 1 } }, null, null, pr), R = [];
      await m('A', 1, { pz: 1, act: 1000, tipo: 'cal' }); await m('A', 2, { pz: 2, act: 1000, tipo: 'cal' }); await m('B', 1, { pz: 3, act: 0, tipo: 'bou' }); R.push(await lee());
      globalThis.__rechaza = true; await m('A', 3, { pz: 5, act: 0, tipo: 'cal' }).catch(() => {}); globalThis.__rechaza = false; await m('A', 4, { pz: 1, act: 0, tipo: 'cal' }); R.push(await lee());
      R.push(await api.guardarDia(dia, [{ uid: 'ana', n: 'Ana', antes: { pz: 17 }, queda: { pz: 8, cal: 6, bou: 2, act: 9000 } }])); R.push(await lee());
      await m('A', 5, { pz: 1, act: 0, tipo: 'cal' }); R.push(await lee()); return [R, Object.keys(D[k].s).length, Object.values(D[k].s).some(x => Object.values(x).some(v => typeof v !== 'number'))]; }""")
    if t != [[[16, 7000, 13, 3, False], [17, 7000, 14, 3, False], [], [8, 9000, 6, 2, False], [9, 9000, 7, 2, False]], 2, False]: falla('guardado', f'productividad por apertura mal sumada: {t}')
    # la solicitud y su aviso van juntos: rechazada no queda ninguno; aceptada quedan los dos
    e = await pg.evaluate("""async () => { const api = await import('/api-firebase.js'), D = globalThis.__docs; for (const k in D) delete D[k];
      const ve = () => [(D['listas/L/marcas/3'] || {}).sol?.b || '', Object.keys(D).filter(k => k.startsWith('avisosbod/')).length], va = () => api.extraConAviso('L', 3, 'sol', { b: 'TAPANCO', q: 1 }, { tipo: 'sol', lid: 'L', i: 3, titulo: 'Solicitud' });
      globalThis.__rechaza = true; const x = await va().then(() => 'aceptada', () => 'rechazada'), a = ve(); globalThis.__rechaza = false; await va(); return [x, a, ve()]; }""")
    if e != ['rechazada', ['', 0], ['TAPANCO', 1]]: falla('guardado', f'la solicitud y su aviso no van juntos: {e}')
    # celular compartido: lo que dejó Beto en espera no sale con la sesión de Ana, y al entrar él sí
    mandados = []
    async def servicio(ruta):
        r = ruta.request.url.split('/')[-1].split('?')[0]
        if ruta.request.method == 'POST': mandados.append((r, ruta.request.post_data_json.get('titulo') if r == 'aviso-jefes' else ''))
        await ruta.fulfill(json={'p': 'PASE', 'exp': 9e15} if r == 'pase' else {'id': 'f'}, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type'})
    push = re.search(r"https://[^'\"]+", open(os.path.join(raiz, 'avisos.js'), encoding='utf-8').read())[0]; await pg.route(push + '/**', servicio)
    # los archivos se abren con el pase de quien entró; el de otra persona guardado en el mismo celular no se usa
    u = await pg.evaluate("""async () => { const api = await import('/api-firebase.js'), v = () => api.urlFoto('f1', 'c1').split('/f/')[1];
      localStorage.setItem('tc:pase', JSON.stringify({ u: 'beto', p: 'DE-BETO', exp: 9e15 })); const a = v(); document.dispatchEvent(new Event('visibilitychange')); await new Promise(ok => { addEventListener('tc:pase', ok); setTimeout(ok, 4000); });
      return [a, v(), api.urlFoto('f2').split('/f/')[1], JSON.parse(localStorage.getItem('tc:pase')).u]; }""")
    if u != ['f1', 'f1?p=PASE&c=c1', 'f2?p=PASE', 'ana']: falla('guardado', f'el pase de los archivos quedó mal: {u}')
    c = await pg.evaluate("""async () => { const api = await import('/api-firebase.js'), { cachePut, cacheGet } = await import('/comun.js'), D = globalThis.__docs; for (const k in D) delete D[k];
      const av = (u, t) => ({ ruta: '/aviso-jefes', cuerpo: { titulo: t }, t: Date.now(), u, k: t }), df = (u, i) => ({ lid: 'L', i, blob: new Blob(['x']), info: { t: 1, pn: u, titulo: 'Defecto de ' + u, cuerpo: '' }, u, k: 'd' + i });
      localStorage.setItem('tc:cola', JSON.stringify([av('ana', 'de Ana'), av('beto', 'de Beto')])); await cachePut('cola:def', [df('beto', 1), df('ana', 2)]); await cachePut('cola:chat', []);
      const n = await api.pendientesLocales(); await api.procesarPendientes();
      return [n, await api.pendientesLocales(), JSON.parse(localStorage.getItem('tc:cola')).map(x => x.u), (await cacheGet('cola:def')).map(x => x.u), Object.values(D).filter(x => x.tipo === 'def').map(x => x.titulo)]; }""")
    if c != [2, 0, ['beto'], ['beto'], ['Defecto de ana']] or any('Beto' in (t or '') for _, t in mandados) or ('aviso-jefes', 'de Ana') not in mandados: falla('guardado', f'lo que espera en el celular no respeta de quién es: {c} {mandados}')
    if p != [[['prod/juan', 2, 2]], [['prod/juan', 2, 2]], {'tot': 3, 'U': 2, 'B': 1, 'N': 0, 'pend': 0}]: falla('guardado', f'solicitud resuelta por el jefe: productividad mal sumada: {p}')
    # al cerrar una lista revisada, el total se confirma con las marcas; las listas de antes (sin piezas por renglón) se cierran igual
    c = await pg.evaluate("""async () => { const api = await import('/api-firebase.js'), D = globalThis.__docs; for (const k in D) delete D[k];
      const l = (id, res, cant) => { D['listas/' + id] = { estado: 'finalizada', res, ...(cant ? { cant } : {}) }; D['listas/' + id + '/marcas/0'] = { m: { U: 2, B: 0, N: 0 } }; D['listas/' + id + '/marcas/1'] = { m: { U: 0, B: 0, N: 1 } }; };
      l('BIEN', { tot: 3, U: 2, B: 0, N: 1, pend: 0 }, [2, 1]); l('MAL', { tot: 3, U: 3, B: 0, N: 0, pend: 0 }, [2, 1]); l('VIEJA', { tot: 3, U: 3, B: 0, N: 0, pend: 0 });
      const R = []; for (const id of ['BIEN', 'MAL', 'VIEJA']) { const r = await api.cerrarRevisada(id), x = D['listas/' + id]; R.push([!!r, x.cerradaPorJefe, x.res.U, x.res.N]); }
      // sin señal no se cierra ni se toca el total: la copia del equipo puede venir incompleta
      l('SIN', { tot: 3, U: 3, B: 0, N: 0, pend: 0 }, [2, 1]); globalThis.__sinSenal = true; const m = await api.cerrarRevisada('SIN').then(() => '', e => e.message); globalThis.__sinSenal = false;
      const x = D['listas/SIN']; return [...R, [m.includes('No hay conexión'), !!x.cerradaPorJefe, x.res.U, x.res.N]]; }""")
    if c != [[False, True, 2, 1], [True, True, 2, 1], [False, True, 3, 0], [True, False, 3, 0]]: falla('guardado', f'cierre de lista revisada: {c}')
    await ctx.close()

# Decisiones de la auditoría: escáner con talla, metas con límites, lista retirada, tiempo una sola vez, totales iguales en el Historial y Recalcular
CAMARA = "window.BarcodeDetector=class{detect(){const v=window.__cod;window.__cod=null;return Promise.resolve(v?[{rawValue:v}]:[])}};navigator.mediaDevices.getUserMedia=async()=>{const k=document.createElement('canvas');k.width=64;k.height=64;k.getContext('2d').fillRect(0,0,9,9);return k.captureStream(5)}"
async def cambia(pg, js, *a):   # cambia los datos del modo de prueba
    return await pg.evaluate("([js, a]) => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), r = new Function('d', 'a', js)(d, a); localStorage.setItem(K, JSON.stringify(d)); return r; }", [js, list(a)])
async def abre(b, u, ancho=390, init=None):
    ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=ancho < 600, has_touch=ancho < 600)
    if init: await ctx.add_init_script(init)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await entrar(pg, u); return ctx, pg, errs
LISTA = lambda i: BASE + 'lista.html?demo=1&id=' + i

async def escanerTalla(b):
    quien = 'escáner con talla'
    ctx, pg, errs = await abre(b, 'juan', init=CAMARA + ";try{localStorage.setItem('tc:escseg','1')}catch(e){}")
    # misma pieza en dos tallas (24.5 y 26) y otra unitalla
    await cambia(pg, """const l = d.listas.l_martinez; Object.assign(l, { tipo: 'rec', estado: 'activa', marcas: {}, asignado: 'u_juan', titulo: 'CELAYA', tienda: 'CELAYA' });
      l.D = { ...l.D, c: ['ID', 'TALLA', 'PIEZAS'], r: [['1312580', '24.5', '1'], ['1312580', '26', '2'], ['1400011', '48', '1']], l: [[], [], []], ta: ['24.5', '26', '48'], ex: {}, ev: {} }; l.res = { tot: 4, U: 0, B: 0, N: 0, pend: 4, idsPend: 3 };""")
    await pg.goto(LISTA('l_martinez')); await pg.wait_for_timeout(1500); await pg.click('#sesc'); await pg.wait_for_timeout(600)
    async def lee(c):
        await pg.evaluate("v => { window.__cod = v; }", c); await pg.wait_for_timeout(2300)
        return await pg.evaluate("[document.querySelector('.esc .fb')?.textContent || '', ...[0, 1, 2].map(i => +((JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_martinez.marcas[i] || {}).m || {}).U || 0)]")
    for cod, txt, m in (('131258060$', 'Pide 24.5 o 26, escaneaste 30', [0, 0, 0]), ('131258052$', '✓ 1312580', [0, 1, 0]), ('131258049$', '✓ 1312580', [1, 1, 0]), ('140001154$', 'Pide PZA, escaneaste 27', [1, 1, 0]), ('140001196$', '✓ 1400011', [1, 1, 1]), ('1312580', '', None)):
        r = await lee(cod)
        if txt not in r[0] or (m and r[1:] != m): falla(quien, f'{cod}: salió {r}, se esperaba «{txt}» y {m}')
    # ropa: la lista enseña la talla de letra (M, UNI) y la etiqueta trae la del sistema (3, 48). Igual en la lista y en el Circuito
    for donde, ir, boton in (('lista', LISTA('l_martinez'), '#sesc'), ('Circuito', DEMO + '#circuito', '#cesc')):
        await cambia(pg, """const l = d.listas.l_martinez; l.marcas = {}; Object.keys(d.listas).forEach(k => { if (k !== 'l_martinez') delete d.listas[k]; });
          l.D = { ...l.D, c: ['ID', 'TALLA', 'PIEZAS'], r: [['1312580', 'M', '1'], ['1312580', 'G', '1'], ['1400011', 'UNI', '1']], l: [[], [], []], ta: ['3', '5', '48'], ex: {}, ev: {} }; l.res = { tot: 3, U: 0, B: 0, N: 0, pend: 3, idsPend: 2 };""")
        await pg.goto(ir); await pg.reload(); await pg.wait_for_timeout(1500); await pg.click(boton); await pg.wait_for_timeout(600)
        for cod, txt, m in (('131258004$', 'escaneaste 2', [0, 0, 0]), ('131258006$', '✓ 1312580', [1, 0, 0]), ('140001196$', '✓ 1400011', [1, 0, 1]), ('131258010$', '✓ 1312580', [1, 1, 1])):
            r = await lee(cod)
            if (txt not in r[0] and m != [1, 1, 1]) or r[1:] != m: falla(quien, f'{donde}, talla de letra, {cod}: salió {r}, se esperaba «{txt}» y {m}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# Código de barras del proveedor (no trae el ID): el que ya se conoce cuenta directo; el nuevo se captura una vez y queda para todos
async def codigosProveedor(b, solo=''):
    quien = 'código de proveedor'; lector = {'v': "({ id: '1312580', talla: 'M' })"}
    async def ocr(ruta): await ruta.fulfill(body=f"export const prepararLector = async () => {{}}; export const leerEtiqueta = async () => {lector['v']};", content_type='text/javascript')
    for donde, ir, boton, seg in (('lista', LISTA('l_martinez'), '#sesc', 1), ('lista de uno en uno', LISTA('l_martinez'), '#sesc', 0), ('Circuito', DEMO + '#circuito', '#cesc', 1), ('Circuito de uno en uno', DEMO + '#circuito', '#cesc', 0)):
        if solo and solo != donde: continue
        ctx, pg, errs = await abre(b, 'juan', init=CAMARA + (";try{localStorage.setItem('tc:escseg','1')}catch(e){}" if seg else '')); q = quien + ', ' + donde; lector['v'] = "({ id: '1312580', talla: 'M' })"
        await ctx.route(re.compile(r'/ocr\.js'), ocr)
        await cambia(pg, """const l = d.listas.l_martinez; Object.assign(l, { tipo: 'rec', estado: 'activa', marcas: {}, asignado: 'u_juan', titulo: 'CELAYA', tienda: 'CELAYA' }); Object.keys(d.listas).forEach(k => { if (k !== 'l_martinez') delete d.listas[k]; });
          l.D = { ...l.D, modo: 'rec', c: ['ID', 'TALLA', 'PIEZAS', 'MARCA'], r: [['1312580', 'M', '3', 'PINK BY'], ['1400011', 'UNI', '1', 'SEVEN']], l: [[], []], ta: ['3', '48'], ex: {}, ev: {} }; l.res = { tot: 4, U: 0, B: 0, N: 0, pend: 4, idsPend: 2 };
          d.codigos = { '7501234567890': { id: '1400011', ta: '48' }, '7501234567891': { id: '1312580', ta: '05' }, '7501234567892': { id: '1999999', ta: '03' } }; d.inventario = null;""")
        await pg.goto(ir); await pg.reload(); await pg.wait_for_timeout(1500)
        U = lambda: pg.evaluate("[0, 1].map(i => +((JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_martinez.marcas[i] || {}).m || {}).U || 0)")
        cods = lambda: pg.evaluate("(({ codigos: c }) => Object.keys(c).length + '|' + JSON.stringify(c['7509999999991'] || ''))(JSON.parse(localStorage.getItem('tcdemo:v2')))")
        async def lee(c):
            if not await pg.locator('.esc').count(): await pg.click(boton); await pg.wait_for_timeout(500)
            await pg.evaluate("v => { window.__cod = v; }", c); await pg.wait_for_timeout(2400 if seg else 900)
        dice = lambda: pg.evaluate("[document.querySelector('.esc .fb'), document.querySelector('#toast, .toast, #tst'), document.querySelector('#escav, .avisoesc')].map(x => x ? x.textContent : '').join(' | ') + document.body.innerText")
        tarj = lambda: pg.evaluate("(document.querySelector('.esc .tarj:not([hidden])') || {}).innerText || ''")
        # ya conocidos: de otra talla y de un ID que no está; ninguno se captura ni cuenta
        await lee('7501234567891'); t = await dice()
        if 'escaneaste 5' not in t or await U() != [0, 0]: falla(q, 'el código conocido de otra talla debe avisar y no contar')
        await lee('7501234567892'); t = await dice()
        if '1999999 no está en' not in t or await tarj(): falla(q, 'un código conocido que no está en la lista debe decir su ID, sin capturar')
        await lee('199999906$')
        if await tarj(): falla(q, 'una etiqueta de Price de otro ID no se captura')
        if seg:
            await lee('7501234567890')
            if await U() != [0, 1]: falla(q, f'el código que ya conoce Ropa debía contar: {await U()}')
        # nuevo: se lee la etiqueta, se confirma y cuenta una sola vez; la segunda ya no pregunta
        await lee('7509999999991'); t = await tarj()
        if '¿Es esta prenda?' not in t or '1312580' not in t or 'PINK BY' not in t or 'Está en lo que tienes que surtir' not in t: falla(q, 'no enseña qué prenda es antes de guardar: ' + t); await ctx.close(); continue
        if donde == 'lista': await pg.screenshot(path=f'{OUT}/codigo-proveedor.png')
        if (await cods())[0] != '3' or await U() != [0, seg]: falla(q, 'guardó o contó antes de confirmar')
        await pg.click('.tarj [data-a=ok]'); await pg.wait_for_timeout(1200); k = await cods()
        if k != '4|{"id":"1312580","ta":"03"}' or await U() != [seg, seg]: falla(q, f'al confirmar debía guardarse el código y contar una pieza (solo en escaneo seguido): {k} {await U()}')
        await pg.wait_for_timeout(1300 if seg else 0); await lee('7509999999991')   # el mismo código enfrente se lee otra vez a los 2.2 s
        if await tarj() or await U() != [2 * seg, seg]: falla(q, f'la segunda vez debía contar sin preguntar: {await U()}')
        # a mano, con un ID que no existe, y omitir: no se guarda nada
        lector['v'] = "{ throw new Error('No se pudo leer') }"
        await pg.reload(); await pg.wait_for_timeout(1500); await lee('7508888888881')
        await pg.click('.tarj [data-a=man]'); await pg.fill('.tarj [name=id]', '1888888'); await pg.fill('.tarj [name=t]', '3'); await pg.click('.tarj [type=submit]'); await pg.wait_for_timeout(300); t = await tarj()
        if 'no existe en el inventario ni en tus listas' not in t: falla(q, 'deja capturar un ID que no existe: ' + t)
        await pg.fill('.tarj [name=id]', '1312580'); await pg.fill('.tarj [name=t]', 'G'); await pg.click('.tarj [type=submit]'); await pg.wait_for_timeout(300); t = await tarj()
        if 'No conozco las tallas' not in t: falla(q, 'sin inventario, una letra que no se conoce se pide en número: ' + t)
        await pg.click('.tarj [data-a=no]'); await pg.wait_for_timeout(600)
        if (await cods())[0] != '4' or await U() != [2 * seg, seg]: falla(q, 'al omitir no debía guardar ni contar')
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()

# El mismo código nuevo con el escáner de Google (APK): se abre la cámara de la página para leer la etiqueta. Y en Ropa sigue igual
async def codigoNuevoAPKyRopa(b):
    quien = 'código nuevo'
    async def ocr(ruta): await ruta.fulfill(body="export const prepararLector = async () => {}; export const leerEtiqueta = async () => ({ id: '1312580', talla: '3' });", content_type='text/javascript')
    # el lector de respaldo (celular sin BarcodeDetector) lee en cuanto abre, con el código todavía enfrente
    async def zx(ruta): await ruta.fulfill(body="export class BrowserMultiFormatReader { async decodeFromConstraints(c, v, f) { f({ getText: () => '7509999999991' }); return { stop() {} }; } }", content_type='text/javascript')
    for sinBD in ('', ';delete window.BarcodeDetector'):
      ctx, pg, errs = await abre(b, 'juan', init=CAMARA + sinBD + ";window.Capacitor={isNativePlatform:()=>true,Plugins:{BarcodeScanner:{isGoogleBarcodeScannerModuleAvailable:async()=>({available:true}),scan:async()=>{const v=window.__nat;window.__nat='';return{barcodes:v?[{rawValue:v}]:[]}}}}}")
      await ctx.route(re.compile(r'/ocr\.js'), ocr); await ctx.route(re.compile(r'/zxing-browser'), zx); cods = lambda: pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('tcdemo:v2')).codigos || {})")
      await cambia(pg, """const l = d.listas.l_martinez; Object.assign(l, { tipo: 'rec', estado: 'activa', marcas: {}, asignado: 'u_juan', titulo: 'CELAYA', tienda: 'CELAYA' }); d.codigos = {};
      l.D = { ...l.D, modo: 'rec', c: ['ID', 'TALLA', 'PIEZAS'], r: [['1312580', 'M', '3']], l: [[]], ta: ['3'], ex: {}, ev: {} }; l.res = { tot: 3, U: 0, B: 0, N: 0, pend: 3, idsPend: 1 };""")
      await pg.goto(LISTA('l_martinez')); await pg.wait_for_timeout(1500); await pg.evaluate("window.__nat = '7509999999991'"); await pg.click('#sesc'); await pg.wait_for_timeout(1200)
      if not await pg.locator('.tarj [data-a=otra]').count(): falla(quien, 'en la app instalada no abre la cámara para leer la etiqueta')
      else:
          await pg.click('.tarj [data-a=otra]'); await pg.wait_for_timeout(400); await pg.click('.tarj [data-a=ok]'); await pg.wait_for_timeout(900)
          if await cods() != '{"7509999999991":{"id":"1312580","ta":"03"}}' or await pg.locator('.esc').count() or await pg.input_value('#q') != '1312580': falla(quien, f'en la app instalada no guardó el código o no buscó la pieza: {await cods()}')
      if errs: falla(quien, 'error JS: ' + errs[0])
      await ctx.close()
    ctx, pg, errs = await abre(b, 'juan', init=CAMARA); await ctx.route(re.compile(r'/ocr\.js'), ocr); cods = lambda: pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('tcdemo:v2')).codigos || {})")
    await cambia(pg, "d.codigos = {}; d.inventario = { fecha: '', n: 1, por: '', txt: '1312580|0:3~M=2' };")
    await pg.goto(DEMO + '#ropa'); await pg.reload(); await pg.wait_for_timeout(1500); await pg.click('[data-rm=pc]'); await pg.wait_for_timeout(400)
    if await pg.locator('#rini').count(): await pg.click('#rini'); await pg.wait_for_timeout(500)
    await pg.click('#rcam', timeout=5000); await pg.wait_for_timeout(600)
    await pg.evaluate("window.__cod = '7509999999991'"); await pg.wait_for_timeout(1200)
    if not await pg.locator('.tarj [data-a=ok]').count(): falla(quien, 'en Ropa no enseña la etiqueta leída')
    else:
        await pg.click('.tarj [data-a=ok]'); await pg.wait_for_timeout(1200); n = await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('tcdemo:v2')).ropa || {}).flatMap(s => Object.values(s.esc || {})).filter(e => e.id === '1312580').length")
        if await cods() != '{"7509999999991":{"id":"1312580","ta":"03"}}' or n < 1: falla(quien, f'en Ropa no guardó el código o no agregó la prenda: {await cods()} {n}')
    if errs: falla(quien, 'error JS en Ropa: ' + errs[0])
    await ctx.close()

# QR de publicidad: se ignora y se sigue buscando. Etiqueta nueva: se lee la foto de esa misma prenda, no la que pase después, y aunque esté girada
async def etiquetaCorrecta(b):
    quien = 'etiqueta correcta'; QR = 'https://qrco.de/accedeatusensualidad'
    async def ocr(ruta): await ruta.fulfill(body="export const prepararLector = async () => {}; export const leerEtiqueta = async (f, op) => { (window.__lee = window.__lee || []).push([f.width, op.ang]); return window.__varias ? { id: '', talla: '', varias: true } : { id: '1312580', talla: 'M' }; };", content_type='text/javascript')
    # la cámara lee __cod; una foto fija trae __foto
    CAM = CAMARA.replace("detect(){", "detect(x){if(x instanceof HTMLCanvasElement)return Promise.resolve(window.__foto||[]);")
    LIS = """const l = d.listas.l_martinez; Object.assign(l, { tipo: 'rec', estado: 'activa', marcas: {}, asignado: 'u_juan', titulo: 'CELAYA', tienda: 'CELAYA' }); Object.keys(d.listas).forEach(k => { if (k !== 'l_martinez') delete d.listas[k]; }); d.codigos = {}; d.inventario = null;
      l.D = { ...l.D, modo: 'rec', c: ['ID', 'TALLA', 'PIEZAS'], r: [['1312580', 'M', '5']], l: [[]], ta: ['3'], ex: {}, ev: {} }; l.res = { tot: 5, U: 0, B: 0, N: 0, pend: 5, idsPend: 1 };"""
    for donde, ir, boton, seg in (('lista', LISTA('l_martinez'), '#sesc', 1), ('lista de uno en uno', LISTA('l_martinez'), '#sesc', 0), ('Circuito', DEMO + '#circuito', '#cesc', 1)):
        ctx, pg, errs = await abre(b, 'juan', init=CAM + (";try{localStorage.setItem('tc:escseg','1')}catch(e){}" if seg else '')); q = quien + ', ' + donde
        await ctx.route(re.compile(r'/ocr\.js'), ocr); await cambia(pg, LIS); await pg.goto(ir); await pg.reload(); await pg.wait_for_timeout(1500)
        tarj = lambda: pg.evaluate("(document.querySelector('.esc .tarj:not([hidden])') || {}).innerText || ''"); cods = lambda: pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('tcdemo:v2')).codigos || {})")
        await pg.click(boton); await pg.wait_for_timeout(500)
        for x in (QR, 'www.price.mx', 'qrco.de/abc'):
            await pg.evaluate("v => { window.__cod = v; }", x); await pg.wait_for_timeout(400)
        t = await pg.evaluate("document.body.innerText + [...document.querySelectorAll('.fb, #toast, .toast')].map(x => x.textContent).join(' ')")
        if not await pg.locator('.esc').count() or 'qrco.de' in t or await tarj() or await cods() != '{}': falla(q, 'el QR de publicidad se tomó como código de la prenda')
        # el código es uno y la foto enseña otro: no se lee ni se guarda con los datos de la otra prenda
        await pg.evaluate("window.__foto = [{ rawValue: '7500273336347' }]; window.__cod = '7500273336217'"); await pg.wait_for_timeout(900); t = await tarj()
        if 'trae otro código (7500273336347)' not in t or await pg.evaluate("(window.__lee || []).length") or await pg.locator('.tarj [data-a=ok]').count(): falla(q, f'leyó la etiqueta de otra prenda: {t}')
        # varias etiquetas a la vez: tampoco adivina
        await pg.evaluate("window.__varias = 1; window.__foto = [{ rawValue: '7500273336217' }]"); await pg.click('.tarj [data-a=otra]'); await pg.wait_for_timeout(400); t = await tarj()
        if 'varias etiquetas' not in t: falla(q, f'con varias etiquetas a la vista debía pedir una sola: {t}')
        # ya enfrente la correcta, girada un cuarto de vuelta: se avisa el giro al lector y se enseña la foto que se leyó
        await pg.evaluate("window.__varias = 0; window.__foto = [{ rawValue: '7500273336347' }, { rawValue: '7500273336217', cornerPoints: [{ x: 50, y: 0 }, { x: 50, y: 40 }, { x: 30, y: 40 }, { x: 30, y: 0 }] }]"); await pg.click('.tarj [data-a=otra]'); await pg.wait_for_timeout(400)
        r = await pg.evaluate("[window.__lee.at(-1)[1], document.querySelectorAll('.esc .foto').length]")
        if r != [90, 1] or not await pg.locator('.tarj [data-a=ok]').count(): falla(q, f'no leyó la etiqueta girada o no enseña su foto: {r}')
        else:
            await pg.click('.tarj [data-a=ok]'); await pg.wait_for_timeout(900)
            if await cods() != '{"7500273336217":{"id":"1312580","ta":"03"}}' or await pg.locator('.esc .foto').count(): falla(q, f'no guardó el código correcto o se quedó la foto: {await cods()}')
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()
    # app instalada: el escáner de Google entrega el QR primero; se vuelve a pedir sin QR
    ctx, pg, errs = await abre(b, 'juan', init=CAM + ";window.Capacitor={isNativePlatform:()=>true,Plugins:{BarcodeScanner:{isGoogleBarcodeScannerModuleAvailable:async()=>({available:true}),scan:async o=>{(window.__pide=window.__pide||[]).push(o.formats.length);return{barcodes:[{rawValue:o.formats.length?'131258006$':'" + QR + "'}]}}}}}")
    await cambia(pg, LIS); await pg.goto(LISTA('l_martinez')); await pg.wait_for_timeout(1500); await pg.click('#sesc'); await pg.wait_for_timeout(900)
    r = await pg.evaluate("[window.__pide.length, document.querySelector('#q').value]")
    if r != [2, '1312580']: falla(quien, f'en la app instalada el QR no se ignoró: {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# Lo que podía salir mal con un código de proveedor: cerrar la cámara a media consulta, no tener inventario y no tener señal
async def codigosProveedorFallas(b):
    lector = {'v': "({ id: '1312580', talla: '5' })"}; api = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api-demo.js'), encoding='utf-8').read(); m = 'export async function codigo(c) { await base();'
    m2 = 'export async function inventario() { await base();'
    if api.count(m) != 1 or api.count(m2) != 1: falla('código de proveedor', 'cambió codigo o inventario en api-demo.js: hay que ajustar esta prueba'); return
    api = api.replace(m2, m2 + ' if (globalThis.__tardaInv) await new Promise(r => setTimeout(r, globalThis.__tardaInv));')
    async def ocr(ruta): await ruta.fulfill(body=f"export const prepararLector = async () => {{}}; export const leerEtiqueta = async () => {lector['v']};", content_type='text/javascript')
    async def lento(ruta): await ruta.fulfill(body=api.replace(m, m + ' if (globalThis.__tarda) await new Promise(r => setTimeout(r, globalThis.__tarda)); if (globalThis.__sinred) return undefined;'), content_type='text/javascript')
    async def caso(donde, ir, boton):
        ctx, pg, errs = await abre(b, 'juan', init=CAMARA + ";try{localStorage.setItem('tc:escseg','1')}catch(e){}"); q = 'código de proveedor con fallas, ' + donde
        await ctx.route(re.compile(r'/ocr\.js'), ocr); await ctx.route(re.compile(r'/api-demo\.js'), lento)
        await cambia(pg, """const l = d.listas.l_martinez; Object.assign(l, { tipo: 'rec', estado: 'activa', marcas: {}, asignado: 'u_juan', titulo: 'CELAYA', tienda: 'CELAYA' }); Object.keys(d.listas).forEach(k => { if (k !== 'l_martinez') delete d.listas[k]; });
          l.D = { ...l.D, modo: 'rec', c: ['ID', 'TALLA', 'PIEZAS'], r: [['1312580', 'M', '5']], l: [[]], ta: ['3'], ex: {}, ev: {} }; l.res = { tot: 5, U: 0, B: 0, N: 0, pend: 5, idsPend: 1 }; d.codigos = { '7501234567890': { id: '1312580', ta: '03' } }; d.inventario = null;""")
        await pg.goto(ir); await pg.reload(); await pg.wait_for_timeout(1500)
        U = lambda: pg.evaluate("+((JSON.parse(localStorage.getItem('tcdemo:v2')).listas.l_martinez.marcas[0] || {}).m || {}).U || 0"); cod = lambda c: pg.evaluate("c => (JSON.parse(localStorage.getItem('tcdemo:v2')).codigos[c] || {}).ta || ''", c)
        async def lee(c, ms=1000):
            if not await pg.locator('.esc').count(): await pg.click(boton); await pg.wait_for_timeout(500)
            await pg.evaluate("v => { window.__cod = v; }", c); await pg.wait_for_timeout(ms)
        tarj = lambda: pg.evaluate("(document.querySelector('.esc .tarj:not([hidden])') || {}).innerText || ''")
        # se cierra la cámara antes de que responda: no cuenta sola después, y lo dice
        await pg.evaluate("window.__tarda = 1500"); await lee('7501234567890', 400); await pg.click('.esc .cer'); await pg.wait_for_timeout(1700)
        if await U() or 'no se contó' not in await pg.evaluate("document.body.textContent"): falla(q, f'con la cámara ya cerrada contó sola: {await U()}')
        await pg.evaluate("window.__tarda = 0"); await lee('7501234567890')
        if await U() != 1: falla(q, f'al escanearla otra vez debía contar una: {await U()}')
        # sin inventario y la etiqueta es de otra talla: se guarda la de la etiqueta, no la que pide la lista, y no cuenta
        await lee('7509999999991'); t = await tarj()
        if 'pide otra talla' not in t or '05' not in t: falla(q, 'sin inventario no deja la talla que trae la etiqueta: ' + t)
        else:
            await pg.click('.tarj [data-a=ok]'); await pg.wait_for_timeout(600)
            if await cod('7509999999991') != '05' or await U() != 1: falla(q, f'debía guardar la talla 5 y no contar: {await cod("7509999999991")} {await U()}')
        # se leyó el ID y no la talla: se escribe; no se ofrecen solo las que pide la lista
        lector['v'] = "({ id: '1312580', talla: '' })"; await pg.reload(); await pg.wait_for_timeout(1500); await lee('7509999999992'); t = await tarj()
        if 'falta la talla' not in t or await pg.locator('.tarj [data-t]').count() or await pg.input_value('.tarj [name=id]') != '1312580': falla(q, 'sin inventario debía pedir la talla escrita: ' + t)
        await pg.click('.tarj [data-a=no]'); await pg.wait_for_timeout(300)
        # internet lento: avisa que está revisando y, si se omite, la tarjeta no vuelve a salir sola
        await pg.evaluate("window.__tardaInv = 1500"); await lee('7509999999994', 400); await pg.click('.tarj [data-a=man]'); await pg.fill('.tarj [name=id]', '1312580'); await pg.fill('.tarj [name=t]', '3'); await pg.click('.tarj [type=submit]'); await pg.wait_for_timeout(150); t = await tarj()
        if 'Revisando' not in t: falla(q, 'no avisa que está revisando: ' + t)
        await pg.click('.tarj [data-a=no]'); await pg.wait_for_timeout(1900)
        if await tarj() or await cod('7509999999994'): falla(q, 'la tarjeta omitida volvió a salir: ' + await tarj())
        await pg.evaluate("window.__tardaInv = 0")
        # sin poder saber si ya existe: cuenta, pero no cambia lo que haya guardado alguien más
        lector['v'] = "({ id: '1312580', talla: 'M' })"; await pg.reload(); await pg.wait_for_timeout(1500); await pg.evaluate("window.__sinred = 1"); await lee('7509999999993'); t = await tarj()
        if 'solo lo recuerda este celular' not in t: falla(q, 'sin señal debía avisar que no se guarda para todos: ' + t)
        await pg.click('.tarj [data-a=ok]'); await pg.wait_for_timeout(600)
        if await cod('7509999999993') or await U() != 2: falla(q, f'sin señal debía contar sin guardar el código: {await cod("7509999999993")} {await U()}')
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()
    await caso('lista', LISTA('l_martinez'), '#sesc'); lector['v'] = "({ id: '1312580', talla: '5' })"; await caso('Circuito', DEMO + '#circuito', '#cesc')

async def listaRetirada(b):
    quien = 'lista retirada'
    ctx, pg, errs = await abre(b, 'juan'); await pg.goto(LISTA('l_martinez')); await pg.wait_for_timeout(1500)
    await pg.evaluate("window.__lista.mark(0, 'U', '+')"); await pg.wait_for_timeout(400)
    n = await cambia(pg, "d.listas.l_martinez.asignado = 'u_ana'; return JSON.stringify(d.listas.l_martinez.marcas)")
    jf = await ctx.new_page(); await jf.goto(DEMO); await jf.wait_for_timeout(900); await jf.evaluate("new BroadcastChannel('tcdemo').postMessage(1)")   # aviso de otro teléfono
    try: await pg.wait_for_selector('.quitada', timeout=6000)
    except Exception: falla(quien, 'no avisa que el jefe quitó la lista'); await ctx.close(); return
    await pg.evaluate("window.__lista.mark(1, 'U', '+')"); await pg.wait_for_timeout(500)
    if await cambia(pg, "return JSON.stringify(d.listas.l_martinez.marcas)") != n: falla(quien, 'se pudo marcar después de quitarla')
    if not await pg.evaluate("document.body.classList.contains('ro') && !document.querySelector('#term:not([hidden])')"): falla(quien, 'los botones siguen encendidos')
    await pg.click('.quitada a'); await pg.wait_for_timeout(900)
    if 'index.html' not in pg.url: falla(quien, 'Ir a mis listas no regresa a las listas')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# «Guardado» solo si de verdad quedó: lo rechazado se queda en rojo hasta resolverlo, se cuenta lo que falta y la solicitud va junto con su aviso
async def guardadoHonesto(b):
    quien = 'guardado honesto'
    fuente = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api-demo.js'), encoding='utf-8').read()
    for m in ('export async function marcar(id, cambios, res, tm, pr) {', 'export async function extraConAviso(lid, i, campo, v, av) {'):
        if fuente.count(m) != 1: falla(quien, 'cambió api-demo.js: hay que ajustar esta prueba'); return
        fuente = fuente.replace(m, m + " if (globalThis.__puerta) await globalThis.__puerta();")
    async def conPuerta(ruta): await ruta.fulfill(body=fuente, content_type='text/javascript')
    NO = "throw new Error('No tienes permiso.')"; CIERRA = "globalThis.__puerta = async () => { " + NO + "; }; 0"; ABRE = "globalThis.__puerta = null"
    ctx, pg, errs = await abre(b, 'juan'); await ctx.route(re.compile(r'/api-demo\.js'), conPuerta); await pg.evaluate(INYECTA)
    await cambia(pg, "d.avisosbod = {}; d.listas.l_martinez.marcas = {}")
    await pg.goto(LISTA('l_martinez')); await pg.wait_for_timeout(1500)
    ve = "[document.querySelector('#sync').dataset.s, document.querySelector('#sync').textContent, !document.querySelector('#nog').hidden, window.__lista.pend(), (document.querySelector('#nog span') || {}).textContent || '']"
    p0 = (await pg.evaluate(ve))[3]
    async def marca(i): await pg.evaluate("i => window.__lista.mark(i, 'U', 'all')", i); await pg.wait_for_timeout(350)
    await pg.evaluate(CIERRA); await marca(0); r = await pg.evaluate(ve)
    if r[:4] != ['err', 'Sin guardar: 1', True, p0] or 'el ID ' not in r[4] or 'permiso' not in r[4]: falla(quien, f'lo rechazado debía verse en rojo y la pieza regresar a pendiente (eran {p0}): {r}')
    await pg.evaluate(ABRE); await marca(1); r = await pg.evaluate(ve)
    if r[:3] != ['err', 'Sin guardar: 1', True] or r[3] >= p0: falla(quien, f'otro guardado bueno no debía borrar el error: {r}')
    p1 = r[3]; await pg.click('#nog [data-otra]'); await pg.wait_for_timeout(400); r = await pg.evaluate(ve)
    if r[:3] != ['ok', 'Guardado ✓', False] or r[3] >= p1: falla(quien, f'al volver a intentar debía quedar guardado: {r}')
    h = await cambia(pg, "return [0, 1].map(i => (d.listas.l_martinez.marcas[i].h || []).length)")
    if h != [1, 1]: falla(quien, f'las dos marcas debían quedar guardadas una sola vez: {h}')
    # contador: tres cambios que el servidor no contesta todavía
    await pg.evaluate("globalThis.__sueltan = []; globalThis.__puerta = () => new Promise(r => globalThis.__sueltan.push(r)); 0")
    for i in (2, 3, 4): await marca(i)
    r = await pg.evaluate(ve); await ctx.set_offline(True); await pg.wait_for_timeout(200); s = await pg.evaluate(ve); await ctx.set_offline(False)
    if r[1] != 'Guardando 3…' or s[1] != 'Sin señal · 3 por subir': falla(quien, f'debía contar 3 cambios: {r[1]} / {s[1]}')
    await pg.evaluate("globalThis.__puerta = null; globalThis.__sueltan.forEach(f => f())"); await pg.wait_for_timeout(400)
    if (await pg.evaluate(ve))[0] != 'ok': falla(quien, 'al contestar el servidor debía decir Guardado')
    # solicitud a bodega: si el servidor la rechaza no queda ni la solicitud ni el aviso; al reintentar quedan los dos, una vez
    q = "return [((d.listas.l_t1.marcas[0] || {}).sol || {}).b || '', Object.values(d.avisosbod).filter(a => a.lid === 'l_t1' && a.i === 0).length]"
    for circ in (False, True):
        await cambia(pg, "d.listas.l_t1.marcas = {}; d.avisosbod = {}")
        await pg.goto(DEMO + '#circuito' if circ else LISTA('l_t1') + '#0'); await pg.reload(); await pg.wait_for_timeout(1800)
        if circ: await pg.evaluate("document.querySelector('[data-a=\"n+\"][data-l=l_t1][data-i=\"0\"]').click()")
        else: await pg.locator('#v2 button:visible', has_text='Negar').first.click()
        await pg.wait_for_timeout(500); await pg.click('.sbv [data-m=nf]'); await pg.wait_for_selector('.sbv .sbo button', timeout=6000)
        # pasa la marca (Solicitado) y se rechaza la solicitud con su aviso
        await pg.evaluate("globalThis.__van = 0; globalThis.__puerta = async () => { if (++globalThis.__van < 2) return; " + NO + "; }; 0")
        await pg.locator('.sbv .sbo button').first.click(); await pg.wait_for_timeout(600)
        nog = '#cnog' if circ else '#nog'; a = await cambia(pg, q)
        if a != ['', 0] or not await pg.is_visible(nog): falla(quien, f'circuito={circ}: rechazada, no debía quedar solicitud ni aviso, y debía avisar: {a}'); continue
        await pg.evaluate(ABRE); await pg.click(nog + ' [data-otra]'); await pg.wait_for_timeout(600); a = await cambia(pg, q)
        if not a[0] or a[1] != 1 or await pg.is_visible(nog): falla(quien, f'circuito={circ}: al reintentar debían quedar la solicitud y un aviso: {a}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

async def metasLimites(b):
    quien = 'metas'
    ctx, pg, errs = await abre(b, 'encargado')
    for v, ok in (('0', False), ('-5', False), ('12.5', False), ('5001', False), ('250', True), ('', True)):
        await pg.goto(DEMO + '#'); await pg.wait_for_timeout(700); await cambia(pg, "d.metas = { general: 7, por: {} }"); await pg.evaluate("document.querySelector('#metasb').click()"); await pg.wait_for_timeout(300)
        await pg.fill('#mtg', v); await pg.click('#mtok'); await pg.wait_for_timeout(500)
        g, av = await cambia(pg, "return (d.metas || {}).general"), await pg.evaluate("!!document.querySelector('#mterr:not([hidden])')")
        if (g == (int(v) if v.isdigit() else 0) and not av) != ok: falla(quien, f'meta «{v}»: guardó {g}, aviso {av}')
        await pg.evaluate("document.querySelector('#dlg').close()")
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# Alternar dos listas no cuenta dos veces el mismo rato
async def tiempoUnaVez(b):
    quien = 'tiempo una vez'
    ctx, pg, errs = await abre(b, 'juan')
    await cambia(pg, "d.prod = {}; for (const k of ['l_martinez', 'l_t9']) { d.listas[k] = JSON.parse(JSON.stringify(d.listas.l_martinez)); Object.assign(d.listas[k], { asignado: 'u_juan', estado: 'activa', marcas: {}, act: 0 }); delete d.listas[k].t0; delete d.listas[k].t1; }")
    await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('tc:marca')).forEach(k => localStorage.removeItem(k))")
    ini, hechas = await pg.evaluate('Date.now()'), {}
    for i, minuto in (('l_martinez', 0), ('l_t9', 2), ('l_martinez', 4), ('l_t9', 6), ('l_martinez', 30)):   # 6 min de trabajo y una pausa de 24
        await pg.goto(LISTA(i)); await pg.wait_for_function('!!(window.__lista && window.__lista.mark)', timeout=9000)
        n = hechas[i] = hechas.get(i, -1) + 1
        await pg.evaluate("([t, n]) => { Date.now = () => t; window.__lista.mark(n, 'U', '+'); }", [ini + minuto * 60000, n]); await pg.wait_for_timeout(400)
    r = await cambia(pg, "return [Object.values(d.prod).map(x => Math.round(x.act / 6e4)), Math.round((d.listas.l_martinez.act + d.listas.l_t9.act) / 6e4)]")
    if r != [[6], 4]: falla(quien, f'el día debía llevar 6 min y las listas 4 (en cada una el primer rato no cuenta): {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# Terminadas y Por colaborador: mismos totales en cualquier periodo, con pendientes aparte y sin canceladas ni reabiertas
async def historialIgual(b):
    for ancho in (390, 1300):
        quien = f'historial igual {ancho}px'
        ctx, pg, errs = await abre(b, 'encargado', ancho)
        await cambia(pg, """const t = Date.now(), dia = 864e5, base = d.listas.l_martinez, j = 'u_juan'; for (const k in d.listas) if (d.listas[k].estado !== 'activa') delete d.listas[k];
          const pon = (k, h, x, r) => { const l = d.listas[k] = JSON.parse(JSON.stringify(base)); Object.assign(l, { asignado: j, asignadoNombre: 'Juan Pérez', estado: 'finalizada', terminada: t - h * dia - 6e4, t0: t - h * dia - 36e5, t1: t - h * dia - 6e4, act: 3e6, res: r }, x); };
          pon('x1', 0, {}, { tot: 30, U: 20, B: 5, N: 3, pend: 2 }); pon('x2', 40, {}, { tot: 100, U: 90, B: 0, N: 10, pend: 0 }); pon('x3', 80, {}, { tot: 50, U: 50, B: 0, N: 0, pend: 0 });
          pon('x4', 0, { estado: 'activa' }, { tot: 11, U: 11, B: 0, N: 0, pend: 0 }); pon('x5', 0, { estado: 'archivada', cancelada: true }, { tot: 13, U: 13, B: 0, N: 0, pend: 0 }); pon('x6', 20, { porConsolidar: true }, { tot: 9, U: 5, B: 4, N: 0, pend: 0 });""")
        num = "s => { const m = String(s || '').match(/([\\d,]+) piezas? procesadas?/); return m ? +m[1].replace(/,/g, '') : null; }"
        for per, esp in (('hoy', 28), ('mes', None), ('todo', 187)):
            v = {}
            for r in ('#finalizadas', '#reportes'):
                await pg.goto(DEMO + r); await pg.wait_for_timeout(300); await pg.evaluate("p => localStorage.setItem('tc:hf', JSON.stringify({ pro: 'cal', per: p }))", per); await pg.reload(); await pg.wait_for_timeout(1400)
                v[r] = await pg.evaluate("() => { const m = document.querySelector('main').innerText.replace(/\\s+/g, ' ').match(/([\\d,]+) piezas? procesadas?/i); return m ? +m[1].replace(/,/g, '') : null; }")
            if v['#finalizadas'] != v['#reportes'] or (esp and v['#finalizadas'] != esp): falla(quien, f'{per}: Terminadas y Por colaborador no dicen lo mismo: {v}, se esperaba {esp}')
        await pg.goto(DEMO + '#finalizadas'); await pg.wait_for_timeout(1200); t = await pg.evaluate("document.querySelector('main').innerText")
        if '2 piezas quedaron pendientes' not in t: falla(quien, 'Terminadas no dice las piezas pendientes')
        enc = await pg.evaluate(ENCIMADOS)
        if enc: falla(quien, 'texto encimado: ' + ', '.join(enc))
        if ancho > 600:   # la tabla se ordena tocando el encabezado
            await pg.evaluate("document.querySelector('[data-fv=l]').click()"); await pg.wait_for_timeout(300); await pg.click('[data-ordt=p]'); a = await pg.evaluate("[...document.querySelector('.rtb').querySelectorAll('tbody td:nth-child(3)')].map(x => parseInt(x.firstChild.textContent))")
            await pg.click('[data-ordt=p]'); z = await pg.evaluate("[...document.querySelector('.rtb').querySelectorAll('tbody td:nth-child(3)')].map(x => parseInt(x.firstChild.textContent))")
            if a != sorted(a, reverse=True) or z != sorted(a): falla(quien, f'la tabla no se ordena por piezas: {a} {z}')
        if errs: falla(quien, 'error JS: ' + errs[0])
        await ctx.close()

# Recalcular un día: sube y baja, solo lo que se deja marcado, y guarda quién y cuánto decía antes
async def recalcular(b):
    quien = 'recalcular'
    ctx, pg, errs = await abre(b, 'encargado')
    d3 = await cambia(pg, """const x = new Date(); x.setHours(10, 0, 0, 0); x.setDate(x.getDate() - 3); const t = +x, l = d.listas.x1 = JSON.parse(JSON.stringify(d.listas.l_martinez)), dia = x.toLocaleDateString('en-CA');
      Object.assign(l, { asignado: 'u_juan', estado: 'finalizada', t0: t, t1: t + 4e5, terminada: t + 5e5 }); l.marcas = { 0: { m: { U: 2 }, h: [{ m: { U: 1 }, pn: d.usuarios.u_juan.nombre, t }, { m: { U: 2 }, pn: d.usuarios.u_juan.nombre, t: t + 3e5 }] }, 1: { m: { N: 1 }, h: [{ m: { N: 1 }, pn: d.usuarios.u_ana.nombre, t: t + 1e5 }] } };
      const k = dia.replace(/-/g, ''); d.prod = { ['u_juan_' + k]: { uid: 'u_juan', n: 'Juan', d: k, pz: 40, cal: 40, act: 9e6 }, ['u_ana_' + k]: { uid: 'u_ana', n: 'Ana', d: k, pz: 1, cal: 1, act: 0 } }; return dia;""")
    await pg.goto(DEMO + '#'); await pg.reload(); await pg.wait_for_timeout(1200); await pg.evaluate("document.querySelector('[data-rcd]').click()"); await pg.wait_for_timeout(300)
    await pg.fill('#rcd', d3); await pg.evaluate("document.querySelector('#rcd').dispatchEvent(new Event('change'))"); await pg.click('#rcok'); await pg.wait_for_timeout(900)
    x = await pg.evaluate("[document.querySelectorAll('.rcp').length, document.querySelectorAll('[data-rc]').length, document.querySelector('#rcr').innerText.replace(/\\s+/g, ' ')]")
    if x[:2] != [2, 1] or '40 pz' not in x[2] or '2 pz' not in x[2]: falla(quien, f'debía ofrecer solo el cambio de Juan (40 a 2): {x}')
    await pg.screenshot(path=f'{OUT}/recalcular.png')
    # si Juan sigue marcando con la ventana abierta, no se le pisa la cuenta: pide calcular otra vez
    async def pone(n):
        r = await cambia(pg, f"const p = Object.values(d.prod).find(x => x.uid === 'u_juan' && x.d === '{d3.replace('-', '')}'); p.pz += {n}; p.cal += {n}; return [p.pz, !!p.rec]")
        await pg.evaluate("new BroadcastChannel('tcdemo').postMessage(1)"); await pg.wait_for_timeout(200); return r   # como si llegara de otro aparato
    await pone(3); await pg.click('#rcok'); await pg.wait_for_timeout(600); x = await pone(0); t = await pg.inner_text('#rcr')
    if x != [43, False] or 'Vuelve a calcular' not in t or await pg.inner_text('#rcok') != 'Calcular': falla(quien, f'no debía guardar encima de piezas nuevas: {x} {t}')
    await pone(-3); await ctx.set_offline(True); await pg.click('#rcok'); await pg.wait_for_timeout(300); t = await pg.inner_text('#rcr'); await ctx.set_offline(False)
    if 'Sin internet' not in t: falla(quien, 'deja calcular sin internet: ' + t)
    await pg.click('#rcok'); await pg.wait_for_timeout(900); await pg.click('#rcok'); await pg.wait_for_timeout(600)
    r = await cambia(pg, "const p = Object.values(d.prod).find(x => x.uid === 'u_juan' && x.rec); return p && [p.pz, p.cal, Math.round(p.act / 6e4), p.rec[0].antes.pz, p.rec[0].por]")
    if r != [2, 2, 5, 40, 'jefe1']: falla(quien, f'no quedó bien guardado o sin registro: {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# Generación: detiene lo que viene mal, suma repetidos y un reintento no crea dos veces la misma lista
async def generacionSegura(b):
    quien = 'generación'; import tempfile
    dir_ = tempfile.mkdtemp()
    def csv(n, filas):
        r = os.path.join(dir_, n); open(r, 'w', encoding='utf-8').write('\n'.join(','.join(map(str, f)) for f in filas)); return r
    fuente = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api-demo.js'), encoding='utf-8').read(); m = "  const id = idFijo || 'l' + uid();"
    if fuente.count(m) != 1: falla(quien, 'cambió crearLista en api-demo.js: hay que ajustar esta prueba'); return
    # globalThis.__corte = en qué lista se corta la señal
    async def conCorte(ruta): await ruta.fulfill(body=fuente.replace(m, "if (globalThis.__corte && !--globalThis.__corte) throw new Error('Se cortó la señal');\n" + m), content_type='text/javascript')
    ctx = await b.new_context(viewport={'width': 1300, 'height': 900}); await ctx.route(re.compile(r'/api-demo\.js'), conCorte)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await entrar(pg, 'encargado')
    await pg.goto(DEMO + '#recibir'); await pg.wait_for_timeout(1200)
    async def bases():
        await pg.set_input_files('#gdf', csv('dommy.csv', [['id_art', 'Marca Price', 'Modelo', 'Color', 'Pasillo', 'Cara', 'Tramo', 'Nivel', 'Division']] + [[1000000 + i, 'M', i, 'NEGRO', i % 9 + 1, 'A', 1, 'B', 'CALZADO' if i % 2 else 'ROPA'] for i in range(12)]))
        await pg.wait_for_function("/12 registros.*cargado/.test(document.querySelector('#gdi').textContent)", timeout=15000)
    await bases()
    # devolución: negativo, texto y decimal se detienen; el repetido se suma; el cero no entra
    await pg.set_input_files('#gqf', csv('dev.csv', [['ID', 'Piezas']] + [[1000001, 2], [1000001, 3], [1000004, -5], [1000005, 'abc'], [1000006, 0], [1000007, 1.5], [1000008, '4 pz']])); await pg.wait_for_timeout(1000)
    r = await pg.evaluate("[document.querySelectorAll('.gmr').length, document.querySelector('#gsend').disabled, document.querySelector('#gk div:last-child b').textContent, document.querySelector('#gqi').textContent]")
    if r[:3] != [3, True, '9'] or 'se sumó' not in r[3]: falla(quien, f'debía detener 3 renglones y sumar 9 piezas: {r}')
    await pg.fill('[data-gm="0"]', '5'); await pg.click('#gmok'); await pg.wait_for_timeout(200); await pg.click('[data-gq="0"]'); await pg.wait_for_timeout(200); await pg.click('[data-gq="0"]'); await pg.wait_for_timeout(200)
    r = await pg.evaluate("[document.querySelectorAll('.gmr').length, document.querySelector('#gsend').disabled, document.querySelector('#gk div:last-child b').textContent, document.querySelectorAll('#gt tbody tr').length]")
    if r != [0, False, '14', 3]: falla(quien, f'ya corregido debía dejar mandar 14 piezas de 3 IDs: {r}')
    for n, filas, txt in (('vacio.csv', [['ID', 'Piezas']], 'no tiene renglones'), ('sinid.csv', [['ID', 'Piezas'], ['', 3]], 'no trae ningún ID')):
        await pg.set_input_files('#gqf', csv(n, filas)); await pg.wait_for_timeout(700); e = await pg.inner_text('#gqe')
        if txt not in e: falla(quien, f'{n}: debía decir «{txt}» y dijo «{e}»')
    malo = os.path.join(dir_, 'mal.xlsx'); open(malo, 'wb').write(b'PK\x03\x04 esto no es excel' * 40); await pg.set_input_files('#gqf', malo); await pg.wait_for_timeout(700)
    if 'dañado' not in await pg.inner_text('#gqe'): falla(quien, 'no avisa que el archivo está dañado: ' + await pg.inner_text('#gqe'))
    # folios de Boutique: el que trae −3 no se carga
    enc = ['id_art', 'an_pedido', 'an_bodega', 'an_di1', 'adec_ta1', 'equiv_ta1']
    folio = lambda f, n=2: csv(f'CELAYA.{f}.csv', [enc] + [[1000001, f, 1, n, 26, 26], [1000002, f, 1, 1, 48, 48]])
    await pg.evaluate("document.querySelector('[data-gsec=rec], [data-gt=rec], [data-gen=rec]')?.click()"); await pg.set_input_files('#rqf', [folio(2056251), folio(2056252, -3)]); await pg.wait_for_timeout(1500)
    r = await pg.evaluate("[document.querySelectorAll('.rqi').length, document.querySelector('#rqe').textContent]")
    if r[0] != 1 or '2056252' not in r[1] or '−3' not in r[1].replace('-3', '−3'): falla(quien, f'el folio con −3 no debía cargarse: {r}')
    # se corta en la segunda lista (el folio trae Calzado y Ropa): al reintentar sale solo la que faltó
    listas = "return Object.values(d.listas).filter(l => l.tipo === 'rec').map(l => [l.cat, l.folios[0], l.asignado])"
    n0 = len(await cambia(pg, listas))
    async def manda(): await pg.evaluate("document.querySelector('#rqgo').click()"); await pg.wait_for_timeout(2600)
    await pg.evaluate("document.querySelector('#rql [data-k]').click()"); await pg.evaluate("document.querySelector('#rqa [data-pa=u_juan]').click()"); await pg.evaluate("globalThis.__corte = 2"); await manda()
    x = await cambia(pg, listas); t = await pg.inner_text('#rql')
    if len(x) != n0 + 1 or 'falta lo demás' not in t: falla(quien, f'al cortarse debía quedar una lista y decir qué falta: {x} {t[-200:]}')
    await manda(); x = await cambia(pg, listas)
    if sorted(c for c, f, a in x if f == '2056251') != ['Calzado', 'Ropa']: falla(quien, f'el reintento duplicó o no completó: {x}')
    # se recarga la página y se vuelve a mandar el mismo folio a la misma persona: pregunta y no lo repite
    await pg.reload(); await pg.wait_for_timeout(1500); await bases(); await pg.set_input_files('#rqf', [folio(2056251)]); await pg.wait_for_timeout(1500)
    await pg.evaluate("document.querySelector('#rql [data-k]').click()"); await pg.evaluate("document.querySelector('#rqa [data-pa=u_juan]').click()"); await pg.evaluate("document.querySelector('#rqgo').click()"); await pg.wait_for_timeout(500)
    if not await pg.locator('#cfsi').is_visible(): falla(quien, 'no pregunta al mandar un folio que ya se mandó')
    else: await pg.click('#cfsi'); await pg.wait_for_timeout(1800)
    y = await cambia(pg, listas)
    if len(y) != len(x): falla(quien, f'se creó otra vez la misma lista: {y}')
    # salió solo Calzado, Juan ya lo terminó y se vuelve a subir el folio: sale Ropa y no se repite Calzado; con todo terminado, no manda nada y lo dice
    async def otraVez():
        await pg.reload(); await pg.wait_for_timeout(1500); await bases(); await pg.set_input_files('#rqf', [folio(2056251)]); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#rql [data-k]').click()"); await pg.evaluate("document.querySelector('#rqa [data-pa=u_juan]').click()"); await pg.evaluate("document.querySelector('#rqgo').click()"); await pg.wait_for_timeout(500); await pg.click('#cfsi'); await pg.wait_for_timeout(1800); return await pg.inner_text('#rql')
    await cambia(pg, "Object.entries(d.listas).forEach(([k, l]) => { if (l.tipo === 'rec' && l.folios[0] === '2056251') { if (l.cat === 'Ropa') delete d.listas[k]; else Object.assign(l, { estado: 'finalizada', terminada: Date.now() }); } })")
    t = await otraVez(); y = sorted(c for c, f, a in await cambia(pg, listas) if f == '2056251')
    if y != ['Calzado', 'Ropa'] or 'Ya había terminado Calzado' not in t: falla(quien, f'debía mandar solo Ropa y decir que Calzado ya estaba: {y} {t[-200:]}')
    await cambia(pg, "Object.values(d.listas).forEach(l => { if (l.tipo === 'rec' && l.folios[0] === '2056251') Object.assign(l, { estado: 'finalizada', terminada: Date.now() }); })")
    t = await otraVez(); y = [c for c, f, a in await cambia(pg, listas) if f == '2056251']
    if len(y) != 2 or 'No se mandó' not in t or 'ya la terminó' not in t: falla(quien, f'con todo terminado no debía mandar nada: {y} {t[-200:]}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# Recolección Pedidos: cada fila del archivo es una pieza; ex_cant_n es la existencia en piso, no las piezas
# Ordenar listas de Boutique y Pedidos (celular, Generación y Monitor) y secuencia de pasillos al surtir ropa
async def ordenListas(b):
    quien = 'orden de listas'; import tempfile
    dir_ = tempfile.mkdtemp()
    def csv(n, filas):
        r = os.path.join(dir_, n); open(r, 'w', encoding='utf-8-sig').write('\n'.join(','.join(map(str, f)) for f in filas)); return r
    async def elige(pg, donde, k):
        await pg.click(f'[data-orden={donde}] [data-ordab]'); await pg.click(f'[data-orden={donde}] [data-ordk={k}]'); await pg.wait_for_timeout(250)
    DATOS = r"""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), t = Date.now(), base = d.listas.l_t1;
      for (const k of Object.keys(d.listas)) if (['rec', 'ped'].includes(d.listas[k].tipo)) delete d.listas[k];
      const mk = (tipo, tienda, fo, tot, min) => ({ ...base, tipo, tienda, mov: tipo === 'ped' ? 'Lista ' + fo : '', folios: [fo], res: { ...base.res, tot, pend: tot, U: 0, B: 0, N: 0 }, creada: t - min * 6e4, creadaMin: undefined });
      Object.assign(d.listas, { l_a: mk('rec', 'MERIDA', '7001', 30, 50), l_b: mk('rec', 'CELAYA', '7002', 12, 40), l_c: mk('rec', 'TOLUCA', '7003', 90, 30), l_p: mk('ped', '', '900010', 5, 20), l_q: mk('ped', '', '900009', 40, 90) });
      localStorage.setItem(K, JSON.stringify(d)); }"""
    # celular del colaborador
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'juan'); await pg.evaluate(INYECTA); await pg.evaluate(DATOS); await pg.goto(DEMO + '#recoleccion'); await pg.reload(); await pg.wait_for_timeout(1500)
    tarj = "[...document.querySelectorAll('#mias .lcard')].map(x => x.dataset.lid).join(' ')"
    await pg.click('[data-mt=bou]'); await pg.wait_for_timeout(300)
    for k, esp in ((None, 'l_b l_a l_c'), ('mas', 'l_c l_a l_b'), ('menos', 'l_b l_a l_c'), ('tza', 'l_c l_a l_b'), ('nue', 'l_c l_b l_a'), ('mas', 'l_c l_a l_b')):
        if k: await elige(pg, 'mis-bou', k)
        r = await pg.evaluate(tarj)
        if r != esp: falla(quien, f'Boutique con «{k or "lo de siempre"}» debía salir {esp} y salió {r}')
    # tocar la que ya está elegida también cierra el menú
    await elige(pg, 'mis-bou', 'mas')
    if await pg.is_visible('#mord .rordm'): falla(quien, 'el menú no se cierra al tocar la opción que ya estaba')
    # el menú abierto no se cierra solo si llega un cambio, se cierra al tocar fuera y no se sale de la pantalla
    await pg.click('[data-ordab]'); await cambia(pg, "d.listas.l_a.res.U = 1; d.listas.l_a.res.pend = 29"); await pg.evaluate("new BroadcastChannel('tcdemo').postMessage(1)"); await pg.wait_for_timeout(500)
    if not await pg.is_visible('#mord .rordm'): falla(quien, 'el menú se cerró solo al llegar un avance')
    if await pg.evaluate("document.documentElement.scrollWidth > innerWidth"): falla(quien, 'el menú se sale de la pantalla del celular')
    await pg.click('h1'); await pg.wait_for_timeout(150)
    if await pg.is_visible('#mord .rordm'): falla(quien, 'el menú no se cierra al tocar fuera')
    await pg.reload(); await pg.wait_for_timeout(1500); r = await pg.evaluate(tarj)
    if r != 'l_c l_a l_b': falla(quien, f'no recordó el orden al volver a abrir: {r}')
    await pg.click('[data-mt=ped]'); await pg.wait_for_timeout(300)
    for k, esp in ((None, 'l_p l_q'), ('mas', 'l_q l_p'), ('menos', 'l_p l_q'), ('num', 'l_q l_p')):
        if k: await elige(pg, 'mis-ped', k)
        r = await pg.evaluate(tarj)
        if r != esp: falla(quien, f'Pedidos con «{k or "lo de siempre"}» debía salir {esp} y salió {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()
    # Monitor y Generación en la computadora
    ctx = await b.new_context(viewport={'width': 1300, 'height': 900}); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'encargado'); await pg.evaluate(INYECTA); await pg.evaluate(DATOS); await pg.reload(); await pg.wait_for_timeout(1500); await pg.click('[data-gm=bou]'); await pg.wait_for_timeout(500)
    folios = "[...document.querySelectorAll('.monn .monr .d.fo b')].map(x => x.textContent).join(' ')"
    for k, esp in (('mas', '7003 7001 7002'), ('menos', '7002 7001 7003'), ('taz', '7002 7001 7003'), ('tza', '7003 7001 7002')):
        await pg.select_option('.mxp [data-mxo]', k); await pg.wait_for_timeout(300); r = await pg.evaluate(folios)
        if r != esp: falla(quien, f'Monitor con «{k}» debía salir {esp} y salió {r}')
    await pg.goto(DEMO + '#recibir'); await pg.wait_for_timeout(1200)
    PAS = ['29', 'OFERTAS 05', 'LENCERÍA 02', 'JEANS PARED 01', 'JEANS PARED 01', 'JEANS PARED 01', 'SEPTIMOS R. COLGADA 03', 'R. COLGADA 02', 'MESA EXH 01', 'MESA 10', 'MESA 02', 'LEVI´S 01', '', 'PASILLO PRINCIPAL', 'ACRILICO ACC 02']
    MAR = {3: 'NAVY STAR', 4: 'FERGINO', 5: 'SEVEN JEANS'}
    await pg.set_input_files('#gdf', csv('dommy.csv', [['id_art', 'Marca Price', 'Modelo', 'Color', 'Pasillo', 'Cara', 'Tramo', 'Nivel', 'Division']] + [[1000000 + i, MAR.get(i, 'M'), i, 'NEGRO', p, 'A' if p else '', 1 if p else '', 'B' if p else '', 'ROPA'] for i, p in enumerate(PAS)]))
    await pg.wait_for_function(f"/{len(PAS)} registros.*cargado/.test(document.querySelector('#gdi').textContent)", timeout=15000)
    enc = ['id_art', 'an_pedido', 'an_bodega', 'an_di1', 'adec_ta1', 'equiv_ta1']
    await pg.click('[data-gt=bou]')
    await pg.set_input_files('#rqf', [csv('MERIDA.2056251.csv', [enc] + [[1000000 + i, 2056251, 1, 1, 'CH', 'CH'] for i in range(len(PAS))]), csv('CELAYA.2056300.csv', [enc, [1000001, 2056300, 1, 90, 'CH', 'CH']]), csv('CELAYA.2056299.csv', [enc, [1000001, 2056299, 1, 3, 'CH', 'CH']])]); await pg.wait_for_timeout(1500)
    fila = "[...document.querySelectorAll('#rql .rqi b')].map(x => x.textContent.trim()).join(' | ')"
    for k, esp in ((None, 'Folio 2056251 | Folio 2056300 | Folio 2056299'), ('taz', 'Folio 2056299 | Folio 2056300 | Folio 2056251'), ('mas', 'CELAYA · Folio 2056300 | MERIDA · Folio 2056251 | CELAYA · Folio 2056299'), ('menos', 'CELAYA · Folio 2056299 | MERIDA · Folio 2056251 | CELAYA · Folio 2056300')):
        if k: await elige(pg, 'gen-bou', k)
        r = await pg.evaluate(fila)
        if r != esp: falla(quien, f'Generación con «{k or "lo de siempre"}» debía salir {esp} y salió {r}')
    # con filtros que no coinciden no queda un grupo vacío
    await pg.set_input_files('#rqf', csv('TOLUCA.2056400.csv', [enc, [1999999, 2056400, 1, 2, 'CH', 'CH']])); await pg.wait_for_timeout(1200)
    await pg.click('#rql [data-ft=TOLUCA]'); await pg.click('#rql [data-fc=Ropa]'); await pg.wait_for_timeout(200)
    if await pg.locator('#rql .rqh').count() or 'Ningún folio con esos filtros' not in await pg.inner_text('#rql'): falla(quien, 'con filtros sin coincidencias queda un grupo vacío')
    await pg.click('#rql [data-ft=""]'); await pg.click('#rql [data-fc=""]'); await pg.wait_for_timeout(200)
    # marcar con las listas ordenadas marca la que se tocó, y la lista sale en la secuencia de surtido
    await pg.locator('#rql .rqi', has_text='2056251').locator('[data-k]').check(); await pg.click('#rqa [data-pa=u_juan]'); await pg.click('#rqgo'); await pg.wait_for_timeout(2600)
    r = await cambia(pg, "const l = Object.values(d.listas).find(l => l.folios && l.folios[0] === '2056251'); return l && l.D.l.map((x, i) => ((x[0] || [])[0] || '-') + (/JEANS P/.test((x[0] || [])[0]) ? ' ' + l.D.r[i][5] : ''))")
    sec = ['MESA 02', 'MESA 10', 'MESA EXH 01', 'R. COLGADA 02', 'SEPTIMOS R. COLGADA 03', 'JEANS PARED 01 SEVEN JEANS', 'JEANS PARED 01 FERGINO', 'JEANS PARED 01 NAVY STAR', 'LENCERÍA 02', 'LEVI´S 01', 'OFERTAS 05', '29', 'PASILLO PRINCIPAL', 'ACRILICO ACC 02', '-']
    if r != sec: falla(quien, f'la lista de ropa no siguió la secuencia de surtido: {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()
    # el Circuito recorre igual
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'juan'); await pg.evaluate(INYECTA)
    await pg.evaluate(r"""() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)); for (const k of Object.keys(d.listas)) if (d.listas[k].tipo === 'rec' && !['l_t1', 'l_t2'].includes(k)) delete d.listas[k];
      const p = (k, L) => { d.listas[k].D.l = L.map(x => [x]); }; p('l_t1', [['07', 'A', '4', 'C', 'NAVE B'], ['R. COLGADA 01', 'A', '1', 'A', '']]); p('l_t2', [['MESA 05', 'A', '1', 'A', 'NAVE A']]); localStorage.setItem(K, JSON.stringify(d)); }""")
    await pg.goto(DEMO + '#circuito'); await pg.reload(); await pg.wait_for_timeout(2000); r = await pg.evaluate("[...document.querySelectorAll('.cp .cph b')].map(x => x.textContent)")
    if [x.split(' · ')[-1] for x in r] != ['MESA 05', 'R. COLGADA 01', 'Pasillo 07']: falla(quien, f'el Circuito no siguió la secuencia de surtido: {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

# Recorrido de calzado por naves: 01 a 31, BEBES, 32 a 45, IMP, Pasillo Principal, barcos, islas y luego lo demás. Principal = pasillo fijo si lo hay
async def secuenciaNaves(b):
    quien = 'secuencia por naves'; import tempfile
    dir_ = tempfile.mkdtemp()
    def csv(n, filas):
        r = os.path.join(dir_, n); open(r, 'w', encoding='utf-8-sig').write('\n'.join(','.join('"%s"' % x for x in f) for f in filas)); return r
    SEC = [('7', 'A'), ('31', 'A'), ('BEBES 01', 'A'), ('BEBES 09', 'A'), ('32', 'A'), ('45', 'A'), ('IMP 01', 'A'), ('IMP 08', 'A'), ('PASILLO PRINCIPAL', 'CABECERA'), ('PASILLO PRINCIPAL', 'BARCO'), ('PASILLO PRINCIPAL', 'ISLA'), ('BARCO IMP 01', 'A'), ('ISLA OUTLET 01', 'A'), ('BOTADERO OFERTA', 'A'), ('OFERTA CALZADO', 'A'), ('OUTLET', 'A'), ('VENTA FLASH', 'A')]
    esp = [(p if len(p) > 1 else '0' + p) + ' ' + c for p, c in SEC]; rev = list(range(len(SEC)))[::-1]; rev = rev[1::2] + rev[::2]
    ctx = await b.new_context(viewport={'width': 1300, 'height': 900}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await entrar(pg, 'encargado')
    await pg.goto(DEMO + '#recibir'); await pg.wait_for_timeout(1200)
    # tres IDs con dos ubicaciones: manda el pasillo con número, luego BEBES o IMP, y Pasillo Principal solo si no hay otra
    DOS = ['PASILLO PRINCIPAL, 1', 'TOONS, BEBES 03', 'OUTLET, VENTA FLASH']
    await pg.set_input_files('#gdf', csv('dommy.csv', [['id_art', 'Marca Price', 'Modelo', 'Color', 'Pasillo', 'Cara', 'Tramo', 'Nivel', 'Division']] + [[1000000 + i, 'M', i, 'NEGRO', p, c, 1, 'B', 'CALZADO'] for i, (p, c) in enumerate(SEC)] + [[1000100 + i, 'M', i, 'NEGRO', p, 'A', 1, 'B', 'CALZADO'] for i, p in enumerate(DOS)]))
    await pg.wait_for_function(f"/{len(SEC) + len(DOS)} registros.*cargado/.test(document.querySelector('#gdi').textContent)", timeout=15000)
    async def devol(ids, nom):
        await pg.set_input_files('#gqf', csv(nom, [['ID', 'Piezas']] + [[i, 1] for i in ids])); await pg.wait_for_timeout(900)
        return await pg.evaluate("[...document.querySelectorAll('#gt tbody tr')].map(r => (r.innerText.match(/10000\\d\\d|10001\\d\\d/) || [''])[0])")
    r = await devol([1000000 + i for i in rev], 'dev.csv')
    if r != [str(1000000 + i) for i in range(len(SEC))]: falla(quien, f'Devolución de Calzado no siguió las naves: {[esp[int(x) - 1000000] for x in r if x]}')
    r = await devol([1000102, 1000101, 1000100], 'dos.csv'); t = await pg.inner_text('#gt tbody')
    if r != ['1000100', '1000101', '1000102']: falla(quien, f'la ubicación principal no fue el pasillo fijo: {r} {t[:300]}')
    # en ropa no cambia: entre una mesa y BEBES se queda la primera que trae la base
    r = await pg.evaluate("async () => { const { crearMotor } = await import('./generacion.js'), R = d => ({ id_art: '1', Pasillo: 'MESA 05, BEBES 01', Cara: 'A', Tramo: '1', Nivel: 'B', Division: d }), DB = { headers: Object.keys(R('')), rows: [R('ROPA'), R('CALZADO')], idCol: 'id_art' }, ub = new Map([['1', [['NAVE A', 'MESA 05', 'CARA A', 'B', 'TRAMO 1'], ['NAVE B', 'BEBES 01', 'CARA A', 'B', 'TRAMO 1']]]]), m = crearMotor(DB, ub, new Map()); return DB.rows.map(x => m.resolveLoc(x)[0][0]); }")
    if r != ['MESA 05', 'BEBES 01']: falla(quien, f'la ubicación principal de ropa cambió: {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()
    # Bodegas pendientes y Circuito: el mismo recorrido
    L = [[esp[i].rsplit(' ', 1)[0], esp[i].rsplit(' ', 1)[1], '1', 'B', ''] for i in rev]
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    await entrar(pg, 'juan'); await pg.evaluate(INYECTA)
    pon = f"""const L = {json.dumps(L)}, l = d.listas.l_t1; for (const k of Object.keys(d.listas)) if (d.listas[k].tipo === 'rec' && k !== 'l_t1') delete d.listas[k];
      l.D.r = L.map((x, i) => [String(1000000 + i), '25', '1', 'MERIDA', '4417', 'M', '1', 'NEGRO']); l.D.l = L.map(x => [x]); for (const k of ['f', 's', 'u', 'cv']) l.D[k] = L.map(() => k === 'f' ? 1 : k === 'cv' ? null : ''); l.ids = L.length; l.res = {{ ...l.res, tot: L.length, pend: L.length, ids: L.length, idsPend: L.length }};"""
    await cambia(pg, pon); await pg.goto(DEMO + '#circuito'); await pg.reload(); await pg.wait_for_timeout(1800)
    r = await pg.evaluate("[...document.querySelectorAll('.cp .cph b')].map(x => x.textContent.replace('Pasillo ', ''))"); e = list(dict.fromkeys(x.rsplit(' ', 1)[0] for x in esp))
    if r != e: falla(quien, f'el Circuito no siguió las naves: {r}')
    r = await pg.evaluate(f"""async () => {{ const {{ comparaUbic }} = await import('./orden.js'), L = {json.dumps(L)}; return L.map(x => x).sort(comparaUbic).map(x => x[0] + ' ' + x[1]); }}""")
    if r != esp: falla(quien, f'comparaUbic no da el recorrido: {r}')
    await cambia(pg, "const l = d.listas.l_t1; Object.assign(l, { tipo: undefined, titulo: 'BODEGAS PENDIENTES', mov: 'BODEGAS' }); delete l.D.modo; l.D.t = 'BODEGAS PENDIENTES'; l.D.c = l.D.c.map(c => c === 'TIENDA' ? 'ORIGEN' : c)")
    await pg.goto(LISTA('l_t1')); await pg.wait_for_timeout(1800)
    r = await pg.evaluate("""() => { const t = document.body.innerText, R = [...document.querySelectorAll('[data-i]')].map(x => +x.dataset.i).filter(i => i >= 0); return [...new Set(R)]; }"""); r = [L[i][0] + ' ' + L[i][1] for i in r if i < len(L)]
    if r != esp: falla(quien, f'Bodegas pendientes no siguió las naves: {r}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

async def generacionPedidos(b):
    quien = 'generación pedidos'; import tempfile
    dir_ = tempfile.mkdtemp()
    def csv(n, filas):
        r = os.path.join(dir_, n); open(r, 'w', encoding='utf-8').write('\n'.join(','.join(map(str, f)) for f in filas)); return r
    enc = ['ti_desc_str', 'pc_num_n', 'id_art', 'mar_desc_str', 'mp_desc_str', 'ar_estilo_str', 'col_desc_str', 'ta_cve_n', 'ls_num_n', 'ex_cant_n']
    fila = lambda ti, pe, i, ta, ex, li: [ti, pe, i, 'PROV', 'MARCA', '55', 'NEGRO', ta, li, ex]
    A = csv('900001.csv', [enc] + [fila('TUXTLA', 11, 1000001, 3, 32, 900001)] * 2 + [fila('TUXTLA', 12, 1000001, 3, 32, 900001), fila('CELAYA', 13, 1000002, 1.5, '', 900001), fila('CELAYA', 13, 1000003, 5, 0, 900001)])
    B = csv('900002.csv', [enc, fila('XALAPA', 21, 1000004, 2, 7, 900002), fila('XALAPA', 21, 1000005, 2, 7, 900002)])
    ctx = await b.new_context(viewport={'width': 1300, 'height': 900}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await entrar(pg, 'encargado')
    await pg.goto(DEMO + '#recibir'); await pg.wait_for_timeout(1000); await pg.evaluate("document.querySelector('[aria-controls=gp-ped], [data-gsec=ped], [data-gt=ped], [data-gen=ped]')?.click()")
    async def sube(*f): await pg.set_input_files('#pqf', list(f)); await pg.wait_for_timeout(1300)
    # un folio de Boutique o un archivo con una fila sin ID no se cargan
    await sube(csv('CELAYA.1.csv', [['id_art', 'an_pedido', 'an_di1'], [1000001, 1, 2]]), csv('900003.csv', [enc, fila('XALAPA', 21, '', 2, 7, 900003), fila('XALAPA', 21, 1000005, 2, 7, 900003)]))
    e = await pg.inner_text('#pqe')
    if 'folio de Boutique' not in e or 'sin ID' not in e or await pg.locator('#pql .rqi').count(): falla(quien, f'debía rechazar los dos archivos: {e}')
    await sube(A, B); t = await pg.text_content('#pql')
    if '3 IDs · 5 piezas' not in t or '2 IDs · 2 piezas' not in t or 'TUXTLA 3 · CELAYA 2' not in t: falla(quien, f'cada fila debía contar como una pieza: {t}')
    pide = "return Object.entries(d.listas).filter(([, l]) => l.tipo === 'ped' && l.folios.some(f => /^9000/.test(f))).map(([k, l]) => [l.folios.join(), l.asignado, l.res.tot, l.ids, k]).sort()"
    async def manda():
        for i in range(await pg.locator('#pql [data-k]:not(:disabled)').count()): await pg.locator('#pql [data-k]:not(:disabled)').nth(i).check()
        await pg.click('#pqa [data-pa=u_juan]'); await pg.click('#pqgo'); await pg.wait_for_timeout(400)
    await manda(); await pg.wait_for_timeout(1500); x = await cambia(pg, pide)
    if [y[:4] for y in x] != [['900001', 'u_juan', 5, 4], ['900002', 'u_juan', 2, 2]]: falla(quien, f'debía mandar una lista por número: {x}')
    # la misma lista otra vez: pregunta y no la repite
    await sube(A); await manda()
    if not await pg.locator('#cfsi').is_visible(): falla(quien, 'no pregunta al mandar una lista que ya se mandó')
    else: await pg.click('#cfsi'); await pg.wait_for_timeout(1500)
    if len(await cambia(pg, pide)) != 2: falla(quien, 'se creó otra vez la misma lista')
    # en la lista se ve el pedido, la tienda y la existencia en piso que traía el archivo
    if x:
        await pg.goto(DEMO.replace('index.html?demo=1', 'lista.html?demo=1&id=' + x[0][4])); await pg.wait_for_timeout(1800); t = re.sub(r'\s+', ' ', await pg.inner_text('body'))
        for y in ('RECOLECCIÓN PEDIDOS', 'Tienda Pedido', '2 1000001 3 NEGRO MARCA 55 TUXTLA 11 32 pz', '1 1000001 3 NEGRO MARCA 55 TUXTLA 12 32 pz'):
            if y not in t: falla(quien, f'en la lista falta «{y}»: {t[:600]}')
    if errs: falla(quien, 'error JS: ' + errs[0])
    await ctx.close()

async def actualizacionCompleta(b):
    # Servidor propio que corta la conexión en los archivos que se le digan (como datos móviles a medias).
    import threading, http.server, functools
    corta, vistos = set(), []
    class S(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self):
            r = self.path.split('?')[0]; vistos.append(r)
            if r in corta: self.close_connection = True; self.connection.close(); return
            if r == '/sw.js':   # sin el otro servidor: con señal a medias tampoco contesta (y una versión ya publicada sí se bajaría de ahí)
                t = open(os.path.join(self.directory, 'sw.js'), encoding='utf-8').read().replace('https://cdn.jsdelivr.net/gh/', 'http://localhost:9/').encode()
                self.send_response(200); self.send_header('Content-Type', 'text/javascript'); self.send_header('Content-Length', str(len(t))); self.end_headers(); self.wfile.write(t); return
            super().do_GET()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')))
    srv.handle_error = lambda *a: None
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://localhost:{srv.server_address[1]}/'
    LEC, FIR = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js', 'https://www.gstatic.com/firebasejs/10.0.0/x.js'
    ctx = await b.new_context(); pg = await ctx.new_page(); await pg.goto(base + 'version.json')
    try:
        # una versión anterior en el teléfono, con el lector y Firebase ya guardados
        await pg.evaluate("async ([l, f]) => { const c = await caches.open('tc-v1'); await c.put(l, new Response('lector')); await c.put(f, new Response('fire')); await c.put('./index.html', new Response('vieja')); }", [LEC, FIR])
        instala = """async () => { const r = await navigator.serviceWorker.register('./sw.js'), w = r.installing || r.waiting || r.active;
          return new Promise(ok => { const v = () => ['activated', 'redundant'].includes(w.state) && ok(w.state); w.onstatechange = v; v(); }); }"""
        corta.add('/lista.js'); r = await pg.evaluate(instala); k = await pg.evaluate("async () => (await caches.keys()).includes('tc-v1')")
        if r != 'redundant' or not k: falla('actualización', f'con un archivo sin bajar debía quedarse la versión anterior ({r}, anterior guardada: {k})')
        corta.clear(); r = await pg.evaluate(instala); n = vistos.count('/index.html')
        if r != 'activated': falla('actualización', f'al volver la señal no terminó de instalarse ({r})')
        if n != 1: falla('actualización', f'lo ya bajado se volvió a pedir ({n} veces index.html)')
        r = await pg.evaluate("""async ([l, f]) => { const t = async (c, u) => { const m = await (await caches.open(c)).match(u); return m ? m.text() : ''; }, v = (await caches.keys()).filter(x => /^tc-v/.test(x));
          return [v.includes('tc-v1'), await t('tc-libs', l), await t(v[0], f)]; }""", [LEC, FIR])
        if r != [False, 'lector', 'fire']: falla('actualización', f'el lector de etiquetas o Firebase no se conservaron: {r}')
        await pg.wait_for_function('navigator.serviceWorker.controller')
        # un archivo que no llega falla de verdad; no se entrega la página principal en su lugar
        corta.add('/README.md'); antes = vistos.count('/README.md')
        r = await pg.evaluate("fetch('./README.md').then(async r => (await r.text()).slice(0, 60), () => 'sin archivo')")
        if r != 'sin archivo': falla('actualización', f'un archivo que falta se entregó como otra cosa: {r}')
        if vistos.count('/README.md') - antes < 2: falla('actualización', 'el archivo que falta no se pidió otra vez')
        corta.clear(); r = await pg.evaluate("fetch('./README.md').then(r => r.ok, () => false)")
        if not r: falla('actualización', 'el archivo no llegó al volver la señal')
        # y otra página sí abre la principal
        corta.add('/otra.html'); await pg.goto(base + 'otra.html'); t = await pg.content()
        if 'Tiendas Comunidad' not in t: falla('actualización', 'sin señal, otra página ya no abre la principal')
    finally:
        await ctx.close(); srv.shutdown()

# Datos móviles "a medias": la revisión de sw.js que hace el navegador se queda colgada (no falla ni contesta) y detiene cualquier
# otra instalación. La versión nueva debe entrar de todos modos, sin que nadie toque nada.
# sin_github: además nada del sitio contesta (así pasa con datos de Telcel) y la versión tiene que bajar del otro servidor (ESPEJO en sw.js y salud.js).
async def actualizacionColgada(b, sin_github=False):
    import threading, http.server, functools
    raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); q = 'actualización sin llegar a GitHub' if sin_github else 'actualización con la revisión colgada'; ESP = 'https://cdn.jsdelivr.net/gh/tiendas-comunidad/devoluciones-tc@'
    v = int(re.search(r'APPV = (\d+)', open(os.path.join(raiz, 'version.js'), encoding='utf-8').read()).group(1)); est, suelta = {'nueva': False, 'colgadas': 0}, threading.Event()
    class S(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def guess_type(self, p): return 'text/plain' if self.esp and p.endswith('.html') else super().guess_type(p)   # así manda jsDelivr el html
        def do_GET(self):
            r = self.path.split('?')[0]; esp = self.esp = r.startswith('/espejo@')
            if esp:
                ref, r = r[8:].split('/', 1); r = '/' + r; self.path = r
                if ref != ('main' if r == '/version.json' else f'version-{v + 1}'): self.send_error(404); return
            if est['nueva'] and not esp and (sin_github or r == '/sw.js' and '?t=' not in self.path): est['colgadas'] += 1; suelta.wait(120); self.close_connection = True; return
            if r in ('/sw.js', '/salud.js') or est['nueva'] and r in ('/version.js', '/version.json'):
                t = open(raiz + r, encoding='utf-8').read()
                if r in ('/sw.js', '/salud.js') and ESP not in t: falla(q, f'{r} ya no trae el otro servidor')
                t = t.replace(ESP, f'http://localhost:{self.server.server_address[1]}/espejo@')
                if est['nueva']: t = t.replace(f"'tc-v{v}'", f"'tc-v{v + 1}'").replace(f'APPV = {v};', f'APPV = {v + 1};').replace(f'"v": {v}', f'"v": {v + 1}')
                t = t.encode()
                self.send_response(200); self.send_header('Content-Type', 'text/javascript'); self.send_header('Content-Length', str(len(t))); self.end_headers(); self.wfile.write(t); return
            super().do_GET()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory=raiz)); srv.daemon_threads = True; srv.handle_error = lambda *a: None
    threading.Thread(target=srv.serve_forever, daemon=True).start(); base = f'http://localhost:{srv.server_address[1]}/'
    ctx = await b.new_context(); pg = await ctx.new_page(); APP = "import('./version.js').then(m => m.APPV)"
    try:
        await pg.goto(base + 'index.html?demo=1'); await pg.evaluate("navigator.serviceWorker.register('./sw.js')"); await pg.wait_for_function('navigator.serviceWorker.controller')
        await pg.evaluate("caches.open('tc-v1').then(c => c.put('https://www.gstatic.com/firebasejs/10.0.0/x.js', new Response('fire')))")
        est['nueva'] = True; await pg.evaluate("window.__n = 0; addEventListener('tc:nueva', () => window.__n++); navigator.serviceWorker.getRegistration().then(r => { r.update().catch(() => {}); })"); await pg.wait_for_timeout(500)
        if not est['colgadas']: falla(q, 'la prueba no dejó colgada la revisión del navegador')
        await pg.evaluate("dispatchEvent(new Event('online'))")
        try: await pg.wait_for_function('window.__n', timeout=75000 if sin_github else 30000)
        except Exception: falla(q, 'la versión nueva no se descargó'); return
        await pg.reload(); n = await pg.evaluate(APP)
        if n != v + 1: falla(q, f'al volver a abrir debía estar la {v + 1} y está la {n}')
        r = await pg.evaluate("async () => { const k = (await caches.keys()).filter(x => /^tc-v\\d/.test(x)), m = await (await caches.open(k[0])).match('https://www.gstatic.com/firebasejs/10.0.0/x.js'); return [k, m ? await m.text() : '']; }")
        if r != [[f'tc-v{v + 1}'], 'fire']: falla(q, f'debía quedar solo la versión nueva, con Firebase conservado: {r}')
        await ctx.set_offline(True); await pg.reload(); n = await pg.evaluate(APP); await ctx.set_offline(False)
        if n != v + 1: falla(q, f'sin señal abre la {n} y no la {v + 1}')
    finally:
        suelta.set(); await ctx.close(); srv.shutdown()


# Generación en PC: tres columnas, mandar la devolución de un toque, lo mandado hoy y la tabla de folios. En el celular sigue la columna de siempre
async def generacionColumnas(b):
    import tempfile; dir_ = tempfile.mkdtemp()
    def csv(n, filas):
        r = os.path.join(dir_, n); open(r, 'w', encoding='utf-8').write('\n'.join(','.join(map(str, f)) for f in filas)); return r
    dom = csv('dommy.csv', [['id_art', 'Marca Price', 'Modelo', 'Color', 'Pasillo', 'Cara', 'Tramo', 'Nivel', 'Division']] + [[1000000 + i, 'M', i, 'NEGRO', i % 9 + 1, 'A', 1, 'B', 'CALZADO' if i % 2 else 'ROPA'] for i in range(40)])
    dev = csv('77001.csv', [['ID', 'Piezas'], [1000001, 2], [1000002, 3]]); malo = csv('77002.csv', [['ID', 'Piezas'], [1000001, -2], [1000002, 3]])
    fol = [csv(f'{t}.{n}.csv', [['id_art', 'an_pedido', 'adec_ta1', 'an_di1']] + [[1000000 + i, n, 3, 2] for i in range(4)]) for t, n in [('MERIDA', 2057000 + k) for k in range(16)] + [('COATZACOALCOS', 2057100)]]
    caja = "s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width ? [Math.round(r.left), Math.round(r.right), Math.round(r.top)] : null; }"
    for ancho in (1870, 1366, 390):
        q = f'generación en columnas {ancho}px'; cel = ancho < 600
        ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=cel, has_touch=cel); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await entrar(pg, 'encargado')
        await pg.goto(DEMO + '#recibir'); await pg.wait_for_timeout(1200); await pg.set_input_files('#gdf', dom)
        await pg.wait_for_function("/40 registros.*cargado/.test(document.querySelector('#gdi').textContent)", timeout=15000)
        if await pg.is_visible('#ghoy') == cel: falla(q, 'lo mandado hoy solo debe verse en PC')
        if not cel and '40 IDs' not in await pg.inner_text('#gfec'): falla(q, 'Bases no dice la fecha del DOMMY: ' + await pg.inner_text('#gfec'))
        await pg.set_input_files('#gqf', malo); await pg.wait_for_timeout(900)
        if cel:
            if await pg.is_visible('#gder') or not await pg.is_visible('#gsend'): falla(q, 'en el celular debe seguir «Preparar para asignar»')
        else:
            await pg.click('#gder [data-pa=u_juan]')
            if not await pg.is_disabled('#gmand'): falla(q, 'deja mandar una devolución con piezas negativas')
            await pg.set_input_files('#gqf', dev); await pg.wait_for_timeout(900)
            if not await pg.is_disabled('#gmand'): falla(q, 'al subir otra devolución debe volver a pedir a quién se manda')
            await pg.click('#gder [data-pa=u_juan]'); await ctx.set_offline(True)
            for _ in range(2): await pg.click('#gmand'); await pg.wait_for_timeout(300)
            if 'Sin internet' not in await pg.inner_text('#gerr') or await pg.locator('#gcwd .rc').count(): falla(q, 'sin internet, Mandar debe avisar sin dejar tarjetas por mandar')
            await ctx.set_offline(False)
            if await pg.is_visible('#ghoy') or await pg.is_visible('#gsend'): falla(q, 'con el archivo cargado sobran cosas en pantalla')
            iz, ce, de = [await pg.evaluate(caja, s) for s in ('#gp-dev .giz', '#gres', '#gder')]
            if not (iz and ce and de and iz[1] <= ce[0] and (ce[1] <= de[0] if ancho > 1480 else de[1] <= ce[0])): falla(q, f'las columnas se enciman: {iz} {ce} {de}')
            for _ in range(2): await pg.click('#gmand'); await pg.wait_for_timeout(1800)   # dos veces: no se repite
            n = await cambia(pg, "return Object.values(d.listas).filter(l => l.asignado === 'u_juan' && l.res && l.res.tot === 5 && l.ids === 2).length")
            if n != 1: falla(q, f'mandar la devolución dos veces debía dejar una lista y hay {n}')
            if 'Enviada a Juan' not in await pg.inner_text('#gcwd'): falla(q, 'no se ve que la devolución ya se mandó')
        await pg.click('[data-gt=bou]'); await pg.set_input_files('#rqf', fol); await pg.wait_for_timeout(1800)
        enc = await pg.evaluate(ENCIMADOS)
        if enc: falla(q, 'texto encimado: ' + ', '.join(enc))
        if await pg.evaluate('document.documentElement.scrollWidth') > ancho: falla(q, 'la página se sale de lado')
        if await pg.is_visible('.rqhd') == cel: falla(q, 'la tabla de folios solo debe salir en PC')
        if not cel:
            # al marcar un folio de hasta abajo, la tabla no regresa al principio
            await pg.locator('#rql [data-k]').last.check(); await pg.wait_for_timeout(200)
            if not await pg.evaluate("document.querySelector('#rql .gsc').scrollTop"): falla(q, 'al marcar un folio la tabla se regresa al principio')
            if '1 folio' not in await pg.inner_text('#rqa .gcta') or '8 piezas' not in await pg.inner_text('#rqa .gcta'): falla(q, 'la cuenta de lo marcado no cuadra: ' + await pg.inner_text('#rqa .gcta'))
            await pg.click('#rqa [data-pa=u_juan]'); await pg.click('#rqgo'); await pg.wait_for_timeout(2200)
            await pg.reload(); await pg.wait_for_timeout(1800); t = await pg.inner_text('#ghoy')
            if 'Mandado hoy' not in t or '2057100' not in t or 'COATZACOALCOS' not in t or 'Juan' not in t: falla(q, 'lo mandado hoy no trae el folio que se acaba de mandar: ' + t)
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()

# Con las fotos tardando, subir otro archivo después de tocar Mandar no cambia lo que se manda
async def mandarSinCambios(b):
    import tempfile; dir_ = tempfile.mkdtemp(); q = 'mandar mientras se sube otro archivo'
    def csv(n, t):
        r = os.path.join(dir_, n); open(r, 'w', encoding='utf-8').write(t); return r
    dom = csv('dommy.csv', 'id_art,Modelo,Pasillo\n' + ''.join(f'{1000000 + i},{i},1\n' for i in range(9)))
    una, otra = csv('77001.csv', 'ID,Piezas\n1000001,2\n1000002,3\n'), csv('77002.csv', 'ID,Piezas\n1000003,-2\n1000004,7\n')
    ctx = await b.new_context(viewport={'width': 1870, 'height': 860}, service_workers='block'); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    a = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'api-demo.js'), encoding='utf-8').read(); f = 'export async function fotosArt(ids) {'
    if f not in a: falla(q, 'cambió fotosArt en api-demo.js')
    async def lento(ruta): await ruta.fulfill(body=a.replace(f, f + ' await espera(1500);'), content_type='text/javascript')
    await ctx.route('**/api-demo.js*', lento); await entrar(pg, 'encargado'); await pg.goto(DEMO + '#recibir'); await pg.wait_for_timeout(1200); await pg.set_input_files('#gdf', dom)
    await pg.wait_for_function("/9 registros.*cargado/.test(document.querySelector('#gdi').textContent)", timeout=15000)
    await pg.set_input_files('#gqf', una); await pg.wait_for_timeout(900); await pg.click('#gder [data-pa=u_juan]'); await pg.click('#gmand'); await pg.set_input_files('#gqf', otra); await pg.wait_for_timeout(3200)
    l = await cambia(pg, "return Object.values(d.listas).filter(l => l.asignado === 'u_juan' && /7700/.test(JSON.stringify([l.titulo, l.mov, l.key]))).map(l => [l.key, l.res.tot])")
    if l != [['Lista 77001', 5]]: falla(q, f'debía salir la 77001 con 5 pz y salió {l}')
    if not await pg.is_disabled('#gmand') or 'Corrige' not in await pg.inner_text('#gmand'): falla(q, 'el archivo nuevo con error debía quedar sin poder mandarse')
    if errs: falla(q, 'error JS: ' + errs[0])
    await ctx.close()

# Solicitudes de contraseña: renglón fijo en Equipo, pendientes y vencidas por atender, historial y aviso si falla la conexión
async def solicitudesClave(b):
    for ancho in (390, 1300):
        q = f'solicitudes de contraseña {ancho}px'; movil = ancho < 600
        ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, is_mobile=movil, has_touch=movil); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await entrar(pg, 'encargado'); await pg.goto(DEMO + '#personas'); await pg.wait_for_timeout(1200)
        if 'Ninguna por atender' not in await pg.inner_text('#clavr'): falla(q, 'el renglón de Equipo no sale cuando no hay ninguna: ' + await pg.inner_text('#clavr'))
        await pg.evaluate("() => { const K = 'tcdemo:v2', d = JSON.parse(localStorage.getItem(K)), M = 6e4, p = (u, estado, h, por) => ({ tok: 't', uid: 'u_' + u, usuario: u, nombre: d.usuarios['u_' + u].nombre, estado, creado: Date.now() - h * M, por }); d.sols = { a: p('juan', 'pendiente', 4), b: p('ana', 'pendiente', 90), c: p('pedro', 'usada', 1500, 'Encargado') }; localStorage.setItem(K, JSON.stringify(d)); }")
        await pg.reload(); await pg.wait_for_timeout(2000)
        if await pg.is_visible('#sldes'): await pg.click('#sldes')
        if '1 por autorizar · 1 vencida' not in await pg.inner_text('#clavr'): falla(q, 'el renglón no cuenta las pendientes y vencidas: ' + await pg.inner_text('#clavr'))
        await pg.click('#clavr a'); await pg.wait_for_timeout(900); t = await pg.inner_text('#clav')
        if 'Juan Pérez' not in t or 'vence en 26 min' not in t or 'Venció sin respuesta' not in t or 'Pedro' in t: falla(q, 'Por atender no muestra lo que debe: ' + t)
        enc = await pg.evaluate(ENCIMADOS)
        if enc: falla(q, 'texto encimado: ' + ', '.join(enc))
        await pg.click('[data-cla=si]'); await pg.wait_for_timeout(700)
        await pg.click('[data-cla=nueva]'); await pg.wait_for_timeout(300); await pg.fill('#ecl', 'nueva123'); await pg.click('#ecb'); await pg.wait_for_timeout(1200)
        if 'Ninguna por atender' not in await pg.inner_text('#clav'): falla(q, 'al contestarlas siguen por atender: ' + await pg.inner_text('#clav'))
        await pg.click('[data-clt=h]'); await pg.wait_for_timeout(300); t = await pg.inner_text('#clav')
        for x in ('Autorizada por Encargado · falta que la cambie', 'Venció · contraseña nueva puesta por Encargado', 'Autorizada por Encargado · ya la cambió'):
            if x not in t: falla(q, f'el historial no dice «{x}»: ' + t)
        if errs: falla(q, 'error JS: ' + errs[0])
        await ctx.close()
        # si el servicio falla se dice, no parece que no haya solicitudes; y con el servicio anterior (sin historial) sirven las pendientes
        for cuerpo, espera in (("throw new Error('No hay conexión con el servicio.');", 'No hay conexión'), ("return { sols: [], hist: null };", 'todavía no está disponible')):
            ctx = await b.new_context(viewport={'width': ancho, 'height': 860}, service_workers='block'); pg = await ctx.new_page()
            async def cambia(r):
                x = await (await r.fetch()).text(); await r.fulfill(content_type='text/javascript', body=x.replace('export async function solicitudes() {', 'export async function solicitudes() { ' + cuerpo, 1))
            await pg.route('**/api-demo.js*', cambia); await entrar(pg, 'encargado'); await pg.goto(DEMO + '#solicitudes'); await pg.wait_for_timeout(1200)
            if await pg.locator('[data-clt=h]').count(): await pg.click('[data-clt=h]'); await pg.wait_for_timeout(200)
            t = await pg.inner_text('main')
            if espera not in t: falla(q, f'no avisa «{espera}»: ' + t)
            await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for u in RUTAS:
            for ancho in (390, 1300):
                print('·', u, ancho); await pantallas(b, u, ancho)
        print('· flujos'); await flujos(b)
        print('· circuito'); await circuito(b); await circuitoPendientes(b); await esperanBodega(b); await buscador(b)
        print('· fecha con teclado'); await fechaTeclado(b)
        print('· barra de estado'); await barraEstado(b)
        print('· monitor en celular'); await monitorCelular(b); await monitorOrden(b); await monitorTerminados(b); await esperaNoCuenta(b)
        print('· solicitudes'); await solicitudes(b); await solicitudesClave(b); await avisosClics(b); await solicitudColaborador(b); await compartirSol(b); await compartirTodas(b); await solicitadoSinRecargar(b); await solicitarExistencia(b)
        print('· totales y textos'); await totalesYTextos(b)
        print('· doble toque al terminar'); await dobleToque(b)
        print('· lista encima de la app'); await listaEncima(b)
        print('· % surtido'); await porcentajeSurtido(b)
        print('· historial con inactivos'); await historialInactivos(b)
        print('· escáner, metas, lista retirada, tiempo, historial y recalcular'); await escanerTalla(b); await codigosProveedor(b); await codigosProveedorFallas(b); await codigoNuevoAPKyRopa(b); await etiquetaCorrecta(b); await metasLimites(b); await listaRetirada(b); await tiempoUnaVez(b); await historialIgual(b); await recalcular(b)
        print('· generación'); await generacionSegura(b); await generacionPedidos(b); await generacionColumnas(b); await mandarSinCambios(b); await ordenListas(b); await secuenciaNaves(b)
        print('· pasillos'); await pasillosJuntos(b)
        print('· actualización'); await actualizacionCompleta(b); await actualizacionColgada(b); await actualizacionColgada(b, True)
        print('· guardado real'); await guardadoReal(b); await guardadoHonesto(b)
        await b.close()
    print('\nRESULTADO:', 'TODO BIEN ✓' if not FALLAS else f'{len(FALLAS)} falla(s)')
    for f in FALLAS: print(' -', f)
    sys.exit(1 if FALLAS else 0)

asyncio.run(main())
