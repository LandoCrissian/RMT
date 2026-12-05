# RMT development

RMT is an independent discovery and application launcher. Preserve the graphite/lime brand, mobile usability, free listings and claims. The current launch has no paid placement or checkout. The current release links to external project experiences.

Keep publication state and reviewer authorization on the server. Pending applications and private contact/evidence must not appear in the public catalog. Keep admin identity configuration in runtime secrets. Source project claims and real destination links; do not invent partnerships, players, download counts, or revenue.

Run `npm run typecheck`, `npm test`, and `npm run build` for substantial application changes. Database migrations already applied are immutable. Keep dependency lockfiles, original project attribution, and the existing source history. Read `docs/deployment.md` before changing hosting or authentication.

For any UI release, apply [RMT's visual acceptance checks](docs/ui-release-checks.md) before publishing. A passing build is not visual acceptance.

Production releases use an isolated, clean checkout. Read the current Sites deployment and its exact source SHA before preparing a release. Fetch GitHub and reconcile any newer deployment into main with its history intact. Keep concurrent work on separate branches. Fast-forward the tested candidate to GitHub main, then run `node scripts/verify-release-origin.mjs <candidate-sha> <observed-live-sha>` immediately before packaging and again before publishing. If either upstream changes, reconcile and rerun the checks. Record the Sites version, environment revision, deployment ID, GitHub SHA and public readback. For rollback, select a previously verified Sites version and review the associated runtime environment and database compatibility first.
