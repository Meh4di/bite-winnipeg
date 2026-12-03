<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Working on this repo (Claude Code, Codex, Lovable)
- Three tools edit this repo: Lovable (syncs with `main`), Claude Code and Codex. Only one should work on a change at a time. For anything bigger than a small fix, work on a branch and merge to `main` when it builds.
- Run locally: `bun install`, then `bun run dev` (open the local address it prints). Before committing: `npx tsc --noEmit`, `bun run lint`, `bun run build`.
- `.env` holds only the public Supabase URL and publishable key. Never commit secret keys (Stripe secret, service role) anywhere; secrets go in Lovable's settings.
- Database: Lovable Cloud (Supabase). Schema changes are new files in `drizzle/migrations/00NN_name.sql`, applied to the live database and recorded in `drizzle.__drizzle_migrations` (sha256 of the file) plus a journal entry and snapshot copy in `drizzle/migrations/meta/`. Test security rules first inside a transaction that ends in `RAISE EXCEPTION` so it rolls back. After changing the schema, update `src/integrations/supabase/types.ts`.
- Lovable's free plan limits database actions from outside tools (a cap that resets after a while); batch SQL into few calls.
- Commit and push to `main` so Lovable picks the change up; the user then taps Publish → Update in Lovable to put it live.

- The app is called **Bity** (renamed from Bite on 2026-10-30). Code paths and identifiers still say `bite`; only user-facing text changed.
- Pickup checkout uses the authenticated `checkout_test_order` database function for atomic price calculation, availability, scheduling, and initial paid status; browser totals are never authoritative.
- Fulfillment status is updated under owner RLS with column-level grants and a transition trigger; pickup stamps are created by an idempotent database trigger.
- Cart state is shared at the app root and persists client-side for sign-in returns; payment providers are isolated behind the payment adapter.
- Order screens subscribe to unique, scoped Realtime channels and remove them on unmount, with periodic refresh as a connection fallback.
- Migrations are tracked by drizzle (`drizzle/migrations`, hashed in `drizzle.__drizzle_migrations`). 0002 adds drops/last-call deals, passport, secret menu and decide groups; do not re-apply it.
- Drops and last-call deals share the `drops` table (`kind` = 'drop' | 'leftover'). Claims go only through the `claim_drop` RPC, which creates a paid test-mode pickup order with `orders.drop_id`; a trigger stops anyone else changing `quantity_left`.
- Passport: levels come from stamp count (`level_for` / `my_level`: Bronze 0, Silver 5, Gold 15, Maple 30). Stamps come from pickups (trigger) and counter visits via `claim_visit_stamp` with a code that rotates every 2 minutes (`get_stamp_code`, owner only). Badges are awarded by a trigger on `stamps`. Rewards (every 5 stamps per spot) go through `redeem_reward`.
- Secret menu items are hidden by RLS unless the viewer's level is at least `required_level`; `secret_menu_teaser` returns the locked count. Checkout accepts secret items only at the required level.
- Decide groups (`decide_sessions/members/votes`) are readable only by members; create and join through `create_decide_session` / `join_decide_session`.
- Avoid `animation-fill-mode: both|forwards` with transforms on page wrappers: it breaks `position: fixed` bars inside them.
- Migrations 0003–0005 add reviews (verified by stamps), house specials, live busyness, free-until dates, Polar Vortex promos, dish ratings + leaderboard view, crawls, pay-it-forward, food donations and taste-twin picks. New tables get broad default privileges here: when limiting columns, REVOKE first, then GRANT column lists (see 0005).
- `restaurants.free_until` and `busy_updated_at` are maintained by the `restaurants_guard` trigger; clients can't change the free period.
- Polar Vortex mode is client-side: Open-Meteo "feels like" temp <= -25°C (or the Profile preview switch) adds `html.vortex`, which recolours the theme.

## Social (migration 0007)
- Tab bar: Home, Drops, Social, Passport, Profile. Decide moved to Profile > Explore and the Social header.
- `/social?tab=feed|tables|match`, `/people/$id`. Hooks in `src/lib/social.ts`, shared UI in `components/bite/Social.tsx`.
- Friends = mutual follows. Feed (`activity`) is filled by triggers and RLS only shows friends' items older than 1 hour.
- Tables (`meetups`): FRIENDS ONLY since 0012 (see/join only if you and the host follow each other; `can_see_meetup`), 18+, 3–8 seats, always via RPCs. No meetups with strangers.
- Blocking hides everything both ways; reports go to `user_reports` (insert-only for users).
- DEMO DATA to delete before launch: auth users `00000000-0000-0000-0000-00000000de01..06` (sample.*@bite.example), their follows/activity, meetups `11111111-aaaa-*`. (The date-night crawl and DATE2 promo were removed on 2026-10-30; no dating or date-night features.)

