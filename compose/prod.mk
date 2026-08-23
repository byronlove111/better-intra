DOMAIN_NAME ?= betterintra.ayoub-krifa.fr
PROD_COMPOSE := $(COMPOSE) -f compose.yml -f compose/prod-compose.yml

prod: certs
	$(PROD_COMPOSE) up -d --build

# Sanity check post-deploiement : tunnel Cloudflare + domaine public accessible
prod-log:
	@$(PROD_COMPOSE) logs cloudflared # doit afficher "Registered tunnel connection" x4
	@curl -sI "https://$(DOMAIN_NAME)" | head -1
	@curl -s  "https://$(DOMAIN_NAME)/api/health"
	@$(PROD_COMPOSE) logs cloudflared | grep -E "Starting tunnel|Updated to new config"
