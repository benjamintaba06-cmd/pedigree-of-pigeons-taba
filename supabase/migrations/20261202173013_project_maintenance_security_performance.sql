-- Project maintenance: security and performance
-- Applied to Supabase project zntuhivibdibocuarewa on 2026-12-02.
-- Existing business behavior and row visibility are preserved.

-- XP routines are internal trigger helpers, not client RPCs.
-- PostgreSQL triggers continue to execute these routines normally.
REVOKE EXECUTE ON FUNCTION public.award_taba_xp(uuid, text, uuid, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.taba_xp_on_message()
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.taba_xp_on_pigeon()
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.taba_xp_on_post()
  FROM PUBLIC, anon, authenticated;

-- Evaluate auth.uid() once per statement while preserving the same owner rule.
DROP POLICY IF EXISTS "Users can read own subscription" ON public.taba_subscriptions;
CREATE POLICY "Users can read own subscription"
  ON public.taba_subscriptions
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can read own XP events" ON public.xp_events;
CREATE POLICY "Users can read own XP events"
  ON public.xp_events
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Preserve both existing visibility paths in one SELECT policy:
-- own profile at any approval status, plus approved directory for approved members.
DROP POLICY IF EXISTS "Approved breeders can view breeder directory" ON public.breeders;
DROP POLICY IF EXISTS "Breeders can view own profile" ON public.breeders;
CREATE POLICY "Breeders can view directory and own profile"
  ON public.breeders
  FOR SELECT
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (
      (SELECT public.is_taba_approved())
      AND status = 'approved'
    )
  );

-- Index the XP owner foreign key for owner-based lookups.
CREATE INDEX IF NOT EXISTS xp_events_user_id_idx
  ON public.xp_events (user_id);
