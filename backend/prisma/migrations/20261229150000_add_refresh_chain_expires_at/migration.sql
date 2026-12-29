-- Absolute session cap. Existing chains get 90 days from when their current token was issued;
-- expires_at is left as it is and nothing is revoked.
ALTER TABLE "refresh_tokens" ADD COLUMN "chain_expires_at" TIMESTAMP(3);
UPDATE "refresh_tokens" SET "chain_expires_at" = "issued_at" + INTERVAL '90 days';
ALTER TABLE "refresh_tokens" ALTER COLUMN "chain_expires_at" SET NOT NULL;
