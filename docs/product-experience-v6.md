# V6 · Personalized Ecosystem Dashboard

My Library remains the home of saved projects. The briefing previews at most one reviewed change and the next confirmed calendar event. Its links lead to the existing detail pages, not a second activity feed. Review activity opens the existing Library tab and moves focus to its heading. RMT Pulse, Personal Calendar and Mint Radar remain the authorities for their respective views. The Radar link does not merge discovered mints or wallet eligibility into Library.

## Interface for Codex

- No routes, API contracts, storage schemas, permissions or provider schedules changed. Keep `GET /api/library/dashboard` private/no-store. The existing server derives signed-in scope from the session and saved/followed project data. Device views use the existing saved-ID header and omit credentials. No new data is transmitted.
- `changes` is moderated public Activity scoped to saved storefront projects and the server's visit window. `update` distinguishes a reviewed project update from an initial listing. Keep publication, ownership and suspension guards upstream. The visit marker is not a read receipt, a daily digest schedule or a notification count.
- `events` contains currently published, noncancelled upcoming entries for saved/followed storefront projects, including source-reviewed editorial entries. Keep `startsAt` accurate and `es.title` optional. The briefing matches the calendar and shows the viewer's time zone. It cannot infer event type, wallet eligibility or a reminder from a calendar record.
- Missing/expired signals are omitted. Load failure is distinct from no verified activity and allows retry. The appearance of a new bookmark scope invalidates the old response. Existing market snapshots stay in Activity and retain freshness checks.
- Storefront and Library use one recommendation list, up to three unsaved storefront projects sharing an existing taxonomy category with an eligible saved project. The matching category is visible. No activity scoring, outside feed, or inferred wallet interests. Recent history remains in the existing browser-only scoped store.
- Pin-only is a transient filter. Pins, sort, layout and collections retain their existing local/account preference schema and conflict behavior. Clearing history does not clear bookmarks; resetting filters does not change stored preferences.

## Verification scope

Run the complete test suite, typecheck and production build. Use isolated guest/saved fixtures to exercise the dashboard, the confirmed event path, Activity navigation, filters, history and Spanish on responsive layouts. Verify public storefront, Library, Calendar and Radar after publishing without modifying live account or wallet state. Provider freshness and private account sync remain infrastructure-owned.
