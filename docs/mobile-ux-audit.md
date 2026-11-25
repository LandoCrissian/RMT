# RMT mobile refinement and release verification

This release keeps the existing Sites project, custom domain, D1/R2 bindings, authentication, paid-feature settings, review permissions, and administrator-managed spotlight. No database migration or new service is needed. The source baseline is Sites version 57, including the concurrent Bitcoin Mining Desk work.

| Surface | What this pass checks |
| --- | --- |
| Discovery and directory | Project order, search, category filters, list view, four-row grid in 2/3/4-column modes, layout preference across reload, page item anchoring, viewport overflow |
| Homepage widgets | Spotlight unchanged, verified events, new arrivals, saved shortcuts, updates and guide. Local-only keyboard-operable ordering and reset |
| Project showcases | Every public listing in English and Spanish, canonical metadata, image/launch links, modal focus return, scroll position, and retained details |
| Calendar and guide | Both locale entries, event details, official destinations, calendar download and share artwork, published versus pending behavior in fixtures |
| Account, library and following | Anonymous account entry and access boundaries in the live/read-only checks. Automated fixture coverage for sign-in, linking, session recovery, library sync, following and authorization |
| Builder Studio, claims, review and Control Center | Isolated regression coverage for submission/publication, ownership verification, role guards, review audit, calendar moderation and settings. No live test submissions or approvals |
| Profiles and the Mining Desk | Public profile not-found case and existing gate/treasury tests. Existing vault, market, money lab and management routes are kept. No wallet signing or treasury actions |
| Advertising, SEO and public assets | Advertising stays hidden. Sitemap, robots, share metadata and artwork preserved. No price or marketplace signal added |

Browser preferences only control the visitor's layout. Project pinning was evaluated separately: the Saved shortcuts widget already gives guests and members a quick way back to projects. A separate pin action would need clear behavior for unsaving, account switching and hidden projects, so it isn't part of this pass. Widget changes never change ranking or reach for other users.

Use the following evidence independently: full repository tests, compiled Worker, route checks, viewport browser checks, and a real signed-in device smoke when an authorized owner/member session is available. The last item is not implied by fixture success. Third-party destination checks confirm reachability from the test environment, not end-to-end behavior on external sites.
