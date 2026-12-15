* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>

# design

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) show static npm-stat screenshots from earlier years. They do not show current package counts, recent monthly downloads, all-time downloads, repository impact, or sponsor revenue.

Goals:

- Generate SVG and JSON banners for the npm maintainers `bevryme` (own packages) and `balupton` (associated packages), spanning npm, GitHub repositories, sponsor revenue, and the Bevry Discourse community.
- Generate GitHub banners: `bevry-creations` for the 13 Bevry GitHub organisations, `balupton-contributions` for repositories with balupton commits (repos, commits, issues), and `owned` as a combined extra scope.
- Generate sponsor revenue banners with active sponsors, monthly sponsorship, and total sponsorship for GitHub Sponsors and Open Collective, plus a registry for every `github-backers` source default.
- Generate a Discourse community banner for public topics, posts in public topics, and topic views.
- Add timeline markers to every chart. Always state and centre start and end years on the graph edges with the strongest emphasis; show intermediate 5-year and 10-year labels only when spacing allows.
- Mark `100%` at the chart top and `50%` at mid-height in a left legend gutter on every chart across all designs; map the maximum value to 100% with no headroom.
- Make gallery previews interactive by injecting the existing SVG inline and updating the metric total plus a single hovered-year legend on hover or keyboard focus, without changing static SVG or JSON endpoints.
- Use ecosyste.ms services and direct npm queries as primary sources. Use the GitHub API as fallback when ecosyste.ms data is unavailable, and use GitHub Sponsors GraphQL for sponsor data. Cache API responses heavily.
- Never estimate download totals. Every download value is a recorded number.
- Adapt to light and dark mode with one automatic SVG URL and explicit `theme=light` / `theme=dark` URLs for GitHub `<picture>`.
- Serve from `https://impact.bevry.me` on a Cloudflare Worker renamed from `ecosystems-banner`.
- Present three designs to the owner before changing the profile or sponsors content.

Non-goals:

- Editing the profile README or sponsors page before design approval.
- Publishing private sponsor identities in public JSON or images.
- Authentication, user accounts, or per-request writes.
- Raster images or scripts inside banners.

## architecture

| component | role |
| --- | --- |
| `scripts/sync.mjs` | Collects ecosyste.ms, npm, GitHub, Open Collective, and Discourse data, plus the sponsor-source registry. Writes `data/snapshot.json`. Caches GET responses under `.cache/sync`. |
| `data/snapshot.json` | Compact snapshot. The Worker bundles a fallback and refreshes from raw GitHub every 5 minutes, keeping the newer `generatedAt`. |
| `src/model.js` | Builds banner models for npm, repository, sponsor, and Discourse scopes. |
| `src/palettes.js` | Colour tokens per design and theme, emitted as SVG CSS custom properties. |
| `src/render.js` | Renders SVG for three designs, themes, and scopes. Contains the timeline marker layout rules. |
| `src/api.js` | Builds JSON payloads. |
| `worker/index.js` | Routes `/v1/*`, validates parameters, sets cache and ETag headers, serves static assets. |
| `public/` | Static landing page with interactive inline SVG previews (hover/keyboard totals and year legend), theme switch, copyable embeds, and docs. |
| `.github/workflows/sync.yml` | Daily sync with `actions/cache` for `.cache/sync`, tests, and snapshot commit. |

## protocol and data decisions

### endpoints

- `/v1/npm/bevryme.svg`, `/v1/npm/bevryme.json`, `/v1/npm/balupton.svg`, `/v1/npm/balupton.json`
- `/v1/repos/bevry-creations.svg`, `/v1/repos/bevry-creations.json`
- `/v1/repos/balupton-contributions.svg`, `/v1/repos/balupton-contributions.json` (REPOS, COMMITS, ISSUES)
- `/v1/repos/owned.svg`, `/v1/repos/owned.json`, and aliases `/v1/repos.svg`, `/v1/repos.json`
- `/v1/sponsors.svg`, `/v1/sponsors.json`, `/v1/sponsors/github.svg`, `/v1/sponsors/github.json` (GitHub Sponsors: ACTIVE SPONSORS, MONTHLY SPONSORSHIP, TOTAL SPONSORSHIP)
- `/v1/sponsors/opencollective.svg`, `/v1/sponsors/opencollective.json` (Open Collective: ACTIVE SPONSORS, MONTHLY SPONSORSHIP, TOTAL SPONSORSHIP)
- `/v1/discourse.svg`, `/v1/discourse.json` (TOPICS, POSTS, VIEWS)
- `/v1/index.json`, `/v1/snapshot.json`, `/healthz`
- Query parameters: `design=aurora|ledger|compact` (default `aurora`), `theme=auto|light|dark` (default `auto`).
- GET and HEAD only. SVG and JSON carry `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=86400`, CORS headers, and an `ETag` with 304 handling.

