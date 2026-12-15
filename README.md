# ecosystems-banner

Generate live SVG and JSON banners for npm package, GitHub repository, and GitHub Sponsors ecosystem statistics. Embed the banners in a GitHub profile README or a GitHub Sponsors page.

Live site and design gallery: <https://ecosystems-banner.bevry.me/>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://ecosystems-banner.bevry.me/v1/npm/bevryme.svg?design=aurora&theme=dark">
    <img alt="Bevry npm ecosystem statistics" src="https://ecosystems-banner.bevry.me/v1/npm/bevryme.svg?design=aurora&theme=light">
  </picture>
</p>

## banners

| banner | SVG | JSON | contents |
| --- | --- | --- | --- |
| Bevry npm | `/v1/npm/bevryme.svg` | `/v1/npm/bevryme.json` | own packages under the Bevry moniker: package count, monthly downloads, all-time downloads |
| Benjamin Lupton npm | `/v1/npm/balupton.svg` | `/v1/npm/balupton.json` | associated packages around Benjamin Lupton: package count, monthly downloads, all-time downloads |
| **Bevry creations** | `/v1/repos/bevry-creations.svg` | `/v1/repos/bevry-creations.json` | public source repositories across the 13 Bevry GitHub organisations: repository count, stars, contributors |
| **balupton contributions** | `/v1/repos/balupton-contributions.svg` | `/v1/repos/balupton-contributions.json` | repositories with balupton commits: repository count, commits by balupton, issues by balupton in those repositories |
| **GitHub Sponsors revenue** | `/v1/sponsors.svg` | `/v1/sponsors.json` | active sponsors, monthly sponsorship, total sponsorship |
| owned repositories (extra) | `/v1/repos.svg`, `/v1/repos/owned.svg` | `/v1/repos.json`, `/v1/repos/owned.json` | combined source repositories across `balupton` and the 13 organisations |
| index | — | `/v1/index.json` | endpoint list, designs, themes, and current headline metrics |
| snapshot | — | `/v1/snapshot.json` | complete data snapshot with series, owners, packages, sponsors, and gaps |
| health | — | `/healthz` | worker health and snapshot timestamp |

All banners carry three metrics, and each metric has a graph over the years. JSON endpoints return the same metrics with the yearly series and source details.

### query parameters

| parameter | values | default | meaning |
| --- | --- | --- | --- |
| `design` | `aurora`, `ledger`, `compact` | `aurora` | visual design |
| `theme` | `auto`, `light`, `dark` | `auto` | colour theme |

The `auto` theme returns one SVG that contains a `prefers-color-scheme` media query. Use explicit `light` and `dark` URLs with the HTML `<picture>` element for GitHub Markdown.

## designs

| design | size | style |
| --- | --- | --- |
| `aurora` | 1200 × 320 | Gradient glass cards with one accent colour and an area chart per metric. |
| `ledger` | 1200 × 320 | Editorial annual-report layout with serif figures, hairline rules, and three ledger columns. |
| `compact` | 1200 × 188 | One short strip of three metrics with compact charts for tighter embeds. |

### timeline markers

All designs use the same marker rules:

- **Start and end year**: always stated, with bold text, larger size, and the strongest tick on the axis.
- **Every year**: a short tick along the axis.
- **5-year and 10-year markers**: a dashed vertical guide every 5 years and a solid vertical guide every 10 years.
- **Intermediate labels**: stated only when the chart has adequate room and spacing from the start label, end label, and other intermediate labels. The 10-year label takes priority over the 5-year label when space is tight.
- With the standard 1200 px width, charts show 2019, 2026 style edge labels plus 2015 and 2020 style intermediate labels where they fit; narrow charts fall back to start and end labels alone.

Open <https://ecosystems-banner.bevry.me/> to compare all designs in light and dark previews.

## embedding

GitHub replaces image URLs with Camo proxy URLs, and Camo serves SVG with the correct type. Use `<picture>` for light and dark mode on GitHub:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://ecosystems-banner.bevry.me/v1/sponsors.svg?design=aurora&theme=dark">
  <img alt="GitHub Sponsors revenue statistics" src="https://ecosystems-banner.bevry.me/v1/sponsors.svg?design=aurora&theme=light">
