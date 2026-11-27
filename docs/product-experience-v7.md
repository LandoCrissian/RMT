# V7 · Premium Builder Studio

Builder Studio continues to use Add a project, My projects and Ownership claims. The three-step application now preserves the active step in the existing account-bound tab draft, returns focus to invalid fields, and separates the listing mock-up from private reviewer details. Nothing on that screen grants ownership, approval or publication. The approved project desk uses real existing artwork or initials, exposes the canonical localized share link, and keeps announcements, events and artwork in their existing editors. Control Center still routes to the shared review queue; its application list and decision checklist are scoped to the selected record and revision.

## Interface for Codex

- No database migrations, provider calls or authentication, ownership, role or moderation rules change. Application POST/PATCH still use the existing exact record shape and revision guard. Browser preflight reuses the existing normalization and does not replace server-side validation, duplicate screening, evidence review or approval. Preserve structured `field:…` errors whenever a backend issue can be assigned to a field.
- Drafts are still in-memory or same-tab session storage, account-bound, with the existing one-hour expiry. The step is an optional backward-compatible browser field; no contact data, evidence or verification code is added to URLs or a new storage service. A recovered draft is not a submitted application. The current model has one active application draft per tab.
- The initial submission endpoint has no artwork contract. Do not insert synthetic art or accept an arbitrary image URL to fill the mock-up. My Projects uses the existing reviewed artwork assets and management editor. Private artwork uploads still use the existing isolated preview/approval path, and current public assets remain until approval.
- Claim approval means confirmed ownership, not publication. Managed views take their project from the account-scoped owned-project response. Announcement/event management and moderation remain in their existing workflows. The public share URL uses the same canonical helper as project pages.
- Reviewer checklist, action availability and note visibility are presentation of existing controls. Keep authorization, role/capability checks, expected revisions, valid transitions and audit writes authoritative on the server. Do not reuse a check or a note across selections or revisions.

Use isolated data for submit/resubmit, review decisions, events and announcements. Do not use real wallet signatures, external posts, customer evidence or production moderation actions for QA.

## QA coverage

The isolated browser walkthrough checked link validation and focus, step-three recovery after reload and switching languages, the private preview disclosure, a synthetic submission receipt, one reviewer request for changes and the builder’s return to the existing application. The new preview fit 320, 390, 430 and 1280 CSS-pixel viewports in English and Spanish. The published-artwork desk and its Announcements and Events entries were tested with a synthetic owner. No real account, wallet, external proof, announcement or event was published. Existing nested review views are still maintained by their respective workflows.
