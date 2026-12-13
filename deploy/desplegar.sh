#!/usr/bin/env bash
set -euo pipefail

readonly SERVICIO=agrofactor-web
readonly CANDIDATO="${SERVICIO}-candidato"
readonly IMAGEN_NUEVA="${SERVICIO}:nueva"
readonly IMAGEN_ANTERIOR="${SERVICIO}:anterior"
readonly RED=agrofactor-network
readonly RECURSOS="${AGROFACTOR_RECURSOS:-/home/hexar/agrofactor/.resources}"
readonly ESPERA_MAXIMA_S=120
readonly PUERTO=127.0.0.1:3400:3000

preparar() {
  docker network create "$RED" >/dev/null 2>&1 || true
}

construir() {
  cp "$RECURSOS/.env.web" .env.production
  trap 'rm -f .env.production' EXIT
  docker build -t "$IMAGEN_NUEVA" .
}

lanzar() {
  local nombre=$1 imagen=$2
  shift 2
  docker run -d --name "$nombre" --network "$RED" "$@" "$imagen" >/dev/null
}

retirar() {
  docker rm -f "$1" >/dev/null 2>&1 || true
}

esperar_sano() {
  local contenedor=$1 limite=$((SECONDS + ESPERA_MAXIMA_S)) estado=desconocido
  while ((SECONDS < limite)); do
    estado=$(docker inspect -f '{{.State.Status}}/{{.State.Health.Status}}' "$contenedor" 2>/dev/null || echo ausente)
    case $estado in
      running/healthy) return 0 ;;
      running/starting) sleep 3 ;;
      *) break ;;
    esac
  done
  echo "$contenedor no quedó sano (estado: $estado)." >&2
  docker logs --tail 80 "$contenedor" >&2 || true
  return 1
}

probar_candidato() {
  local resultado=0
  retirar "$CANDIDATO"
  lanzar "$CANDIDATO" "$IMAGEN_NUEVA"
  esperar_sano "$CANDIDATO" || resultado=1
  retirar "$CANDIDATO"
  return "$resultado"
}

guardar_version_en_servicio() {
  local imagen
  imagen=$(docker inspect -f '{{.Image}}' "$SERVICIO" 2>/dev/null) || return 0
  docker tag "$imagen" "$IMAGEN_ANTERIOR"
}

poner_en_servicio() {
  retirar "$SERVICIO"
  lanzar "$SERVICIO" "$1" --restart unless-stopped ${PUERTO:+-p "$PUERTO"}
  esperar_sano "$SERVICIO"
}

volver_a_la_anterior() {
  if ! docker image inspect "$IMAGEN_ANTERIOR" >/dev/null 2>&1; then
    echo "No hay versión anterior para restaurar." >&2
    return 1
  fi
  poner_en_servicio "$IMAGEN_ANTERIOR"
}

main() {
  preparar
  construir
  if ! probar_candidato; then
    echo "La versión nueva no arrancó: sigue en servicio la anterior." >&2
    exit 1
  fi
  guardar_version_en_servicio
  if ! poner_en_servicio "$IMAGEN_NUEVA"; then
    echo "La versión nueva falló al ponerse en servicio: se restaura la anterior." >&2
    volver_a_la_anterior
    exit 1
  fi
  docker image prune -f >/dev/null
  echo "$SERVICIO actualizado."
}

main
