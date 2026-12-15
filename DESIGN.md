* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>

# design

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) show static npm-stat screenshots from earlier years. They do not show current package counts, recent monthly downloads, all-time downloads, or repository impact.

Goals:

- Generate SVG and JSON banners for the npm maintainers `bevryme` (own packages) and `balupton` (associated packages), and for owned GitHub repositories.
- Show package count, monthly downloads, and all-time downloads on the npm banners. Give each metric a graph over the years.
- Show repository count, stars, and contributors on the repository banner. Give each metric a graph over the years.
- Use ecosyste.ms as the only non-npm API source. Query npm directly for official download totals and history.
- Adapt to light and dark mode through one automatic SVG URL and through explicit `theme=light` and `theme=dark` URLs for GitHub `<picture>` embeds.
- Serve from `https://ecosystems-banner.bevry.me` on a Cloudflare Worker.
- Present three designs to the owner before changing the profile or sponsors content.

Non-goals:

- Editing the profile README or the sponsors page before the owner selects a design.
- Estimating all-time download totals. Every download total is a real recorded value.
- Authentication, user accounts, or per-request data collection.
- Raster images or scripts inside the banners.

## architecture

| component | role |
| --- | --- |
| `scripts/sync.mjs` | Collects ecosyste.ms packages, repositories, and commits data plus npm download totals. Writes `data/snapshot.json`. |
| `data/snapshot.json` | Compact data snapshot. The Worker bundles a fallback copy and refreshes from raw GitHub every 10 minutes. |
| `src/model.js` | Turns snapshot values into banner view models with header, panels, captions, and accessible descriptions. |
| `src/palettes.js` | Colour tokens per design and theme. Tokens become CSS custom properties in the SVG. |
| `src/render.js` | Renders SVG for three designs, three scopes, and three themes. |
| `src/api.js` | Builds JSON payloads for the public API. |
| `worker/index.js` | Routes `/v1/*`, validates query parameters, sets cache and ETag headers, and serves static assets through the `ASSETS` binding. |
| `public/` | Static landing page with live previews, theme switch, embed snippets, and API documentation. |
| `.github/workflows/sync.yml` | Runs the sync daily, runs tests, and commits a changed snapshot. |

The Worker uses module-level memory to cache the remote snapshot for 10 minutes. If the remote fetch fails, it uses the last good snapshot and then the bundled snapshot.

## protocol and data decisions

### endpoints

