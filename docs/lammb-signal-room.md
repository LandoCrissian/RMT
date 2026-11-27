# LAMMB Labs Signal Room

## Placement and design

Production baseline is RMT Sites v144, `30d06eb3a64beb897eb81bfb836706c480c0678b`, deployment `appgdep_6b093713fb048191a89382d404eb328a`, runtime revision 27. The fetched main source matched the successful release. Signal Room is a presentation-only change on this baseline and preserves concurrent product and engineering work.

Signal Room belongs under **Operations** at `/operations/signal-room` and `/es/operations/signal-room` with existing RMT operation links, locale navigation and back behavior. The Operations entry is a static frame showing the thin-liquidity fixture at its veto. It does not become another operational dashboard or add a second global-nav link. It stays static for low overhead and to avoid suggesting observation while nothing is playing. The full view animates only during intentional playback. Showcase mode expands the lattice, leaves the simulated-data label, controls and current explanation visible, and exits with Escape. It never records the screen or posts content.

RMT's public Operations already directs visitors to Mint Radar, the NFT paper ledger, mining research and Treasury. The old Mint Desk paths remain Radar aliases. The Vault remains on its own existing routes and permission checks. No standalone Market Agents or Scout destination was found in the checked-out public navigation. This does not assert anything about their external operation or availability. Their observations and wallet/verification flows are outside the candidate. All existing routes remain where they are.

The reference is AlphaMorph's event-driven visualization and separation of recorded, live and synthetic states, not its interface or its visual identity. The reference browser presented its 2D fallback because WebGL was unavailable. RMT uses a different graphic, a low-overhead SVG lattice with ordered axons, soft filaments and an evidence inspector. Static contours never animate. A directional pulse train is generated only for an event that advances in the selected trace. A textual event trace and a mobile node selector expose the same state. The private hosted prototype presented a sign-in gate. Its v1 source (`10639ecd006008803d9c785b136a4d5484ef1861`) and the standalone Library source were used to preserve all three scenario outcomes.

## Replay boundaries

- Thin liquidity: $8 displayed against a $25 minimum; the proposal is rejected. Stale market evidence: 90 seconds versus a 30-second age limit; it is rejected. The bounded illustrative paper case: $20 hypothetical debit plus $0.12 costs, $79.88 fixture cash left. These are prototype fixtures, not balances, quotes or market observations.
- Both rejection cases preserve original fixture cash and have no paper fills. The successful case opens a paper position and shows no realized result. None is a performance sample. The performance node explicitly marks evaluation unavailable.
- The ten events are localized views of the same chronological IDs and outcomes. Healthy connection colors are decorative state encodings, not evidence of live health. Direct seeking, pause, restart, scenario changes and backgrounding do not generate new pulses. Reduced motion removes motion without removing any step/evidence.
- No event collector, analytics, wallet, agent, transaction, market, treasury or mining call was added. Public route availability continues to use standard site behavior. Network and actor permissions are unchanged.

## Proposed future Codex event contract · version 1, read-only

No adapter, endpoint or provider connection ships with this candidate. Use an explicit projection of an authorized trace; never pass internal agent state, private history, signing requests, prompts or raw provider payloads to the browser. Integrate one source at a time only when cleared. Preserve each service's existing safeguards and cadence.

| Field | Contract |
| --- | --- |
| Envelope | `schemaVersion: 1`, stable opaque `traceId`, `sourceSystem` from a reviewed allowlist, and one mode from `simulation`, `historical-replay`, `live-observation`. Reject unknown versions, invalid modes, or source/mode combinations. |
| Provenance | Simulation carries fixture version and relative elapsed time only; historical carries original event timestamps plus recording provenance, not a new current timestamp; live requires verification timestamp, source, explicit as-of and expiry semantics. A stale/missing/invalid source stays stale/unavailable. No fallback from missing live data to synthetic data under the same label. |
| Events | Stable `eventId`, monotonic sequence plus `occurredAt` UTC for observed/replayed events or `offsetMs` for simulation, `nodeKey` and optional `fromNodeKey`, `strategyId` and policy version where applicable, bounded localized message keys/facts, references and typed outcome. Deduplicate by trace/event ID. Stable order drives the visual. No progress inferred from elapsed time alone. |
| Outcomes | Review, rejected with rule code and threshold, authorized paper only, or recorded. Verdict and rationale come from the producing system, not client inference. For observations, use an observation-only projection. No public dispatch/approval command and no implied fills from a verdict. |
| Evidence | Short opaque IDs scoped to an authorized projection with provenance and unit. Bound counts, validate types, render as text. Missing evidence must not become zero or success. Never expose member, wallet, proof, unmapped provider IDs or secrets. Use no raw URL or provider round trip in version one. |
| Safety and load | Verify visibility/authorization server-side even for historical samples. Redact before delivery, bound batches and payload sizes, stop animation on duplicate/unknown/out-of-order events, and no retention change. Keep no new visitor analytics or shared telemetry binding. |

