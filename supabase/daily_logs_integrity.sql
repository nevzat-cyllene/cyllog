-- Cyllog daily log integrity hardening.
-- Run once in Supabase SQL Editor before relying on user_id/date upserts.
-- Keeps the newest row for duplicate same-user same-date entries, then enforces one row per day.

BEGIN;

WITH ranked_daily_logs AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id, date
      ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
    ) AS rn
  FROM public.daily_logs
  WHERE user_id IS NOT NULL
    AND date IS NOT NULL
)
DELETE FROM public.daily_logs AS daily_logs
USING ranked_daily_logs AS ranked
WHERE daily_logs.id = ranked.id
  AND ranked.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS daily_logs_user_id_date_unique
  ON public.daily_logs (user_id, date);

COMMIT;
