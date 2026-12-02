# RMT Design Release 002 — Connected Experience

Production baseline: Sites version 150, commit `ed75e4e0d8b4b055207ad5fb3f455f221b8c4df7`. Preserve that release's routes, discovery and carousel behavior, moderation, hosting, authentication and read-only Vaults.

- Discover retains existing feature order and artwork, with clearer section hierarchy and compact price rows.
- The browser remembers the chosen USD or ETH view across Discover, project pages and My Library, including language changes. Offers retain their native WETH label. The USD display falls back to the native unit without a valid conversion. Historical charts plot observed OpenSea asking prices, use their original recorded rates, and fall back to ETH without sufficient historical USD coverage.
- My Library keeps saved and pinned projects first, exposes collection and pin filters, and adds a Watchlist for saved collections with reviewed market coverage. The existing account-scoped dashboard returns only saved-project cached offers and never calls a market provider for a watchlist read.
- LAMMBs Vault adds overview, eligibility, assets and history navigation. Assets and history disclose that nothing verified was published rather than showing invented amounts or events. The simulator and fee preview do not read wallets or move funds. Builder Studio uses the same localized Vault Studio interface.
- Existing navigation, filters, submission workflows and swipe rules remain. Loading placeholders are static and transitions respect reduced motion. A swipe rechecks that it is still clear of interactive controls and overlays at completion.

## Acceptance

- Chrome: 47 route/navigation cases at 320, 375, 390, 430 and 1280 CSS pixels (235 width checks), no page-wide overflow. Compared the candidate Vault detail with the live version 150 at the same desktop width.
- Local fixture: chart and prices from seeded local market observations, ETH choice carried from profile to Library, keyboard pinning and pin filtering, Spanish Builder Studio linkage, swipe-back from Vault detail, and slider gesture exclusion. These checks did not use production user records or a physical iPhone.
- Domain preflight: both bindings and TLS returned active after refresh. The managed environment received HTTP 403 with `x-openai-site-blocked: true` for both custom hostnames while Sites' assigned URL served HTTP 200. This does not establish a public outage. No DNS, hosting, access policy or financial configuration changes.

Recheck the live English and Spanish routes after publication. Do not publish fabricated market observations, financial operations, or test fixtures.
