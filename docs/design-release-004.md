# Design release 004

Release 154 (`391dd3ec2fcc7a046b1f355f8dc9c2b5da30f120`) is the reconciled production baseline. This is the public Hub design layer. No game bundle, save namespace, database migration, market collector, financial restriction, reviewed listing, permission, or environment configuration is modified.

- Profiles use existing approved art and collection/application relationships. The LAMMBs profile links to the public Outskirts storefront. The project art archive uses reviewed local media only. Existing project updates stay on their own paginated tab and retain the current archive page when visitors switch overview/updates.
- The gallery, compact and market modes persist locally and honor the original list and column preferences. Market mode favors quote readability and preserves the project and library actions. It does not reorder results by an unverified price.
- Only unexpired native ETH and WETH observations for the same reviewed market ID, recorded within 30 minutes of each other, qualify for offer-to-floor. No data is assumed when either quote is missing. The existing verified floor points support 24-hour and seven-day views and a recorded-prices table. No offer history is shown because the current top-offer cache does not store historic samples. No line interpolation or retrospective USD conversion is used.
- The current Outskirts storefront, share card and spotlight use frame captures from the exact WF008.1 gameplay build approved and promoted in 154. The previous WF008 art and release notes are still accessible in the archives. Public runtime path and browser save scope are unchanged.

## Gameplay asset provenance

The promoted build is identified in [WF008.1 community promotion](outskirts-wf008-1.md). The derivative public stills below were extracted from the approved compiled WF008.1 review build (`ad644ebd1fe64972079b5f440a7b165d3bab9b87`). The original private videos, owner gallery, and save data were not copied. The scenes contain only elements present in the public game.

| Public image | Original video and timestamp | Encoding |
| --- | --- | --- |
| `outskirts-wf008-1-field.webp` | `1-after.mp4`, 00:04 | 960×540 WebP |
| `outskirts-wf008-1-yard.webp` | `2-after-yard.mp4`, 00:02 | 1280×720 WebP |
| `outskirts-wf008-1-woods.webp` | `3-ground-walk.mp4`, 00:03 | 1200×720 WebP |
| `outskirts-wf008-1.jpg` | Same Outer Reach frame, share-card crop | 1200×600 JPEG |
