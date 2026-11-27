# V9 · Performance and responsiveness

## Measurements

Base Sites v139, commit `de2e683b2e00f72b3f220f24dfdedc509a0360d7`. Candidate and base use the same persistent local preview and browser. Browser runs use 390 px and 1280 px iframe widths and sample Resource Timing after frame load plus about 1.5 s; these are browser-lab results, not real-device, cold-cache, Lighthouse, or field data. Vite's module traffic can fill the default timing buffer before load, so coverage may be incomplete. Image body bytes are encoded sizes of the image requests recorded in the measured window, not bytes necessarily transferred over the network. The number of lazy-loaded images can vary with scroll, cache, and carousel state.

| Screen | 390 px image KiB, before → after | 1280 px image KiB, before → after | Before → after observed API requests at 1280 px |
|---|---:|---:|---:|
| Storefront | 825.4 → 757.4 | 859.9 → 791.1 | 5 → 3 |
| Rektobear profile | 64.9 → 64.9 | 118.5 → 118.5 | 8 → 8 |
| Library deep link | 429.6 → 429.6 | 429.6 → 429.6 | 6 → 4 |
| Builder Studio | 0 → 0 | 0 → 0 | 6 → 2 |
| Mint Radar | 11.6 → 11.6 | 11.6 → 11.6 | 2 → 2 |
| Operations | 0 → 0 | 0 → 0 | 0 → 0 |

Studio activation depends on the real session and existing private workspace gate. The preview defaulted to guest use. Library uses a URL fragment, which does not reach SSR, so it still briefly inherits artwork from the SSR storefront. Builder Studio URLs already carry an explicit allowlisted route query, so those entries can use the intended workspace on SSR. The selected project, session and quotes still use the existing validation paths.

Search ranking on the same 32-project seed catalog and 30 English/Spanish queries, seven batches after warmup, was **1.981 → 0.728 ms/query median** for producing the directory page and suggestions together. Both runs had checksum 240100. Run `node scripts/benchmark-search.mjs de2e683b2e00f72b3f220f24dfdedc509a0360d7` and `node scripts/benchmark-search.mjs`. This measures the ranking code, not browser INP. Single browser samples from entering `rekt` to the suggestion and results varied from 96/17 ms to 994/111 ms at phone/desktop widths respectively. The iframe scheduling and paint samples were not consistent enough to claim a user-facing latency improvement or a regression from those values. Keyboard selection and project opening worked. Browser layout-shift sums were variable and include the embedded-preview notice; the sample does not establish a CLS improvement. Spanish storefront fit at 320, 375, 390, 430 and 1280 CSS px. There are no field Web Vitals from this release.

Production-build static import graph beginning at the generated Hub chunk, following only direct JavaScript imports and re-exports. Summing gzip size per file via Node `gzipSync`, **293,131 → 292,688 bytes** (47 → 48 files), **981,772 → 978,832 raw bytes**. The Account panel is now a separate lazy chunk. Firebase, public shell and shared styling are not assumed to be gone. This is a build artifact comparison, not an estimate of total on-wire bytes or parsing time. See `scripts/measure-hub-bundle.mjs`.

## Engineering contract

- Derivatives are checked-in resizes of selected approved local source images. Preserve the original URLs, crop, transparency and full-resolution fallback. No runtime image proxy and no new cache policy for owner artwork or social cards. Regenerate using `node scripts/build-responsive-art.mjs` when an allowlisted source changes.
- Reuse the uncached server-filtered home catalog on the first paint only when it actually loaded and maintenance is off. Explicit invalidation, visibility checks, the existing 30-second refresh throttle and minute polling remain in place. Direct Radar references and missing seeds still fetch; no client change grants publication or ownership. Studio reads the same categories from its parent. If exposing fresh categories from another future standalone entry, pass the validated catalog categories rather than add another fetch.
- Keep the instantaneous search control and ARIA behaviors. Score each eligible candidate once and share the relevance order. Alternate sorting, pagination and exact contract/handle matching keep their existing rules. Authentication and session bridge remain eager. The Account panel code is split from general browse screens, and visible discovery feeds are read as their rail approaches the viewport. Expiry checks for market data are unchanged.
- No shared caching was added to HTML, session, or account endpoints, and no provider/market refresh policy changed. Bundle baselines should distinguish bytes for static HTML references from all chunks actually parsed or executed. Use `python3 scripts/benchmark-public-http.py <public-origin>` for HTTP comparison. For the browser lab, copy `tests/browser/performance-fixture.html` temporarily to `public/rmt-v9-perf-qa.html` in an isolated checkout, run the managed preview, wait for the report's readiness attribute, then remove the public copy before building. The harness is not deployed.
- Continue with a production-mode profile on mobile hardware and a controlled cold network, route-specific hydration, and a deliberate direct Library route only if service and privacy boundaries are preserved. Those require engineering verification, not an infrastructure change in this release.

## Custom domain

Sites reports an active site with `https://rmtlaunch.fun` configured as the current live URL. In this execution environment, a direct GET to that domain returned HTTP 403 with `x-openai-site-blocked: true` and no Cloudflare ray header. The same environment reached the Sites hostname with HTTP 200 and a Cloudflare ray header. This is evidence of a block on the verification path, not evidence of a public outage or a DNS defect. An independent normal-browser check of the custom hostname is still needed. No DNS, certificate, domain, network or access-policy change was attempted.
