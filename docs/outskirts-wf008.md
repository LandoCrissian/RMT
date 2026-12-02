# WF008 community playtest on RMT

The existing Discover Spotlight links to the English and Spanish playtest pages. Each page identifies WF008 as an early development build. Visitors can open the independent guest game in the page or in a full browser tab. The canonical share links remain the landing pages.

| Destination | Route |
| --- | --- |
| English listing | `/outskirts` |
| Spanish listing | `/es/outskirts` |
| Guest game | `/play/outskirts-wf008-v1/index.html?lang=en` or `?lang=es` |
| Guest feedback | `/outskirts#feedback` or `/es/outskirts#feedback` |
| Owner inbox | `/outskirts/feedback` |
| Social share image | `/social/outskirts-wf008-v1.jpg` |

The Hub serves the independent community distribution from the versioned game directory. The game stores saves in the visitor's browser. The public share image shows Lark approaching the overhead railway sign. The gallery shows Lark’s backpack and a Spanish construction preview. The phone image retains the complete 390 × 844 Chrome touch-emulation frame and opens at its original resolution. [Phone screenshot](/social/outskirts-wf008-works.webp)

## Existing feedback and owner access

The form sends protocol format 3. The server stamps WF008 responses with `wf008-v1`. Format 2 continues to identify the earlier WF007 community form. The original WF004 form sends its legacy fields. The owner can select each build and UTC date in the existing inbox. Each version reads its original `feedback/outskirts/{version}/` R2 prefix. Existing reports retain their keys. The form uses the same optional device fields, daily duplicate check and private owner read API.

## Build and verify

The native Hub history starts this release at v151, source `e7b19e9452206f472e32f9e8897b21eed24b00b8`, with the local WF007 candidate changes through `93dee5f5cea0077f963cc8d356adba7249447b6b`. The current branch is `wf008/community-hub`. Preserve the registered worker manifest and existing D1/R2 bindings when packaging.

Run `npm run typecheck`, `npm test` and `npm run build`. The browser review in `tests/browser/outskirts-playtest.mjs` launches the built Worker with isolated local D1 and R2. It exercises both languages, the game iframe, the guest report form, daily deduplication and owner-only reads. The local release directory contains the assembly manifest, image provenance and archive verification receipt.

