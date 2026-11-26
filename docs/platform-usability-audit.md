# RMT platform usability and share audit

Baseline Sites v106 (audit), reconciled onto v107 (release), commit `7127da2b2fe937d1bb6ea1f4bfcdddc491425c32`. Scope includes the live directory and its host application, not any off-site launch destination.

## Changes

- Builder Studio applications now use details, links and ownership, and review. Back navigation preserves the draft. Errors return to their owning stage. Optional secondary categories and application history are collapsed, and contact and proof remain private. The submission endpoint, draft ownership, verification receipt, prior review history, roles, and revision checks remain in use.
- Sharing uses the review-approved project profile or a sourced curated account, never the platform handle as a substitute. The generated draft and X creator metadata use the same attribution. The wording still identifies RMT without tagging it. Approved overrides continue to come from the public listing resolved server-side, while unapproved edits never become share metadata.
- Existing Open Graph, canonical locale URLs, branded project art, and image versioning remain in place. Dynamic cards reject old revisions and permit no-store reads of the current revision. Fixed built-in cards keep their current URLs when their artwork and visual content have not changed. An external X preview can still reflect X's own cache.
- Localized the Control Center navigation and built-in category options, fixed broken characters in validation copy, tightened mobile intake spacing, and retained existing section and action permissions.

## Interaction inventory and coverage

| Surface | Inventory | Verification boundary |
| --- | --- | --- |
| Discover | Desktop navigation, mobile drawer and bottom bar, account/language buttons, search and category filters, sort/density/pagination, spotlight carousel, arrivals, events, saved shortcuts, widget customization, add-to-home dialog | Source inventory and regression tests. Browser layout sampled, not every control combination. |
| Projects | Overview, Updates, follow/save, outbound links, share menu (copy link/card, X), claims CTA, intelligence/floors and disclosures, locales and unavailable paths | Both locales and imagery checked for the live catalog at route level. Existing approval-flow tests cover ignored unapproved edits and artwork revisions. X composer and other third-party messengers were not used. |
| Members | Sign-in, registration/recovery, account tabs, public profile, image upload, activity and notifications, library/filter/pin/sort/collections, event calendar and save controls | UI and route inventory and repository regression suite; no production accounts or personal data were used. |
| Builder Studio | Add project, My projects, Ownership claims; owned project tabs and editing, links/media, updates, analytics, team, events, feedback, resubmission; project and proof forms, draft receipt | Actual isolated mobile submission, empty-step validation, back and receipt, and desktop Spanish layout. Existing permissions and workflow unit/integration tests. Real-wallet proof and production submission were not repeated. |
| Review workspace | Applications, claims, listing edits, project updates, notifications; filtering, review detail and reason/confirmation dialogs | Source inventory and existing tests. No real reviews were changed. |
| Control Center | Overview, People, Projects, Content, Calendar, Categories, Insights, Discovery, Appearance, Team access, History, Operations and System; workspace switcher, member/ownership/taxonomy controls, editors, uploads, exports/recovery, settings and confirmations | All 13 tabs selected at 390px in the isolated owner fixture. No production owner mutations. Deeper private states and individual destructive confirmations were inventoried, not replayed. |
| Utilities | Operations, Mint Radar, Bitcoin mining, treasury, NFT paper trading, LAMMB Vault/Market/Mint Desk/Money Lab, owner/manage screens, advertising | Source and route inventory, plus existing utility regressions. No scheduled workflow, collector cooldown, utility behavior, wallet, transaction, or payment changed. |
| Other | Beginner guide, calendar, event pages and share/ICS, robots/sitemap, routes for public profile and approved media | Source inventory and existing route regressions. No third-party launch or account flow exercised. |

## Source route inventory

Public and protected page templates (28):

