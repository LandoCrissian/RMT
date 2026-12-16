# Scout intelligence (release 183)

The public Scout adds a no-observed-mints filter and an Intelligence screen with
three views: forward forecasts, token momentum and observed deployment senders.
Guest access, locally saved watches, moderation and the existing directory
remain unchanged.

## Forward research

The existing Crius new-token feed supplies reported holder counts and
liquidity. A fresh observation and an earlier observed sample of the same
contract are required to issue a forecast. The target is a holder count increase
of at least 10%, with at least five additional holders. Issuance is limited to
one forecast per token per 24 hours, with at most 40 new forecasts per update.

Each forecast stores its issuance timestamp, original sample, target, trend
bucket, method, sample count and horizon-specific estimate. The initial binary
rule predicts growth after an observed increase; after 20 evaluated outcomes
for a trend/horizon, the estimate is Laplace-smoothed empirical frequency.
Future readings cannot change the original estimate. New observations
train future forecasts only. An outcome needs a source reading at or within
30 minutes after the 1, 6, 24 or 72 hour deadline; missing readings are
separately counted and never treated as failed forecasts. Accuracy and Brier
loss are compared against an always-no-growth classification baseline.
The method does not predict price, profit or investment suitability.

Coverage is conditional on the upstream new-token sample, including its
minimum liquidity threshold, collection cadence, availability and age.
Repeated tokens can correlate observations. The ledger maintains up to
1,800 forecasts across 30 days and the client displays the latest 100.
The public API also returns summary metrics for all retained forecasts.
No historical predictions are synthesized.

Momentum compares first and latest fresh readings from the same feed.
A 30% decline from a positive starting liquidity is highlighted. A feed
disappearance is not a liquidity withdrawal. Holder growth can include
transfers and bots. These are observations for inspection.

## Deployment history

The existing collector's finalized creation evidence and receipt are joined
on transaction and block hash. For direct creation the receipt must name the
same created contract and have a null recipient. For factory creation the
existing collector's verified CREATE/CREATE2 trace establishes the contract;
the receipt identifies the initiating transaction sender. This can be a service
or factory user. It does not establish project affiliation or individual identity.
Only currently public Scout NFT contracts are exposed. Coverage is limited to
retained intake records and bounded recent deployment replay.

## Operations

The existing authenticated forward market clock updates both ledgers. Scout
guest reads also wake forecast collection with the same compare-and-set
checkpoint. Forecast collection has a shared ten-minute interval.
Deployment checks are limited to six verified candidate receipts per ten
minutes. New stores use distinct R2 keys under intelligence/scout-v2/.
No schema migration, new credentials, payment, wallet action or additional
scheduled service is required. An unavailable source remains unavailable.
