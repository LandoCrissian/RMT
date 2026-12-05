# Robinhood Chain discovery

Production begins at the finalized boundary recorded in [forward indexing operations](operations.md#forward-indexing). The original shadow trial and its measurements are retained below for reference.

This is an opt-in, private observation lane. It does not publish to Mint Radar, contact projects, infer allowlists, accept deposits, alter paper trading, or depend on Discord or a marketplace API key. All chain traffic is read-only on public RPC hosts already used by RMT. No new service, job identity, database binding, or dependency is required.

## What it observes

- Published SeaDrop V1 `PublicDropUpdated` events from the pinned SeaDrop contract. Preserve every update in block/log order, including a closed or disabled schedule. These observations are schedule evidence, not verified collection ownership, remaining supply, creator collaboration or wallet eligibility.
- Zero-from ERC-721 transfers and ERC-1155 single/batch mint and ERC-2309 consecutive events across collection addresses. Require four topics for the shared ERC-20/ERC-721 event, validate shape, ignore zero-unit events and the known liquidity-position manager, then quarantine every resulting candidate. The replay candidate key is `4663:normalized-address`, not the collection name. A lookalike log or ERC-165 response alone would not make a candidate safe.
- Forward deployment coverage includes supported creation signals and sampled direct creations. This is not a full execution trace or general factory index, and cannot find private WL/GTD invitations.

## Recoverability and capacity

Forward collectors verify the pinned chain, block and hash, then scan new blocks after the checkpoint. The historical scanner and its dispatch input were retired. Legacy observations remain in storage.

Lanes use bounded block ranges, shrink on dense/capped results, fail over between known URLs, verify chain/finality and the checkpoint hash, and stop on a contradictory finalized hash. A failed subrange stays pending. Only a storage compare-and-swap publishes a checkpoint across all completed lanes. Content-addressed evidence segments store ordered, deduplicated log positions and link to their prior segment. Uncommitted orphan segments can be ignored. The digest-checked reader supports bounded replay and never uses a public route. Tokens and amounts are exact decimal strings, recipients are not stored.

Storage grows with observations. A shadow soak must measure quota impact, RPC pressure, segment growth, backlog and coverage, including truncation checks against a second provider. Do not enable indefinite collection before agreeing on retention or publish unmoderated events. A provider that silently truncates below the guard is not detected solely by shape validation.

## Deployment boundary and acceptance

Both the runtime variable and existing GitHub collector workflow variable `RMT_NFT_DISCOVERY_SHADOW` must be exactly `1` for scheduled shadow writes, after code review. The existing main-branch signed workload identity remains required. The new operation is isolated from sales, directory floors and portfolio collection. This change does not set either variable.

An initial sample on public Robinhood RPC returned 110 four-topic ERC-721 mint logs over 2,048 finalized blocks versus 1,656 matching logs with only the two leading topics, preserving all 110 NFT-shaped hits. A denser 8,192-block sample returned 1,047 results, which the code treats as an uncertain response and rescans in smaller ranges. A separate private run against the public RPC with an in-memory store completed recent phase and mint coverage plus its first historical slice in about 19 seconds across 21 requests. Targeted live historical scans independently reproduced all three GOTH schedule updates and ten first-mint events. These are spot measurements, not a sustained latency or completeness guarantee.

The GOTH replay fixture contains three real SeaDrop schedule logs and ten first-mint logs. The first schedule was observed at block 123182106, 48 seconds after deployment. The final update at 123194151 pushed the opening to 2 p.m. Denver time on November 25, 2026. The first mint appeared at block 123285170. The fixture redacts recipient topics without changing the tx hashes or contextual evidence. Compare the phase log and receipt through [the public Robinhood RPC](https://rpc.mainnet.chain.robinhood.com) or [the GOTH contract explorer page](https://robinhoodchain.blockscout.com/address/0x1d3f3b153533bde7912da634b38ab50b3b90456d).

Before a public integration, require shadow coverage with no growing checkpoint gap, verified contract identity and metadata, creator/venue provenance, and moderation. Until then never classify a detected contract or private phase as an actionable or eligible mint.

## Private load and freshness checks

A checkpoint at the provider's finalized block is not proof of a fresh feed. In one simultaneous check, Robinhood's public RPC reported latest about 1 second old, safe about 11 minutes old and finalized about 17 minutes old. Pinax returned the same safe and finalized blocks. The collector now returns finalized head age separately from blocks left to scan. These measurements are samples, not latency estimates or guarantees.

The phase and mint lanes can scan up to three and four contiguous slices per run, respectively within the existing bounded RPC budget. Both retry smaller windows on dense responses. A failed extension leaves its first block pending. History remains limited to one slice and starts after both live lanes so it cannot take their RPC budget. Neither an aged head nor a stalled checkpoint is evidence that nothing minted.

Independent Robinhood RPC and Pinax responses agreed on event IDs in seven sampled ranges, including both GOTH schedule windows, its first-mint window, and four recent ERC-721 ranges. A separate ERC-1155/ERC-2309 query across 12,288 recent blocks returned five log payloads that matched exactly. This is spot verification, not a completeness guarantee or continuous two-provider enforcement.

Four private, live polls used a local file-backed checkpoint. The provider returned the same finalized head throughout those polls. The digest-checked replay recovered 146 unique recent mint observations and 2,177 unique historical observations. Those polls tested persistence and head staleness, not advancing-head throughput. For stress testing, separate runs used the real historical log data with pinned, moving finalized snapshots.

In the paired 8,192-block stress window ending at 123414475, the earlier build left 7,168 mint blocks pending. The live-first revision reached the finalized block with 1,765 accepted mint observations. This used 41 RPC responses and about 66 seconds, and archive progress was unavailable on that tick. That is a successful live catch-up with little capacity margin, not proof of sustained operation. The schedule scan was also caught up. In the seven-snapshot throughput replay, the intermediate adaptive build ended at zero backlog versus 12,288 blocks pending for the earlier build.

## Near-tip provisional feed

The provisional collector is a separately gated read-only trial. It replaces one short-lived snapshot under `intelligence/nft-discovery-provisional-v1/`. It does not write finalized checkpoints, submit a discovery for public review, write directly to the reviewed public feed, feed paper trading, or change the schedules of existing collectors.

Two known RPC providers must independently report the correct chain and fresh tips. The collector chooses the lower common height, compares its block on both providers, compares the complete decoded mint and phase responses over up to 256 blocks, and rechecks the common block after reading the logs. It excludes heights either provider already reports finalized. A result is **unconfirmed**, even when both RPCs agree. The finalized collector remains the source of evidence that a specific event was finalized.

A timeout, stale tip, oversized response or disagreement withholds the snapshot. A written snapshot may never be served more than 45 seconds after observation or with a source block older than 35 seconds. A same-height branch replacement replaces the snapshot and withdraws evidence absent from overlapping coverage. Evidence leaving the rolling window is neither confirmed nor disproven by that departure. A count of unscanned blocks reports any gap between two available windows. A gap is unknown after an unavailable snapshot, not assumed to be zero. This rolling view is not an event delivery guarantee or historical index.

The existing signed automation endpoint accepts the distinct `nft-discovery-provisional` operation only when `RMT_NFT_DISCOVERY_PROVISIONAL=1`. The authenticated response returns aggregate counts with `no-store`; it does not expose raw event data. The flag is off by default and there is no high-frequency schedule. A private soak across busy windows, outages and provider limits is required before considering activation. The public feed must not expose private draft findings as verified or use provisional records to claim eligibility.

Six short live shadow polls used Robinhood's public RPC and Pinax. The agreed snapshot tips were 10–14 seconds old when the scans finished, versus 877–1,254 seconds for the finalized heads returned in those same runs. This run observed 30 distinct new event IDs across overlapping windows and no block gaps between polls. Each accepted poll used 16 read-only RPC requests. These spot measurements do not establish continuous coverage or rate-limit headroom. Local worker testing also verified an unauthenticated request received HTTP 401 before collection.

A separate two-provider historical check pinned the simulated near-tip head to each known GOTH event block. The provisional scanner recovered all three schedule revisions and ten first-mint events, using actual historical RPC logs and without inserting anything into the finalized index.

## Release candidate and rollback

The English and Spanish public Radar can display an optional Chain Pulse section. Both `RMT_NFT_DISCOVERY_PROVISIONAL` and `RMT_NFT_DISCOVERY_PREVIEW` must equal `1` for the section and its read-only endpoint to activate. When disabled, the section is absent and its endpoint exits before reading storage or calling upstream services. Neither flag was enabled in production during preparation.

Chain Pulse shows at most five projects pinned to reviewed contract addresses and currently visible in the RMT directory. Unknown and hidden projects stay private. A snapshot cannot create a directory listing, revise the existing mint list, show a wallet result, or affect simulated or real trades. The English and Spanish section labels data unconfirmed and shows fresh-empty and unavailable states separately. The public response contains public project names, slugs, event kinds and snapshot timing only. The visibility lookup is a single scoped database query.

An open foreground Radar tab can request refreshes. A conditional R2 lease shared with the signed collector limits RPC scans to one per 30 seconds globally, no matter how many visitors are present. A failed scan backs off for 90 seconds. Each scan uses a 22-second network deadline and a maximum of 16 read calls in the normal nonempty path, at most 120 refresh attempts or 1,920 read calls per hour when continuously requested. There is no refresh when nobody views the page and no added hosted service. The public providers are best effort. This is a bounded public preview, not a latency promise or an always-on alerts service.

When authorized to publish, verify that the live Sites source is still an ancestor of the exact candidate, preserve concurrent work, and use the existing RMT Sites project and domain. Build and ship with both flags off first. Verify the existing English and Spanish pages, the disabled endpoint and the opportunity/wallet flows. For a canary, enable both flags and apply the new environment revision to the same saved build. Verify one successful or honestly unavailable pulse, locale links and the unchanged reviewed feed. Watch errors, freshness and the collector cooldown before widening promotion. To roll back, unset the public preview flag and apply the environment revision, or turn both off to disable manual collection too. No schema migration, visitor account change or RPC credential is needed.

The isolated preview was tested in Chrome at 320, 375, 390, 430 and 1120 CSS pixels in English and Spanish. Populated, unavailable, expired, moderated-hidden and disabled states were observed. The longest layouts had no horizontal page overflow and project links were at least 44 pixels high. The Guns of the Hood project link and wallet shortcut worked. The local preview fixture was removed and the disabled response was checked without flags. These were browser viewport checks, not a physical-phone or production-canary test.

The release replay ran 42 read-only live polls over about 17 minutes. Both providers agreed on 41 snapshots. At completion their agreed blocks were 10–16 seconds old, and the largest accepted snapshot contained 96 observations. The slowest accepted poll took 20.12 seconds. A poll was withheld and collection recovered on the next poll. The unavailable interval left 130 blocks outside the accepted fast snapshots, so this does not establish gapless alerts. Neither outage nor preview data affects the reviewed Radar or its evidence. The local release build passed all 581 tests and type checking.