- `/v1/npm/bevryme.svg`, `/v1/npm/bevryme.json`
- `/v1/npm/balupton.svg`, `/v1/npm/balupton.json`
- `/v1/repos.svg`, `/v1/repos.json` (alias `/v1/repos/owned.svg`, `/v1/repos/owned.json`)
- `/v1/index.json`, `/v1/snapshot.json`, `/healthz`
- Query parameters: `design=aurora|ledger|compact` (default `aurora`) and `theme=auto|light|dark` (default `auto`).
- Responses are GET and HEAD only. Other methods return 405.
- SVG and JSON responses carry `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=86400`, `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, `X-Content-Type-Options: nosniff`, and an `ETag`. Matching `If-None-Match` returns 304.
- Unknown designs or themes return 400 JSON. Unknown scopes or paths return 404 JSON.

### data rules

| metric | value | graph |
| --- | --- | --- |
| npm package count | ecosyste.ms maintainer package count | cumulative packages by first release year |
| npm monthly downloads | sum of ecosyste.ms package `downloads` (last-month, shown as last 30 days) | average monthly downloads per year from npm yearly totals |
| npm all-time downloads | sum of npm download totals from 2015-01-10 through the latest complete month | cumulative recorded downloads by year |
| repository count | public non-fork repositories across 14 owned accounts from repos.ecosyste.ms | cumulative repositories by creation year |
| stars | current `stargazers_count` sum across source repositories | cumulative stars grouped by repository creation year |
| contributors | unique human committer accounts from commits.ecosyste.ms, bots excluded | contributors attributed to the earliest creation year of a repository they contributed to, cumulative |

- The sync fetches npm download totals for 269 unscoped packages in batches of at most 128 packages per year, and for 46 scoped packages one at a time. Scoped packages are skipped before their first release year.
- Completed years from the previous snapshot are reused when the package set for the maintainer is unchanged. The current year is always refreshed. `--full` refetches every year.
- The sync paces npm API request starts at 800 ms and retries HTTP 429 responses with backoff.
- Bot committers match `[bot]` in the login or name, or a bot email pattern. Contributor keys prefer the lowercase login, then email, then name.
- Repository counts include archived source repositories. Forks are excluded from all repository metrics and stay in metadata.

### theme behavior

- `theme=auto` emits one SVG with CSS custom properties for light mode and an `@media (prefers-color-scheme: dark)` override. Browsers apply this query inside SVG images, so one URL adapts to the system colour scheme.
- `theme=light` and `theme=dark` emit fixed palettes. GitHub Markdown supports `<picture>` with `prefers-color-scheme` sources, so both paths work on GitHub.
- The landing page preview uses the same endpoints. Auto previews follow the page colour scheme. Light and dark preview buttons switch image URLs.

## hard-won lessons and revisions

- **2026-12-15: npm-stat and the GitHub REST API were removed.** The owner required ecosyste.ms services and direct npm queries as the only API sources. The sync now uses packages.ecosyste.ms, repos.ecosyste.ms, commits.ecosyste.ms, and api.npmjs.org.
- **2026-12-15: estimates were rejected.** ecosyste.ms has no per-package download history or all-time download field. The first design considered an estimated all-time value. The owner rejected estimates. The npm downloads API returns real totals for historical periods, so all-time and yearly series come from npm.
- **npm downloads API limits.** Bulk queries allow at most 128 packages, only unscoped packages, and at most 365 days. Single-package point queries are silently clamped to the last 18 months when the requested range is longer. Calendar-year windows stay under both limits. Scoped packages fail in bulk queries and need one request each.
- **npm API rate limits.** Bursts of scoped requests return HTTP 429 with `Retry-After: 0`. Pacing request starts at 800 ms with limited concurrency and exponential backoff prevents most failures. Completed past years are reused so daily syncs fetch only the current year.
- **ecosyste.ms coverage gaps.** `bevry-actions` and `farenessdev` return 404 on repos.ecosyste.ms, `bevry-vibes` lists 10 repositories instead of 20, and 62 source repositories have no commit data on commits.ecosyste.ms. The snapshot records these gaps instead of filling them from other APIs.
- **One package is absent from npm.** `chainy-bundle-official` is listed by ecosyste.ms but returns no npm download data. The sync records it in `unavailableNpmPackages` and counts zero.
- **Bevry avatar.** The GitHub avatar for `bevry` is a cropped "Be" wordmark image. The Bevry banner uses a gradient monogram tile instead. The balupton banner embeds the 96 px avatar as a data URI because SVG images do not load external images.
- **Ledger title width.** Georgia bold is wider than the initial width estimate. The title uses a 0.64 character-width factor to keep "Benjamin Lupton" inside the left column.

## decision register

| decision | reason | trigger to reopen |
| --- | --- | --- |
| Cloudflare Worker with static assets and custom domain | Matches existing bevry.me workers and the Cloudflare skill. | A change of hosting platform. |
| Snapshot bundled in Worker plus runtime refresh from raw GitHub | Keeps responses fast and avoids external requests per banner view. | Snapshot size growth or stricter freshness needs. |
| Yearly series instead of monthly series | Matches available real data at low request cost; npm limits complicate full monthly history for scoped packages. | Need for monthly resolution justifies more requests or a cache store. |
| ecosyste.ms last-month total for monthly downloads | Matches the maintainer data point the owner named. | Provider changes the field meaning. |
| npm downloads API for all-time and yearly totals | Real recorded values with no estimates. | npm changes the API limits or removes historical data. |
| `auto` SVG plus explicit light and dark URLs | Covers single-URL embeds and GitHub `<picture>`. | GitHub changes SVG or theme handling. |
| Three designs deployed for review | Owner asked for design options before content changes. | Owner selects the final design. |

## open items

- The owner selects one design before the profile README and the sponsors page change.
- The sponsors page content is separate from the profile README and needs an edit path after design approval.
- The sync workflow commits snapshots, but it does not deploy the Worker. A CI deploy needs a Cloudflare API token secret. The current workflow runs locally with Wrangler OAuth.
- ecosyste.ms coverage for `bevry-actions`, `farenessdev`, `bevry-vibes`, and 62 source repositories can improve when ecosyste.ms syncs them.
