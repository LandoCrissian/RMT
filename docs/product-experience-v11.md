# V11 · Onboarding, engagement and retention

| Journey | What changed or was intentionally reused |
| --- | --- |
| First visit | One inline, dismissible bookmark tip on default Discover for a ready guest without saves. No overlay, autofocus, guide duplication or sign-in gate. Only a dismissal preference is stored on this origin. |
| First save and return | The existing status message points to My Library after a first durable guest save. A saved profile links directly to Library. When storage is blocked, the existing visit-only status remains accurate. Returning guests keep their shortcuts and existing save-based recommendations when a category matches. |
| Guest Library | Prioritize first-save instructions and project browsing over an empty briefing. Keep the ecosystem calendar and optional sync. Reuse existing saves, collections, recents and confirmed-event data. Unavailable saved references retain their existing recovery state. |
| Following | Clarify that following puts reviewed project updates in personal Activity. Saving still works without signing in and does not enable notifications. Follow API, account checks and preferences are unchanged. |
| Discovery and events | Retain the optional Beginner Guide and interest picker, recent and save-based discovery, existing briefing and upcoming confirmed events. No extra feed, request, invented date or recommendation. |
| Builders | Distinguish submitting a new project from claiming an existing listing. Ownership is reviewed before edits are granted. The invite panel respects the submission setting. Claim, share and builder routes retain their existing contracts. |
| Sharing | Preserve canonical project URLs, reviewed attribution, native share and clipboard fallback. A share action does not post automatically. |
| Home screen | Use a browser-provided prompt only after user activation. Otherwise offer on-demand instructions for recognized iOS Safari or Android Chrome. Hide entry points in a frame, in standalone mode or if unsupported with no native prompt. Offer a shortcut in guest Library after a save. Reuse the manifest and service worker. Browser heuristics cannot confirm whether a separately installed app exists when RMT is opened in a normal browser tab. |

No changes to publication gates, carousel timing, swipe back, V10 accessibility, account checks, authentication, provider calls, permissions or backend operations.

## Analytics interface requirements for Codex

V11 emits no onboarding or retention telemetry and introduces no identifier, cookie, backend endpoint, SDK or service. Do not repurpose the existing Beginner Guide event, recommendations, or Library seen-at marker as analytics for the inline tip. Existing collection is outside this release.

If future measurement is approved, use existing first-party aggregation infrastructure if it can meet these requirements:

- Use an allowlisted, versioned schema for daily totals of hint shown, tip dismissed, and first save confirmed. Count a shown hint only when visible. Count save success only on the authoritative result. Keep visit-only and durable saves separate if reporting both. An accepted install prompt is not a confirmed install.
- Break down only by coarse surface and locale when sample size permits. No project/account IDs, raw paths or referrers, search terms, wallet identifiers, persistent browser IDs, IP addresses in analytics payloads, fingerprinting, or identity stitching.
- Honor opt-outs and DNT/GPC. Set explicit short retention for operational deduplication, exclude test/admin traffic, and suppress low-volume breakdowns. Review privacy copy, opt-out behavior and retention before collection.
- Report aggregate event counts, not unique people or cohort retention. Do not divide unrelated totals into an attribution claim. If anonymous repeat-visit measurement cannot meet the above requirements, report it as unavailable.

## Verification

Isolated Chromium preview covered English desktop first save, Library navigation and reload persistence, dismissal persistence and post-dismissal focus, and Spanish Discover, empty Library and project following copy. Reflow checks at 320, 375, 390, 430 and 1280 CSS px used same-origin preview frames. No physical-device installation, signed-in follow/claim mutation, or social post was performed.
