# RMT Intelligence 2.0 shadow benchmark

The chain collector and existing OpenSea rankings are separate. The chain collector indexes supported Seaport settlements using finalized Robinhood Chain logs and successful receipts. It does not count unaccompanied transfers, mints, mixed or bundled settlements, or unsupported currencies. The checkpoint and last 4,096 verified entries are stored in a separate private R2 object. Each run advances at most 8,192 blocks, starts with the most recent 8,192 finalized blocks, uses CAS for the checkpoint and fails over across validated Robinhood Chain RPCs. This is not complete historical backfill or sustained full-chain coverage. No public ranking, membership, LAMMB job or UI was changed.

This document records the earlier benchmark. Current production starts from the finalized cutover in [Operations](operations.md#forward-indexing).

## Provider findings

- Robinhood public RPC and Pinax returned 54 and 2,302 Seaport logs from the same 4,096- and 65,536-block ranges. Sampled receipts below matched across both.
- Blockscout is the chain's linked explorer. Its public token API returned HTTP 403 in the test runner. No Blockscout-backed ingestion was enabled.
- Alchemy's mainnet demo rejected the request and the connected tool did not recognize the network. The optional first-party Alchemy endpoint is capped at 10 blocks per free-tier request and was not configured. It makes sense for receipt verification, not as a wide historical scan. No credential or plan was added.
- PublicNode returned a finalized head but required an archive token for those log reads. It is not enabled in the indexer.
- Crius' anonymous documented sample price endpoint returned the expected token and pool data. DexScreener returned HTTP 200 with no pairs for the same contract in search. This is one sample, not proof of chain-wide coverage. Neither token feed is connected to NFT trends or published.
- OpenSea remains the source for the current branded rankings and any marketplace-specific data. Chain evidence does not include active listings or floors.

## Live read-only benchmark

Blocks 123264524–123330059. Scanned 16/16 ranges in 44.2 seconds including sample receipt reads. Up to three recent candidate transaction receipts per collection were compared across the two providers. Missing samples are not zeros for sales. Rejected means excluded by the deliberately narrow decoder, not an allegation of bogus activity.

| Collection | Candidate txs | Receipt pairs | Verified | Excluded | Provider error |
|---|---:|---:|---:|---:|---:|
| suited-apes | 2 | 2 | 1 | 1 | 0 |
| cubist-hoods | 28 | 3 | 0 | 3 | 0 |
| exit-liquidity-society-packs | 0 | 0 | 0 | 0 | 0 |
| lammbs | 0 | 0 | 0 | 0 | 0 |
| ccff00 | 6 | 3 | 2 | 1 | 0 |
| pixel-hood-arcade | 1 | 1 | 1 | 0 | 0 |
| cannacats-v2 | 3 | 3 | 3 | 0 | 0 |
| cash-grab-rh | 2 | 2 | 0 | 2 | 0 |
| animal-pharm-71884901 | 1 | 1 | 0 | 1 | 0 |
| pricedout | 2 | 2 | 1 | 1 | 0 |
| companions-by-wfit | 13 | 3 | 3 | 0 | 0 |
| tmo-initiates | 10 | 3 | 2 | 1 | 0 |
| rillaz-n-da-hood-apex-collection | 3 | 3 | 2 | 1 | 0 |
| claystonkz | 0 | 0 | 0 | 0 | 0 |
| stray-cucks | 3 | 3 | 2 | 1 | 0 |
| moneymomos | 8 | 3 | 3 | 0 | 0 |
| wif-outlaws | 2 | 2 | 1 | 1 | 0 |
| bored-traders | 0 | 0 | 0 | 0 | 0 |
| hood-vandalz | 2 | 2 | 1 | 1 | 0 |
| robin-rabbits | 1 | 1 | 1 | 0 | 0 |
| 1kiss | 0 | 0 | 0 | 0 | 0 |
| synchronized-mindz | 0 | 0 | 0 | 0 | 0 |
| abstract-workers2 | 0 | 0 | 0 | 0 | 0 |
| hoodfi | 0 | 0 | 0 | 0 | 0 |

Total 37 paired receipts, 23 verified sales, 14 excluded, and 0 provider errors. Verified samples in 13 of 24 collections.

## Capacity and release gate

The finalized chain produced approximately 21,600–24,200 blocks/hour across recent windows (4,096 to 65,536 blocks). The original 4,096-block hourly ceiling could not keep up. At four scheduled shadow runs per hour and 8,192 blocks per run, the new theoretical ceiling is 32,768 blocks/hour. Dense windows still shrink or defer rather than skip coverage, and GitHub can delay scheduled runs. Production needs sustained checkpoint evidence before any public cutover. The OpenSea path still runs hourly and the two collectors remain isolated.
