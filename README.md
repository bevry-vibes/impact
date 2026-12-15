# impact

Generate live SVG and JSON banners for the measurable impact of Bevry and Benjamin Lupton: npm packages, GitHub repositories, sponsor revenue, and the Bevry Discourse community. Embed the banners in a GitHub profile README or a GitHub Sponsors page, or open the live gallery to preview interactive hover graphs.

Live site and design gallery: <https://impact.bevry.me/>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://impact.bevry.me/v1/npm/bevryme.svg?design=aurora&theme=dark">
    <img alt="Bevry npm ecosystem statistics" src="https://impact.bevry.me/v1/npm/bevryme.svg?design=aurora&theme=light">
  </picture>
</p>

## banners

| banner | SVG | JSON | contents |
| --- | --- | --- | --- |
| Bevry npm | `/v1/npm/bevryme.svg` | `/v1/npm/bevryme.json` | own packages under the Bevry moniker: package count, monthly downloads, all-time downloads |
| Benjamin Lupton npm | `/v1/npm/balupton.svg` | `/v1/npm/balupton.json` | associated packages around Benjamin Lupton: package count, monthly downloads, all-time downloads |
| **Bevry creations** | `/v1/repos/bevry-creations.svg` | `/v1/repos/bevry-creations.json` | public source repositories across the 13 Bevry GitHub organisations: repository count, stars, contributors |
| **balupton contributions** | `/v1/repos/balupton-contributions.svg` | `/v1/repos/balupton-contributions.json` | repositories with balupton commits: repository count, commits by balupton, issues by balupton in those repositories |
| **GitHub Sponsors revenue** | `/v1/sponsors.svg`, `/v1/sponsors/github.svg` | `/v1/sponsors.json`, `/v1/sponsors/github.json` | active sponsors, monthly sponsorship, total sponsorship |
| **Open Collective revenue** | `/v1/sponsors/opencollective.svg` | `/v1/sponsors/opencollective.json` | active sponsors, monthly sponsorship, total sponsorship for the Bevry collective |
| **Discourse community** | `/v1/discourse.svg` | `/v1/discourse.json` | public topics, posts in public topics, and topic views from discourse.bevry.me |
| owned repositories (extra) | `/v1/repos.svg`, `/v1/repos/owned.svg` | `/v1/repos.json`, `/v1/repos/owned.json` | combined source repositories across `balupton` and the 13 organisations |
| index | — | `/v1/index.json` | endpoint list, designs, themes, and current headline metrics |
| snapshot | — | `/v1/snapshot.json` | complete data snapshot with series, owners, packages, sponsors, and gaps |
| health | — | `/healthz` | worker health and snapshot timestamp |

All banners carry three metrics, and each metric has a graph over the years. JSON endpoints return the same metrics with the yearly series and source details. The static SVG and JSON contracts are unchanged by gallery interactivity: the landing page injects the same SVG inline to update a metric total and replace the time legend with the hovered year.

### query parameters

| parameter | values | default | meaning |
| --- | --- | --- | --- |
| `design` | `aurora`, `ledger`, `compact` | `aurora` | visual design |
| `theme` | `auto`, `light`, `dark` | `auto` | colour theme |

The `auto` theme returns one SVG that contains a `prefers-color-scheme` media query. Use explicit `light` and `dark` URLs with the HTML `<picture>` element for GitHub Markdown.

## designs

| design | size | style |
| --- | --- | --- |
| `aurora` | 1200 × 320 | Gradient glass cards with one accent colour, a left 100%/50% legend, and an area chart per metric. |
| `ledger` | 1200 × 320 | Editorial annual-report layout with serif figures, hairline rules, and three ledger columns. |
| `compact` | 1200 × 188 | One short strip of three metrics with compact charts for tighter embeds. |

Every chart has a left legend marking `100%` at the top and `50%` at mid-height; the chart maximum maps to 100% with no headroom.

### timeline markers

All designs use the same marker rules:

