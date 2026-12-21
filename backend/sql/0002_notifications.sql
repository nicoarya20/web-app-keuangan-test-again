-- 0002_notifications.sql — notifications table (app inserts/selects via pg owner connection)
-- Adapted from the legacy backend/sql/notifications.sql (Supabase version).
-- Dropped for Neon: the auth.jwt() RLS policy and the supabase_realtime
-- publication changes, which do not exist outside Supabase.

CREATE TABLE IF NOT EXISTS public.notifications (
  id          TEXT        PRIMARY KEY,
  "userId"    TEXT        NOT NULL,
  entity      TEXT        NOT NULL, -- income | expense | wallet | saving | wishlist | budget
  action      TEXT        NOT NULL, -- create | update | delete | transfer | topup | fund
  "entityId"  TEXT,
  meta        JSONB       NOT NULL DEFAULT '{}',
  read        BOOLEAN     NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS notifications_user_date_idx
  ON public.notifications ("userId", "createdAt" DESC);