- `/advertise`
- `/bitcoin-mining`
- `/calendar`
- `/es/calendar`
- `/es/events/[id]`
- `/es/guia`
- `/es/lammb-vault/mint-desk`
- `/es/mint-radar`
- `/es/operations/nft-trading`
- `/es/operations`
- `/es`
- `/es/projects/[slug]`
- `/es/treasury`
- `/events/[id]`
- `/guide`
- `/lammb-vault/manage`
- `/lammb-vault/market/owner`
- `/lammb-vault/market`
- `/lammb-vault/mint-desk`
- `/lammb-vault/money-lab`
- `/lammb-vault`
- `/mint-radar`
- `/operations/nft-trading`
- `/operations`
- `/`
- `/projects/[slug]`
- `/treasury`
- `/u/[handle]`

Route handlers (103), inventoried by source. Do not probe write endpoints to perform a visual audit.

- `/api/activity`
- `/api/admin/claims/[id]`
- `/api/admin/claims`
- `/api/admin/lammb-vault`
- `/api/admin/notifications`
- `/api/admin/project-edits/[id]`
- `/api/admin/project-edits`
- `/api/admin/project-updates/[id]`
- `/api/admin/project-updates`
- `/api/admin/submissions/[id]`
- `/api/admin/submissions`
- `/api/advertising/metric`
- `/api/advertising/placements`
- `/api/advertising`
- `/api/auth/link`
- `/api/auth/session`
- `/api/automation/market-intelligence`
- `/api/automation/source-review`
- `/api/calendar/manage`
- `/api/calendar/member`
- `/api/calendar`
- `/api/catalog`
- `/api/claim-options`
- `/api/claims/[id]`
- `/api/claims`
- `/api/claims/wallet`
- `/api/control/analytics`
- `/api/control/artwork/[id]`
- `/api/control/artwork`
- `/api/control/audit`
- `/api/control/calendar`
- `/api/control/content/[id]`
- `/api/control/content`
- `/api/control/discovery`
- `/api/control/exports`
- `/api/control/health`
- `/api/control/homepage-art`
- `/api/control/insights`
- `/api/control/intelligence`
- `/api/control/members/[id]`
- `/api/control/members`
- `/api/control/mint-collaborations`
- `/api/control/operations`
- `/api/control/overview`
- `/api/control/ownership/[projectId]`
- `/api/control/projects/[id]`
- `/api/control/projects`
- `/api/control/recovery`
- `/api/control/recovery-transfer`
- `/api/control/roles`
- `/api/control/settings`
- `/api/control/source-review`
- `/api/control/taxonomy`
- `/api/discovery/floors`
- `/api/discovery/market`
- `/api/discovery/momentum`
- `/api/discovery/project-intelligence`
- `/api/discovery`
- `/api/discovery/weekly-digest`
- `/api/engagement`
- `/api/following/[projectId]`
- `/api/following`
- `/api/lammb-market/braiins`
- `/api/lammb-market/overview`
- `/api/lammb-market`
- `/api/lammb-market/treasury`
- `/api/lammb-mint-radar`
- `/api/lammb-mint-wallet`
- `/api/lammb-vault`
- `/api/library/[projectId]`
- `/api/library/dashboard`
- `/api/library/import`
- `/api/library`
- `/api/metrics`
- `/api/mint-radar/chain-preview`
- `/api/mint-radar/public-mints`
- `/api/profile`
- `/api/profile-artwork/[id]`
- `/api/profile-artwork`
- `/api/profiles/[handle]`
- `/api/project-artwork/[id]`
- `/api/project-artwork`
- `/api/project-edits`
- `/api/project-updates/[id]`
- `/api/project-updates`
- `/api/projects/[projectId]/analytics`
- `/api/projects/[projectId]/builders`
- `/api/projects/[projectId]/studio`
- `/api/projects/[projectId]/updates`
- `/api/projects/owned`
- `/api/session`
- `/api/site-settings`
- `/api/submissions/[id]`
- `/api/submissions`
- `/events/[id]/calendar.ics`
- `/events/[id]/card`
- `/mcp`
- `/media/control-project-artwork/[id]`
- `/media/homepage-art/[file]`
- `/media/profile-artwork/[id]`
- `/media/project-artwork/[id]`
- `/media/share-card/[slug]`
- `/sitemap.xml`

## Project share attribution evidence

