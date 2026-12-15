# ecosystems-banner

Generate live SVG and JSON banners for npm package and GitHub repository ecosystem statistics. Embed the banners in a GitHub profile README or a GitHub Sponsors page.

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
| **balupton contributions** | `/v1/repos/balupton-contributions.svg` | `/v1/repos/balupton-contributions.json` | repositories where `@balupton` has commits: repository count, stars, contributors |
| owned repositories (extra) | `/v1/repos.svg`, `/v1/repos/owned.svg` | `/v1/repos.json`, `/v1/repos/owned.json` | combined source repositories across `balupton` and the 13 organisations |
| index | — | `/v1/index.json` | endpoint list, designs, themes, and current headline metrics |
| snapshot | — | `/v1/snapshot.json` | complete data snapshot with series, owners, packages, and gaps |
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

Each chart marks time on the x-axis in three ways:

- **Year marker**: a short tick at every calendar year in the series.
- **5-year marker**: a dashed vertical guide and a year label at each multiple of 5.
- **10-year marker**: a solid vertical guide, a longer tick, and a bold year label at each multiple of 10.
- Edge labels drop when a 5-year or 10-year label sits within one year, or replace a colliding 5-year label.

Open <https://ecosystems-banner.bevry.me/> to compare all designs in light and dark previews.

## embedding

GitHub replaces image URLs with Camo proxy URLs, and Camo serves SVG with the correct type. Use `<picture>` for light and dark mode on GitHub:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://ecosystems-banner.bevry.me/v1/repos/bevry-creations.svg?design=aurora&theme=dark">
  <img alt="Bevry creations statistics" src="https://ecosystems-banner.bevry.me/v1/repos/bevry-creations.svg?design=aurora&theme=light">
</picture>
```

Use one URL where the browser applies the SVG colour scheme:

```html
<img alt="balupton contributions statistics" src="https://ecosystems-banner.bevry.me/v1/repos/balupton-contributions.svg?design=compact&theme=auto">
```

Read the matching JSON with curl:

```sh
curl -sS https://ecosystems-banner.bevry.me/v1/npm/bevryme.json
```

SVG and JSON responses set `Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=86400`, `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, and an `ETag`. Conditional requests with `If-None-Match` return `304 Not Modified`.

## data and methodology

The sync script uses only ecosyste.ms services and the official npm downloads API.