Potential sources and ownership: Scout (observations and opportunities), Mint Desk (approved eligibility summaries), Market Agents (sanitized proposal or rejection metadata), strategy research (versioned proposals and explicit paper evaluation), Treasury Intelligence (public accounting summaries where approved). First integration recommendation is a small, explicitly authorized **historical read-only** sample with a separate selector, no polling and no runtime provider work. Keep the illustrative mode separate and available.

Before a separately authorized release, reconcile latest successful live source, run Sites/no-change verification, both locale routes and Operations navigation, use the usual staged publish checks, and record exact limits. New visual mode or data adapter changes require their own tests and schema/privacy/authorization review.

## Initial isolated candidate evidence

- `npm test`: 675 passed. The sitemap regression check now covers both canonicals and their reciprocal language alternates. `npm run typecheck`, `npm run build` and `git diff --check` passed.
- Local Chromium verified all three fixture outcomes, evidence references, replay transport and pulse, pause, manual reduced motion, showcase mode and Escape. The Spanish Operations entry reached the localized room; the mobile node selector showed the stale-evidence veto and its 90-second versus 30-second inputs.
- Both locales were checked for document overflow on Signal Room and the Operations entry at 320, 390, 430, 760 and 1280 CSS-pixel iframe widths. No horizontal overflow was observed. Desktop and Spanish mobile evidence were captured in the local browser.
- Release build feature assets were measured at 8,647 bytes gzip for the Signal Room JavaScript chunk and 3,041 bytes gzip for the related CSS asset (11,688 bytes combined). These exclude shared application assets and are not real-user performance or Web Vitals measurements. The graph uses inline SVG, no animation library, no WebGL requirement, no media download and no fixture data requests.
- The browser was Chromium and the database was isolated local D1. No physical-device, iOS Safari, assistive-technology or production trace validation was performed. The supported system reduced-motion preference is covered by source/test checks; the manual setting was exercised in the browser. There was no production deployment or operational mutation.

## Neural visualization release refinement

- The view uses a hand-drawn cortex silhouette, cerebellum and stem with SVG folds, radial depth and branching dendrites. Teal = observation, violet = evaluation, lime = decision, blue = recording. Amber marks a traced veto, not an independent market warning. Each rendered node keeps its matching inspector and trace entry. Color is supplemental to text labels.
- Only advancing playback mounts the three staggered axon sparks and a single arrival ring. The motion is bounded to one event and respects both operating-system and in-app reduced-motion settings. Overview artwork remains still. No animation SDK, external asset, data request or operational change.
- The refined release passed all 675 tests, type checking and a production build. Chromium verified both languages at 320, 375, 390, 430 and 1280 CSS pixels with no document overflow, plus the three outcomes, playback, pause, reduced motion, showcase and its Escape exit, and both Operations entry links. No physical iPhone or Safari check.
- The production-build feature assets measured 10,570 bytes gzip for JavaScript and 3,376 bytes gzip for CSS, excluding shared assets. This is not a Web Vitals measurement. Roll back to saved Sites v144 if necessary and only if no later production release would be overwritten.

## V2 — Neural Core observatory

The experience now starts in **Research simulation**. Three deterministic fixture streams are staggered and repeat in parallel, not gated behind Play. The colored traces, comet tails and subsequent bursts derive only from simulated events. Dim mesh lights are static anatomy. Selecting a neuron or feed item pins its evidence without interrupting the other streams. The Scenario archive holds the three preserved fixtures and manual stepping/scrubbing. It is not a real historical feed. Showcase hides the archive and feed, and Escape exits. Keyboard-operable Pause stops both frames and the synthetic clock. Reduced motion leaves a still brain with an updating text feed. Hidden documents suspend time and rendering.

The canvas has a cached depth mesh, a separate capped-resolution impulse layer, a lower neuron density on narrow layouts and a roughly 30-frame-per-second draw budget. Everything runs in the browser with no network calls, wallet access, permissions changes or utility integration. The pre-release design was checked in Chromium at mobile and desktop sizes, including the Spanish mobile inspector and all three scenario outcomes.

**Codex handoff.** `lib/neural-core.ts` supplies a versioned, read-only external batch type and ingestion guard, with independent high-water marks per source and stream. Server authorization, redaction, timestamp/freshness policy and evidence allowlisting must happen before calling this function. It rejects wrong modes, invalid envelopes, over-limit batches and stale or duplicate sequence positions. The clock and renderer consume only the local fixture adapter today. Do not fall back to simulations in a live or authorized historical view. A future adapter must explicitly map vetted events to the visualization, retain upstream timestamps and enforce a bounded visual buffer. No route, socket, poller, credential, mutable operation or connector is included.
