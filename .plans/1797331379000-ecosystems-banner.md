* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>
* Companion: [1797331379000-ecosystems-banner.companion.md](1797331379000-ecosystems-banner.companion.md)

# ecosystems-banner

## problem and goals

The [balupton profile README](https://github.com/balupton/balupton/blob/master/README.md) and the [GitHub Sponsors page](https://github.com/sponsors/balupton/) show static npm-stat screenshots from earlier years. Those images do not show current monthly downloads, all-time downloads, package counts over time, or repository impact.

Goals:

- Generate SVG banners from live ecosystem data for the npm maintainers `bevryme` (own packages) and `balupton` (associated packages), and for owned GitHub repositories.
- Show package count, monthly downloads, and all-time downloads, each with a graph over the years, on the npm banners.
- Show repository count, stars, and contributors on the repository banner.
- Return JSON at matching URLs, and a complete snapshot at `/v1/snapshot.json`.
- Adapt to light and dark mode with one automatic SVG URL, and with explicit `?theme=light` and `?theme=dark` variants for GitHub `<picture>` embeds.
- Serve from `https://ecosystems-banner.bevry.me` on a Cloudflare Worker.
- Present three visual designs to the owner before changing the profile and sponsors content.

Non-goals:

- Editing the profile README or the sponsors page before the owner selects a design.
- Authentication, user accounts, or per-request writes.
- Serving raster images or client-side scripts in the banners.

## architecture

- `scripts/sync.mjs` collects the data and writes `data/snapshot.json`.
- The Worker imports `data/snapshot.json` as a fallback and refreshes it from the raw GitHub URL with the Workers Cache API.
- `src/render.js` renders SVG banners from the snapshot for each design, theme, and scope.
- `src/api.js` builds JSON payloads from the snapshot.
- `worker/index.js` routes requests, sets cache headers, and falls back to static assets.
- `public/` holds the static landing page and design gallery.
- `.github/workflows/sync.yml` refreshes the snapshot on a schedule and pushes the change.

## data sources

| source | fields | reason |
| --- | --- | --- |
| ecosyste.ms packages API | maintainer package lists, last-month downloads, first and latest release dates | authoritative package metadata for both npm monikers |
| npm-stat API | daily downloads per author from 2015-01-01 to today | historical monthly download series; npm only records downloads from 2015 |
| GitHub REST API | public repositories, stargazers with timestamps, contributors | current repository, star, and contributor statistics across owned accounts |

Rules:

- Owned accounts are `balupton` and the organisations listed in the [bevry .github profile README](https://github.com/bevry/.github/blob/main/profile/README.md): `bevry`, `bevry-actions`, `bevry-archive`, `bevry-labs`, `bevry-trading`, `bevry-vibes`, `browserstate`, `chainyjs`, `docpad-archive`, `docpad`, `elegant-talk`, `farenessdev`, and `interconnectapp`.
- Repository statistics count public source repositories that are not forks. Forks stay in the metadata count.
- Contributors are unique non-bot GitHub accounts across those source repositories.
- Stars over time use the real star timestamp from the GitHub stargazers API.
- All-time downloads are the cumulative sum of recorded npm downloads from 2015-01-01. The banner labels this start date.
- Monthly downloads use the latest complete month from the npm-stat series for the value and the graph, and ecosyste.ms last-month totals stay in the JSON metadata.

## visual designs

Three options will be deployed for review:

1. `aurora` — gradient glass cards with an accent colour and area chart per metric.
2. `ledger` — editorial annual-report layout with serif numbers, hairline rules, and three ledger columns.
3. `compact` — one short strip of three metrics with inline sparklines for smaller embeds.

## delivery steps

1. Scaffold the repository per Bevry skills and copy the bevry/base files.
2. Write the sync script and generate the first snapshot.
3. Render all three designs and test SVG and JSON output.
4. Deploy the Worker to `ecosystems-banner.bevry.me`.
5. Verify live SVG and JSON URLs, and screenshot each design in light and dark mode.
6. Add the data refresh workflow and documentation.
7. Present the designs to the owner and wait for approval before changing the profile or sponsors content.

## open items

- Owner selects one design before the profile README and sponsors page change.
- The sponsors page content is separate from the profile README and needs an edit path after approval.
- A CI deploy step depends on a Cloudflare API token secret. The local deploy uses Wrangler OAuth.