For the six new attributions, the corresponding OpenSea collection provides the social destination for Guns of the Hood, Digital Humans (Souls Club), RH MACHINES (the BTC Machine creator account), Toys and Rektobear (the linked creator, not a claimed separate brand profile). Hex-lings' dedicated `@hex_lings` account links to the project's site, which links back to the exact OpenSea collection. Existing reviewed attribution is kept when fresh evidence is inconclusive rather than replaced with an unverified handle. No handle was inferred for projects without a reviewed profile. Live checks validate association and metadata, not control of the linked X accounts.

| Listing | Share attribution | Evidence |
| --- | --- | --- |
| vamps | @VampsOnChain | Previously reviewed; not independently reconfirmed in this pass |
| lammbs | No mention | None in reviewed listing |
| suited-apes | @TheSuitedApes | Matching public link in this pass |
| ccff00 | @CCFF00club | Matching public link in this pass |
| hood-vandalz | @HoodVandalz | Matching public link in this pass |
| pixel-hood-arcade | @pixelord | Previously reviewed; not independently reconfirmed in this pass |
| cannacats-v2 | No mention | None in reviewed listing |
| robin-rabbits | @BrookeGanster | Matching public link in this pass |
| 1kiss | @1KiSSHL | Matching public link in this pass |
| synchronized-mindz | @SyncMindz | Matching public link in this pass |
| cash-grab-rh | @RealCashpig | Matching public link in this pass |
| abstract-workers2 | @vibesforreal1 | Matching public link in this pass |
| animal-pharm-71884901 | @infamousScratch | Matching public link in this pass |
| pricedout | @PRICEDOUT26 | Previously reviewed; not independently reconfirmed in this pass |
| companions-by-wfit | @CompanionsWfit | Matching public link in this pass |
| tmo-initiates | @TMO_RH | Previously reviewed; not independently reconfirmed in this pass |
| rillaz-n-da-hood-apex-collection | @rillaz_nda_hood | Previously reviewed; not independently reconfirmed in this pass |
| claystonkz | No mention | None in reviewed listing |
| stray-cucks | No mention | None in reviewed listing |
| hoodfi | @hoodfieth | Matching public link in this pass |
| moneymomos | @MoneyMomos | Matching public link in this pass |
| wif-outlaws | @RobinWifHat | Matching public link in this pass |
| bored-traders | @BoredTrader_CO | Previously reviewed; not independently reconfirmed in this pass |
| exit-liquidity-society-packs | No mention | None in reviewed listing |
| cubist-hoods | @CubistHood | Matching public link in this pass |
| the-syndicate | @SyndicateRHC | Previously reviewed; not independently reconfirmed in this pass |
| guns-of-the-hood | @GunsOfTheHood | Verified source for new attribution |
| digital-humans | @SoulsClubInc | Verified source for new attribution |
| rh-machines | @btcordinal | Verified source for new attribution |
| toys-rh | @ToysOnRH | Verified source for new attribution |
| hex-lings | @hex_lings | Verified source for new attribution |
| rektobear | @Diggy4crypt | Verified source for new attribution |
| apex-rising | @ApexRisingio | Matching public link in this pass |

### Observed QA

- On the browser's 390 CSS-pixel fixture, empty submission details stayed on step one. A synthetic application traversed all three stages, went back without losing its website, and received its in-review receipt. The submitted fixture and owner rights existed only in an isolated database. Mobile and 1280px desktop Studio layouts were visually inspected. Spanish was inspected on desktop.
- All 13 Control Center sections and all five review tabs were selected in the 390px fixture without horizontal document overflow. The directory, guide, calendar, Operations, Mint Radar, Bitcoin mining, Treasury, paper trading and Mint Desk entry were sampled at the same width. Data-dependent, real-wallet and paid flows were not exercised.
- Baseline public checks fetched all 33 projects in English and Spanish and each card image. All passed identity, canonical, social metadata and image download checks; Rektobear's creator field was absent before the change.
- The v107 diff was confined to the autonomous mint-discovery workstream, and the UI/share patch applied cleanly. The reconciled build, type check and 593 regression tests passed.
