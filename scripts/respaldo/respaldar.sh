#!/usr/bin/env bash
# Respaldo de Calendario. Los eventos personales no existen en ningún otro lugar (CALENDARIO.md §12).
#
# Uso, desde cualquier carpeta del servidor:
#   scripts/respaldo/respaldar.sh [carpeta-destino]        (por defecto ./respaldos del proyecto)
# Variables:
#   PROYECTO  nombre del proyecto de Docker Compose (por defecto: calendario)
set -euo pipefail

DESTINO="$(realpath -m "${1:-$(dirname "$0")/../../respaldos}")"
cd "$(dirname "$0")/../.."
PROYECTO="${PROYECTO:-calendario}"
ARCHIVO="$DESTINO/calendario-$(date +%Y%m%d-%H%M%S).dump"
mkdir -p "$DESTINO"

docker compose -p "$PROYECTO" exec -T db pg_dump -U calendario -d calendario --format=custom >"$ARCHIVO.parcial"
# Un respaldo vacío no es un respaldo
[ -s "$ARCHIVO.parcial" ] || { echo "Error: el respaldo quedó vacío." >&2; exit 1; }
mv "$ARCHIVO.parcial" "$ARCHIVO"
echo "Respaldo: $ARCHIVO"
