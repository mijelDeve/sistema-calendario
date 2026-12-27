#!/usr/bin/env bash
# Restaura Calendario desde un respaldo de respaldar.sh.
# BORRA la base actual del proyecto y pone la del respaldo.
#
# Uso:
#   scripts/respaldo/restaurar.sh <calendario-FECHA.dump>
# Variables:
#   PROYECTO       nombre del proyecto de Docker Compose (por defecto: calendario)
#   SIN_PREGUNTAR  1 para no pedir confirmación (solo para la prueba automática)
set -euo pipefail

[ $# -eq 1 ] || { echo "Uso: $0 <calendario-FECHA.dump>" >&2; exit 2; }
ARCHIVO="$(realpath "$1")"
[ -s "$ARCHIVO" ] || { echo "Error: no existe o está vacío: $ARCHIVO" >&2; exit 2; }
cd "$(dirname "$0")/../.."
PROYECTO="${PROYECTO:-calendario}"
C=(docker compose -p "$PROYECTO")

if [ "${SIN_PREGUNTAR:-}" != "1" ]; then
  echo "Se reemplazará la base del proyecto «$PROYECTO» por:"
  echo "  $ARCHIVO"
  read -r -p "Escribe RESTAURAR para continuar: " respuesta
  [ "$respuesta" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }
fi

"${C[@]}" up -d --wait db
# Se comprueba el archivo antes de borrar nada
"${C[@]}" exec -T db pg_restore --list <"$ARCHIVO" >/dev/null

# La aplicación se detiene para que nadie escriba durante la restauración
"${C[@]}" stop app
"${C[@]}" exec -T db psql -U calendario -d postgres -v ON_ERROR_STOP=1 \
  -c 'drop database if exists calendario with (force)' \
  -c 'create database calendario owner calendario'
"${C[@]}" exec -T db pg_restore -U calendario -d calendario --exit-on-error <"$ARCHIVO"
"${C[@]}" up -d --wait app
echo "Restauración terminada."
