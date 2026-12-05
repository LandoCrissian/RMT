# RMT Operations Center
Open Control Center → Operations while signed in as the protected RMT owner. GET /api/control/operations is owner- and account-bound with no caching. It does not trigger any recovery or expose credentials.
 
The existing authenticated market workflow records per-run outcomes for sales, directory floors and the shadow index. Its chain operation also samples each fixed public domain at most once per 55 minutes. A 403 probe is inconclusive; it is not evidence of a global outage. An hourly GitHub Actions job independently reads the public catalog, activity, settings, Mint Radar and unexpired floor and offer evidence. Run node scripts/check-production-health.mjs for the same readback from another host. A passing probe confirms availability of sample data. Check per-collection coverage and index lag separately. Existing workflow failure notifications remain separate from the dashboard. No new delivery channel is configured.
 
Per stream, R2 retains up to 96 observations and 32 incident records, under a 30-day rolling history for closed incidents. Repeated failures update one open incident until a verified success. Health checks also surface missing or stale evidence without manufacturing an incident.
 
After a rate limit, OpenSea sales and directory floors share a persisted cooldown. The existing next eligible run retries; there is no additional scheduler, retry loop, or parallel credential-switch retry. Quota numbers are request caps, not purchased-provider plan balances. An observed floor is an asking price and not proof of completed sales. A cached shadow checkpoint is not evidence that the last attempt succeeded.
 
To verify a release on production, inspect a recent authenticated workflow run, then check Operations for sales coverage, floor and USD timestamps, and strictly newer chain checkpoint records. Use the renewal expiry state together with an actual workflow rotation outcome to verify renewal. Never rotate solely to fill a dashboard.

## Forward indexing

Robinhood mainnet chain 4663 finalized block 130438240 at 2026-12-05 06:01:12 UTC. The official RPC returned it as finalized at 06:20 UTC, and Pinax independently confirmed finality and hash `0x0e9cdccb47a15dab78a342e08f9ba201b471a4c7ae9d444b87d3be1a9ac663bf`. Forward log ingestion starts at 130438241. Verify this pinned boundary before trusting a replacement RPC. Lag measures only blocks since the forward checkpoint.

The Cloudflare forward clock runs a bounded NFT discovery pass every five minutes and checks order books every quarter hour. The hourly sales collection retains provider cooldown and renewal checks. The GitHub workflow provides an independently authenticated hourly fallback, public health monitoring and manual recovery. Newly finalized events that arrive during a service interruption resume at the saved checkpoint. Receipts and a canonical block hash are required to confirm a settlement. Royalty figures cover verifiable Genesis royalty payments. Wallet-specific checks use the current contract state and the selected phase.

Inspect `/api/mint-radar/public-mints` for the cutover and lane checkpoints, and `/api/discovery/market` for forward settlement and royalty coverage. Deployment coverage distinguishes creation signals from the sampled block where every direct creation transaction was inspected. Private/guaranteed eligibility requires evidence scoped to the individual wallet and collection.

Keep the legacy R2 objects and database contents during maintenance. If rolling back across the cutover, first suspend all indexing entrypoints including traffic recovery. A storage-compatible forward fix retains checkpoints and avoids restarting retired scans. Resume the schedule only on a verified forward-capable release.

The cron-only Worker source and schedule are under infra. Each signed request binds the operation and the five-minute discovery slot or 15-minute market slot. Sites accepts the slot once per operation with an atomic R2 update. The secret exists only on the Worker and Sites. Never log signatures or credentials. Keep the clock on the existing free account. For maintenance, pause its cron and the GitHub workflow together. Re-enable both after checking the deployed release and its anchor.
