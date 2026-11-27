# RMT utility design system

Use the shared graphite-and-lime typography and theme from the root application. The Operations index, Mint Radar, NFT Paper Trading, public Bitcoin Mining Desk, and Treasury share the Operations navigation and utility components. LAMMB Vault, Vault management, the mining owner desk, the Mint Desk archive and Money Lab use compatible surface, control and metric styles without moving their boundaries. Control Center retains its existing signed-in shell and shares only the status/timestamp presentation. Advertising remains feature-gated separately. Calendar, Builder Studio and the storefront retain their established navigation.

## Foundations

- Use the aliases scoped to `.ops-workspace`, `.utility-adjacent` or `.ops-center` in `components/utility-ui.css`. Surfaces inherit the global graphite panel tokens. Lime identifies focus and active navigation. Don't use color by itself to indicate access, success, loss, freshness or evidence.
- Use `UtilityTitle` for the main heading and a one-line purpose. Keep controls by their relevant section. Current routes are identified with `aria-current="page"`. Preserve 44 px content actions and focus outlines. Wrap labels at narrow widths; avoid document overflow. Respect reduced motion and retain native disclosure/dialog semantics and focus restoration.
- Use `UtilityStatus` for named states. Neutral is for scope or unobserved data; evidence is supported observation, limited is stale/partial/delayed, and unavailable is a failed or absent feed. Never compute health from missing data or a successful page render. `UtilityNotice` is for useful explanation and only announces changing states.
- Use `UtilityMetrics` for compact labeled values. `utilityUsd` takes integer USD cents; `utilityCount` takes integer counts; missing or invalid values render an em dash, never zero. Display the unit or currency at the value/section. Treasury decimal amounts stay on the existing exact asset formatter; no invented cross-asset total. BTC/sats units are not interchangeable.
- Use `UtilityTime` with source observation milliseconds, a machine-readable datetime and a visible zone. Don't use page load time as a substitute for an observation. Distinguish report generation from data age and a source-defined pause from freshness. Avoid announcing each routine dashboard refresh.
- Charts need units, time range, textual summary, distinguishable markers or line patterns, and gaps for missing evidence. No extrapolated line or implied zero. Use `UtilityTable` for small read-only histories with column headers and a caption. Keep chronological evidence in source order. Offer named keyboard-operable sorting only when it improves comparison and never silently reorder audit histories.
- Translate new public labels and states in English and Spanish together. Keep numeric and time labels locale-aware and route only to known paired pages. Legacy English-only mining and Vault destination links are identified before following them from Spanish pages. No provider or on-chain strings are auto-translated.

## Codex interface boundary

This release makes no changes to APIs, public/private data projections, writes, schedules, cached evidence authority, freshness thresholds, permission checks, account sessions, financial safeguards, wallet operations, vault, membership or ownership gates. Present statuses from the existing contracts rather than deriving new operational states in JSX:

| Surface | Existing authority | Presentation contract |
| --- | --- | --- |
| Mint Radar | Reviewed/event/discovery projections and existing freshness logic | Detection is not a confirmed public mint or wallet eligibility. Limited coverage remains visible and timestamped when known. |
| NFT Paper Trading | Cached paper state, audit and real evidence for simulated execution | No real cash, fills or orders. Keep the first-net-positive receipt heading and fallback sentence stable for the existing read-only monitoring workflow. No receipt without the existing verified result. |
| Mining | Observed market snapshots and simulated mining models | Quote and benchmark use sats per PH/s-day. The benchmark is not pool income. Last-known data is not a current signal. |
| Treasury | Tracked verified receipts | Receipt totals are not a wallet balance, complete sales history, or mining income. The summary does not supply a freshness timestamp. |
| Administrative operations | Existing account-scoped health response | Do not expose the report in the public hub. Report generation is not a collector observation. |

The verification path uses read-only public pages and isolated fixture tests. Do not initiate collector refreshes beyond ordinary cached reads, capture real wallet signatures, confirm financial actions, or edit production health, mining, treasury or trading settings for QA.

## V8 verification

The browser preview checked all five public operations tools at 320 and 1280 CSS pixels, in both languages where routes exist. The Vault, Money Lab, Mint Desk and signed-out owner entry routes were sampled at the same sizes. The empty mining disclosure and an isolated populated chart and paper history table were exercised, the latter at 320, 390, 430 and 1280 pixels. Chart/table fixtures are not deployed. Operations Center authenticated mutation flows and the feature-gated advertising purchase, wallet signatures or real-provider transactions were not exercised.
