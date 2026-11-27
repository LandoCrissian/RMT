# RMT Product Experience V1

Baseline Sites v131, commit `4053ea8c56a4b6c9815630b3f2ecc72f64b0854c`. The published baseline includes Radar V5/V6 engineering changes. The separately reported, unmerged V7 candidate is not part of this product release. Its owners should reconcile it against the new public head before integration.

## Interface contracts for frontend and engineering

| Surface | Contract |
| --- | --- |
| Storefront | The server-published catalog remains the input to search, profile and directory visibility. Never use Radar enrichment as a publication signal. Browse Projects focuses the directory heading. |
| New to RMT | Reuse DiscoveryCarousel and the existing first-publication 48-hour eligibility. Keep height, touch controls, pause and rotation independent of item count. |
| Navigation | Use real localized links for separate routes such as Mint Radar and Operations. Keep current in-hub section navigation and history. Desktop and drawer retain Account, Calendar, Operations and Builder Studio. |
| Profile | Treat the approved launch URL as the source of the displayed destination host. Preserve distinct Launch, Save, Share and link-options actions. Do not infer a social handle, partner label or official status from the host string. |
| New surfaces | Use the graphite/lime palette, shared action styles, visible keyboard focus and the 44px minimum target. Keep a clear first action and short translated labels, including accessible names. Verify 320, 375, 390, 430 and desktop widths. |

No API or data shape changes. No edits to collectors, permissions, authentication, mint data, utilities, publication gates, timestamp logic or social metadata.

The first screen now explains RMT on mobile as well as desktop. The project directory and Radar lead, while Operations remains reachable in the main menu. The mobile bar provides direct Radar access and keeps Discover, Library, Activity and Build. Account remains available in the drawer and existing account entry points. The existing homepage widgets retain their order.

## Verification boundary

Browser checks used 320, 375, 390, 430 and 1280 CSS-pixel viewports in both languages. Verified the keyboard jump to the directory, search-to-project navigation, direct mobile Radar routing, and the localized host label on Rektobear. These were browser-sized checks, not a physical phone. No production account records, submissions, moderation or external transactions were used.
