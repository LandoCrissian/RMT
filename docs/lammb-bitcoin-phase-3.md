# LAMMB Bitcoin Phase 3

## Evidence cadence

The hourly collector archives one closed seven-day window per UTC day after it verifies or finds an observation. Every archive describes the preceding 168 UTC time slots and is immutable. The desk also reads the current seven-day window from stored observations. Missing hours are not filled from another source or interpreted as zero costs. The review screen requires at least 144 sampled hours and three nonoverlapping paper-eligible quotes. Neither a positive modeled margin nor this screen authorizes any order.

## Three ways to accumulate

- **Direct BTC.** Convert the same USD budget to sats, then subtract the entered purchase fee and withdrawal cost. No hashpower or mining operations. This is a benchmark, not an order path.
- **Rental.** Use the verified venue quote and depth, apply the pool and marketplace assumptions, and compare a six-hour modeled payout with retaining the same sats. Fill, delivered work, pool credit, exit and payment timing are not guarantees.
- **Owned ASIC.** Enter hardware quote, daily power at nameplate draw, observed uptime, capital amortization and a repair/hosting reserve. Compare net sats per day with no resale credit. Obtain written title, serial number, location, utility rates, removal rights and repair terms before evaluating a specific commitment.

## Incremental capacity research

| Option | What is retained | What is not established |
|---|---|---|
| [GoMining digital miners](https://docs.gomining.com/assets/product/miners/about) | Operator-described digital units tied to capacity and service terms | Title to a specific removable ASIC, enforceable liquidation value, realized net yield |
| [Futura fractional terms](https://futura-mining.com/terms-conditions) | Advertised fractions carry a proportional economic entitlement | A partial buyer has no individual possession or inspection right. Withdrawal requires full or unanimous ownership and operator approval. No eligibility or low-budget quote verified. |
| [BitFuFu SEC-filed correspondence](https://www.sec.gov/Archives/edgar/data/1921158/000121390022036770/filename1.htm) | Historical whole-machine example separates serial-number title transfer from hosting | That historic disclosure is not a current quote or confirmation of terms today. |
| [Luxor deliverable forwards](https://docs.luxor.tech/platform/derivatives/luxor-contract-and-market-details/luxors-deliverable-bitcoin-hashrate-forward) and [Braiins contracts](https://hashpower.braiins.com/contracts) | Contract exposure to delivered hashrate for a term | Permanent ownership of equipment or a suitable $20 position |
| [Simple Mining hardware hosting](https://www.simplemining.io/documents/Hosting_Agreement.pdf) | A route to owning equipment if the purchase and service order confer clear title | Fractional title, removal terms for a specific quote, or an entry within the pilot budget |

None of these documents proves a durable, titled, removable ownership interest at $20. Do not treat unit transferability or renewable contracts as hardware ownership.

## Owner preparation only

1. Designate a dedicated native Bitcoin mainnet receiving address in a wallet you control. Recheck address/network in the device UI and store only the public `bc1...` address in `RMT_LAMMB_BTC_TREASURY`. No seed, signing key, extended public key, or wallet connection is needed by RMT. Existing Robinhood Chain ETH royalty addresses are unrelated.
2. Owner sets up or designates a separate Braiins Pool account and financial subaccount, then configures a read-only pool token with the host’s secrets UI. Do not send it in chat. Existing telemetry verifies the returned account and excludes pool earnings from Bitcoin wallet totals.
3. Dry-run the $20 cap using the actual trade preview, conversion/spread, minimum funding, deposit and payout routes. Confirm no automatic renewal or open-ended exposure before any separate owner authorization. Braiins documents a 10,000-sat minimum for speed-limited spot bids and 1 PH/s minimum speed. Verify live terms before acting.
4. Braiins Pool documents a 20,000-sat on-chain payout floor and a 10,000-sat payout fee below 500,000 sats. Lightning has a lower limit but needs a separately verified receiving route. Lightning is not recorded by this native on-chain ledger. Do not assume an accrued pool reward is withdrawable, mined income already received, or profitable.
5. This release contains no authorization, submission or controls for purchasing, sending assets or signing. If any prerequisite is unresolved, there is no order. If a later owner-approved trade happens outside RMT, retain the buy/rental invoices, pool statement and payout proof separately and record verified on-chain movements via the watch-only owner panel.

## Accounting scope

The owner enters an existing transaction ID, not a transaction to sign. RMT matches the configured script, reconciles fees and change, and requires two Bitcoin mainnet indexers to agree on confirmations and block hash. A transaction ID can be imported once. Mixed-input spends are excluded rather than guessed. Six confirmations are required for normal transactions and 100 for direct coinbase receipts. Fees are already included in wallet outflow, not subtracted twice. The net of imports is not a complete chain balance or cost basis. Pool attribution is explicitly an owner label, not inferred by Bitcoin transaction verification. On-chain imports, pool telemetry, royalty receipts and paper sats are distinct.

[Braiins marketplace limits](https://academy.braiins.com/braiins-hashpower/faqs/basics) · [Braiins pool payout rules](https://academy.braiins.com/braiins-pool/rewards-and-payouts) · [Esplora API](https://github.com/Blockstream/esplora/blob/master/API.md)
