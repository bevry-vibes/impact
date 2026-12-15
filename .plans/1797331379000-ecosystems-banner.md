* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>
* Companion: [1797331379000-ecosystems-banner.companion.md](1797331379000-ecosystems-banner.companion.md)

# ecosystems-banner

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) show static npm-stat screenshots from earlier years. Those images do not show current monthly downloads, all-time downloads, package counts over time, or repository impact.

Goals:

- Generate SVG and JSON banners for the npm maintainers `bevryme` (own packages) and `balupton` (associated packages).
- Generate two GitHub banners: `bevry-creations` for all Bevry GitHub organisations and `balupton-contributions` for all repositories where balupton has commits.
- Show three metrics per banner with a graph over the years.
- Add year, 5-year, and 10-year timeline markers to every chart.
- Return JSON at matching URLs, and a complete snapshot at `/v1/snapshot.json`.
- Adapt to light and dark mode with one automatic SVG URL, and with explicit `?theme=light` and `?theme=dark` variants for GitHub `<picture>` embeds.
- Serve from `https://ecosystems-banner.bevry.me` on a Cloudflare Worker.
- Present three visual designs to the owner before changing the profile and sponsors content.

Non-goals:

- Editing the profile README or the sponsors page before the owner selects a design.
- Estimating all-time downloads. Every total must be a recorded value.
- Authentication, user accounts, or per-request writes.
- Serving raster images or client-side scripts in the banners.

## decisions

- Owner requirement: use ecosyste.ms services as the only non-npm API source, and query npm directly for official download data.
- Owner requirement: do not estimate all-time totals.
- Owner requirement: add year, 5-year, and 10-year markers to the images. Every chart now shows a yearly tick, a dashed 5-year guide with label, and a solid 10-year guide with a bold label.
- Owner requirement: split the GitHub stories into `bevry-creations` (13 Bevry organisations) and `balupton-contributions` (repositories from the commits.ecosyste.ms committer record for balupton). Keep `owned` as an extra scope.
- ecosyste.ms has no per-package download history or all-time download field. npm downloads API point queries return real totals for historical calendar years.
- ecosyste.ms repo and commit services supply repositories, stars, and contributors. Coverage gaps stay recorded in the snapshot instead of filled from another API.

## data sources

| source | fields | reason |
| --- | --- | --- |
| packages.ecosyste.ms | maintainer package lists, last-month `downloads`, first and latest release dates, versions, dependent counts | package metadata and the monthly downloads data point |
| npm downloads API (`api.npmjs.org/downloads/point`) | per-package totals for calendar years from 2015-01-10 to the latest complete month | yearly series, all-time totals, yearly monthly averages |
| repos.ecosyste.ms | repositories, creation dates, stars, fork flags for owned accounts and contributed repositories | repository count, stars, creation-year series |
| commits.ecosyste.ms | total and bot commits, committer lists per repository, and the balupton committer record with repository commit counts | human commits, unique human contributors, contributed repositories |

Rules:

- `bevry-creations` covers the 13 Bevry organisations from the [bevry .github profile README](https://github.com/bevry/.github/blob/main/profile/README.md), excluding `balupton` personal repositories. Source repositories exclude forks.
- `balupton-contributions` covers unique repositories from the commits.ecosyste.ms committer record for balupton. Duplicate rows collapse by `full_name` with the largest commit count. Metadata comes from repos.ecosyste.ms. Missing metadata entries are recorded in `unavailableRepositories`.
- `owned` covers `balupton` plus the 13 organisations and remains available at `/v1/repos.svg` and `/v1/repos/owned.svg`.
- Contributors are unique human committer accounts. Bots are excluded with the `[bot]` pattern. The series attributes each contributor to the earliest creation year of a repository they contributed to.
- All-time downloads cover 2015-01-10 through the latest complete month. Monthly downloads use the ecosyste.ms last-month sum for the value and the npm yearly monthly average for the graph.

## implementation steps

1. Scaffold the repository per Bevry skills and copy the bevry/base files. (done)
2. Write the sync script and generate the first snapshot. (done)
3. Render all three designs and test SVG and JSON output. (done)
4. Deploy the Worker to `ecosystems-banner.bevry.me`. (done)
5. Verify live SVG and JSON URLs and screenshot each design in light and dark mode. (done)
6. Add the data refresh workflow and documentation. (done)
7. Add `bevry-creations` and `balupton-contributions` GitHub banners, JSON endpoints, landing previews, and tests. (done locally, deploy pending)
8. Add year, 5-year, and 10-year timeline markers to every chart. (done locally, deploy pending)
9. Present the designs to the owner and wait for approval before changing the profile or sponsors content. (pending)

## open items

- Owner selects one design before the profile README and sponsors page change.
- The sponsors page content is separate from the profile README and needs an edit path after approval.
- A CI deploy step depends on a Cloudflare API token secret. The local deploy uses Wrangler OAuth.
- ecosyste.ms coverage gaps: `bevry-actions` and `farenessdev` organisations, 10 `bevry-vibes` repositories, 59 Bevry creations repositories without commit data, 25 balupton-contribution repositories without metadata, and a committer record last updated 2026-08-05.