</picture>
```

Use one URL where the browser applies the SVG colour scheme:

```html
<img alt="balupton contributions statistics" src="https://ecosystems-banner.bevry.me/v1/repos/balupton-contributions.svg?design=compact&theme=auto">
```

Read the matching JSON with curl:

```sh
curl -sS https://ecosystems-banner.bevry.me/v1/sponsors.json
```

SVG and JSON responses set `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=86400`, `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, and an `ETag`. Conditional requests with `If-None-Match` return `304 Not Modified`.

## data and methodology

The sync uses ecosyste.ms services, the official npm downloads API, and the GitHub API as a fallback for ecosyste.ms gaps and for GitHub Sponsors data. API responses are cached on disk under `.cache/sync` with TTLs and shared across CI runs through `actions/cache`.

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

### current snapshot

| banner | metric 1 | metric 2 | metric 3 |
| --- | --- | --- | --- |
| Bevry npm | 258 packages | 176,076,596 last 30 days | 8,070,099,937 all-time |
| Benjamin Lupton npm | 64 packages | 449,360,165 last 30 days | 33,269,088,530 all-time |
| Bevry creations | 364 repositories | 22,931 stars | 649 contributors |
| balupton contributions | 940 repositories | 43,903 commits by balupton | 969 issues by balupton |
| GitHub Sponsors | 3 active sponsors | $9 per month | $12,114 total |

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
- **Sponsor privacy**: the public `sponsors` array includes PUBLIC sponsorship records only (22 entries). Private sponsors (5) and activity-only sponsors with unknown privacy (3) count toward aggregate metrics without disclosure.

Limitations:

- 11 repositories in the balupton committer record are unavailable on both repos.ecosyste.ms and GitHub. They stay in `repos["balupton-contributions"].unavailableRepositories`.
- GitHub REST fallback fills the previous ecosyste.ms gaps: `bevry-actions` owner list, 14 contributed repository metadata records, 65 commit-detail records, and 112 authored-issue repositories. `farenessdev` returned 0 public repositories.
- The sync reuses the previous sponsor section when the GitHub token cannot read balupton's sponsorships. Locally set `GITHUB_TOKEN` to a token with `read:user` (for example `export GITHUB_TOKEN=$(gh auth token)`). In GitHub Actions, set the optional repository secret `SPONSORS_GITHUB_TOKEN`; otherwise the workflow uses the default token and keeps the previous sponsor data.
- ecosyste.ms lists one package, `chainy-bundle-official`, that the npm downloads API does not return. The sync records it in `unavailableNpmPackages` and counts its downloads as zero.
- npm bulk downloads queries support at most 128 unscoped packages and 365 days. Scoped packages need one request each, so the sync script paces requests and reuses completed years from the previous snapshot.

## json shape

`/v1/npm/:maintainer.json` returns `scope`, `maintainer`, `label`, `title`, `generatedAt`, `sourceUrls`, `metrics`, `series` (`packages`, `monthlyDownloads`, `allTimeDownloads`), `annualDownloads`, and `packages`.

`/v1/repos/:scope.json` returns `scope`, `id`, `label`, `title`, `generatedAt`, `metrics`, `series`, `owners`, `topRepositories`, `unavailableOwners`, `unavailableRepositories`, `issuesUnavailableRepositories`, and `repositoriesMissingCommitData`. Scope values are `bevry-creations`, `balupton-contributions`, and `owned`. The contributions scope adds `series.commitsByBalupton`, `series.issuesByBalupton`, and `annualBaluptonCommits`.

`/v1/sponsors.json` returns `scope: "sponsors"`, `id: "github"`, `generatedAt`, `sourceUrls`, `metrics` (`activeSponsors`, `monthlySponsorshipCents`, `totalSponsorshipCents`, `oneTimeSponsorshipCents`, `monthlyRecurringSponsorshipCents`, `goal`, sponsor counts), `series` (`activeSponsors`, `monthlySponsorship`, `totalSponsorship`), `sponsors` (PUBLIC sponsors only), and `methodology`.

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
- `npm run deploy` deploys to `ecosystems-banner.bevry.me` with Wrangler OAuth.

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
