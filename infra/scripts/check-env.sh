#!/bin/sh
# Audit des variables d'environnement telles que Compose les resout pour
# chaque service, avec le .env courant (+ overrides shell eventuels).
# Une ligne "service VAR=valeur" par variable, expansee ou non -- utile pour
# verifier qu'aucune substitution ne part de travers (ex. port en double,
# variable manquante rendue vide) avant de lancer "make up".
set -eu

cd "$(dirname "$0")/../.."

COMPOSE=$(command -v docker >/dev/null 2>&1 && echo "docker compose" || echo "podman compose")

$COMPOSE config 2>/dev/null | yq eval -o=json '.' - | jq -r '
    .services // {} | to_entries[] |
    .key as $service |
    (.value.environment // {}) | to_entries[] |
    "\($service) \(.key)=\(.value)"
'
