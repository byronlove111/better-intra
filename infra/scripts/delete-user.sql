-- Supprime un utilisateur BetterIntra et TOUT ce qui lui est rattache.
--
-- Verifie contre les migrations Alembic (apps/server/alembic/versions/) :
-- toutes les tables "contenu utilisateur" ont deja ON DELETE CASCADE vers
-- users.id -- api_keys, notifications, events (creator_id), friendships
-- (follower_id + following_id), conversations (user_low_id + user_high_id)
-- -> messages + conversation_reads en cascade transitive via conversation_id,
-- messages.sender_id, user_blocks (blocker_id + blocked_id).
-- Un seul DELETE sur "users" suffit, pas besoin de purger les tables
-- enfants a la main.
--
-- Seule exception : intra_people.betterintra_user_id est en ON DELETE
-- SET NULL -- l'identite Intra scrapee n'appartient pas au compte
-- BetterIntra, elle survit juste delinkee. Volontaire, pas un oubli.
--
-- IRREVERSIBLE. Backup avant si besoin :
--   docker compose exec db pg_dump -U betterintra betterintra > backup.sql
--
-- Usage :
--   docker compose exec -T db psql -U betterintra -d betterintra -f - < infra/scripts/delete-user.sql
-- Ou en interactif (recommande) pour verifier l'apercu avant de committer :
--   docker compose exec db psql -U betterintra -d betterintra
--   puis coller BEGIN + le SELECT, verifier la ligne, puis DELETE + COMMIT
--   (ou ROLLBACK si ce n'est pas le bon compte).

BEGIN;

-- Apercu : confirme que le compte existe avant de committer
SELECT id, email, login, forty_two_id, created_at
FROM users
WHERE email = 'aykrifa@42.student.fr';

DELETE FROM users
WHERE email = 'aykrifa@42.student.fr'
RETURNING id, email;

COMMIT;
