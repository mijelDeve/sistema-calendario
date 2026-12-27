#!/usr/bin/env bash
# Prueba de punta a punta en un proyecto de Docker aparte (nunca toca «calendario»):
# crea un evento, respalda, borra todo (también el volumen), restaura y comprueba que vuelve igual.
#
# Uso: scripts/respaldo/probar-restauracion.sh
set -euo pipefail

cd "$(dirname "$0")/../.."
export PROYECTO=calendario-prueba-respaldo
# Sin el .env de la instalación real: ni sus claves ni su red
export COMPOSE_FILE=docker-compose.yml COMPOSE_DISABLE_ENV_FILE=1
export APP_BIND=127.0.0.1 APP_PORT=3950 POSTGRES_PASSWORD=prueba-respaldo
export MIS_TAREAS_CLAVE= PROYECTOS_CLAVE=
C=(docker compose -p "$PROYECTO")
TEMPORAL="$(mktemp -d)"
limpiar() {
  "${C[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$TEMPORAL"
}
trap limpiar EXIT
sql() { "${C[@]}" exec -T db psql -U calendario -d calendario -v ON_ERROR_STOP=1 -qtAc "$1"; }

echo "== 1. Arranca una instalación vacía"
"${C[@]}" up -d --build --wait

echo "== 2. Un evento que se repite, con una fecha eliminada"
sql "insert into eventos_personales
       (id, titulo, dia, minutos, duracion, zona_horaria, lugar, repeticion, excluidas, creado_en, modificado_en)
     values (gen_random_uuid(), 'Reunión de prueba ñ', '2027-01-04', 600, 60, 'America/Lima', 'Sala 2',
       '{\"frecuencia\":\"semanal\",\"cada\":1,\"diasSemana\":[0],\"hasta\":null}', '{2027-01-11}', now(), now())"
ANTES="$(sql 'select * from eventos_personales')"

echo "== 3. Respaldo"
scripts/respaldo/respaldar.sh "$TEMPORAL"

echo "== 4. Se pierde todo: contenedores y volumen"
"${C[@]}" down -v
"${C[@]}" up -d --wait
[ "$(sql 'select count(*) from eventos_personales')" = "0" ] || { echo "Error: la base no quedó vacía" >&2; exit 1; }

echo "== 5. Restauración"
SIN_PREGUNTAR=1 scripts/respaldo/restaurar.sh "$TEMPORAL"/calendario-*.dump

echo "== 6. Comprobación"
[ "$(sql 'select * from eventos_personales')" = "$ANTES" ] || { echo "Error: el evento no volvió igual" >&2; exit 1; }
curl -fsS "http://127.0.0.1:$APP_PORT/?fecha=2027-01-04" | grep -q 'Reunión de prueba ñ' ||
  { echo "Error: la aplicación no muestra el evento" >&2; exit 1; }
echo "OK: el evento se restauró completo y la aplicación lo muestra."
