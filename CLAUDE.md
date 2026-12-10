# Contexto del Proyecto
- **Stack:** PWA en JavaScript puro (ES Modules), HTML5 y CSS3 (sin frameworks).
- **Backend/DB:** Firebase (Firestore y Auth) + Cloudflare Workers (avisos e IA).
- **Móvil y Hosting:** Capacitor (APK) y GitHub Pages.
- **Pruebas:** Python con Playwright.
# Reglas Estrictas de Eficiencia (Obligatorio)
1. **Lectura mínima:** Nunca leas carpetas generadas, compiladas ni dependencias (`node_modules`, `android`, `ios`, `www`, `dist`, `.git`, `.venv`).
2. **Edición quirúrgica:** Modifica únicamente las funciones o bloques necesarios. No reescribas archivos completos si solo cambia una parte.
3. **Pruebas bajo demanda:** No ejecutes suites completas de Playwright automáticamente tras cada cambio menor; corre pruebas solo cuando te lo pida explícitamente o únicamente el test del módulo modificado. **Excepción:** antes de cada publicación (push a main) corre siempre `pruebas/probar.py` para validar a todos los usuarios.
4. **Respuestas breves:** Al terminar un cambio, resume lo hecho en máximo 3 líneas sin pegar código repetido en el chat.