- **Start and end year**: always stated, with bold text, larger size, strongest tick, and each label centred on the corresponding graph edge (the left edge runs through the middle of the start year, and the right edge through the middle of the end year).
- **Every year**: a short tick along the axis.
- **5-year and 10-year markers**: a dashed vertical guide every 5 years and a solid vertical guide every 10 years.
- **Intermediate labels**: stated only when the chart has adequate room and spacing from the start label, end label, and other intermediate labels. The 10-year label takes priority over the 5-year label when space is tight.
- With the standard 1200 px width, charts show centred edge labels plus 2015 and 2020 style intermediate labels where they fit; narrow charts fall back to the centred start and end labels alone.

Open <https://impact.bevry.me/> to compare all designs and scopes in light and dark previews. Hover a graph (or focus it and use ← →) to update that panel's headline total and replace the bottom year legend with only the hovered year.

## embedding

GitHub replaces image URLs with Camo proxy URLs, and Camo serves SVG with the correct type. Use `<picture>` for light and dark mode on GitHub:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://impact.bevry.me/v1/sponsors.svg?design=aurora&theme=dark">
  <img alt="GitHub Sponsors revenue statistics" src="https://impact.bevry.me/v1/sponsors.svg?design=aurora&theme=light">
</picture>
```

Use one URL where the browser applies the SVG colour scheme:

```html
<img alt="balupton contributions statistics" src="https://impact.bevry.me/v1/repos/balupton-contributions.svg?design=compact&theme=auto">
```

Read the matching JSON with curl:

```sh
curl -sS https://impact.bevry.me/v1/sponsors.json
```

SVG and JSON responses set `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=86400`, `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, and an `ETag`. Conditional requests with `If-None-Match` return `304 Not Modified`.

## data and methodology

The sync uses ecosyste.ms services, the official npm downloads API, the GitHub API as a fallback for ecosyste.ms gaps and for GitHub Sponsors data, Open Collective GraphQL, and the Discourse public JSON API. API responses are cached on disk under `.cache/sync` with TTLs and shared across CI runs through `actions/cache`.

