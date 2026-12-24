# El sitio "publicado" (local) trae el código de la 185 marcado como 184 y luego deja de contestar: la 185 solo puede venir de jsDelivr.
import asyncio, http.server, threading, time, functools
from playwright.async_api import async_playwright
est={'muerto':False}; pid=[]
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_GET(s):
        r=s.path.split('?')[0]
        if est['muerto']: pid.append(s.path); time.sleep(300); return
        if r in('/sw.js','/version.js','/version.json'):
            t=open('.'+r,encoding='utf-8').read().replace("'tc-v185'","'tc-v184'").replace('APPV = 185','APPV = 184').replace(': 185',': 184').encode()
            s.send_response(200); s.send_header('Content-Type','text/javascript'); s.send_header('Content-Length',str(len(t))); s.end_headers(); s.wfile.write(t); return
        super().do_GET()
v=http.server.ThreadingHTTPServer(('127.0.0.1',8790),S); v.daemon_threads=True; v.handle_error=lambda *a:None; threading.Thread(target=v.serve_forever,daemon=True).start()
V="import('./version.js').then(m=>m.APPV)"
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); c=await b.new_context(); g=await c.new_page()
        await g.goto('http://localhost:8790/index.html?demo=1'); await g.evaluate("navigator.serviceWorker.register('./sw.js')"); await g.wait_for_function('navigator.serviceWorker.controller'); await g.wait_for_timeout(3000)
        print('ANTES',await g.evaluate(V)); est['muerto']=True; t=time.time(); await g.evaluate("dispatchEvent(new Event('online'))"); n=0
        while time.time()-t<120:
            await asyncio.sleep(1)
            try: n=await g.evaluate(V)
            except Exception: continue
            if n==185: break
        print('DESPUES',n,'en',round(time.time()-t),'s')
        await g.wait_for_timeout(3000); await g.reload(); await g.wait_for_timeout(1500); print('AL REABRIR',await g.evaluate(V),repr((await g.inner_text('body'))[:80]),await g.evaluate("caches.keys()"))
        await b.close(); assert n==185
asyncio.run(m())
