#!/usr/bin/env bash
# La publicación requiere autorización y se realiza por separado.
set -euo pipefail
echo 'Publicación directa deshabilitada. Prepara una rama con herramientas/preparar_version.sh y un pull request; espera las pruebas y la autorización de Adán.' >&2
exit 1
