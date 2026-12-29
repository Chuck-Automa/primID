-- One base method alone is Tier 3 (CLAUDE.md section 3). computeTier used to give OAuth-only users Tier 2.
-- Limit their open sessions to the Tier 3 cap first, then correct the stored tier.
UPDATE "refresh_tokens" SET "chain_expires_at" = LEAST("chain_expires_at", CURRENT_TIMESTAMP + INTERVAL '24 hours')
WHERE "revoked_at" IS NULL AND "rotated_at" IS NULL
  AND "user_id" IN (SELECT "id" FROM "users" WHERE "current_tier" = 2 AND "phone_verified" = false);

UPDATE "users" SET "current_tier" = 3 WHERE "current_tier" = 2 AND "phone_verified" = false;
