# RMT Intelligence

The compact Discovery layout, Spotlight order, directory preferences and LAMMB jobs are independent of these changes. This feature adds no production schema or billing changes.

## Market activity

OpenSea’s documented collection sales API is called with GET only. The collector uses the private runtime secret `RMT_OPENSEA_READ_TOKEN`. Do not place the key in source, a browser request, a conversation, or build variables exposed to the client. Confirm the no-cost entitlement and coverage with the provider before enabling. No wallet or signer is used.

The reviewed Robinhood Chain collection contracts are pinned in `lib/market-intelligence.ts`. A complete response is required for each tracked collection. The ranking compares two contiguous 24-hour windows. It excludes ordinary transfers, self-trades, ambiguous multi-token transactions, private sales and unsupported payment assets. It requires minimum activity in both windows, an increase in sale count and volume, and dispersed buyers, sellers and tokens. Repeated and reciprocal pairs and heavy wallet concentration are filtered. These checks reduce manipulation risk and do not establish that apparently unrelated wallets are independent.

The collector stores only aggregates using the existing private R2 binding. It throttles refresh attempts to one per 30 minutes and the public snapshot expires in 90 minutes. Under-covered, stale or unconfigured results do not render a homepage rail. The rail describes completed activity for selected collections, not a price feed, return estimate or chain-wide ranking.

After release, use the Calendar panel’s owner-only Refresh market data action, or the owner-only `rmt_collect_intelligence` MCP tool. Verify a successful real provider response and coverage before adding an hourly schedule through the existing Sites scheduling mechanism. Leave the LAMMB schedule unchanged. Do not install or schedule a credentialed collector with a non-owner identity. An hourly job must check the existing no-cost allowance. Do not log provider headers or responses.

## Activation preparation — November 25, 2026

Public OpenSea `/api/v2/chains` confirms `robinhood`. Collection metadata confirmed 18 primary collection contracts (one per project, including LAMMB); six other primary lookups require authentication and remain excluded. No prices or sales were inferred from metadata. At four pages per collection, the expanded collector is capped at 72 reads per refresh and 144 reads/hour by its existing 30-minute lock. Free instant-key documentation allows 600 reads/hour but keys expire after seven days; refreshes must fail closed on expiry. Do not upgrade plans automatically.

The dedicated GitHub market workflow uses short-lived OIDC, bound to the exact repository IDs, main branch, workflow filename and market endpoint audience. Its credential stays in Sites; GitHub receives no OpenSea token. The workflow is manual-only until a live authenticated refresh verifies complete coverage, after which an hourly schedule can be enabled in this public repository. It cannot deliver calendar suggestions or publish events. Existing owner-only refresh controls remain available.

Source review run [45706918089](https://github.com/LandoCrissian/RMT/actions/runs/45706918089) completed collection and OIDC delivery: 13 queued, 71 unchanged, zero expired. Its calendar artifact contains the official APEX season announcement. These are pending suggestions, not approvals or publication. The existing weekly source schedule and hourly LAMMB snapshot schedule were preserved.

## Event review behavior

The existing scheduled GitHub workflow remains the source monitor. It reads first-party pages and accepts attributable structured announcements with explicit timestamps, as well as the reviewed Apex season format. The expanded collector can read the official Ape Fight Club page only if the exact link is on Suited Apes’ reviewed listing. No social scraping is used. Sources that only publish to social or omit dates require a manual evidence review.

The existing GitHub OIDC workflow delivers verified candidates to the Control Center Calendar pending queue. Owner approval is required. The homepage's existing Coming up carousel reads the same approved calendar feed and merges it with editorial entries. The interface stays bilingual and publisher-supplied event titles stay in the published language. Test the GitHub workflow from the repository default branch separately from Sites deployment, since deploying Sites does not replace a GitHub Actions workflow.
