#!/usr/bin/env bash
# Publica una versión nueva: sube el número de versión (version.js y sw.js), corre las pruebas y, si todo sale bien, hace commit y push.
# Uso: herramientas/publicar.sh "mensaje del cambio" [--obligatoria]
#   --obligatoria  además sube version.json para que todos los celulares se actualicen solos.
set -e
cd "$(dirname "$0")/.."
MSG="$1"; [ -z "$MSG" ] && { echo 'Falta el mensaje'; exit 1; }
V=$(grep -o 'APPV = [0-9]*' version.js | grep -o '[0-9]*'); N=$((V + 1))
sed -i "s/APPV = $V/APPV = $N/" version.js
sed -i "s/const V = 'tc-v[0-9]*'/const V = 'tc-v$N'/" sw.js
[ "$2" = "--obligatoria" ] && echo "{\"min\": $N}" > version.json
(python3 -m http.server 8767 >/dev/null 2>&1 &) ; sleep 1
python3 -u pruebas/probar.py http://localhost:8767/ || { echo 'Las pruebas fallaron: no se publicó.'; git checkout version.js sw.js version.json; exit 1; }
git add -A && git commit -qm "$MSG (v$N)" && git push -q origin main
echo "Publicada la versión $N"
