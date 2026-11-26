# LAMMB Mint Intelligence 4.1

The $20 NFT paper desk is separate from the Bitcoin desks. No real funds or
orders can be used by this collector. The existing OpenSea/RPC read paths and
hourly market intake are unchanged. Successful observations are not promised.

- `lammb-nft-4.1.0` locks the cents reducer, risk limits and accounting. Advance
  it by adding a supported reducer and new policy version, not editing the code
  that interprets existing frames. The collector records a single decision time
  alongside the source time, FX timestamp and normalized proof results.
- A lot records chain, contract, exact token ID and originating block number
  and hash. A later quote must name that lot and same token, use a newer block and
  an unused offer, and verify the original block is still canonical. A live
  public mint is not required for an existing lot. The collector will attempt
  a bounded scan with at most two funding checks and one full simulation per collection. The second candidate is checked only when the first is definitively unfunded or otherwise invalid. It does not add marketplace requests.
- Entry uses a reviewed public mint and synthetic mint/approval/bid simulation.
  Exit tests fresh on-chain offer status, counter, balance, allowance, expiry
  and exact-token royalty. It stages only the original token in ephemeral
  simulation state and proves the simulated token transfer and net WETH.
  This models paper inventory, not control over a real NFT. If the exact token
  does not exist on-chain or cannot be staged and sold in simulation, the
  paper lot stays open. No wallet signature or transaction is created.
- Gross proceeds round down. Payment deductions, mint cost and gas round up.
  Gas includes a conservative 2x execution-gas reserve, not a promise about
  actual rollup fees. Fees and royalties are not counted twice. Unsold lots use
  conservative liquidation marks for drawdown, never credited cash. The ETH and
  cash benchmarks are retained.
- Legacy v1 storage is never overwritten. Its opening state is snapshotted
  verbatim in the v4.1 evidence chain. Cash other than $20, any booked trade or
  costs, or any open lot makes the legacy segment unverified. That segment
  remains on record, with trading paused and its realized result excluded
  from the Mint Desk performance display. No retroactive fill is fabricated.
- R2 evidence lives under `intelligence/lammb-nft-paper-41/evidence/`. Each
  record is write-once by content address in application code and SHA-256
  linked to its predecessor. The head advances by conditional ETag write
  after evidence is durable. A losing write can leave an uncommitted object,
  which does not belong to the ledger. This is tamper-evident application
  storage, not external WORM storage or an on-chain anchor.
- `replayEvidence` walks a committed tip, validates the chain and recomputes
  decisions, positions, cash and fees from saved inputs without contacting
  a market or rewriting state. The public desk shows a shortened checkpoint,
  not the raw journal. Fault tests cover exact identity, evidence freshness,
  provider cooldown, duplicate frames, legacy hold, and conditional storage.

Mint discovery and offer scans respect the existing shared OpenSea cooldown.
Open paper lots remain eligible for exit review on a fresh empty discovery frame,
while such a frame never opens a new entry lane.

## First positive paper result

The conditional head write pins the first evidence frame that takes cumulative
realized paper P&L above zero with a profitable, exact-token simulated exit.
The Mint Desk replays that frame and checks its immutable evidence before
showing the receipt. That historical milestone is separate from current
portfolio P&L. The receipt itemizes entry cost, gross proceeds, exit gas,
fees and royalties, and the time and block of the exact-token check. Missing
or invalid evidence cannot create a receipt.

The page also shows a live shared marketplace cooldown from cached storage,
separately from the most recent completed decision. No marketplace calls are
needed to display the portfolio, cooldown or receipt.
