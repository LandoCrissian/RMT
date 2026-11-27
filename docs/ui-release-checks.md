# RMT UI release checks

Use the actual RMT build in a browser, not just a render or static screenshot. Check 320, 375, 390, and 430 CSS pixels and a desktop width. Use a real phone when it is available and state explicitly when verification was browser emulation only. Cover English and Spanish at least on affected screens and on shared navigation. Review before-and-after views at the same width for visual changes.

- **First screen:** The screen's main job is clear and reachable. Saved projects lead the Library. Account offers settings, not promotions for destinations already in navigation. Studio offers focused tools instead of one continuous form. Preserve Discover's existing order and artwork.
- **Fit and operation:** No page-wide horizontal scrolling, cut-off labels, or controls behind navigation. Intentional carousels and data scrollers stay bounded. Open disclosures, charts, forms and menus to test their real dimensions. Test mobile touch or pointer, keyboard focus, and back navigation. Keep frequently used tap targets at least 44 CSS pixels.
- **Every useful state:** Check populated, empty, loading, and recoverable error states. Include guest, signed-in, and relevant owner or moderator roles. Use isolated fixtures for changes that would leave test records or alter production preferences. Report fixture checks separately from live checks.
- **Copy and density:** Keep one clear title and next action. Remove duplicate actions, decorative badges or explanatory paragraphs that do not help users decide. Put optional settings and context behind a clear disclosure. Use RMT's existing graphite and lime styles and keep typography and spacing consistent.
- **Data and release continuity:** Keep quote source, currency, and freshness visible. Never turn unavailable data into a zero or a live claim. Check affected APIs and adjacent journeys. Verify latest production source before publishing and recheck the live deployment without seeding accounts, drafts or events.

A release report should distinguish visual inspection, browser measurements, automated tests, and production checks. Record any unresolved issue and which context still needs verification.

Use the [public experience contracts](product-experience-v1.md) when changing navigation, storefront entry, carousel or project actions.