### data rules

| metric | value | graph |
| --- | --- | --- |
| npm package count | ecosyste.ms maintainer package count | cumulative packages by first release year |
| npm monthly downloads | sum of ecosyste.ms package `downloads` (last-month) | average monthly downloads per year from npm yearly totals |
| npm all-time downloads | sum of npm yearly totals from 2015-01-10 through the latest complete month | cumulative yearly totals |
| Bevry creations | public non-fork repositories across 13 organisations | cumulative repositories by creation year |
| balupton contributions: repos | canonical unique repositories from the commits.ecosyste.ms committer record, metadata from repos.ecosyste.ms with GitHub fallback | cumulative repositories by creation year |
| balupton contributions: commits | commits authored by balupton in public repositories from GitHub commit search by year (2008 to now) | cumulative commits by year |
| balupton contributions: issues | issues authored by balupton in contributed repositories from GitHub REST, excluding PRs | cumulative issues by creation year |
| stars and contributors (repository scopes) | current stars / unique human committers, kept in JSON and in owned and Bevry creations panels | cumulative by repository creation year |
| sponsors: active sponsors | active monthly sponsorships from `sponsorshipsAsMaintainer(includePrivate: true, activeOnly: false)` | active monthly sponsors at each year end |
| sponsors: monthly sponsorship | sum of active monthly tier amounts (GitHub reports 900 cents) | monthly recurring cents at each year end |
| sponsors: total sponsorship | one-time amounts plus monthly tier amounts for elapsed billing months, replayed from GitHub `sponsorsActivities(period: ALL)` | cumulative calculated cents at each year end |
| Open Collective sponsors | CREDIT CONTRIBUTION transactions from the `bevry` collective public GraphQL ledger | active monthly orders and cumulative contribution cents at each year end |
| Discourse community | 648 public topics in the paginated `latest.json` stream, with 1,392 posts and 1,133,159 views attributed to topic creation year; `about.json` totals (674 topics, 2,331 posts) and 163 users stay in JSON | cumulative topics, posts, and views by topic year |

### timeline markers

- The start year and end year are always labelled, with bold text, the largest font size in the axis, the strongest tick, and each label centred on its graph edge (the edge passes between the first two and last two digits). They never collide.
- Each calendar year gets a short tick.
- Multiples of 5 get a dashed vertical guide; multiples of 10 get a solid vertical guide.
- Intermediate labels (10-year first, then 5-year) are added only if their estimated text box plus gap fits between already placed labels.
- At 1200 px, a typical 2009–2026 chart labels 2009, 2015, 2020, 2026. Narrow layouts drop intermediate labels.
- Each chart reserves a left gutter for `100%` at the top and `50%` at mid-height.
- The rule is applied in `buildTimelineMarkers` and `renderLeftLegend`, and shared by Aurora, Ledger, and Compact.

### GitHub fallback and caching

- ecosyste.ms stays the primary source. GitHub REST is called only when an ecosyste.ms owner, repository, commit record, or issue lookup is unavailable.
- Fallback results recorded in the current snapshot: owner lists `bevry-actions` and `farenessdev`, 14 contributed repository metadata records, 65 commit-detail records, and 112 authored-issue repositories. 11 contributed repositories remain unavailable on both APIs.
- Caching is disk-backed under `.cache/sync` with SHA-256 keys, in-memory read-through, and in-flight request dedupe. TTLs: 6 hours for ecosyste.ms reads, 12-24 hours for GitHub repository, contributor, and issue reads, 30 days for past-year commit search counts, 12 hours for the current year.
- The sync workflow restores and saves `.cache/sync` with `actions/cache`, keyed on the sync script hash and run id with restore keys.
- `GITHUB_TOKEN` must exist for GitHub fallback calls. `gh auth token` locally includes `read:user` after `gh auth refresh -h github.com -s read:user`. The workflow prefers the optional `SPONSORS_GITHUB_TOKEN` secret and otherwise uses the default `GITHUB_TOKEN`, which cannot read private sponsorships.

### sponsor revenue and privacy