## Business verification (migration 0008)
- Anyone can sign up as a restaurant and draft a page, but `restaurants_guard` keeps it private (`is_active`/`accepting_orders` forced false) until `verification_status = 'verified'`. Owners can't change status, `verified_at` or `free_until`.
- Owners apply at `/owner/verify` (`submit_verification`, private `verification-docs` bucket). Admins review at `/admin` (`verification_queue`, `review_verification`); approval starts the 3 free months.
- Drops/promotions writes need a verified restaurant (restrictive RLS); stamps need an active restaurant. The Drops and Stamps owner tabs show a lock screen until then.
- Admins = `user_roles.role = 'admin'` (`is_admin()`).

## Honest prices + Unlock deals (migration 0009)
- Bite's promise: menu prices include tax, no service fees, no tip screen. Owners enter tax-included prices (menu editor says so); checkout shows "Total" with that line.
- `menu_items.is_small_plate` powers the Small plates filter. `/eats` (Under $15 / Under $10 / Small plates) uses `useValueItems` in `src/lib/eats.ts`.
- Unlock deals (`unlock_deals`, `unlock_pledges`): joining is free and only via `join_unlock`/`leave_unlock`; the deal is on when pledges ≥ goal. You can't leave once it's unlocked. Price/goal/times can't be edited after posting (column grants). Customers pay at the counter with the code from `unlock_code`; owners mark pickup with `redeem_unlock` and see `unlock_pledge_list`. Pages: `/unlock/$id`, Drops > Unlock, Home rail, `/owner/unlock`.
- DEMO DATA: unlock deals `22222222-bbbb-*` and their pledges/activity.

## Real listings + claiming (migration 0010)
- 78 real Winnipeg spots are `verification_status = 'unclaimed'`: public facts only (name, category, neighbourhood, address), no owner, no menu/deals/orders. Map pins were filled on 2026-11-23 by a one-off OpenStreetMap Nominatim lookup of their addresses (the temporary pg_net/pg_cron job was removed afterwards); they show as small grey "not on Bity yet" pins. Checked against current public listings in Oct 2026; customers can report closures (`listing_reports`), admins hide them from /admin.
- Owners claim at `/claim/$id` (same `submit_verification` RPC, `kind = 'claim'`; grants the restaurant_owner role). Approval sets `owner_id` to the claimer and verifies; a rejected claim leaves the listing unclaimed.
- `restaurants.is_sample` marks the 6 made-up demo spots (shown with a "Sample" badge). Delete them before launch.
- Unknown hours: use `openState()` (null = don't show Open/Closed) and `displayAddress()` from `src/lib/bite.ts`.

## Bity Map (migration 0013)
- Tab bar: Home, Map, Drops, Social, Profile. Passport is a card in Profile (route `/passport` still exists).
- Map: heat glow from `map_heat()` (stamps, orders, reviews, unlock joins, directions taps, votes in the last 7 days), "Best in the Peg" layers from community votes (`spot_votes`, `vote_spot`, `best_spots`; one vote per person per category, votes from people with a stamp there count double; owners can't vote for themselves; sample spots can't be voted for).
- Interest counts: `log_spot_event(view|directions)` for signed-in users, once per person per spot per hour; never location tracking. Owner sees totals via `owner_report()` ("Bity sent you" card); verified visits = counter stamps + pickups + unlock redemptions.
- Admin > Map pins fills missing lat/lng from OpenStreetMap Nominatim (1 lookup/sec, Winnipeg bounds enforced by `admin_set_location`).
- Rule: rankings are never for sale. Anything paid on the map must be labelled Sponsored and kept out of rankings.

## Instant deals, crews, same price, Bity Business (migration 0014)
- Pricing promise to restaurants: 3 free months after verification, then a monthly fee + 3–5% on orders paid through Bity only (no cut on walk-ins, dine-in or crew deals paid at the counter). Don't say "keep 100%" / "no commission" anywhere.
- Instant deals = `promotions` (non-vortex). They work immediately: "⚡ Now" is the first Drops tab and Home has a "Deals right now" rail. Owners post them as "Instant deal".
- Crew deals = `unlock_deals.crew_size` (2–8, `goal = crew_size`). Each crew unlocks on its own as soon as it's full; no waiting on strangers. `unlock_pledges.crew_id` is a random id (never a pledge id, so invite links can't leak pickup codes) and `crew_leader` marks the starter. Join with `join_unlock(p_deal_id, p_crew?)` (no p_crew = start a crew), invite link `/unlock/$id?crew=<crew_id>`, `crew_invite` (leader first name + count), `my_crew`. `pledge_unlocked()` decides redeem/leave for both kinds. Leaders can't leave while others are in their crew.
- `restaurants.same_price_pledge`: owner toggle in Details; "🤝 Same price as in-store" on cards and the restaurant page.
- Delivery isn't built: UI says "Delivery coming soon" (checkout, Home chips, FAQ).
- Bity Business = the /owner area installed as its own app: `public/business.webmanifest` (id /owner, start_url /owner, dark maple icons `icons/biz-*`). `useBusinessAppShell()` swaps the manifest/icon/title while in /owner; `InstallBusiness` card on the dashboard. `/business` redirects owners to /owner, everyone else to /for-restaurants.
- DEMO DATA: sample unlock deal 3 is now a crew deal with 2 crews of demo users.

