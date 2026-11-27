# Product Experience V3: Intelligent Search & Discovery

Baseline Sites v133. Directory search defaults to Best match with a query and A–Z without one. Explicit A–Z and Newest remain available. Name matches, aliases derived from published fields, and recognized identities outrank incidental description text. The search scope and category counts share the same matcher in English and Spanish.

## Interface contracts

- Directory, suggestions and in-Library project search consume the published storefront projection. The existing Radar review gate remains authoritative, including for resolved direct links. No new API or collector requests are added.
- Contracts require a full Robinhood Chain address matched against the reviewed floor/market and public mint pins, or the stable contract identity of an already-published Radar project. Descriptions and arbitrary links cannot claim an address. The catalog does not guarantee coverage for every contract.
- Explicit X handle searches use only the reviewed public profile field, not arbitrary linked accounts or unreviewed names. At-sign input supports a prefix while typing. An X/Twitter profile URL requires an exact handle.
- Suggestions use the current filters and scope, show at most five matches, and preserve real localized project links. Arrow keys select suggestions, Enter opens a selection or focuses results, and Escape dismisses the list.
- Up to six submitted queries stay in browser storage and can be cleared. Keystrokes and history are not sent as search requests. The separate Mint Radar fallback does not forward the query.
- The filter dialog still applies a union of selected categories. Chips remove individual categories or reset the active set. No changes to carousel dates, publication workflow, auth, infrastructure or share metadata.

Responsive preview exercised 320, 375, 390, 430 and 1280 CSS pixels in English and Spanish. Interaction checks included Suited Apes via `sui`, Rektobear via a reviewed handle and uppercase contract, keyboard selection, the incomplete contract empty state, Spanish category filtering and clearing recent searches. This was browser viewport testing, not physical-device testing.
