# My Library 2.0

Library uses existing account bookmarks, followed projects, approved Pulse activity, published calendar entries, and read-only market snapshots. It never refreshes providers. Floor timestamps and freshness reflect cached evidence. Market comparisons require the existing Pulse coverage and freshness checks.

Account preferences and visit markers are stored in the private R2 binding under a hash of the canonical account ID. They are isolated from public catalog data and use compare-and-swap writes. Visit markers advance monotonically without overwriting collections or preferences. Guest preferences are stored in the current browser, and the existing explicit bookmark import remains separate from guest collections. On first visit, the dashboard shows up to seven days of reviewed activity instead of assuming an unseen history.

Organizing or removing a collection never removes the underlying bookmarks. Guests and members can still remove bookmarks explicitly. No schema migration or collector scheduling changes are required.
