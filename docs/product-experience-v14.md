# V14 · Builder Acquisition and Ecosystem Expansion

## Status and scope

Production verified on Sites **v143**, source `31227a5436a0299e379e8657de5885b0cd19a715`, deployment `appgdep_6b09140792f08191b652b0ec8160c8ad`, runtime revision 27. A fresh source checkout matched the published commit. V12 is local at `332d449d0541be60ddaa1d29a08a8f3fb79d0f2b`; its recorded hold covers signed-in role workflows and independent custom-domain verification. V13 is a local plan/prototype at `12dc94a6af14e95c63836576c2a4d4f4cafe3e4e` pending V12 closeout, aggregate coverage, roles/privacy and builder milestone validation. No newer acceptance evidence was visible in Sites or the local handoffs.

This candidate is based directly on v143, independent of V12 and V13. Do not merge it without reconciling current source and acceptance status. This workstream does not push, save or deploy to Sites. It does not create an outreach list, send invites or post to social media.

## Audit and candidate decisions

| Surface | Existing path and observed gap | V14 decision |
| --- | --- | --- |
| Landing and invitations | No dedicated public builder landing page in the tracked route inventory. Discover had a single invitation focused on submission. Studio is already the destination for builders and its Add/Projects/Claims tabs already exist. | Replace the Discover invitation in place with a compact, bilingual split. “Submit a project” opens the existing Add tab. “Find my project” brings the existing search into view and focuses it. Separate actions respect the current submission and claims settings; search views and category pages do not gain a campaign panel. |
| Builder Studio | Existing three-stage form, drafts, verification and review. The guest Add entry did not say the listing was free. | Clarify free listing, review and no wallet needed to apply. Do not add fields, duplicative forms, login, status stores or routing. |
| Ownership and profiles | Profiles branch to claim or management. The claim screen had English-first labels and an English-only account continuation even from a Spanish profile. | Localize the guest and manual-proof journey and preserve the project and locale through the existing validated continuation. Point the approved/already-managed guidance to the existing My Projects tab; owner access is still decided there. Leave the verification message byte-for-byte unchanged, including the visible text and clipboard. |
| Sharing | Existing profile metadata and share intents come from the approved catalog. The historical sharing notes describe older V2 artwork rules; the current source uses V3 and revisioned cards. | Keep all project metadata, authentic assets, attribution and canonical URLs untouched. Generic EN/ES promo assets use RMT typography and abstract shapes, not a project image or a claim about a particular builder. |
| Radar-to-storefront | Incomplete Radar finds can be reached by eligible direct references but do not enter the storefront catalogue. The public readiness gate expects approved project artwork, reviewed meaningful copy and an appropriate official destination. Moderation, final visibility checks and first publication are separate from discovery and ownership. | Never route a discovery into marketing, submit it automatically, invent missing facts, imply it is claimable, or treat a confirmed manager as automatic approval. An existing direct profile can guide a builder through its current claim flow only when allowed. No changes to Radar, storefront selection, publication time, search index or carousel. |

## Verified ownership journey for release review

1. Already listed → find the existing public profile → choose its ownership action. If it already has a verified manager, follow the existing management route. If there is no reviewed channel or eligible contract, do not promote wallet proof or suggest bypassing review.
2. Sign in with the existing account entry. Continue to the same project and locale; if the session changes, the existing private workspace revalidates. Do not preflight providers from the invitation or run the signed-in eligibility check for visitor acquisition.
3. Choose an official channel offered by RMT, or the existing wallet-message flow only for eligible projects. Proof is submitted to review; a signature does not grant ownership and no payment is requested. Pending, expired, rejected, already managed and approved messaging remains tied to the existing response.
4. After approval the verified manager can propose edits, approved artwork, updates and events through Builder Studio. Those retain their own review and publication checks.

Some dynamically returned verification diagnostics, untranslated project copy, reviewer notes and the nested wallet flow may still use their original language. User-authored content and exact proof strings are not rewritten. Localization is not an eligibility change.

## Reusable campaign kit

[Draft bilingual copy and usage notes](../examples/builder-acquisition/campaign-copy.md). Editable SVG and ready-to-share 1200×630 PNGs are in the same folder. Use existing locale links, confirm intake availability, and use manual review. No project assets, third-party pixels, link tracking, shortened links or metrics claims.

## Codex dependencies for future aggregate reporting

Do not hold the copy-only candidate on analytics implementation. Do hold any new analytics view on V13's coverage/privacy review. The plan requires no event or infrastructure change now.

