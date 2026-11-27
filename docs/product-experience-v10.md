# V10 · Accessibility and native mobile experience

Baseline: deployed Sites v141 (2e6ca190). UI changes only. The mobile swipe listener, browser gesture detection, carousel, transaction logic, mined-vs-modeled evidence, market requests, authentication and permissions are unchanged.

## Coverage

| Surface | Review or verification |
| --- | --- |
| Storefront, Search, project profile, Library, Builder Studio, claims and private workspace routes | Source review of navigation, keyboard controls, account retry/loading and mobile geometry; browser reflow on storefront and profile, keyboard link sheet on profile. Private roles and form mutations were not replayed. |
| Operations, mining, Radar, paper trade, treasury and Mint Desk | Source review of paired routes and shared skip link. Browser checks on Operations and Spanish mining including Skip to content and the chart disclosure. Advanced mining, Vault/owner tools and legacy utility copy remain in English. |
| Guide, calendar, public member profiles, event and project detail templates | Route inventory with dynamic templates represented by samples, not all individual records or interactions. |
| LAMMB Vault, Money Lab, Market alias, owner and manager entry, advertising | Route/auth/feature-gate inventory. No wallet signing, configuration change, simulated operation or payment. Advertising remains feature gated. |

Browser preview checked document reflow at 320, 375, 390, 430, 1280 and 1600 CSS px on four representative routes. Checked headings and keyboard focus on the utility skip link, keyboard opening, Escape and opener focus restoration. The link sheet was bottom-aligned at 320 px and centered at 1280 px. Keyboard tested in Chromium only, with no physical iOS/Android safe-area verification and no assistive-technology certification.

## Implementation standards for Codex

- Treat WCAG 2.2 AA as an audit target, not a release claim. Preserve named controls, explicit skip targets, visible focus, route language, reduced motion and zoom. Prefer 44 px touch targets where practical. Reserve scroll space for sticky controls instead of disabling scrolling or native gestures.
- Keep native dialog focus handling and Escape. Focus the heading when orientation helps. Restore focus to the invoking control. Only dismiss from a confirmed backdrop click, not blank padding inside a modal.
- Keep Spanish and English utility URLs paired and preserve the old operational API, public/private projections and proof semantics. Tag remaining advanced English content with its language and label English-only entry points. The Spanish mining page uses the same public mining component and endpoints. Existing maintenance and route policies are unchanged.
- Continue the contrast and accessible-name audit on remaining route variants, test iPhone Safari and Android on hardware, audit screen-reader announcements with VoiceOver and NVDA, and use isolated accounts for private flows. No full WCAG conformance or real-device behavior is asserted.
