-- Run before deploying code that reads access_scope. Every order already in
-- the database was placed while the SSC CHSL pass promised Tier I + Tier II.
BEGIN;

ALTER TABLE public.exambyte_tier_orders
  ADD COLUMN IF NOT EXISTS access_scope text;

UPDATE public.exambyte_tier_orders
SET access_scope = 'tier_1_and_2'
WHERE access_scope IS NULL AND tier_id = 'ssc-chsl-tier-1';

ALTER TABLE public.exambyte_tier_orders
  ALTER COLUMN access_scope SET DEFAULT 'tier_1';

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'exambyte_tier_orders_access_scope_check'
      AND conrelid = 'public.exambyte_tier_orders'::regclass
  ) THEN
    ALTER TABLE public.exambyte_tier_orders
      ADD CONSTRAINT exambyte_tier_orders_access_scope_check
      CHECK (access_scope IN ('tier_1', 'tier_1_and_2'));
  END IF;
END $migration$;

COMMIT;

SELECT access_scope, status, count(*) AS orders
FROM public.exambyte_tier_orders
WHERE tier_id = 'ssc-chsl-tier-1'
GROUP BY access_scope, status
ORDER BY access_scope, status;
