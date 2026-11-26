# Public Mint Finder

This slice adds actionable public SeaDrop information to the English and Spanish Radar. It shows price before gas, current phase, phase timing, collection supply remaining, maximum per wallet, a source-block link, and the reviewed OpenSea collection link. It can check a public address against one selected supported mint. The cap check is not a private allowlist, a guaranteed mint, or a gas estimate. The site never connects a wallet, asks for a signature, submits a transaction, or stores the wallet address for this feature.

The finder is off by default behind `RMT_PUBLIC_MINT_FINDER`. The shared R2 lease allows at most one public terms refresh per minute. Unavailable or over-two-minute-old data is withheld. A fresh closed or exhausted drop does not appear under Open & Upcoming, and an unknown price is never free. Only reviewed bytecode shapes are allowed. Guns of the Hood additionally checks the proxy's ERC-1967 implementation slot and bytecode at the same block. The mint reader pins the block and rechecks its hash. The public feature does not widen the paper-trading contract allowlist or rely on OpenSea API access.

When the separately gated finalized shadow collector runs, it also maintains a bounded private intake queue for new SeaDrop schedule events. Exact contract matches from already collected marketplace details enrich the queue, but never create a public listing or prove eligibility. Unknown projects, automatic public publication, non-SeaDrop support, private WL/GTD/FCFS proof, gas estimates and collaboration outreach are not part of this release. The signed workflow can read a bounded queue using the `nft-discovery-intake` operation.

## Verified behavior

Two independent live Robinhood RPCs agreed on the three supported drops. The checked price for Guns of the Hood was 0.00003 ETH before gas, maximum 10 per wallet. A public test address had 10 remaining under the checked cap. Wearers was 0.001 ETH and 8BITS HOOD was 0.0001 ETH before gas. All had positive prices. The default batched application reader later reproduced the values at block 123482335. These are dated observations at the source block, not a promise about later conditions.

A local Chrome preview displayed genuine captured on-chain terms and the correct no-verified-free result. The English and Spanish layouts had no horizontal overflow at 320, 375, 390, 430 and 1120 CSS pixels.

## Wallet smoke check

Build with `npm run build`, then run `node scripts/smoke-public-mint-wallet.mjs` with public Robinhood RPC access. It reads live evidence for a fixed public test address, then uses the actual compiled RMT Worker with an in-memory D1/R2 and network-free replay of those responses. It checks both languages, the wallet POST and its `no-store` header, exact agreement with the live proof, cross-origin rejection, moderation and the no-result outage path. The test never sends a transaction or modifies production.

The native local Worker returned HTTP 503 after its DNS lookups failed for both RPC hosts. Ordinary Node requests reached the same endpoints. The compiled Worker replay returned HTTP 200 and the same on-chain public-cap result at block 123486057. The HTTP result was 10 remaining for the public test address. This was a replay of real chain responses, not a test of hosted network access.

After an approved rollout, load the hosted finder and perform a public test-wallet check through the hosted UI. The result must carry a fresh block and match a public RPC read at that block. If the hosted runtime cannot verify the chain, keep the finder disabled. Production was not changed by these checks.

## Unified Mint Radar

Contract reads now enrich the existing English and Spanish collection feed rather than rendering a second finder. The join uses reviewed contract addresses and only falls back to the canonical marketplace slug for unaddressed announcements. Fresh contract price, phase timing, public cap and collection supply replace stale marketplace public fields. Creator notes and distinct non-public phases remain attributed. A successful snapshot excludes hidden pins, and expired or unavailable terms do not become active or free results. Technical source details are inside each expandable card. All wallet actions share the same checker and an optional collection selector. No settings or trading logic changed.
