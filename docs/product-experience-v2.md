# RMT Product Experience V2

Based on live Sites v132. This pass keeps Saved as My Library's default. When the existing dashboard response includes verified changes or upcoming events, one compact action takes users to the existing Activity view. It is absent in search and when there is no verified data to surface. The Activity view retains error, retry and empty states. No additional requests, API response fields, schedules, or market sources were introduced.

Recently viewed records only the ID and visit time of an opened project already in the published storefront. History is local to the current browser, separated by guest or verified account, bounded to twelve records and reads only the last 30 days. The UI resolves current published entries and displays up to four. Renames use the current project name and hidden/unpublished items do not render. Clear history removes only the active browser history. It does not remove bookmarks or change following. No history is sent to the service.

The About section precedes project intelligence on direct and in-app profiles. Share, launch, follow and ownership routes are unchanged. Homepage recommendations now also use the existing storefront projection rather than the broader list used to resolve direct Radar URLs. Carousel behavior, existing eligibility and collector/infrastructure code were not changed.

## Verification boundary

English and Spanish Library layouts were checked at 320, 375, 390, 430 and 1280 CSS pixels in a browser. The isolated guest workflow covered opening a project, saving it, finding it in Recently viewed, opening a local published fixture event from the Activity shortcut, reopening the project, and clearing history without removing the bookmark. Tested focus after jumping into Activity and clearing history. The event fixture is local and never enters the source or release archive. Production checks are read-only and do not use real account writes.