| source | fields | use |
| --- | --- | --- |
| [packages.ecosyste.ms](https://packages.ecosyste.ms) | maintainers `bevryme` and `balupton`, package lists, last-month `downloads`, `first_release_published_at`, `latest_release_published_at`, `versions_count`, dependent counts | package count, release years, last-30-day download total, package list |
| [npm downloads API](https://api.npmjs.org/downloads/point) | official per-package download totals for 2015-01-10 through the latest complete month | yearly download totals, all-time downloads, yearly average monthly downloads |
| [repos.ecosyste.ms](https://repos.ecosyste.ms) | repositories for 14 owned accounts, contributed repositories, `stargazers_count`, `created_at`, fork flag | repository count, stars, creation-year series |
| [commits.ecosyste.ms](https://commits.ecosyste.ms) | commits, total committers, bot committers, committer lists per repository, and the [balupton committer record](https://commits.ecosyste.ms/api/v1/hosts/GitHub/committers/balupton) | human commits, unique human contributors, repositories with balupton commits |

Definitions:

- **Package count**: packages listed for the maintainer on ecosyste.ms. The graph is the cumulative count by first release year.
- **Monthly downloads**: sum of ecosyste.ms `downloads` for all packages of the maintainer. This field is the last 30 days. The graph shows the average monthly downloads per year from npm yearly totals.
- **All-time downloads**: sum of all npm downloads for the maintainer's packages from 2015-01-10 through the latest complete month. npm records begin on 10 January 2015.
- **Owned accounts**: `balupton` and the organisations listed in the [bevry .github profile README](https://github.com/bevry/.github/blob/main/profile/README.md): `bevry`, `bevry-actions`, `bevry-archive`, `bevry-labs`, `bevry-trading`, `bevry-vibes`, `browserstate`, `chainyjs`, `docpad-archive`, `docpad`, `elegant-talk`, `farenessdev`, and `interconnectapp`.
- **Bevry creations**: public source repositories that are not forks across the 13 Bevry organisations. The graph is the cumulative repository count by creation year. `balupton` personal repositories are excluded.
- **balupton contributions**: unique repositories with at least one commit by `@balupton` in the commits.ecosyste.ms committer record. Repository metadata comes from repos.ecosyste.ms. Entries without repository metadata stay in `metrics.contributedRepositories` and `unavailableRepositories`. `metrics.baluptonCommits` sums the commit counts for the deduplicated repository list.
- **Repositories**: for owned and Bevry creations, public repositories that are not forks. For balupton contributions, matched repositories, including forks and archived repositories. The graph is the cumulative count by creation year.
- **Stars**: current `stargazers_count` sum. The graph is cumulative stars grouped by repository creation year.
- **Contributors**: unique human committer accounts. Bot accounts are detected by the `[bot]` login or name pattern. The graph attributes each contributor to the earliest creation year of a repository they contributed to.
- **Commits**: human commits from commits.ecosyste.ms, equal to total commits minus bot commits.

Current snapshot at generation time:

| banner | repositories | stars | contributors | other |
| --- | --- | --- | --- | --- |
| Bevry creations | 360 | 22,928 | 563 | 13 organisations, 7 forks excluded, 21,859 human commits |
| balupton contributions | 944 | 703,354 | 46,181 | 969 committer-linked repos, 25 unavailable, 29,072 balupton commits |

Limitations:

- ecosyste.ms has no data for some accounts and repositories. The snapshot records `unavailableOwners`, `unavailableRepositories`, and `repositoriesMissingCommitData`, and `metrics.repositoriesWithContributorData` reports coverage. `bevry-actions` and `farenessdev` are unavailable on repos.ecosyste.ms, `bevry-vibes` lists 10 of its 20 repositories, and 59 of the 360 Bevry creations repositories lack commit data.
- The committer record for balupton lists 969 unique repositories. repos.ecosyste.ms has metadata for 944 of them. The 25 missing entries are in `repos["balupton-contributions"].unavailableRepositories`.
- The committer record last updated on 2026-08-05. Newer balupton commits outside the owned accounts may not appear until ecosyste.ms refreshes the record.
- ecosyste.ms lists one package, `chainy-bundle-official`, that the npm downloads API does not return. The sync records it in `unavailableNpmPackages` and counts its downloads as zero.
- npm bulk downloads queries support at most 128 unscoped packages and 365 days. Scoped packages need one request each, so the sync script paces requests and reuses completed years from the previous snapshot.

## json shape

`/v1/npm/:maintainer.json`:

```json
{
  "scope": "npm",
  "maintainer": "bevryme",
  "label": "Bevry",
  "title": "Bevry npm ecosystem",
  "generatedAt": "2026-12-15T11:27:20.929Z",
  "sourceUrls": { "npmProfile": "https://www.npmjs.com/~bevryme", "ecosystemsMaintainer": "..." },
  "metrics": {
    "packageCount": 258,
    "monthlyDownloads": 176076596,
    "monthlyDownloadsPeriod": "last-month",
    "monthlyDownloadsSource": "ecosyste.ms packages API (sum of package downloads, downloads_period last-month)",
    "allTimeDownloads": 8070099937,
    "downloadsRecordedSince": "2015-01-10",
    "downloadsThrough": "2026-11-30",
    "ecosystemsTotalDownloads": 176076596
  },
  "series": {
    "packages": [{ "year": "2011", "count": 14 }],
    "monthlyDownloads": [{ "year": "2015", "downloads": 2083156 }],
    "allTimeDownloads": [{ "year": "2015", "downloads": 24997877 }]
  },
  "annualDownloads": [{ "year": "2015", "downloads": 24997877, "months": 12, "monthlyAverage": 2083156 }],
  "packages": [{ "name": "domain-browser", "downloads": 51301635, "firstRelease": "2013-09-18" }]
}
```

`/v1/repos/:scope.json` returns `scope`, `id`, `label`, `title`, `generatedAt`, `metrics`, `series` (`repositories`, `stars`, `contributors`), `owners`, `topRepositories`, `unavailableOwners`, `unavailableRepositories`, and `repositoriesMissingCommitData`. Scope values are `bevry-creations`, `balupton-contributions`, and `owned`.

## development

```sh
npm install
npm test
npm run dev
npm run sync
npm run sync:full
npm run deploy
```

- `npm test` runs the snapshot, renderer, Worker, and API tests with `node --test`.
- `npm run dev` starts the Worker locally with Wrangler. Set `SNAPSHOT_URL=local` in a local `.dev.vars` file to use the bundled snapshot.
- `npm run sync` refreshes `data/snapshot.json`. It reuses complete past download years from the previous snapshot and fetches the current year, repositories, commits, and contribution data.
- `npm run sync:full` refetches every download year.
- `npm run deploy` deploys to `ecosystems-banner.bevry.me` with Wrangler OAuth. No API keys are needed.

The Worker imports `data/snapshot.json` as a bundled fallback. At runtime it refreshes the snapshot from the raw GitHub URL in the `SNAPSHOT_URL` variable every 10 minutes.

The scheduled workflow at `.github/workflows/sync.yml` runs the sync daily, runs the tests, and commits a changed snapshot. The live Worker picks up the committed snapshot without a new deploy.

## license

<!-- LICENSE/ -->

## License

Unless stated otherwise all works are:

- Copyright &copy; [Benjamin Lupton](https://balupton.com)

and licensed under:

- [Reciprocal Public License 1.5](http://spdx.org/licenses/RPL-1.5.html)

<!-- /LICENSE -->
