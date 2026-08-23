#!/bin/sh
# Genere un cert self-signed pour le host courant (DOMAIN_NAME) au demarrage
# du container, dans un volume nomme (persiste tant que le volume existe,
# donc pas re-genere a chaque "make up" -- seulement si le volume est absent
# ou vide, ex. apres "make certs").
set -e

CERT_DIR=/etc/nginx/certs
HOST="${DOMAIN_NAME%%:*}"

if [ -z "$HOST" ]; then
    echo "10-generate-cert.sh: DOMAIN_NAME manquant, cert self-signed non genere" >&2
    exit 1
fi

if [ -f "$CERT_DIR/fullchain.pem" ]; then
    echo "10-generate-cert.sh: certificat existant conserve ($CERT_DIR/fullchain.pem)"
    exit 0
fi

mkdir -p "$CERT_DIR"
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
    -keyout "$CERT_DIR/privkey.pem" \
    -out "$CERT_DIR/fullchain.pem" \
    -subj "/CN=${HOST}" \
    -addext "subjectAltName=DNS:${HOST},IP:127.0.0.1"

echo "10-generate-cert.sh: certificat self-signed genere pour CN=${HOST}"
