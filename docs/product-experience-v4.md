# RMT Product Experience V4 — Premium Storefront

Based on the last published Sites v134. The storefront now leads with the existing approved Featured lineup, followed by the compact arrival and event shelves. A single context link describes Mint Radar as early discoveries and mint schedules. This does not promote Radar records or publish a second catalog.

## Engineering interface contracts

- **Featured:** consume only the storefront projection and existing Spotlight configuration. Preserve administrator choices, order, authentic managed/project art and the RMT creator disclosure. A six-second interval gives every selected slide the same time. Visible, in-view carousels pause for user interaction and respect reduced motion. Manual arrows and pause remain available. No paid placement or new rotation analytics.
- **New to RMT:** use the existing immutable first-publication date and 48-hour eligibility, 5.5-second timer, same compact card geometry, and no item cap. Arrivals and published event rails do not render empty boxes. Saved widget order remains valid.
- **Trending:** `/api/discovery/momentum` must return a fresh `asOf` and qualifying rows from the existing whole-UTC-week visitor comparison. The UI shows qualifying current catalog projects, not fabricated counts, trading volume or global rankings. The optional market card uses only the current, positive-sales data from `/api/discovery/market` and identifies its limited OpenSea coverage. Unavailable, stale and empty signals disappear.
- **Recommendations:** use shared published categories from explicitly saved projects. Show each matching category and approved project artwork. Do not show a panel with no matching catalog entries or fall back to a paid or arbitrary ranking. No browsing-history inference, tracking, or new provider calls.
- Search, direct Radar references, Spotlight administration, user scopes, permissions, review gates, routes and hosting bindings are unchanged. No new secrets, backend work or migrations.

Physical phones are not part of browser-width testing. Production checks avoid account and administration mutations.

Browser QA covered 320, 375, 390, 430 and 1280 CSS pixels in English and Spanish without page-wide overflow. New to RMT measured 108px at all checked widths. The preview checked Featured and arrival arrows, pause and a populated recommendation group. Production data at baseline had one qualifying RMT momentum row and no qualifying OpenSea market rows.
