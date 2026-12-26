# Deploy plan: add billing_tier column

We will deploy the new `billing_tier` column during Tuesday's release window using the existing CI deploy pipeline in `ci-workflow.yml`.

Steps:
1. Run `ALTER TABLE accounts ADD COLUMN billing_tier TEXT NOT NULL DEFAULT 'free'` on the 40M-row `accounts` table (Postgres 14) as part of the pre-deploy migration step.
2. Backfill paid accounts in a single `UPDATE accounts SET billing_tier = ...` transaction inside the same migration.
3. Roll out the web service using `ci-workflow.yml`.
