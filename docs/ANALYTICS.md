# Beta analytics

## Production setup

1. Create a PostHog Cloud project. Copy its **project token** and ingestion host from project settings. Keep session replay and autocapture off. Never put a personal API key in a browser variable.
2. Set `NEXT_PUBLIC_POSTHOG_KEY` in Vercel’s Production environment. Set `NEXT_PUBLIC_POSTHOG_HOST` to the project’s ingestion host. The default is `https://us.i.posthog.com`. For EU Cloud use `https://eu.i.posthog.com`. Redeploy after changes because Next.js embeds these values at build time. [PostHog web SDK](https://posthog.com/docs/libraries/js)
3. Enable Web Analytics and Speed Insights in the Vercel project. Vercel measures traffic and performance. Hobby excludes custom events and includes 50,000 analytics events per month across the team. [Vercel limits](https://vercel.com/docs/analytics/limits-and-pricing)
4. Check PostHog usage and set a billing limit. Product Analytics includes **1 million events per month**. Each custom event counts, including our page views. At 25 events per visit that is about 40,000 visits. Check current overage pricing before enabling paid usage. [Product Analytics pricing](https://posthog.com/product-analytics/pricing)

Monitoring runs only for Vercel production builds with private rooms disabled. A missing token disables PostHog and produces a build warning. The first event loads the slim SDK asynchronously. Events share initialization and use SDK batching. Blockers, offline visits and rapid exits can cause missing events.

## Event inventory

The typed contract lives in [analytics.ts](../src/lib/analytics.ts). Events include `device` (mobile below 768px, otherwise tablet for coarse pointers or desktop). Editor interactions include `hall`, `roomType` and preferred `quality`. Product actions include `product` (catalog ID), `category` and `retailer`. Campus furniture uses category alone.

| Events | Meaning and properties |
| --- | --- |
| `page_view`, `home_visit` | Route change with a safe page category, and homepage mount. Use one metric for visit counts. |
| `tour_ready`, `intro`, `home_look`, `tour_fallback` | Interactive tour ready, intro outcome (completed, skipped, bypassed for reduced motion or a repeat visit), first look interaction, or still image with reason. |
| `navigation`, `home_panel`, `saved_room_open` | Destination, How It Works or My Rooms with saved count, and saved-room click with hall. |
| `hall_search`, `hall_select`, `room_type` | Result count, hall and whether a search was active, default or explicitly selected room type. |
| `editor_launch`, `editor_loaded`, `editor_ready` | Click source (hall, planner, saved), room data loaded with saved and invalid flags, and first complete 3D frame with effective tier. Direct arrivals can skip launch. Graphics changes can recreate the viewer. |
| `editor_exit`, `tutorial` | Best-effort elapsed seconds, edited, dirty and saved flags at exit. Tutorial shown, done or dismissed. |
| `catalog_open`, `catalog_page`, `furniture_search`, `furniture_filter`, `product_view` | Catalog entry, page number, results with category and retailer, changed filter, and product details opened. Searches wait 650 ms after changes. |
| `placement_start`, `placement_cancel`, `furniture_edit` | Button or drag intent, cancellation, then an edit action (add, move, rotate, height, customize, shelf, remove, duplicate). Blocked indicates a placement conflict. Height is a bed setting. Drag previews are excluded. Held arrow and rotation keys are limited to one repeated event per second. |
| `camera`, `walk_used`, `display`, `graphics` | Mode or reset, first look or keyboard input in a walk view, lighting, walls or furniture toggles, quality selection or automatic tier change. |
| `layout_action` | Undo, redo, preset, save or reset. Save and reset report storage success. |
| `shopping_open`, `shopping_owned`, `shopping_copy`, `retailer_click` | Item count, ownership choice and storage success, clipboard outcome and count, or outbound click from list, detail or room items. |
| `feedback` | The `action` is `open`, `submit` (attempt), `success` (Formspree accepted the request) or `failure` (HTTP or network error). Each retry starts a new attempt. Success does not confirm inbox delivery. |
| `load_failure`, `retry` | Failure stage and available reason, or retry stage. |

## Reading the results

Use unique browsers for adoption and event counts for frequency. PostHog persists a random browser ID locally and assigns session IDs. Clearing storage or changing browsers splits visits. Shared browsers combine users. Person profiles, recording, autocapture and automatic page events are disabled. The payload allowlist excludes URLs, referrers, search text, feedback fields, room numbers and layout geometry.

- **Discovery** — Use an ordered funnel from `home_visit` through `hall_select`, `editor_launch` and `editor_ready`. Compare mobile and desktop. Filter room type to selected when measuring deliberate choices. Review direct arrivals separately.
- **Activation** — Compare ready viewers with unblocked edits and successful saves. Split by tutorial action and graphics quality. Use `editor_exit` for context about unsaved edits. Elapsed time includes idle time. Missing exit events are common, so use funnel drop-off as the primary measure.
- **Shopping** — Follow `product_view` to placement start, unblocked add, shopping open and retailer click. Break down by product and retailer. A click gives no purchase confirmation. Direct adds can bypass details.
- **Retention** — Start with a successful save and measure repeat `editor_loaded` with saved true on subsequent days or weeks. Compare with `saved_room_open` to understand My Rooms usage.

## Release check

Use a clean browser profile on the production domain. Check PostHog Live Events while skipping or completing the intro, searching for a hall, choosing a room, dismissing the tutorial, moving an item, saving and reopening it. Verify one event per action, a stable anonymous ID and no private fields. Check shopping copy, retailer links, graphics changes and fallback recovery. Confirm Vercel page views and performance samples separately. Test feedback delivery and activation in the receiving inbox. Check keyboard navigation, small-screen controls, favicon and the social card manually.
