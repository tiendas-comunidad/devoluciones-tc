#!/usr/bin/env bash
# Cambia el número de versión en version.js, sw.js y version.json ("v"; y "min" si es obligatoria). No hace commit ni publica.
# Uso: herramientas/preparar_version.sh [--obligatoria]   sube el número en 1
#      herramientas/preparar_version.sh --revisar         solo comprueba que los números coincidan
#   --obligatoria  además sube version.json para que todos los celulares se actualicen solos.
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in ''|--obligatoria|--revisar) ;; *) echo "Opción desconocida: $1" >&2; exit 1 ;; esac
[ $# -le 1 ] || { echo 'Solo se acepta una opción' >&2; exit 1; }
revisar() {
  V=$(sed -n 's/^export const APPV = \([0-9][0-9]*\);$/\1/p' version.js)
  S=$(sed -n "s/^const V = 'tc-v\([0-9][0-9]*\)';\$/\1/p" sw.js)
  M=$(sed -n 's/^{"min": \([0-9][0-9]*\), "v": [0-9][0-9]*}$/\1/p' version.json)
  P=$(sed -n 's/^{"min": [0-9][0-9]*, "v": \([0-9][0-9]*\)}$/\1/p' version.json)
  # si version.js y sw.js no coinciden, los celulares rechazan la versión nueva
  [ -n "$V" ] && [ "$V" = "$S" ] || { echo "version.js (${V:-?}) y sw.js (${S:-?}) no coinciden" >&2; return 1; }
  [ -n "$M" ] && [ "$M" -le "$V" ] || { echo "version.json pide la ${M:-?} y la app es la $V" >&2; return 1; }
  # con este número los celulares se enteran de que hay versión nueva
  [ "$P" = "$V" ] || { echo "version.json anuncia la ${P:-?} y la app es la $V" >&2; return 1; }
}
revisar
[ "${1:-}" = '--revisar' ] && { echo "Versión $V, mínima $M: correcto"; exit 0; }
N=$((V + 1))
sed -i "s/^export const APPV = $V;\$/export const APPV = $N;/" version.js
sed -i "s/^const V = 'tc-v$V';\$/const V = 'tc-v$N';/" sw.js
[ "${1:-}" = '--obligatoria' ] && M=$N
echo "{\"min\": $M, \"v\": $N}" > version.json
revisar
[ "$V" = "$N" ] || { echo 'No se pudo cambiar el número' >&2; exit 1; }
echo "Lista la versión $V (mínima $M). Falta commit, pull request, pruebas y autorización de Adán."
