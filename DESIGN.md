* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>

# design

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) show static npm-stat screenshots from earlier years. They do not show current package counts, recent monthly downloads, all-time downloads, or repository impact.

Goals:

- Generate SVG and JSON banners for the npm maintainers `bevryme` (own packages) and `balupton` (associated packages), and for owned GitHub repositories.
- Show package count, monthly downloads, and all-time downloads on the npm banners. Give each metric a graph over the years.
- Show repository count, stars, and contributors on two GitHub banners: `bevry-creations` for all Bevry GitHub organisations, and `balupton-contributions` for all repositories where balupton has commits. Give each metric a graph over the years. Keep the combined `owned` repository scope as an extra.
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
- `/v1/repos/bevry-creations.svg`, `/v1/repos/bevry-creations.json`
- `/v1/repos/balupton-contributions.svg`, `/v1/repos/balupton-contributions.json`
- `/v1/repos/owned.svg`, `/v1/repos/owned.json` and the aliases `/v1/repos.svg`, `/v1/repos.json`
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
| repository count (owned) | public non-fork repositories across 14 owned accounts from repos.ecosyste.ms | cumulative repositories by creation year |
| repository count (bevry-creations) | public non-fork repositories across the 13 Bevry organisations only | cumulative repositories by creation year |
| repository count (balupton-contributions) | unique repositories in the commits.ecosyste.ms committer record for balupton that have repos.ecosyste.ms metadata (includes forks and archived repositories) | cumulative repositories by creation year |
| stars (all GitHub scopes) | current `stargazers_count` sum across the scope repositories | cumulative stars grouped by repository creation year |
| contributors (all GitHub scopes) | unique human committer accounts from commits.ecosyste.ms, bots excluded | contributors attributed to the earliest creation year of a repository they contributed to, cumulative |
| commits (all GitHub scopes) | human commits from commits.ecosyste.ms, equal to total commits minus bot commits | not plotted |

- Timeline markers appear on every chart: a short tick for every calendar year, a dashed guide with label every 5 years, and a solid guide, longer tick, and bold label every 10 years. Edge years collide with 5-year or 10-year labels by rule: a 10-year label wins over a first-year label, and a last-year label replaces a colliding 5-year label while its guide stays.

- The sync fetches npm download totals for 269 unscoped packages in batches of at most 128 packages per year, and for 46 scoped packages one at a time. Scoped packages are skipped before their first release year.
- Completed years from the previous snapshot are reused when the package set for the maintainer is unchanged. The current year is always refreshed. `--full` refetches every year.
- The sync paces npm API request starts at 800 ms and retries HTTP 429 responses with backoff.
- Bot committers match `[bot]` in the login or name, or a bot email pattern. Contributor keys prefer the lowercase login, then email, then name.
- Repository counts include archived source repositories. Forks are excluded from owned and Bevry creations metrics and stay in metadata. For balupton contributions, every matched repository in the committer record counts, including forks and archived repositories.
- balupton contributions fetches the committer record with `per_page=500` pagination. Duplicate repository rows collapse by `full_name`, keeping the largest `commit_count`. Repository metadata comes from the repos.ecosyste.ms repository endpoint when the repository is not already in an owner list. Missing metadata entries stay in `unavailableRepositories`.
- The sync reuses per-repository metadata and commit detail results through in-memory caches across the owned, creations, and contributions scopes. A full refresh makes about 1,400 ecosyste.ms requests and finishes in about 1 to 2.5 minutes.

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
- **Bevry avatar.** The GitHub avatar for `bevry` is a cropped "Be" wordmark image. Bevry banners use a monogram tile instead. Balupton banners embed the 96 px avatar as a data URI because SVG images do not load external images.
- **Ledger title width.** Georgia bold is wider than the initial width estimate. Titles use a 0.66 character-width factor and a minimum of 18 px so `balupton contributions` and `Benjamin Lupton` stay inside the left column.
- **Compact brand width.** The first compact layout reserved 244 px for the brand and could not fit `balupton contributions`. The brand column now reserves 296 px and fits the title to 210 px.
- **Committer record pagination.** The commits.ecosyste.ms committer endpoint returns 100 repositories by default, though `repositories_count` reports 978 rows. The sync passes `per_page=500` and pages until it collects the reported count. After duplicate removal, 969 unique repositories remain.
- **Contributor series totals.** Summing unique contributors per creation-year cohort double-counts people across cohorts. The series attributes each person to the earliest creation year of a repository they contributed to, so the final cumulative value equals the headline contributor count.
- **Repository metadata gaps.** repos.ecosyste.ms has metadata for 944 of the 969 committer-record repositories. The other 25 stay in `unavailableRepositories` and are excluded from stars, contributors, and creation-year series.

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
| Separate `bevry-creations` and `balupton-contributions` GitHub scopes | Owner asked for one banner for all GitHub organisations and one for all repositories balupton contributed to. | Owner changes scope definitions. |
| Keep `owned` scope as an extra alias | Existing endpoint stays valid while the gallery features the two requested GitHub banners. | No consumer uses the combined scope. |
| Yearly ticks with 5-year and 10-year marker guides | Owner asked for year, 5-year, and 10-year markers. | Chart readability fails at small widths. |

## open items

- The owner selects one design before the profile README and the sponsors page change.
- The sponsors page content is separate from the profile README and needs an edit path after design approval.
- The sync workflow commits snapshots, but it does not deploy the Worker. A CI deploy needs a Cloudflare API token secret. The current workflow runs locally with Wrangler OAuth.
- ecosyste.ms coverage gaps can improve when ecosyste.ms syncs more data: `bevry-actions` and `farenessdev` organisations, 10 `bevry-vibes` repositories, 59 Bevry creations repositories without commit data, and 25 repositories in the balupton committer record without repository metadata.
- The balupton committer record was last updated on 2026-08-05. Newer external contributions may be absent until ecosyste.ms refreshes it.
