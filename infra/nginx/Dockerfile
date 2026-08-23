# Reverse proxy HTTPS local : image nginx officielle + template baked in
# (envsubst natif de l'image, cf. templates/) + script de generation du
# cert self-signed au demarrage (cf. docker-entrypoint.d/).
FROM nginx:1.27-alpine

RUN apk add --no-cache openssl

COPY templates/ /etc/nginx/templates/
COPY docker-entrypoint.d/ /docker-entrypoint.d/
RUN chmod +x /docker-entrypoint.d/*.envsh /docker-entrypoint.d/*.sh
