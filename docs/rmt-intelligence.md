# RMT Intelligence

The compact Discovery layout, Spotlight order, directory preferences and LAMMB jobs are independent of these changes. This feature adds no production schema or billing changes.

## Market activity

OpenSea’s documented collection sales API is called with GET only. The collector uses the private runtime secret `RMT_OPENSEA_READ_TOKEN`. Do not place the key in source, a browser request, a conversation, or build variables exposed to the client. Confirm the no-cost entitlement and coverage with the provider before enabling. No wallet or signer is used.

The reviewed Robinhood Chain collection contracts are pinned in `lib/market-intelligence.ts`. A complete response is required for each tracked collection. The ranking compares two contiguous 24-hour windows. It excludes ordinary transfers, self-trades, ambiguous multi-token transactions, private sales and unsupported payment assets. It requires minimum activity in both windows, an increase in sale count and volume, and dispersed buyers, sellers and tokens. Repeated and reciprocal pairs and heavy wallet concentration are filtered. These checks reduce manipulation risk and do not establish that apparently unrelated wallets are independent.

The collector stores only aggregates using the existing private R2 binding. It throttles refresh attempts to one per 30 minutes and the public snapshot expires in 90 minutes. Under-covered, stale or unconfigured results do not render a homepage rail. The rail describes completed activity for selected collections, not a price feed, return estimate or chain-wide ranking.

After release, use the Calendar panel’s owner-only Refresh market data action, or the owner-only `rmt_collect_intelligence` MCP tool. Verify a successful real provider response and coverage before adding an hourly schedule through the existing Sites scheduling mechanism. Leave the LAMMB schedule unchanged. Do not install or schedule a credentialed collector with a non-owner identity. An hourly job must check the existing no-cost allowance. Do not log provider headers or responses.

## Activation preparation — November 25, 2026

Public OpenSea `/api/v2/chains` confirms `robinhood`. Authenticated collection metadata confirmed 24 primary collection contracts (one per eligible published project, including LAMMB). No prices or sales were inferred from metadata. At four pages per collection, the expanded collector is capped at 96 reads per refresh and 192 reads/hour by its existing 30-minute lock. Free instant-key documentation allows 600 reads/hour but keys expire after seven days; refreshes must fail closed on expiry. Do not upgrade plans automatically.

The dedicated GitHub market workflow uses short-lived OIDC, bound to the exact repository IDs, main branch, workflow filename and market endpoint audience. Its credential stays in Sites; GitHub receives no OpenSea token. The workflow runs hourly at minute 17 after live run 45712169656 verified all 24 collections. It cannot deliver calendar suggestions or publish events. Existing owner-only refresh controls remain available.

Source review run [45706918089](https://github.com/LandoCrissian/RMT/actions/runs/45706918089) completed collection and OIDC delivery: 13 queued, 71 unchanged, zero expired. Its calendar artifact contains the official APEX season announcement. These are pending suggestions, not approvals or publication. The existing source workflow now checks daily at 12:37 UTC. The hourly LAMMB snapshot schedule was preserved.

## Production verification

The free API credential was issued and stored through native Sites secret storage as `RMT_OPENSEA_READ_TOKEN` (environment revision 23). Its provider expiry is December 2, 2026 at 22:12 UTC. No paid upgrade is enabled. All market data reads use authenticated GET requests. Credential renewal uses the documented free issuance endpoint and does not use wallet sessions or signers.

[Production market run 45712169656](https://github.com/LandoCrissian/RMT/actions/runs/45712169656) succeeded at 22:19 UTC on November 25: 24 tracked, 24 covered, two eligible, no failures. `/api/discovery/market` served the same real aggregates with its 90-minute expiry. TMO Initiates: 59 versus 23 sales; Suited Apes: 17 versus 12 sales across contiguous 24-hour windows. These are filtered marketplace observations, not investment recommendations or guaranteed liquidity.

Production originally rejected `redirect: 'error'` before network I/O; Workers supports `manual`, with explicit 3xx rejection to avoid forwarding credentials. The cache now retains a collector/coverage identity so code or pin changes do not reuse an unrelated attempt. A recent failed or stale attempt cannot report healthy coverage to the workflow. No provider response bodies, credentials or wallet sessions are logged.

The final regression checks include exact liquidity and wallet-concentration boundaries, redirects, partial coverage, stale snapshots, request throttling, GitHub workflow audience separation, event moderation and the existing membership, language and LAMMB tests. The application’s homepage, carousel, customization and translation components were not edited by this activation.

## Automatic OpenSea key replacement

Provision a dedicated 256-bit random hex key as the server-only Sites secret `RMT_OPENSEA_ROTATION_KEY`. Keep `RMT_OPENSEA_READ_TOKEN` configured as the initial credential and as a fallback. Only the existing authorized market route and owner refresh actions can run the collector. The first authenticated refresh attempts to initialize the encrypted store. Subsequently it requests replacement only within 48 hours of expiry.

A write conditioned on the private R2 object's version claims each attempt before issuance. The collector promotes a new key only after it has fetched the complete tracked-collection set with that key. It uses AES-GCM to encrypt the key with expiry metadata authenticated as associated data. The response and workflow report allowlisted status and timestamps, never key material. Failures preserve the previous credential and set a persisted retry deadline, with a minimum six-hour delay and provider retry headers honored. Read-rate limiting never triggers credential rotation or an immediate retry on a different key. Page requests are spaced and concurrency is limited. A 429 stops the refresh. The public rail may still show a previously complete snapshot until its original expiry, never a partial or newly dated fallback result.

No Cloudflare account token, secret-write API or new scheduled service is required. Disabling the deployment secret stops the rotation and restores the bootstrap-only path, so verify the bootstrap credential is valid before doing that. A data-only restore of R2 does not restore the Sites encryption secret. To recover if it is lost, set the original secret through Sites or remove only the old encrypted credential object under a separately approved recovery operation and provision a fresh independent key.

## Event review behavior

The existing scheduled GitHub workflow remains the source monitor. It reads first-party pages and accepts attributable structured announcements with explicit timestamps, as well as the reviewed Apex season format. The expanded collector can read the official Ape Fight Club page only if the exact link is on Suited Apes’ reviewed listing. No social scraping is used. Sources that only publish to social or omit dates require a manual evidence review.

The existing GitHub OIDC workflow delivers verified candidates to the Control Center Calendar pending queue. Owner approval is required. The homepage's existing Coming up carousel reads the same approved calendar feed and merges it with editorial entries. The interface stays bilingual and publisher-supplied event titles stay in the published language. Test the GitHub workflow from the repository default branch separately from Sites deployment, since deploying Sites does not replace a GitHub Actions workflow.

When replacing the fallback, save the original free issuance expiry alongside its exact token fingerprint in the optional server binding `RMT_OPENSEA_BOOTSTRAP_METADATA`. Its JSON fields are `sha256` (lowercase hexadecimal SHA-256 of the unmodified UTF-8 key) and `expires_at` (OpenSea's UTC timestamp). Keep both bindings server-side. A successful authenticated read and fingerprint match allow the collector to persist the verified expiry in encrypted storage during an issuance backoff. A rejected, expired, or mismatched credential cannot be adopted. Existing rate-limit deadlines still apply. A raw bootstrap without metadata remains compatible and its expiry remains unknown.
