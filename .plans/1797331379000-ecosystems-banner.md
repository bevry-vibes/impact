* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>
* Companion: [1797331379000-ecosystems-banner.companion.md](1797331379000-ecosystems-banner.companion.md)

# ecosystems-banner

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) show static npm-stat screenshots from earlier years. They do not show current download totals, repository impact, or sponsor revenue.

Goals delivered in this iteration:

- npm banners for `bevryme` and `balupton` (package count, monthly downloads, all-time downloads).
- GitHub banners: `bevry-creations` (13 Bevry organisations), `balupton-contributions` (repos with commits, commits by balupton, issues by balupton in those repos), and `owned` as an extra.
- GitHub Sponsors revenue banner with active sponsors, monthly sponsorship, and total sponsorship.
- Timeline markers across all designs: start and end years always stated with the most emphasis; yearly ticks and 5/10-year guides always drawn; intermediate 5/10-year labels only when spacing allows.
- GitHub API fallback when ecosyste.ms data is unavailable, with heavy disk and Actions caching.
- Serve from `https://ecosystems-banner.bevry.me`; keep the profile and sponsors pages unchanged until the owner selects a design.

## decisions

- ecosyste.ms primaries: packages, repos, commits, issues, sponsors records. npm downloads API for real yearly and all-time download totals. GitHub REST fallback for unavailable ecosyste.ms owners, repositories, commit details, and authored-issue lookups. GitHub GraphQL for sponsor revenue.
- No estimates for download totals. Total sponsorship is calculated from GitHub sponsorship activity replay because GraphQL lifetime values returned null; the method is documented in JSON and DESIGN.md.
- Sponsor privacy: public JSON exposes PUBLIC sponsors only; private sponsors count only in aggregates.
- Caching: disk cache under `.cache/sync` with TTLs (ecosyste.ms 6h, GitHub metadata/contributors/issues 24h, past-year commit search 30d, current year 12h) plus in-flight dedupe and `actions/cache`.
- Auth: `GITHUB_TOKEN` with `read:user` locally via `gh auth token`; workflow uses optional `SPONSORS_GITHUB_TOKEN` then default `GITHUB_TOKEN` (reuses previous sponsor snapshot when it lacks `read:user`).
- Fork of earlier assumption: owned and Bevry creations now include GitHub-fallback data; bevry-actions adds 4 repositories, farenessdev returns 0; 65 commit-detail fallbacks fill all commit gaps; 14 contributed repository metadata records resolved; 11 remain unavailable.

## data snapshot

| scope | headline metrics |
| --- | --- |
| npm bevryme | 258 packages · 176,076,596 last 30 days · 8,070,099,937 all-time |
| npm balupton | 64 packages · 449,360,165 last 30 days · 33,269,088,530 all-time |
| Bevry creations | 364 repos · 22,931 stars · 649 contributors |
| balupton contributions | 940 repos · 44,769 commits · 969 issues (extras: 680,888 stars · 46,204 contributors) |
| GitHub Sponsors | 3 active · $9/month · $12,114 total (22 public sponsors) |

## implementation status

1. Scaffold per Bevry skills, base files, plan and companion. (done)
2. Sync script, npm downloads history, ecosyste.ms scopes, GitHub fallback with caching. (done)
3. New contributions panels (repos, commits, issues), sponsor banner, timeline marker revision. (done)
4. Renderer, JSON API, Worker routes, landing gallery summary and docs updates. (done locally)
5. Tests updated: 77 passing. (done)
6. Deploy Worker, verify live SVG/JSON, workflow dispatch with cache/token handling. (pending in this round)
7. Present designs and sponsor report to owner; update profile and sponsors page only after approval. (pending)

## open items

- Owner selects one design before the profile README and sponsors page change.
- Sponsors page content is separate from the profile README.
- Set `SPONSORS_GITHUB_TOKEN` repository secret for CI sponsor refresh with private sponsorships.
- Automated deploy needs a Cloudflare API token secret; local deploy uses Wrangler OAuth.
- Recheck GitHub `lifetimeReceivedSponsorshipValues` on future syncs.
