prod: certs
	$(COMPOSE) -f compose.yml -f cf-compose.yml up -d --build

prod-log:
	@./prod.sh
