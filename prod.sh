#!/usr/bin/env bash
set -euo pipefail

COMPOSE="docker compose -f compose.yml -f cf-compose.yml"
DOMAIN="${DOMAIN_NAME:-betterintra.ayoub-krifa.fr}"

$COMPOSE logs cloudflared    # doit afficher "Registered tunnel connection" x4
curl -sI "https://${DOMAIN}" | head -1
curl -s  "https://${DOMAIN}/api/health"
$COMPOSE logs cloudflared | grep -E "Starting tunnel|Updated to new config"
