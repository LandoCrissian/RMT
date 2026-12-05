# RMT Operations Center
Open Control Center → Operations while signed in as the protected RMT owner. GET /api/control/operations is owner- and account-bound with no caching. It does not trigger any recovery or expose credentials.
 
The existing authenticated market workflow records per-run outcomes for sales, directory floors and the shadow index. Its chain operation also samples each fixed public domain at most once per 55 minutes. A 403 probe is inconclusive; it is not evidence of a global outage. An hourly GitHub Actions job independently reads the public catalog, activity, settings, Mint Radar and unexpired floor and offer evidence. Run node scripts/check-production-health.mjs for the same readback from another host. A passing probe confirms availability of sample data. Check per-collection coverage and index lag separately. Existing workflow failure notifications remain separate from the dashboard. No new delivery channel is configured.
 
Per stream, R2 retains up to 96 observations and 32 incident records, under a 30-day rolling history for closed incidents. Repeated failures update one open incident until a verified success. Health checks also surface missing or stale evidence without manufacturing an incident.
 
After a rate limit, OpenSea sales and directory floors share a persisted cooldown. The existing next eligible run retries; there is no additional scheduler, retry loop, or parallel credential-switch retry. Quota numbers are request caps, not purchased-provider plan balances. An observed floor is an asking price and not proof of completed sales. A cached shadow checkpoint is not evidence that the last attempt succeeded.
 
To verify a release on production, inspect a recent authenticated workflow run, then check Operations for sales coverage, floor and USD timestamps, and strictly newer chain checkpoint records. Use the renewal expiry state together with an actual workflow rotation outcome to verify renewal. Never rotate solely to fill a dashboard.