## What's on: events (migration 0015)
- Bity = food + going out. `events` (games, concerts, festivals, markets, pop-ups, food trucks, restaurant nights, cultural, community). Only `status = 'approved'` is public. Post only through `submit_event`: verified businesses (with `p_restaurant_id`) go live instantly; everyone else is `pending` until an admin approves in /admin (`admin_event_queue`, `review_event`). 10 posts/day per user. `cancel_event` for the poster or admins.
- Going/Interested via `rsvp_event` (null removes). `event_stats()` gives counts, my status and FRIENDS going (mutual follows only, first names, max 3). Strangers are never listed.
- Restaurants attach deals for event-goers with `add_event_deal` / `remove_event_deal` (verified only), shown as "Eat near this event" with spots within 2.5 km.
- Pages: `/events` (filters, New to Winnipeg = `newcomer-friendly` tag), `/events/$id`, `/events/new`. Home "What's on this week" rail, Map "📅 What's on" layer (next 7 days, violet pins), Social card, owner dashboard rows. Photos in the `event-photos` bucket.
- DEMO DATA: sample events `33333333-cccc-*` (`is_sample`, Sample badge), their event deals and RSVPs.

## Requests, order alerts, diets, counter sign (migration 0016)
- "Get them on Bity": customers ask unclaimed spots to join via `request_spot` (also follows the spot). `spot_request_info` gives the public count + mine (never who asked). Count shows on the listing and on `/claim/$id`; admins see `admin_top_requests()` as "Who to pitch next" in /admin.
- `OrderAlerts` (in the owner layout, verified spots only): realtime INSERT of paid orders → loud 3-tone chime every 3 s (max 2 min) until tapped, vibration, flashing title, top banner; screen wake lock while on. Sound needs a tap each session (browser rule); the preference is remembered in localStorage. OwnerOrders no longer has its own chime.
- `restaurants.diet_tags` ('halal','vegan','vegetarian','gluten-free'), set by owners in Details (self-declared, not certified). `DIETS` in `src/lib/bite.ts`; badges on cards and pages; Home diet filter chips.
- `/owner/kit`: printable "Find us on Bity" sign with a QR to the restaurant page (owner chrome is `print:hidden`). It is NOT the stamp code (that rotates every 2 minutes).

## Map v2 (no migration)
- Top: search (name/category/neighbourhood; spots without pins link to their page), one chip row (📅 What's on, 🏆 Best in the Peg picker sheet, quick filters incl. 👯 Friends went), one food-type row (`CATEGORIES`). Bottom "List" sheet sorts visible spots by distance from your location or the map centre.
- Pins: logo/cover photo when the spot has one; unclaimed spots are small grey pins; friends' faces on spots they went to in the last 7 days (from the friends-only, 1-hour-delayed `activity` feed; never live location).
- Basemap (v3): OpenFreeMap vector tiles (free, no API key) via `@maplibre/maplibre-gl-leaflet`, Positron/Dark styles recoloured by `bityStyle()` in `src/lib/mapStyle.ts` (POI icons removed). `MapBasemap` falls back to OSM raster tiles (CSS-filtered, `.is-raster`) when WebGL or the style fails.
- Pins (v3): `.bp` bubble pins (photo/emoji face, busy-coloured ring, spinning gradient ring when hot, name label at zoom ≥ 15 via `.z-near`); unclaimed spots are small dots that cluster (`clusterSpots`) below zoom 15; pulsing blue "you are here" dot; weather chip in the search bar.

## Fix pass 2026-11-25 (no migration)
- Password reset: "Forgot password?" on /auth sends `resetPasswordForEmail` with redirect `/reset-password`, which sets the new password via `updateUser`. The redirect URL must be allowed in the auth settings (Lovable Cloud) if reset links bounce.
- Vortex-only promos are hidden on restaurant pages unless Vortex mode is active.
- Signed-out Social shows a sign-in card plus What's on events. Profile > Explore links What's on.
- Broken images are hidden app-wide (`img.img-broken`, capture listener in `__root`).
- Unclaimed restaurant pages: colourful category header, no separate Follow button ("Get them on Bity" follows).
- Data fixes: Falafel Place category → World; A l'Épi de Blé pin moved to 1757 Main St (geocoder had put it downtown).

## Launch blockers (migration 0019)
- `/privacy` and `/terms` (shared `LegalPage`), linked from sign-up, Profile and /for-restaurants. `CONTACT_EMAIL` in `src/lib/legal.ts` is empty until the founder picks a support address; have a lawyer review before launch.
- `delete_my_account()`: deletes the user's data and auth user via `_purge_user` (not callable by clients). Orders are kept for restaurants but moved to user id `00000000-0000-0000-0000-000000000000`. Blocked while the user owns a restaurant. UI: Profile > Delete account (type DELETE).
- `admin_remove_demo_data()`: admin-only; removes `is_sample` events and restaurants (cascades their menus/deals/orders) and demo users `…de01–de06`. UI: /admin > Launch cleanup (type REMOVE). New tables with user data must be added to `_purge_user`.
