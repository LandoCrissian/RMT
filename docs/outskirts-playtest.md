# The Outskirts on RMT

The WF008 community release uses the existing Spotlight and versioned feedback inbox. [WF008 release guide](outskirts-wf008.md) · [Previous WF007 candidate](outskirts-wf007.md)

## WF004 v7 on Hub version 151

The Discover Spotlight hosts a single bilingual community playtest placement. The project's spotlight settings in Control Center and all catalog entries remain unchanged so the editorial carousel can return without recreating any data. Restore the former conditional ProjectSpotlights JSX in Hub to end the takeover.

- Player and share page: https://rmtlaunch.fun/outskirts or https://rmtlaunch.fun/es/outskirts.
- Owner feedback: https://rmtlaunch.fun/outskirts/feedback. The read API checks the existing RMT owner identity. Sign into that account on the same domain. Day filter uses UTC.
- Share image: https://rmtlaunch.fun/social/outskirts-playtest-v1.jpg, a 1200 × 600 art adaptation of the owner-provided reference. It is not an in-game still and contains no supply, mint, or whitelist text. The direct route's server HTML supplies the canonical, Open Graph metadata and large-image X card. Sharing uses the playtest page link, not the raw player or RMT homepage.

Public game assets are a derivative of the verified owner-private WF004 v7 source, commit `12db7ca3edb8c0069ae2117c743b21fac34a12ba`. This does not republish the private Site or touch owner data. To reproduce, copy that source to an isolated build folder, force its `evidence` switch off in src/main.ts, accept only `lang=en` or `lang=es` in its launch query, and rename the storage prefix from `lammbs.outskirts.wf001.` to `rmt.outskirts.wf004.community.` in src/progress.ts. Run the game's existing build. Use relative asset links in the build, preserve game notices, and copy the output to public/play/outskirts-wf004-v7. Do not ship the game project, sources, evidence clips, private poster reference, owner saves, or QA helpers. The public game is not WF005.

The guest report form writes only explicit answers to the existing R2 binding, under `feedback/outskirts/wf004-v7/YYYY-MM-DD/`. No account, wallet, email, IP field or telemetry is added to the feedback record. A browser-local random ID is hashed with the UTC date and used in a conditional write to prevent duplicate feedback from that browser on that date. This is a duplicate guard, not identity verification. Feedback is never public. No runtime bindings, database migrations, production test reports or audience changes are needed.

Check typecheck, test and build as usual, plus tests/browser/outskirts-playtest.mjs with a Playwright Chromium executable. The browser test boots an isolated Worker with fresh D1/R2, never touches production reports and verifies one home feature, layouts, server tags, actual game launch, guest submissions and private reads.