- GitHub GraphQL queries: `user(login: "balupton")` supplies `monthlyEstimatedSponsorsIncomeInCents`, `estimatedNextSponsorsPayoutInCents`, `sponsorsListing.activeGoal`, and `sponsorshipsAsMaintainer(first: 100, includePrivate: true, activeOnly: false)`; `viewer` supplies `sponsorsActivities(first: 100, includePrivate: true, includeAsSponsor: false, period: ALL)`. The viewer must be `balupton`.
- Open Collective GraphQL queries `collective(slug: "bevry")` orders, CREDIT transactions, and members. Totals are recorded contributions ($160 from 3 public contributors, 2016–2023). All 5 historical orders are cancelled or errored, so active sponsors and monthly sponsorship are 0.
- The sponsor source registry mirrors `github-backers` defaults from `@bevry/github-api`: GitHub Sponsors `balupton`, Open Collective/ThanksDev/Patreon/Liberapay `bevry`, Buy Me A Coffee/Flattr `balupton`, plus crypto and PayPal links. ThanksDev uses platform code `gh` and username `bevry` at `https://api.thanks.dev/v1/vip/dependee/gh/bevry`, returning rolling 30-day and 365-day donor windows (current: $10.07 from 1 donor last 30 days, $219.74 from 11 donors last 365 days). It has no per-year history, so donor windows stay in `sponsorSources.thanksdev` rather than a fabricated yearly banner. Liberapay public JSON reports 0 patrons and 0.00 USD current receiving with no historical ledger; Patreon, Buy Me A Coffee, Flattr, PayPal, and crypto have no public historical revenue API. Sources without a ledger are marked unavailable or not-supported, never estimated.
- ecosyste.ms sponsors API supplies fallback end dates for cancelled sponsorships through `accounts/balupton/sponsorships`.
- `lifetimeReceivedSponsorshipValues` returned 27 null nodes through GraphQL in this environment, even with `read:user`. Total sponsorship is calculated instead by replaying events: `NEW_SPONSORSHIP`, `TIER_CHANGE`, `CANCELLED_SPONSORSHIP`. Monthly charges count billing anniversaries anchored on the sponsorship start day. One-time sponsorships add their amount once. Cancelled sponsorships missing from the activity log close at the ecosyste.ms `updated_at` fallback. This is a calculated gross value, not a net payout ledger.
- Active sponsor counts and monthly sponsorship come from open segments and agree with GitHub's `monthlyEstimatedSponsorsIncomeInCents` (900 cents, $9/month).
- The public `sponsors` array publishes PUBLIC sponsorship records only. Private and unknown-privacy sponsors count in aggregate metrics only. Current snapshot: 30 sponsors with payments, 22 public, 5 private, 3 activity-only with unknown privacy; total sponsorship $12,114; active sponsors: roboflow ($5/month), km-Poonacha ($3/month), andrew ($1/month).
- If GitHub GraphQL sponsor access fails, the sync reuses the previous snapshot's sponsor section. The local snapshot remains the source for CI runs without `SPONSORS_GITHUB_TOKEN`.

## hard-won lessons and revisions

