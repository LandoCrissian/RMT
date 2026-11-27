# RMT Product Experience V5 — Premium Project Profiles

Baseline Sites v135. The public audit checked all 33 catalog projects in both languages (66 profiles), with 66 distinct hero and share artwork URLs resolving as images. It checked the localized canonical and Open Graph URL, descriptions, titles, artwork references, X card attribution and generated post text. Exact asset query strings are required for revisioned media. This was a check of RMT's current reviewed records, not an independent identity re-review or a test of X cache behavior.

## Design and engineering contracts

- Use existing approved art, artwork modes, and local fallback behavior. The mobile art area is shorter without replacing or recropping preserved source art into a different identity.
- Keep localized Overview and Updates tabs and the existing Updates deep link. In Overview, conditional quick links focus actual section headings without changing the canonical route. The reviewed description and destinations precede market intelligence.
- Label published destinations with their host and existing type. The X attribution row uses the same validated profile field as the card metadata and generated draft. It does not imply a project's creator has claimed the page, and is omitted if no reviewed handle exists.
- Related projects need a positive category match against the published storefront projection and show the matched category. Projects explicitly linked by a profile also resolve against that projection.
- Updates and market intelligence still rely on existing reviewed/public APIs. Empty Updates, failed requests, and missing market observations are distinct. No fabricated placeholders or new providers.
- Canonical routes and share image URLs remain unchanged. Spanish metadata includes localized image alt text. Copy, Save, Follow, Claim and Builder permissions remain unchanged. No publication gate, backend data contract, carousel logic or hosting binding changed.

Run `python scripts/audit-public-project-profiles.py /tmp/rmt-profile-audit.json` to repeat the public report. Browser QA covered Rektobear at 320, 375, 390, 430 and 1280 CSS pixels in both languages, plus VAMPS and CCFF00 at 320px. It exercised the reviewed attribution, keyboard tab navigation and focused section jumps. No posts were sent, no owner flows were changed, and no physical phones were tested.
