* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>
* Companion: [1797331379000-ecosystems-banner.companion.md](1797331379000-ecosystems-banner.companion.md)

# ecosystems-banner

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) show static npm-stat screenshots from earlier years. Those images do not show current monthly downloads, all-time downloads, package counts over time, or repository impact.

Goals:

- Generate SVG banners from live ecosystem data for the npm maintainers `bevryme` (own packages) and `balupton` (associated packages), and for owned GitHub repositories.
- Show package count, monthly downloads, and all-time downloads, each with a graph over the years, on the npm banners.
- Show repository count, stars, and contributors, each with a graph over the years, on the repository banner.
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

- Owner requirement: use ecosyste.ms services as the only non-npm API source, and query npm directly for official download data. Do not use npm-stat.com or the GitHub REST API.
- Owner requirement: do not estimate all-time totals.
- ecosyste.ms has no per-package download history or all-time download field. npm downloads API point queries return real totals for historical calendar years. The sync combines ecosyste.ms package metadata with npm yearly download totals.
- ecosyste.ms repo and commit services supply repository, star, and contributor data. Coverage gaps stay recorded in the snapshot instead of filled from another API.
- One Cloudflare Worker bundles the snapshot as a fallback and refreshes it from raw GitHub every 10 minutes. The landing page is static in `public/`.

## data sources

| source | fields | reason |
| --- | --- | --- |
| packages.ecosyste.ms | maintainer package lists, last-month `downloads`, first and latest release dates, versions, dependent counts | package metadata and the monthly downloads data point |
| npm downloads API (`api.npmjs.org/downloads/point`) | per-package totals for calendar years from 2015-01-10 to the latest complete month | yearly series, all-time totals, yearly monthly averages |
| repos.ecosyste.ms | repositories, creation dates, stars, fork flags for 14 owned accounts | repository count, stars, creation-year series |
| commits.ecosyste.ms | total and bot commits, committer lists per repository | human commits, unique human contributors |

Rules:

- Owned accounts are `balupton` and the organisations listed in the [bevry .github profile README](https://github.com/bevry/.github/blob/main/profile/README.md): `bevry`, `bevry-actions`, `bevry-archive`, `bevry-labs`, `bevry-trading`, `bevry-vibes`, `browserstate`, `chainyjs`, `docpad-archive`, `docpad`, `elegant-talk`, `farenessdev`, and `interconnectapp`.
- Repository statistics count public source repositories that are not forks.
- Contributors are unique human GitHub accounts from commits.ecosyste.ms committer lists. Bots are excluded with the `[bot]` pattern.
- All-time downloads cover 2015-01-10 through the latest complete month. npm records start on 2015-01-10.
- Monthly downloads use the ecosyste.ms last-month sum for the value. The graph uses the yearly average monthly downloads from npm yearly totals.

## implementation steps

1. Scaffold the repository per Bevry skills and copy the bevry/base files. (done)
2. Write the sync script and generate the first snapshot. (done)
3. Render all three designs and test SVG and JSON output. (done)
4. Deploy the Worker to `ecosystems-banner.bevry.me`. (done)
5. Verify live SVG and JSON URLs and screenshot each design in light and dark mode. (done)
6. Add the data refresh workflow and documentation. (in progress)
7. Present the designs to the owner and wait for approval before changing the profile or sponsors content. (pending)

## open items

- Owner selects one design before the profile README and sponsors page change.
- The sponsors page content is separate from the profile README and needs an edit path after approval.
- A CI deploy step depends on a Cloudflare API token secret. The local deploy uses Wrangler OAuth.
- ecosyste.ms has no data for `bevry-actions`, `farenessdev`, and 62 source repositories without commit data. `bevry-vibes` lists 10 repositories on ecosyste.ms.
