-- Delete my account (App Store requirement + Canadian privacy law) and the launch-day demo cleanup.
-- Many tables store user ids without a foreign key, so deleting the auth user alone would leave
-- personal data behind. _purge_user() removes it everywhere. Orders are kept for restaurants'
-- bookkeeping but re-pointed at an anonymous placeholder id, so they no longer identify anyone.

CREATE OR REPLACE FUNCTION public._purge_user(_uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE anon uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  -- Things this person started that other people joined.
  DELETE FROM public.meetup_members WHERE meetup_id IN (SELECT id FROM public.meetups WHERE host_id = _uid);
  DELETE FROM public.meetups WHERE host_id = _uid;
  DELETE FROM public.decide_votes WHERE session_id IN (SELECT id FROM public.decide_sessions WHERE created_by = _uid);
  DELETE FROM public.decide_members WHERE session_id IN (SELECT id FROM public.decide_sessions WHERE created_by = _uid);
  DELETE FROM public.decide_sessions WHERE created_by = _uid;

  -- Their own activity and content.
  DELETE FROM public.activity_reactions WHERE user_id = _uid OR activity_id IN (SELECT id FROM public.activity WHERE user_id = _uid);
  DELETE FROM public.activity WHERE user_id = _uid;
  DELETE FROM public.review_reports WHERE user_id = _uid;
  DELETE FROM public.reviews WHERE user_id = _uid;
  DELETE FROM public.dish_ratings WHERE user_id = _uid;
  DELETE FROM public.decide_votes WHERE user_id = _uid;
  DELETE FROM public.decide_members WHERE user_id = _uid;
  DELETE FROM public.meetup_members WHERE user_id = _uid;
  DELETE FROM public.unlock_pledges WHERE user_id = _uid;
  DELETE FROM public.reward_redemptions WHERE user_id = _uid;
  DELETE FROM public.user_badges WHERE user_id = _uid;
  DELETE FROM public.stamps WHERE user_id = _uid;
  DELETE FROM public.spot_events WHERE user_id = _uid;
  DELETE FROM public.spot_votes WHERE user_id = _uid;
  DELETE FROM public.spot_requests WHERE user_id = _uid;
  DELETE FROM public.follows WHERE user_id = _uid;
  DELETE FROM public.forward_meals WHERE user_id = _uid;
  DELETE FROM public.user_follows WHERE follower_id = _uid OR followee_id = _uid;
  DELETE FROM public.user_blocks WHERE blocker_id = _uid OR blocked_id = _uid;
  DELETE FROM public.listing_reports WHERE reporter_id = _uid;
  DELETE FROM public.user_reports WHERE reporter_id = _uid;
  UPDATE public.user_reports SET reported_user_id = NULL WHERE reported_user_id = _uid;
  DELETE FROM public.business_verifications WHERE submitted_by = _uid;
  DELETE FROM public.profile_private WHERE user_id = _uid;

  -- Keep orders for restaurants' records, without the person.
  UPDATE public.orders SET user_id = anon WHERE user_id = _uid;

  -- Profile, roles, events, RSVPs and requests go with the auth user (ON DELETE CASCADE).
  DELETE FROM auth.users WHERE id = _uid;
END $$;
REVOKE ALL ON FUNCTION public._purge_user(uuid) FROM PUBLIC, anon, authenticated;

-- The signed-in person deletes their own account. Restaurant owners must hand over or close
-- their restaurant with Bity first, so a live listing is never left without an owner.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF EXISTS (SELECT 1 FROM public.restaurants WHERE owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'This account runs a restaurant on Bity. Ask Bity to close it or hand it to someone else first, then you can delete your account.';
  END IF;
  PERFORM public._purge_user(auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- Launch day: remove every piece of demo data in one go (admins only).
CREATE OR REPLACE FUNCTION public.admin_remove_demo_data()
RETURNS TABLE (removed text, how_many integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid; n integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;

  SELECT count(*) INTO n FROM public.events WHERE is_sample;
  DELETE FROM public.events WHERE is_sample;
  removed := 'sample events'; how_many := n; RETURN NEXT;

  SELECT count(*) INTO n FROM public.restaurants WHERE is_sample;
  DELETE FROM public.activity WHERE restaurant_id IN (SELECT id FROM public.restaurants WHERE is_sample);
  DELETE FROM public.stamps WHERE restaurant_id IN (SELECT id FROM public.restaurants WHERE is_sample);
  DELETE FROM public.reviews WHERE restaurant_id IN (SELECT id FROM public.restaurants WHERE is_sample);
  DELETE FROM public.follows WHERE restaurant_id IN (SELECT id FROM public.restaurants WHERE is_sample);
  DELETE FROM public.spot_events WHERE restaurant_id IN (SELECT id FROM public.restaurants WHERE is_sample);
  DELETE FROM public.spot_votes WHERE restaurant_id IN (SELECT id FROM public.restaurants WHERE is_sample);
  DELETE FROM public.meetups WHERE restaurant_id IN (SELECT id FROM public.restaurants WHERE is_sample);
  DELETE FROM public.restaurants WHERE is_sample;
  removed := 'sample restaurants (with their menus, deals and orders)'; how_many := n; RETURN NEXT;

  n := 0;
  FOR u IN SELECT id FROM auth.users WHERE id::text LIKE '00000000-0000-0000-0000-00000000de0_' LOOP
    PERFORM public._purge_user(u);
    n := n + 1;
  END LOOP;
  removed := 'demo people (with their friends, posts and groups)'; how_many := n; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.admin_remove_demo_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_demo_data() TO authenticated;