| source | fields | use |
| --- | --- | --- |
| [packages.ecosyste.ms](https://packages.ecosyste.ms) | maintainers `bevryme` and `balupton`, package lists, last-month `downloads`, release dates, versions, dependent counts | package count, release years, last-30-day download total, package list |
| [npm downloads API](https://api.npmjs.org/downloads/point) | official per-package download totals for 2015-01-10 through the latest complete month | yearly download totals, all-time downloads, yearly average monthly downloads |
| [repos.ecosyste.ms](https://repos.ecosyste.ms) | repositories, creation dates, stars, fork flags | repository count, stars, creation-year series |
| [commits.ecosyste.ms](https://commits.ecosyste.ms) | per-repository commits and committer lists, plus the paginated balupton committer record | human commits, contributors, repositories with balupton commits |
| [issues.ecosyste.ms](https://issues.ecosyste.ms) | issue author record for balupton | repositories with balupton-authored issues |
| [sponsors.ecosyste.ms](https://sponsors.ecosyste.ms) | incoming sponsorship records with status and timestamps | fallback end dates for cancelled sponsorships |
| [GitHub API](https://api.github.com) | REST fallback for owner lists, repository metadata, contributors, search commits, authored issues; GraphQL for sponsorships, activities, goal, monthly income | fill ecosyste.ms gaps and supply sponsor revenue |
| GitHub Sponsors GraphQL | `sponsorshipsAsMaintainer`, `sponsorsActivities`, `monthlyEstimatedSponsorsIncomeInCents`, `sponsorsListing.activeGoal` | active sponsors, monthly sponsorship, historical sponsorship timeline |
| [Open Collective GraphQL](https://api.opencollective.com/graphql/v2) | `collective(slug: "bevry")` orders, contribution transactions, and members | active sponsors, monthly recurring sponsorship, one-time and total sponsorship, public sponsor history |
| [ThanksDev API](https://api.thanks.dev/v1/vip/dependee/gh/bevry) | public dependee donors for platform `gh` and username `bevry` (from the `@bevry/github-api` default), last 30 days (`age=30`) and last 365 days (`age=365`) | current donor counts and donation totals in `sponsorSources.thanksdev`; no per-year history |
| [Liberapay public JSON](https://liberapay.com/bevry/public.json) | `npatrons`, `receiving` | recorded current totals only (0 patrons, 0.00 USD); no historical ledger |
| [Discourse JSON API](https://discourse.bevry.me/about.json) | `about.json`, paginated `latest.json` topics | public topic, post, and view counts with yearly series |

### current snapshot

| banner | metric 1 | metric 2 | metric 3 |
| --- | --- | --- | --- |
| Bevry npm | 258 packages | 176,076,596 last 30 days | 8,070,099,937 all-time |
| Benjamin Lupton npm | 64 packages | 449,360,165 last 30 days | 33,269,088,530 all-time |
| Bevry creations | 364 repositories | 22,931 stars | 649 contributors |
| balupton contributions | 940 repositories | 43,903 commits by balupton | 969 issues by balupton |
| GitHub Sponsors | 3 active sponsors | $9 per month | $12,114 total |
| Open Collective | 0 active sponsors | $0 per month | $160 total |
| Discourse community | 648 public topics | 1,392 posts in public topics | 1,133,159 topic views |

Definitions:

- **Package count**: packages listed for the maintainer on ecosyste.ms. The graph is the cumulative count by first release year.
- **Monthly downloads**: sum of ecosyste.ms `downloads` for all packages of the maintainer. This field is the last 30 days. The graph shows average monthly downloads per year from npm yearly totals.
- **All-time downloads**: sum of all npm downloads for the maintainer's packages from 2015-01-10 through the latest complete month. npm records begin on 10 January 2015.
- **Owned accounts**: `balupton` and the organisations in the [bevry .github profile README](https://github.com/bevry/.github/blob/main/profile/README.md): `bevry`, `bevry-actions`, `bevry-archive`, `bevry-labs`, `bevry-trading`, `bevry-vibes`, `browserstate`, `chainyjs`, `docpad-archive`, `docpad`, `elegant-talk`, `farenessdev`, and `interconnectapp`.
- **Bevry creations**: public source repositories that are not forks across the 13 Bevry organisations. The graph is the cumulative repository count by creation year. `balupton` personal repositories are excluded.
- **balupton contributions repositories**: unique repositories in the commits.ecosyste.ms committer record for balupton. Repository metadata comes from repos.ecosyste.ms, with GitHub API fallback. Renamed aliases collapse to one canonical repository. The graph is cumulative repositories by creation year.
- **balupton commits**: commits authored by balupton from GitHub commit search `author:balupton author-date:YYYY-01-01..YYYY-12-31` for each year since 2008. The graph is cumulative commits by year. The committer record total (28,015) stays in JSON as `committerRecordCommits`.
- **balupton issues**: issues authored by balupton in repositories where he has commits. Candidate repositories come from the issues.ecosyste.ms author record intersected with the contributed repository set. Counts and dates come from GitHub REST `issues?creator=balupton&state=all`, excluding pull requests. The graph is cumulative issues by creation year.
- **GitHub Sponsors active sponsors**: active monthly sponsorships, including private sponsorships in the aggregate.
- **GitHub Sponsors monthly sponsorship**: sum of active monthly tier amounts. The GitHub value `monthlyEstimatedSponsorsIncomeInCents` is 900 cents ($9) and agrees with the computed sum.
- **GitHub Sponsors total sponsorship**: one-time sponsorship amounts plus monthly tier amounts for every elapsed billing month in the GitHub sponsorship activity history. GitHub's `lifetimeReceivedSponsorshipValues` GraphQL field returned null nodes for this account during implementation, so the total comes from replaying the 88 GitHub sponsorship activities with cancelled end dates filled from sponsors.ecosyste.ms when the activity log lacks a cancellation. The current total is $12,114 ($1,583 one-time and $10,531 monthly recurring). It is gross sponsorship value, not net payout after fees.
- **Open Collective**: public GraphQL data for the `bevry` collective. The banner sums CREDIT CONTRIBUTION transactions for total sponsorship ($160 from 3 public contributors across 2016–2023). Open monthly orders are active; all 5 historical orders are cancelled or errored, so active sponsors and monthly sponsorship are both 0. Cancelled monthly orders stop at the month after their last contribution. The public `sponsors` array contains only public Open Collective contributors.
- **Discourse community**: public data from `discourse.bevry.me`. Topics, posts, and views use the 648 public topics in the paginated `latest.json` topic stream, attributed to the topic creation year; `about.json` totals (674 topics, 2,331 posts) and user count (163) stay in JSON metrics for honesty. 26 topics and 939 posts are absent from the public latest stream.
- **ThanksDev**: public dependee API for `gh/bevry` using the `gh` platform code and `bevry` default from `@bevry/github-api`. ThanksDev uses the platform code `gh` (not `github`); the sync fetches the last 30 days (`?age=30`) and last 365 days (`?age=365`), which matches `github-backers`' monthly/yearly lookup. Current values: $10.07 from 1 donor in the last 30 days, and $219.74 from 11 donors in the last 365 days. The API exposes rolling windows only, so ThanksDev stays in `sponsorSources` and has no fabricated yearly banner series.
- **Sponsor privacy**: the public GitHub `sponsors` array includes PUBLIC sponsorship records only (22 entries). Private sponsors (5) and activity-only sponsors with unknown privacy (3) count toward aggregate metrics without disclosure. No private sponsor identity appears in SVG, public JSON, or the snapshot.

Limitations:

- 11 repositories in the balupton committer record are unavailable on both repos.ecosyste.ms and GitHub. They stay in `repos["balupton-contributions"].unavailableRepositories`.
- Sponsor source defaults mirror `github-backers` from `@bevry/github-api`: GitHub Sponsors `balupton`, Open Collective `bevry`, ThanksDev `bevry` (platform `gh`), Patreon `bevry`, Liberapay `bevry`, Buy Me A Coffee `balupton`, Flattr `balupton`, crypto `https://bevry.me/crypto`, and PayPal `https://bevry.me/paypal`. `github-backers` fetches only GitHub Sponsors, ThanksDev, and Open Collective; its Patreon fetcher is a TODO. The snapshot's `sponsorSources` registry records each source status, account, note, and available current figures; sources without a public historical ledger are marked unavailable or not-supported rather than estimated.
- ThanksDev exposes only rolling windows (no per-year history), recorded in `sponsorSources.thanksdev.windows`. Patreon, Buy Me A Coffee, Flattr, PayPal, and crypto have no public historical revenue API; Liberapay `public.json` reports 0 patrons and 0.00 USD current receiving with no history. Only GitHub Sponsors and Open Collective expose enough history to produce sponsor banners.
- Discourse `about.json` counts include non-public or deleted content, so banner values use the public topic stream and keep raw `about` totals in `metrics.about*`.
- GitHub REST fallback fills the previous ecosyste.ms gaps: `bevry-actions` owner list, 14 contributed repository metadata records, 65 commit-detail records, and 112 authored-issue repositories. `farenessdev` returned 0 public repositories.
- The sync reuses the previous sponsor section when the GitHub token cannot read balupton's sponsorships. Locally set `GITHUB_TOKEN` to a token with `read:user` (for example `export GITHUB_TOKEN=$(gh auth token)`). In GitHub Actions, set the optional repository secret `SPONSORS_GITHUB_TOKEN`; otherwise the workflow uses the default token and keeps the previous sponsor data.
- ecosyste.ms lists one package, `chainy-bundle-official`, that the npm downloads API does not return. The sync records it in `unavailableNpmPackages` and counts its downloads as zero.
- npm bulk downloads queries support at most 128 unscoped packages and 365 days. Scoped packages need one request each, so the sync script paces requests and reuses completed years from the previous snapshot.

## json shape

`/v1/npm/:maintainer.json` returns `scope`, `maintainer`, `label`, `title`, `generatedAt`, `sourceUrls`, `metrics`, `series` (`packages`, `monthlyDownloads`, `allTimeDownloads`), `annualDownloads`, and `packages`.

`/v1/repos/:scope.json` returns `scope`, `id`, `label`, `title`, `generatedAt`, `metrics`, `series`, `owners`, `topRepositories`, `unavailableOwners`, `unavailableRepositories`, `issuesUnavailableRepositories`, and `repositoriesMissingCommitData`. Scope values are `bevry-creations`, `balupton-contributions`, and `owned`. The contributions scope adds `series.commitsByBalupton`, `series.issuesByBalupton`, and `annualBaluptonCommits`.

`/v1/sponsors.json` returns GitHub Sponsor data with `scope: "sponsors"`, `id: "github"`, `generatedAt`, `sourceUrls`, `metrics` (`activeSponsors`, `monthlySponsorshipCents`, `totalSponsorshipCents`, `oneTimeSponsorshipCents`, `monthlyRecurringSponsorshipCents`, `goal`, sponsor counts), `series` (`activeSponsors`, `monthlySponsorship`, `totalSponsorship`), `sponsors` (PUBLIC sponsors only), and `methodology`. `/v1/sponsors/opencollective.json` uses the same shape with `id: "opencollective"` and Open Collective methodology.

`/v1/discourse.json` returns `scope: "discourse"`, `id: "community"`, `generatedAt`, source metadata, `metrics` (public topics, posts, views, plus about totals, users, likes, and 30-day activity), `series` (`topics`, `posts`, `views`, `likes`), and `methodology`. `/v1/index.json` also exposes the `sponsorSources` registry, including `sponsorSources.thanksdev.windows.last30Days` and `last365Days` donor lists, totals, and the 100-cent `github-backers` threshold fields.

```json
{
  "scope": "sponsors",
  "id": "github",
  "metrics": {
    "activeSponsors": 3,
    "monthlySponsorshipCents": 900,
    "totalSponsorshipCents": 1211400,
    "oneTimeSponsorshipCents": 158300,
    "monthlyRecurringSponsorshipCents": 1053100,
    "totalSponsors": 30,
    "publicSponsors": 22,
    "privateSponsorsCount": 5,
    "goal": { "targetValue": 500, "kind": "MONTHLY_SPONSORSHIP_AMOUNT", "percentComplete": 1, "title": "$500 per month" }
  },
  "series": {
    "activeSponsors": [{ "year": "2019", "count": 2 }, { "year": "2026", "count": 3 }],
    "monthlySponsorship": [{ "year": "2019", "cents": 600 }, { "year": "2026", "cents": 900 }],
    "totalSponsorship": [{ "year": "2019", "cents": 1200 }, { "year": "2026", "cents": 1211400 }]
  },
  "sponsors": [{ "login": "roboflow", "active": true, "monthlyCents": 500, "oneTimeCents": 0, "totalCents": 14000, "startedAt": "2024-08-19", "endedAt": null, "privacy": "PUBLIC" }]
}
```

## development

```sh
npm install
npm test
export GITHUB_TOKEN="$(gh auth token)"
npm run dev
npm run sync
npm run sync:full
npm run deploy
```

- `npm test` runs the snapshot, renderer, Worker, and API tests with `node --test`.
- `npm run dev` starts the Worker locally with Wrangler. Set `SNAPSHOT_URL=local` in a local `.dev.vars` file to use the bundled snapshot.
- `npm run sync` refreshes `data/snapshot.json`. It reuses complete past download years from the previous snapshot, refreshes repositories, commits, issues, and sponsors, and caches API responses under `.cache/sync`. Add `--refresh` to bypass cache reads; add `--full` to refetch every download year.
- `npm run deploy` deploys to `impact.bevry.me` with Wrangler OAuth.

The Worker imports `data/snapshot.json` as a bundled fallback. At runtime it refreshes the snapshot from the raw GitHub URL in the `SNAPSHOT_URL` variable every 5 minutes, and always keeps the snapshot with the newer `generatedAt` value.

The scheduled workflow at `.github/workflows/sync.yml` runs the sync daily with a persistent actions cache, runs the tests, and commits a changed snapshot. The live Worker picks up the committed snapshot without a new deploy. Set the repository secret `SPONSORS_GITHUB_TOKEN` to a balupton token with `read:user` to refresh private sponsor revenue in CI.

## license

<!-- LICENSE/ -->

## License

Unless stated otherwise all works are:

- Copyright &copy; [Benjamin Lupton](https://balupton.com)

and licensed under:

- [Reciprocal Public License 1.5](http://spdx.org/licenses/RPL-1.5.html)

<!-- /LICENSE -->
