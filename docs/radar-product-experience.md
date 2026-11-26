# Radar product experience

The product pass was reconciled onto Sites v122 (`69352e16c082b72b7f29e7331a68a225e4262ea6`), preserving the v121 and v122 collector, quota, status and durable-queue changes. The presentation uses the existing public intelligence response, including its optional `marketplaceCoverage` value. The poll remains read-only and continues only while the page is visible. No migration, job, credential, permission, auth, commerce, or utility behavior changed.

- The home link names Mint Radar directly and describes what visitors can do there. The storefront gate, original publication dates and rotating 48-hour shelf are untouched.
- Search, access filters, result views and For You sit together. A compact disclosure reports the available activity and expands in eight-row batches. Source types and UTC timestamps stay visible. No empty, loading or unavailable signal implies that a collection or announcement does not exist.
- Collection details separate exact OpenSea evidence, a previously listed OpenSea link, artwork provenance, reviewed X profiles and names or links not confirmed in this view. Absent or failed artwork displays the neutral Radar icon. All evidence stays on Radar and does not qualify a project for storefront publication.
- Followed activity keeps signed-out, pending account, failed follow load and genuinely empty results separate. Device saves and the existing account, library and public-wallet checks are unchanged.

## Verification

The baseline public catalog returned 33 curated projects and 13 recent arrivals in each language. The Spanish live shelf measured 108 pixels and advanced both automatically and with Next. Existing shelf tests cover the longer eligibility list, immutable dates, and separation from incomplete discoveries.

An isolated, migrated local preview exercised the actual Radar page and fixtures for pending and exact collection evidence plus populated, unavailable and empty activity. English and Spanish Radar fit at 320, 375, 390, 430 and 1280 CSS-pixel browser widths without page-wide overflow. Browser interaction included search, keyboard filters, mint details, guest For You, device save and Saved, and expanding from eight to seventeen activity entries. The evidence fixture is not a verified announcement or collection.

Coverage limits: desktop browser and mobile-sized browser viewports, not a physical phone. No production account, admin review, wallet interaction, social post or test record was used. This was a targeted production regression pass, not a replay of the full platform or independent re-verification of all project social accounts. OpenSea coverage in production is recorded by the existing endpoint and can remain pending or partial.

See [the prior platform inventory](platform-usability-audit.md), [storefront protections](storefront-radar-separation.md) and [V4 infrastructure notes](mint-radar-v4.md).