- **Discovery and sharing:** reuse Builder Studio’s existing verified-manager read model for public project-level impressions, matched directory opens, published-profile views and share attempts. Define the same time windows, dedupe and public-listing eligibility in comparisons. Copy/native/X are attempts, not posts. No claim that the invitation caused the event. No campaign tags, exact referrer paths, guest IDs or attribution experiments without separate authorization.
- **Member engagement:** reuse existing committed add/remove aggregates for saves and follows. Keep member saves, follows and imports distinct when the source supports it; label save adds as including imports otherwise. Guest saves remain local. Never list the people behind counts or grant users access to another project's report.
- **Builder progression:** count authoritative first submissions and first review milestones from existing operational records only after confirming coverage and timestamp semantics. Separate new listings from ownership claims; define mature cohorts before any conversion rate. No application content, notes, wallets, proof URLs or contact details in analytics. If missing first-event history or project population cannot be established, report unavailable. Incomplete Radar finds must not become project-level analytics rows or a denominator for “conversion” without validated historical readiness transitions.
- **Release gates for analytics:** read-only aggregate response scoped by trusted server role and current ownership, fail closed on revoked/suspended/switched accounts, classify sparse and incomparable windows, and suppress small cells across overlapping views. Follow V13's proposed limits with zero new public requests or persisted data for V14. Validate resource cost and permission boundaries with isolated fixtures before implementing. No third-party tool needed.

## Acceptance and release blockers

- Candidate must preserve existing submission/claim endpoints, verified identity, manual verification and eligible wallet behavior, duplicate/moderation rules, approved artwork and publication status. No operational, provider, database schema or financial changes.
- Confirm EN/ES Discover entry, responsive split and 44px controls, keyboard/search focus, no clipping, Studio tab and project/locale continuation. Check normal and independently paused settings. Verify pending, already-managed, rejected/expired, revoked/suspended, and approved role flows in isolated signed-in fixtures before release. Do not use production wallets, claims, provider refreshes or moderation records.
- Confirm promoted assets are untracked, manually approved copy and paired locale assets, and the appropriate destination is reachable normally. Keep the existing storefront carousel, time windows and eligibility checks unchanged.
- Recheck latest Sites deployment and source, close the applicable V12 signed-in and custom-domain checks, and reconcile V13 if any related code lands. Run full tests and production builds on the integrated candidate, then repeat browser checks and document a compatible rollback before any separately approved deploy.

## Candidate verification

- Full suite: 673 passed, zero failures or skips. Type checking, production build and diff validation passed. The four V14-specific tests also passed against the final artwork sources.
- Isolated Chromium preview used only local D1 migrations and the seeded application catalog. Both invitation languages fit without horizontal overflow at 320, 375, 390, 430 and 1280 CSS pixels; both active buttons measured 44 pixels high. At 320, the Spanish Find action moved the existing search into view and focused it. Searching for a seeded project, opening its profile and using its claim action preserved the project and language, including the encoded sign-in return. Spanish Submit opened the existing Studio Add tab.
- Both promotional PNGs were checked at 1200×630 and visually inspected. No card or text was used on social media.
- No signed-in browser proof submission, live provider call, transaction or production mutation was attempted. Pause combinations were checked by source/regression tests, not replayed against a running browser. Hardware and assistive-technology verification were not performed.

### November 27 release preflight

- Sites v143 is still the last published release. The Sites host answered HTTP 200, and provider/SSL status for the custom domain remains active. A normal request to the apex returned HTTP 403 with `x-openai-site-blocked: true`. The cloud browser also received HTTP 403. This is not evidence of a public outage. Independent custom-domain verification remains open.
- Replayed each intake pause independently in isolated Chromium against local D1 fixture settings. Claims stayed available with submissions paused, and submissions stayed available with claims paused. The paused path displayed Spanish status text and no button in the acquisition panel.
- Used the existing local-only synthetic sign-in for the Spanish manual claim. Created a local draft and submitted fixture evidence. The page displayed pending review, and an ordinary signed-in member could not open reviewer controls. No production profile, account, proof, wallet or notification was touched.
- The walkthrough found two English action labels in the Spanish manual proof form and an untranslated missing-contract explanation. The follow-up commit localizes these, retains the exact verification text, and adds a regression assertion. The browser confirmed the translated submit action.
- No production deployment or remote push. Remaining release evidence is independent domain verification and the outstanding V12 signed-in owner/reviewer acceptance. If Codex completes them elsewhere, record its results and reconcile the actual latest release before publishing.
