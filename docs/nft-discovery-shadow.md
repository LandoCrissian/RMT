# Robinhood Chain discovery shadow

This is an opt-in, private observation lane. It does not publish to Mint Radar, contact projects, infer allowlists, accept deposits, alter paper trading, or depend on Discord or a marketplace API key. All chain traffic is read-only on public RPC hosts already used by RMT. No new service, job identity, database binding, or dependency is required.

## What it observes

- Published SeaDrop V1 `PublicDropUpdated` events from the pinned SeaDrop contract. Preserve every update in block/log order, including a closed or disabled schedule. These observations are schedule evidence, not verified collection ownership, remaining supply, creator collaboration or wallet eligibility.
- Zero-from ERC-721 transfers and ERC-1155 single/batch mint and ERC-2309 consecutive events across collection addresses. Require four topics for the shared ERC-20/ERC-721 event, validate shape, ignore zero-unit events and the known liquidity-position manager, then quarantine every resulting candidate. The replay candidate key is `4663:normalized-address`, not the collection name. A lookalike log or ERC-165 response alone would not make a candidate safe.
- Deployments with no supported mint or SeaDrop event are not observed. This is not a full execution trace or general factory index, and cannot find private WL/GTD invitations.

## Recoverability and capacity

Three cursors track recent phases, recent mint activity, and a non-overlapping fixed 65,536-block historical sweep. The first finalized head sets a 768-block recent overlap with the observed tip and fixes the historical boundary. The floor and cursor stats are returned privately. Blocks earlier than the initial floor are explicitly outside this sweep. For a reviewed historical replay, the optional private runtime variable `RMT_NFT_DISCOVERY_BACKFILL_FROM` sets an initial decimal block within one million blocks of the live boundary. To include GOTH, the floor must be at or before 123182106. Once state exists a conflicting floor is rejected, not silently reset.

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
