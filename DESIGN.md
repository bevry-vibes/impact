* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>

# design

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) used static npm-stat screenshots from earlier years. The first impact iteration generated live banners but presented them as a developer design gallery for the owner. The site must now work for strangers who do not know Benjamin Lupton or Bevry, and act as an undeniable evidence hub for funding, sponsorships, OSS grants, advertisers, and AI lab open-source programs.

Goals:

- Redesign the public sites for strangers: `https://impact.bevry.me/` is Bevry-branded impact only, and `https://impact.balupton.com/` is all of Benjamin Lupton's impact. `balupton.com` and `www.balupton.com` temporarily redirect (302) to `impact.balupton.com`. Explain who Bevry and Benjamin Lupton are, show concrete projects, make the evidence and funding gap legible, and give clear sponsor/grant/partnership calls to action.
- Hide design previews behind an owner login wall using [bevry-auth](https://github.com/bevry-vibes/bevry-auth) magic-link sessions. The public shows Aurora; the owner preview shows Aurora, Ledger, and Compact with themes and copyable snippets.
- Keep and expand embeddable SVG and JSON banners: npm `bevryme` and `balupton`, GitHub `bevry-creations`, `balupton-contributions`, and `owned`, GitHub Sponsors and Open Collective revenue, and Discourse.
- Add data sources: crates.io Rust crates, YouTube channels and full video lists (balupton, Bevry Backstage, Bevry Study Group, Bevry Readings), Twitch (balupton), Medium RSS, Bluesky public profile and author feed, iNaturalist public users and observations APIs, Cloudflare web analytics, active `bevry.me/fund` options (defunct services removed and moved to the Discourse funding post), Open Collective dashboard link, historical owner-verified Tidelift lifter income and Hyperwallet receipts (TideLift lifter program defunct as of December 2026), and anonymised consulting/billing aggregates with yearly graphs, breakdowns, and averages from `bevry/billing`. X profiles are `@balupton` and `@BevryMe`.
- Expose every underlying package, repository, post, video, crate, observation, zone, public sponsor, funding option, billing aggregate, and historical TideLift package in a searchable/sortable public dataset explorer with source links. Only billing and sponsorship details that are not marked public stay private.
- Update the balupton profile README and GitHub Sponsors infographics with the new SVG banners.
- Use ecosyste.ms services and direct npm queries as primary sources. Use the GitHub API as fallback when ecosyste.ms data is unavailable, and use GitHub Sponsors GraphQL for sponsor data. Cache API responses heavily.
- Never estimate totals or fabricate historical series. Every value is recorded and labelled with its window or current-snapshot limitation.
- Add timeline markers, centred start/end years, and 100%/50% legends to every chart across all designs.
- Adapt to light and dark mode with one automatic SVG URL and explicit `theme=light` / `theme=dark` URLs for GitHub `<picture>`.
- Serve from `https://impact.bevry.me` on a Cloudflare Worker.

Non-goals:

- Editing the profile README or sponsors page before design approval (now approved for the new equivalents).
- Publishing private sponsor identities in public JSON or images.
- Storing or publishing GitHub repository Insights traffic data, which requires push-authorized tokens and is not public; ecosyste.ms remains the public repository source.
- Treating Tidelift as active funding. The lifter program is defunct as of December 2026; its figures are retained only as a historical owner-verified snapshot.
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
| `worker/index.js` | Routes `/v1/*` and auth/preview paths, validates parameters, sets cache and ETag headers, gates the owner preview, serves static assets. |
| `worker/auth.js` | Stateless bevry-auth magic-link flow: AES-GCM cookie, browser-bound one-hour link, three-day idle session refresh, owner allowlist, Reloop email adapter, fail-closed configuration, same-origin and rate-limit checks. |
| `public/index.html`, `public/app.js`, `public/styles.css` | Bevry-only public impact hub, site-specific rendering, shared preview chart interactions. |
| `public/balupton.html` | All of Benjamin Lupton's impact at `impact.balupton.com`; the Worker serves it for that host and redirects `balupton.com`/`www.balupton.com` there. |
| `public/preview.html`, `public/auth-page.js` | Owner-only design gallery shell and magic-link sign-in form. |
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
- `/v1/crates.json` (CRATES, ALL-TIME DOWNLOADS, RECENT 90-DAY DOWNLOADS, yearly series, crate list)
- `/v1/social.json` (YouTube channels and totals, Twitch, Medium recent articles, Bluesky, iNaturalist, social profiles)
- `/v1/cloudflare.json` (28-day requests, page views, daily unique visitor average, zone summaries, impact Worker totals)
- `/v1/funding.json` (active bevry.me/fund sources with statuses, sponsor metrics, public sponsors; defunct services omitted)
- `/v1/billing.json` (anonymised consulting aggregates by provider id, currency, year, service, yearly series, and yearly averages)
- `/v1/billing/bevry.svg|json`, `/v1/billing/consulting.svg|json`, `/v1/billing/balupton.svg|json` (consulting banners and provider payloads)
- `/v1/career.json` (verified CV experience, education, technical focus, and evidence links; legacy claims and confidential references excluded; Dorothy 2021–present)
- `/v1/coda.json` (Coda Packs metadata, releases, pricing, public docs, and owner-verified aggregate pack sales without customer names)
- `/v1/employee-income.json` (owner-verified Platform Interactive and News Corp/CXC employee/PAYG income records, separate from billing invoices; balupton/all superset only)
- `/v1/tidelift.json` (historical owner-verified TideLift income, packages, receipts, maintainer impact; status `defunct` since December 2026)
- `/v1/index.json`, `/v1/snapshot.json`, `/healthz`
- Host routing: `impact.bevry.me` serves `public/index.html`; `impact.balupton.com` serves `public/balupton.html`; `balupton.com` and `www.balupton.com` return 302 to `impact.balupton.com` preserving path and query.
- `/preview` serves a login page until signed in, then the owner design gallery; `/preview.html` redirects unless signed in.
- `/api/auth/request`, `/api/auth/verify` (GET confirm, POST promote), `/api/auth/session`, `/api/auth/logout`.
- Query parameters: `design=aurora|ledger|compact` (default `aurora`), `theme=auto|light|dark` (default `auto`).
- GET and HEAD for data and pages; POST only for auth endpoints. SVG and JSON carry `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=86400`, CORS headers, and an `ETag` with 304 handling. Auth and preview responses use `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.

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
| Rust crates | crates owned by crates.io user balupton (id 437022): 3 crates, 168 all-time downloads, 32 recent 90-day downloads; yearly history aggregates `version_downloads` by date | package/crate count and download series, starting at the first crate year 2026 |
| social: YouTube | public about pages for @balupton, Bevry Backstage, Bevry Study Group, and Bevry Readings: current subscribers, videos, total views, join dates; no public history | current figures and channel cards only |
| social: Twitch | public channel response for balupton: current followers and account creation date; no public history | current figures only |
| social: Medium | public RSS feed latest 10 stories + owner-verified creator Stats/Audience data: 1,193 followers, 1 email subscriber, 51 stories with views/reads, 55,164 views, 19,850 reads, monthly December 2026 (28 views / 6 reads / -1 followers), export summary (96 published post files incl. replies, 21 drafts) | Medium audience panel, article stats dataset, and platform audience summary |
| social: platform audience summary | YouTube subscribers/videos/views/avg views; Twitch followers/join date; Medium followers/subscribers/stories/views/reads; Bluesky followers/posts/engagement; iNaturalist observations/species/photos/faves/comments; Discourse users/topics/posts/views/likes; Cloudflare zones/requests/pageviews/unique visitors; X link-only | per-platform audience impact/reach dataset on both sites |
| social: Bluesky | public AT Protocol profile API for `balupton.bsky.social`: current followers, follows, posts, creation date | current figures only; no historical series |
| social: iNaturalist | public users API for `balupton`: current observations, identifications, species, activity, journal posts | current figures only; no historical series |
| cloudflare analytics | 28-day `httpRequests1dGroups` across active zones in the Bevry account (7 domains) and `workersInvocationsAdaptive` for `impact`; daily zone uniques are summed as visitor-days and averaged daily | requests, page views, average daily unique visitors, zone list, Worker requests |
| funding registry | mirrors active options on `bevry.me/fund` plus `github-backers` defaults, with status `available`, `owner-verified`, `requires-auth`, `unavailable`, or `not-supported`; defunct services (Flattr, StackAid, TideLift, RingerHQ, Bountysource, FundRequest, GitCash, Boost Lab, Give Thanks) are excluded from the public registry and marked defunct on the Discourse funding post; Open Collective dashboard URL and Tidelift/Hyperwallet historical links recorded | funding list and sourcing honesty |
| consulting and billing | strongbox-decrypted `bevry/billing` invoices aggregated locally by **project relation across every career year since 2007** (20 career years, zero-filled, including zero-income years): `bevry` = related to Bevry projects (recorded Sponsorship for DocPad/Bevry, 20 invoices, 4 anonymised clients, first invoice 2013, USD 52,000 total → USD 2,600/career year, AUD 195, CAD 53.30, 1 invoice/career year); `consulting` = related to non-Bevry projects (client consulting, workshops, reimbursements, affiliate/coaching, and sole-trader work, including non-Bevry invoices under Bevry Pty Ltd: 90 invoices, 26 anonymised clients, first invoice 2007, AUD 217,690.03 total → AUD 10,884.50/career year, USD 1,612.95, EUR 302.50, GBP 9, 4.5 invoices/career year); `balupton` = all projects (Bevry + non-Bevry, 110 invoices, 29 anonymised clients, AUD 221,590.03 total → AUD 11,079.50/career year, USD 4,212.95, EUR 302.50, GBP 9, CAD 53.30, 5.5 invoices/career year). Consulting on non-Bevry projects belongs to consulting even when issued under Bevry Pty Ltd; sole-trader invoices are not all Bevry work. Bevry Pty Ltd shut down 23 June 2015 ([Changes to Bevry](https://medium.com/@balupton/changes-to-bevry-d1e0bd218ccb)); ongoing Bevry and Benjamin work continues under his sole trader. Yearly averages divide by every career year since 2007; amounts stay in original currencies; no client names, contacts, projects, or invoice IDs | three comparable billing views with banners (bevry, consulting, balupton), activity-category aggregates, datasets, and drillable graphs |
| education & talks | balupton/website all 9 branches + public gists + owner email archive (CampJS, PLUG, conferences, workshops) + YouTube videos + anonymised Education billing: 26 delivered records (16 talks, 6 workshops, 4 trainings/mentoring), 7 proposals, resources, 28 hosts, 9 active years 2011–2026; 3 Education invoice mentions / AUD 832.80 | Education category, dataset, cards, and drillable graph |
| gists | all 329 public GitHub Gists: 690 files, 1,052 stars, 219 forks, 367 comments, 25 languages, 17 talk/training gists, yearly creation series (stars/forks current counts attributed to creation year) | Software category, Gists dataset/card/graph |
| stack exchange | public Stack Exchange API: 58 network accounts, Stack Overflow 49,209 reputation / 326 answers / 76 questions / 355 badges, 57,626 total reputation, 606 badges. Archived 2012 website claim (Top 10% for JavaScript/Node.js/jQuery/HTML5/Ajax) retained only as an explicitly unverified historical claim with no retained ranking source | Community category, dataset/card/graph |
| gitlab | public GitLab API/profile @balupton: 2 personal projects, 1 contributed project, 191 stars, 89 forks, 0 followers, 1 following, member since 2013-12-12, 2 recent contributions | Software category, dataset/card/graph |
| researchgate | owner-signed-in ResearchGate profile: 20 followers, 25 following, 0 citations, h-index 0, 1 affiliation (Bevry, Founder since July 2011), 3 disciplines | Community category, dataset/card/graph |
| youtube studio | owner-signed-in YouTube Studio 28-day insights (29 Nov–26 Dec 2026) for 4 channels: 243 views, 5.1 watch hours, -3 net subscribers, 118 monthly audience, top content, traffic sources | Community YouTube graph, dataset, card |
| website highlights | balupton/website archived metrics/claims from pinned commits of all 9 branches: 13 records with verification status; unverified historical claims (Stack Overflow Top 10%, old GitHub rankings/fallbacks, SpeakerRate) are explicitly marked unverified, while 6 current values are verified from live APIs. Archived links use pinned GitHub commits; defunct/third-party sources are not relied on as current evidence | Misc category, website dataset/card/graph |
| experience & backstory | owner CV source: 11 experience entries (8 with public repository/link evidence, 3 owner-CV-only) and 2 education records; public evidence includes repository stars/forks/contributors, YouTube Study Group metrics, and archived links. Dorothy is 2021–present per owner correction. Unverified/legacy CV claims are recorded only in `docs/CV-CLAIMS.md`; references/recommendations are confidential and omitted | experience timeline on impact.balupton.com, `/v1/career.json`, dataset explorer |
| employee income | owner-verified employment records: Platform Interactive employee Nov 2008–Jul 2009 (5 retained payslips Nov 2008–Mar 2009 gross $15,507.73, tax $2,371, net $13,126.73, super $1,395.69; 8 bank wage credits $17,448.37; offer $40,000 + 9% super + $5,000 shares forfeited; reported $1,788 super deposit) and News Corp via CXC Corporate Services May–Jul 2017 (2 PAYG payment summaries gross $40,109, tax $14,336, net $25,773). Recorded total gross $55,616.73, tax $16,707, net $38,899.73; identifiers excluded. Bevry Pty Ltd director salary/drawings are accounting artifacts of billing invoices, not separate employee income | balupton/all superset only: dedicated section, dataset tab, Consulting-category graph, `/v1/employee-income.json` |
| coda packs | public Coda pack listing pages + `bevry/coda-packs` repo: 6 published packs (CoinGecko, Formatting, Middle, Twitch, Twitter, Zapier Hooks) and 4 repo drafts; 75 public releases, 5 public docs using packs, pricing ($2/month/Doc Maker or Free), categories, versions; owner-verified aggregate sale notifications 2025-04-23: 29 paid subscriptions observed, $304 gross MRR → $212.80 net after Coda's 30% fee; customer names withheld; Stripe Express payouts not available locally | Software category graph, both sites; Coda Packs dataset tab and reach panel; `/v1/coda.json` |
| tideLift full history | full Hyperwallet Transaction History (From 01/01/2022): 50 TideLift payments totalling $13,200 USD Dec 2022–Dec 2026 plus 50 matching bank transfers | TideLift graph/dataset/card |
| complete public datasets | full lists behind every metric: all npm packages, repositories, crates, Discourse topics and posts, YouTube videos, Medium RSS articles, Bluesky posts, iNaturalist observations, Cloudflare zones, public sponsors, funding options, billing yearly/provider aggregates, and historical TideLift packages with source links | dataset explorer with search, sort, counts, and privacy note on both sites |
| interactive graphs | every ecosystem/platform overview plus item-level drill-down across all packages, repositories, topics, posts, videos, Medium stories, Bluesky posts, iNaturalist observations, zones, crates, sponsors, funding options, billing years/services/currencies, and TideLift packages, each with hover/focus tooltips, clickable bars, item graphs, metrics, details, dataset jump, and source links | `public/graphs.js` graph explorer on both sites backed by `/v1/snapshot.json` |
| TideLift (defunct Dec 2026) | historical owner-verified snapshot from signed-in lifter pages: $300/month estimated from 6 funded packages, $300 last payment 2026-11-30, next pay 2027-01-05, 267 liftings (7 approved, 260 awaiting funding), maintainer impact 8,386 maintained packages / 30,257 security commitments / 5,540 releases last 30 days; Hyperwallet visible range shows 2 payments totalling $600 | historical data only; removed from active funding list and moved to Discourse Defunct Services |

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
- `CLOUDFLARE_API_TOKEN` supplies Cloudflare analytics in CI. Locally, `sync.mjs` can reuse the signed-in Wrangler OAuth token at `~/.wrangler/config/default.toml` when the env var is absent. Cloudflare GraphQL responses that contain an `errors` array are not cached.
- Owner sign-in follows bevry-auth: `SESSION_ENCRYPTION_KEY` (32 random bytes base64url), `RELOOP_API_KEY`, `EMAIL_FROM` on a Reloop-verified domain, `OWNER_EMAILS` (defaults to `b@lupton.cc,b@bevry.me`), `OWNER_NAME`, optional `AUTH_DEV_LINK=true` for local-only link return, optional `AUTH_RATE_LIMIT` binding, and `PUBLIC_ORIGIN`. Missing keys fail closed without returning or logging a magic link unless the explicit local flag is set.
- Public profile and sponsors content updated: the `balupton/balupton` README now embeds the live Aurora npm banners with light/dark `<picture>` sources and links to impact.bevry.me; GitHub Sponsors renders the same README.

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
- **2026-12-28: stranger-facing redesign and owner gate.** The public page became an impact hub for sponsors, grant reviewers, advertisers, and partners. The developer design gallery moved behind `/preview` with bevry-auth magic-link sessions; the public page renders Aurora. The profile README and sponsors page now use the new npm banners.
- **2026-12-28: billing yearly-average emphasis.** Owner corrected that billing income must always lead with yearly averages; all-time totals across 2007–2026 make earnings look large when annual income is tiny.
- **2026-12-28: billing three-view career model + categories + newer platforms + interactive everything.** Final billing model: three comparable views across every career year since 2007 (20 career years incl. zero-income years): `bevry` (related to Bevry projects: 20 invoices, USD 52,000 total → USD 2,600/career year), `consulting` (related to non-Bevry projects: 90 invoices, AUD 217,690.03 total → AUD 10,884.50/career year), `balupton` (all projects: 110 invoices, AUD 221,590.03 total → AUD 11,079.50/career year), plus service-activity categories. Graph explorer categories: software, education, community, consulting, misc. Added gists (329), education/talks (38 records from website branches, gists, email archive CampJS/PLUG/Meta Refresh/SydJS/etc., videos, billing), Stack Exchange (58 accounts), GitLab, ResearchGate, website highlights/rankings, YouTube Studio analytics for 4 channels, and full TideLift Hyperwallet history (50 payments / $13,200 USD). Made every overview mini chart interactive with tooltips + click-to-drill, added drill-down links to evidence banners, and kept all full charts interactive.
- **2026-12-28: Medium stats and per-platform audience reach.** Added owner-verified Medium creator stats and export summary (1,193 followers, 1 subscriber, 51 stories with 55,164 views and 19,850 reads, December 2026 monthly stats, 96 published post files and 21 drafts) plus Bluesky engagement totals and iNaturalist engagement/species/year summaries. Added a Platform audience impact dataset and detailed Medium/Twitch/YouTube/Bluesky/iNaturalist cards so every platform shows audience reach details.
- **2026-12-28: complete public analytics dashboard, consulting graphs, and privacy boundary.** Added full detail arrays to repos (397/364/940), Discourse topics (649) and posts (1,406), YouTube videos (203), Bluesky posts (19), iNaturalist observations (887), plus a searchable/sortable dataset explorer on both sites. Added consulting banners and provider series with yearly breakdowns, active-year/span-year averages, primary-currency yearly averages, and zero-filled year ranges. Explicit privacy rule: only non-public billing and sponsorship details are withheld; public sponsors and anonymised billing aggregates are public, and every other underlying record is visible with source links.
- **2026-12-28: domain split, defunct funding, billing, and owner-verified TideLift.** `impact.bevry.me` became Bevry-only; `impact.balupton.com` serves all Benjamin Lupton impact; `balupton.com`/`www.balupton.com` 302-redirect there. Removed defunct funding services from the public registry and moved them to a Defunct Services section on the Discourse funding post; TideLift was later added there as defunct (lifter program ended December 2026). Added anonymised consulting aggregates from `bevry/billing` separated by provider id (`bevry`, `balupton`, `balupton-my`) and owner-verified TideLift income/Hyperwallet/maintainer impact from signed-in pages via OpenCode Browse.
- **2026-12-28: new sources and honesty limits.** Added crates.io, YouTube, Twitch, Medium RSS, Bluesky, iNaturalist, Cloudflare analytics, Open Collective dashboard URL, the full bevry.me/fund registry, and Tidelift income/Hyperwallet receipt links. X profiles are `@balupton` and `@BevryMe`; X exposes no public metrics. GitHub repository Insights/traffic was considered and declined because it requires push-authorized tokens and ecosyste.ms already supplies the public repository metrics. Cloudflare zones include all active Bevry domains and sum daily unique visitors as visitor-days. Tidelift requires authentication and is marked `requires-auth`.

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
| Public shows Aurora; all designs behind owner login | Public visitors need one clear page, while the owner still compares designs/themes and copies snippets. | Owner chooses another public design. |
| bevry-auth magic-link sessions gate `/preview` server-side | Matches Bevry auth strategy; stateless cookie avoids a session store. | Need for multi-user accounts or revocation. |
| No GitHub Insights/traffic scraping | Traffic requires push-authorized tokens and is not public; ecosyste.ms supplies public repo metrics. | Owner supplies a public traffic source or wants owner-only traffic. |
| Tidelift marked `defunct` (December 2026) | TideLift announced its lifter program is defunct as of December 2026; historical figures stay in `/v1/tidelift.json`, removed from active funding. | TideLift program restarts or data is removed. |
| Split impact by host | `impact.bevry.me` is Bevry-branded only; `impact.balupton.com` is all Benjamin Lupton impact; `balupton.com` 302-redirects to `impact.balupton.com`. | Branding or domain ownership changes. |
| Defunct funding services excluded from public registry and marked defunct on Discourse | Flattr, StackAid, RingerHQ, Bountysource, FundRequest (plus existing GitCash, Boost Lab, Give Thanks) are no longer active. | A service becomes active or defunct again. |
| Billing aggregates read from local strongbox checkout | Owner data lives in `bevry/billing`; anonymised aggregates can be generated without exposing clients in CI. | CI should refresh billing or a public billing API exists. |
| Interactive hover only in landing previews | Keeps embedded static SVG and JSON contracts unchanged while allowing year inspection. | Owner wants interactivity in an embeddable form. |
| Public Discourse latest stream for banner series | About totals include non-public/deleted content; keep both and label methodology honestly. | Owner provides admin API access or wants about totals plotted. |
| Sponsor sources without ledgers recorded as unavailable/not-supported | Avoids fabricating revenue history for Patreon/Liberapay/Buy Me A Coffee/others; ThanksDev's rolling windows are recorded without a fake yearly series. | Credentials or exports provide real historical data. |
| Owner CV only publishes verified/neutral experience; legacy claims stay in repo docs | Owner instructed that stale/unverified claims belong in the repository, not the website; personal references/recommendations are confidential and must not be published. | A claim gains a public source or the owner asks to publish it. |
| Billing classification details in repo docs, concise website labels | Owner requested less billing-methodology detail on the website; the full project-relation model, Pty Ltd shutdown context, zero-fill averaging, and privacy rules live in README/DESIGN. | Owner asks to expand website copy. |
| Coda Packs sales published as aggregate only | Coda sale notification emails contain customer/workspace names; only aggregate paid subscriptions and MRR are published, with names withheld. Stripe Express payout exports are not available locally. | Owner supplies a Stripe Express/Coda payout export or asks to publish more. |

## open items

- Set `SESSION_ENCRYPTION_KEY`, `RELOOP_API_KEY`, and `EMAIL_FROM` as Worker secrets so owner magic-link sign-in works in production. Local development uses `AUTH_DEV_LINK=true`.
- Set `CLOUDFLARE_API_TOKEN` as a repository secret for daily CI Cloudflare analytics refreshes; without it the workflow keeps the previous Cloudflare section.
- Set `SPONSORS_GITHUB_TOKEN` in the repository secrets for daily CI sponsor refreshes with private data; without it the workflow reuses the previous sponsor snapshot.
- CI deploy still runs locally with Wrangler OAuth; an automated deploy needs a Cloudflare API token secret.
- Recheck `lifetimeReceivedSponsorshipValues` on GitHub GraphQL after any API fix to replace the calculated sponsor total with the official lifetime ledger.
- Owner-supplied Tidelift lifter income and Hyperwallet receipt exports or credentials can replace the `requires-auth` placeholder with real historical payout data; Hyperwallet's receipt list has a limited date range.
- Consider owner-supplied exports or credentials for Patreon, Liberapay, Buy Me A Coffee, Ko-fi, Flattr, PayPal, or crypto if historical sponsor graphs are wanted beyond GitHub Sponsors and Open Collective. ThanksDev only exposes rolling-day windows, so per-year history would need owner-supplied exports.
- Medium creator stats/export are owner-verified snapshots preserved across syncs; public RSS supplies the latest 10 stories, while followers, subscribers, lifetime story views/reads, and export counts come from the signed-in creator pages and the 2026-12-27 Medium export. Automate only with owner-supplied Medium API access.
- Billing sync needs a local strongbox-decrypted `bevry/billing` checkout via `BILLING_REPO_PATH`; CI reuses the previous billing section. TideLift/Hyperwallet figures are owner-verified snapshots; automate only with owner-supplied API keys/exports.
- OpenCode Browse remains the route for owner-authenticated services (TideLift, Hyperwallet, Open Collective, Discourse); the billing portal sign-in is not needed while the repo checkout is available.