- **2026-12-15: npm-stat and direct GitHub-only sourcing replaced.** Owner required ecosyste.ms as the only non-npm source, then allowed the GitHub API for unavailable ecosyste.ms data. Sync primaries are packages/repos/commits/issues/sponsors.ecosyste.ms and npm downloads API.
- **2026-12-15: no estimated download totals.** ecosyste.ms lacks download history; npm calendar-year point queries provide real yearly and all-time totals. npm bulk queries allow 128 unscoped packages and 365 days; single queries silently clamp over 18 months; scoped packages need individual requests. Pacing at 800 ms plus completed-year reuse keeps sync under rate limits.
- **2026-12-15: ecosyste.ms gaps filled by GitHub fallback.** `bevry-actions` and `farenessdev` owners, 14 repository metadata records, 65 commit-detail records, and 112 authored-issue repositories now come from GitHub REST. Only 11 contributed repositories remain unavailable. Heavy disk and Actions caching avoids GitHub rate limits.
- **2026-12-15: contributions banner redefined by owner.** Panels changed from repositories/stars/contributors to REPOS/COMMITS/ISSUES. Commits and issues use GitHub API data because ecosyste.ms committer records have no per-year commit timeline and issues need filtering by commit-repo membership. Stars and contributors remain in JSON.
- **2026-12-15: timeline marker feedback.** Earlier charts labelled only fixed tick counts and treated all labels equally. Start and end years now always appear with the strongest emphasis; intermediate labels drop when spacing is tight. Guides and yearly ticks remain visible so the axis stays useful.
- **GitHub Sponsors history.** `sponsorshipsAsMaintainer` returns current active records with tier amounts when `read:user` is present. Past sponsorship events come from `sponsorsActivities(period: ALL)`; 88 events and 27 sponsorship nodes drive the banner. `lifetimeReceivedSponsorshipValues` nodes were null, so total revenue is calculated from the activity replay and documented in JSON methodology.
- **Public commit search qualifier.** GitHub commit search for balupton without \`is:public\` included private repositories visible to the maintainer token, and the count differed between local and CI tokens. Adding \`is:public\` keeps the series consistent across tokens and matches the public repository scope.\n- **Committer record pagination.** The commits.ecosyste.ms committer endpoint defaults to 100 rows; `per_page=500` plus pagination collects 970 records, collapsing duplicates and renamed aliases to 940 canonical repositories.
- **Contributor series consistency.** Contributors are attributed to the earliest creation year of a repository they contributed to, so the cumulative final value equals the headline count and private/unknown sponsors stay out of public lists.
- **2026-12-16: ThanksDev lookup fixed.** The initial sync hardcoded the platform segment as `github/bevry`, which returned HTTP 500 `failed to find github/bevry`. ThanksDev's URL platform code is `gh` (as `@bevry/github-api`'s `ThanksDevPlatform.GitHub` enum already uses), so `/vip/dependee/gh/bevry` returns 200. The sync now queries `gh/bevry` with `age=30` and `age=365`, mirrors the `github-backers` 100-cent threshold, and records public donor windows in `sponsorSources.thanksdev`. No upstream bug report was needed.
- **2026-12-16: rename to impact and broaden scopes.** Renamed repo, folder, package, Worker, and custom domain to `impact` / `impact.bevry.me`. Added Open Collective sponsor revenue, the sponsor-source registry, and a Discourse community banner. Gallery previews became interactive on hover/keyboard while static SVG/JSON contracts stayed unchanged. Added left 100%/50% legends to every chart and centred start/end year labels on graph edges.
- **Bevry avatar.** The GitHub avatar for `bevry` is a cropped "Be" wordmark, so Bevry banners use a monogram tile. Balupton banners embed a 96 px avatar data URI.
- **Ledger and compact title fit.** Georgia bold uses a 0.66 width factor; compact reserves 296 px for the brand so `balupton contributions` fits.
- **Worker snapshot freshness.** Raw GitHub served the prior snapshot for minutes after a commit, overriding a fresh deploy. The Worker now compares `generatedAt` and keeps the newer snapshot; memory TTL is 5 minutes.

## decision register

| decision | reason | trigger to reopen |
| --- | --- | --- |
| Cloudflare Worker with static assets and custom domain | Matches existing bevry.me workers and Cloudflare skill. | Hosting change. |
| Node 26 with ESM and node:test | Matches available runtime; no build step for sync or tests; Wrangler bundles the Worker. | Runtime change. |
| Snapshot bundled in Worker plus runtime refresh | Fast responses without per-view external calls. | Snapshot size or freshness needs. |
| Yearly series for banners | Real data at low request cost; supports marker rules. | Need for monthly-resolution download or commit series. |
| Start and end years always emphasised; intermediate labels only when spaced | Owner feedback for legibility across designs. | Chart size or font changes. |
| GitHub REST fallback for unavailable ecosyste.ms data | Owner request; fills all owner and commit gaps. | ecosyste.ms coverage improves. |
| Disk cache plus Actions cache | Avoids GitHub and ecosyste.ms rate limits across runs. | Cache size growth. |
| Public sponsors only in JSON; private in aggregates | Respects GitHub sponsorship privacy. | Owner requests otherwise. |
| Calculated total sponsorship from activity replay | GraphQL lifetime values returned null; activity data is real event history. | GitHub fixes lifetime values or API access changes. |
| Three designs deployed for review | Owner asked for options before content changes. | Owner selects final design. |
| Interactive hover only in landing previews | Keeps embedded static SVG and JSON contracts unchanged while allowing year inspection. | Owner wants interactivity in an embeddable form. |
| Public Discourse latest stream for banner series | About totals include non-public/deleted content; keep both and label methodology honestly. | Owner provides admin API access or wants about totals plotted. |
| Sponsor sources without ledgers recorded as unavailable/not-supported | Avoids fabricating revenue history for Patreon/Liberapay/Buy Me A Coffee/others; ThanksDev's rolling windows are recorded without a fake yearly series. | Credentials or exports provide real historical data. |

## open items

- Owner selects one design before the profile README and sponsors page change.
- Sponsors page content is separate from the profile README and needs an edit path after approval.
- Set `SPONSORS_GITHUB_TOKEN` in the repository secrets for daily CI sponsor refreshes with private data; without it the workflow reuses the previous sponsor snapshot.
- CI deploy still runs locally with Wrangler OAuth; an automated deploy needs a Cloudflare API token secret.
- Recheck `lifetimeReceivedSponsorshipValues` on GitHub GraphQL after any API fix to replace the calculated sponsor total with the official lifetime ledger.
- Consider owner-supplied exports or credentials for Patreon, Liberapay, Buy Me A Coffee, Flattr, PayPal, or crypto if historical sponsor graphs are wanted beyond GitHub Sponsors and Open Collective. ThanksDev only exposes rolling-day windows, so per-year history would need owner-supplied exports.
