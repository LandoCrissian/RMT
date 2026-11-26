# Mint Radar V2 operations

## Discovery and recovery

The authenticated market workflow advances finalized phase and mint checkpoints independently. Normal discovery jobs run up to three bounded passes while any lane still has known work, with a ten-second pause between passes. A discovery-only operator dispatch can request up to eight passes. Repeated checkpoints, time budget exhaustion, provider loss and conflicting block hashes are surfaced rather than skipped.

A visit to the public Radar can recover a stale discovery snapshot after 25 minutes. The recovery route accepts no collector inputs, uses a single conditional R2 lease, and does not pass marketplace credentials to the recovery worker. It is independent of GitHub scheduling but depends on traffic and RPC availability. It does not change marketplace cooldowns.

The incident checkpoint at 123537691 illustrates why the scanner reduces the request width gradually. Both providers rejected or exceeded the trusted response size for some wide requests. A 256-block mint-log request returned 1,033 results, while a 64-block request returned 115 usable events. The adaptive path preserves a contiguous checkpoint rather than jumping past saturated blocks.

Production logs report phase and mint lag, age of the finalized head, screened identities, publication and optional OpenSea enrichment status. The benchmark compares a sample around the shared checkpoint with a second provider. It measures agreement over the sampled range, not chain-wide recall. A recovered OpenSea match is not proof of a completed sales run or credential renewal.

## Public experience

The homepage shelf contains up to six projects ordered by first publication on RMT. Entries stop appearing there exactly 48 hours later, and remain in the directory subject to moderation. Enrichment uses the existing publication time.

Radar combines the reviewed feed with published NFT calendar entries, hides cancelled entries, and coalesces matching project and opening observations. Calendar exports include a 15-minute alarm that the calendar client may honor after import. Saved mint opportunities stay on this browser; account-synced project bookmarks are separate. There is no web push, email or rescheduling of imported reminders.

Wallet matches require a fresh, supported public-cap read. GTD, WL, FCFS and holder conditions are shown from public terms where available. Private allowlists, snapshots and undisclosed proofs remain unverified. Public holder reads establish a balance, not snapshot eligibility. Artwork comes from an existing reviewed RMT project asset or a published calendar event’s approved asset. Unreviewed collections use the default artwork.

Contract and schedule checks are separate from owner verification. Activity counts refer only to finalized mint logs in the displayed block window. They do not measure holders, sales quality or contract safety. No reputation score is generated.

72-hour autonomy, 95% coverage across Robinhood Chain and sub-minute detection require independent measurement and are not claimed by this release.
