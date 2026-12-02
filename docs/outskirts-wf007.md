# WF007 Community v1 on RMT Hub

The English and Spanish Outskirts pages share one Spotlight placement. Use the existing landing page for sharing, the versioned game URL for a direct launch and the built-in account flow to read feedback. The public release requires a separate owner decision.

| Entry | Route |
| --- | --- |
| English / Spanish | `/outskirts` · `/es/outskirts` |
| Game | `/play/outskirts-wf007-v1/index.html` · append `?lang=es` for a fresh Spanish browser |
| Report feedback | `/outskirts#feedback` · `/es/outskirts#feedback` |
| Owner review | `/outskirts/feedback` |

## Release channels

The owner development environment is a separate owner-only Site with its own origin, deployment history and save namespace. The verified owner v1 originated from game delivery `02f4643a9602100b8dde7f6def35054ee12c6e48`. Keep its access policy restricted to the owner. Routes and assets in the community build are served by the existing public Hub Worker after approval.

The community game source is `wf007/community` at `85fcddddce12e14838ecc11a777b3495bf2ebdee`. The distribution contains 145 files. The game repository's `node engineering/benchmark/tree-digest.mjs . dist` prints `be09a0c5bac97a9c8ed61c097f4758c9254d549c094afc3e10d5580dee79beeb`. Every emitted asset, stylesheet, model, image and license must travel with the versioned directory. Gallery images are separate RMT public assets. Keep new candidate work on its own branch and preserve this release as an immutable recovery point.

## Player storage and feedback

New game asks for confirmation before replacing existing progress. Continue reopens the local expedition. Players on the same browser profile and origin share one active slot. Browser profiles and devices have separate saves. The game protects concurrent tabs with a Web Lock when available. Settings supports save file export, import and recovery of the previous valid slot. Private browsing and clearing site data can erase saves. The first community visit starts a separate playthrough from the old public game.

The feedback form accepts a topic, an enjoyment score and an optional comment. Device family and browser family are manual, optional, default-off choices. A local random value rotates daily and helps reject duplicate submissions. Stored records contain the date-salted digest, game version, UTC time, reporting language and selected answers. The form asks players to omit identifying information. Common email and wallet patterns are rejected before storage. Game saves stay in the player's browser.

Sign in to the Hub as its owner to review reports. Select the release and UTC date. Reports for WF007 and the previous public build have separate paths in the existing R2 bucket. The owner inbox reads both. Existing reports are retained without copying. The signed-out and ordinary-member read endpoints return 401 and 403. Feedback operations use the current hosting allotment. The browser daily guard permits a new ID if local data is cleared.

## Publication and recovery

1. Re-read the production Hub deployment and commit. The starting point is published version 151 at `e7b19e9452206f472e32f9e8897b21eed24b00b8`. Reconcile and retest concurrent edits if production moves. Preserve its public audience and existing D1/R2 bindings.
2. Run the Hub typecheck, unit suite and production build from the verified source. Run `tests/browser/outskirts-playtest.mjs` against a disposable local Worker. Verify the localized entry, game save, feedback write and owner-only read. Compare the built game files against the game distribution.
3. After owner release approval, use the native Sites workflow on the existing Hub to push the verified source, save the exact archive and deploy the saved Hub version. Check both language routes signed out, launch a new game with a disposable browser profile and verify the private owner Site continues to reject anonymous requests. Avoid writing synthetic reports to the production inbox.
4. To roll back immediately to this baseline, redeploy the saved Hub v151 through Sites. Its version ID is `appgprj_6b050b1ea0108191827750aba512a1dd~appgver_efec34b0c74c8191a4894eed8cfa35e9`. Confirm that Play opens the WF004 v7 route again. If unrelated Hub changes have shipped in the interim, restore the prior Outskirts files on top of the latest Hub instead. Keep the R2 report prefixes and local player data. Returning to WF007 on the same origin restores access to its browser saves.
