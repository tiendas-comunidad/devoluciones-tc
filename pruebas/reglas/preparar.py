"""Copia la app y las reglas a ./app para correrlas en Node contra el emulador (nunca contra la base real)."""
import glob, os, re, shutil

aqui = os.path.dirname(os.path.abspath(__file__))
raiz, app = os.path.join(aqui, '..', '..'), os.path.join(aqui, 'app')
shutil.rmtree(app, ignore_errors=True)
os.makedirs(app)
for f in glob.glob(os.path.join(raiz, '*.js')) + [os.path.join(raiz, 'firestore.rules')]:
    shutil.copy(f, app)


def escribe(nombre, texto):
    with open(os.path.join(app, nombre), 'w', encoding='utf-8') as f:
        f.write(texto)


def cambia(texto, patron, nuevo):
    texto, n = re.subn(patron, lambda m: nuevo, texto, count=1)
    if not n:
        raise SystemExit(f'api-firebase.js cambió y ya no trae: {patron}')
    return texto


escribe('package.json', '{"type":"module"}')
escribe('avisos.js', "export const PUSH = '';\n")   # sin servicio de avisos
with open(os.path.join(app, 'api-firebase.js'), encoding='utf-8') as f:
    s = f.read()
# Firebase desde npm; cada persona abre su propia copia de la app (?u=) con su sesión simulada
s = re.sub(r'https://www\.gstatic\.com/firebasejs/[\d.]+/firebase-(\w+)\.js', r'firebase/\1', s)
s = cambia(s, r'const app = initializeApp\(FIREBASE\);', "const app = initializeApp({ projectId: 'demo-reglas' }, new URL(import.meta.url).searchParams.get('u'));")
s = cambia(s, r'const auth = getAuth\(app\);', 'const auth = { currentUser: null };')
s = cambia(s, r'const db = initializeFirestore\(app.*?\n', "const db = globalThis.__fs(new URL(import.meta.url).searchParams.get('u'), app);\n")
s += "\nexport const __yo = x => { ME = x; auth.currentUser = { uid: x.uid, getIdToken: async () => 't' }; };\n"
escribe('api.mjs', s)
