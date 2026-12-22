#!/usr/bin/env bash
# Firma un APK y comprueba que quedó con la llave esperada. Con otra llave, los celulares no podrían actualizar la app.
# Uso: KS=<llave en base64> KSP=<contraseña> herramientas/firmar_apk.sh sin-firmar.apk firmado.apk HUELLA_SHA256
set -euo pipefail
[ $# -eq 3 ] || { echo 'Uso: firmar_apk.sh sin-firmar.apk firmado.apk HUELLA_SHA256' >&2; exit 1; }
[ -n "${KS:-}" ] && [ -n "${KSP:-}" ] || { echo 'Faltan credenciales de firma' >&2; exit 1; }
ENTRA="$1"; SALE="$2"; HUELLA="$3"
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
(umask 077; printf '%s' "$KS" | base64 -d > "$T/tc.jks")
"$BT/zipalign" -p -f 4 "$ENTRA" "$T/alineado.apk"
"$BT/apksigner" sign --ks "$T/tc.jks" --ks-pass env:KSP --ks-key-alias tiendascomunidad --key-pass env:KSP --out "$T/firmado.apk" "$T/alineado.apk"
"$BT/apksigner" verify --print-certs "$T/firmado.apk" > "$T/certs.txt"
ES=$(sed -n 's/.*certificate SHA-256 digest: *//p' "$T/certs.txt" | sort -u)
[ "$ES" = "$HUELLA" ] || { echo "La llave no es la esperada (huella: ${ES:-ninguna}). No se entrega el APK." >&2; exit 1; }
# solo se entrega si pasó la comprobación
mv "$T/firmado.apk" "$SALE"
echo "APK firmado con la llave esperada: $SALE"
