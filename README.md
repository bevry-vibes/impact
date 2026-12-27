# impact

Public impact hub for Bevry and Benjamin Lupton, built for strangers, sponsors, grant programs, advertisers, and partners. It shows measurable open-source work across npm packages, GitHub repositories, Rust crates, the Bevry Discourse community, social channels, Cloudflare web analytics, and transparent funding sources.

Bevry-branded impact hub: <https://impact.bevry.me/>. Benjamin Lupton's full personal impact hub: <https://impact.balupton.com/>. The apex domain <https://balupton.com/> temporarily redirects (302) to <https://impact.balupton.com/>.

`impact.bevry.me` shows only Bevry-branded impact: Bevry npm, Bevry GitHub creations across the bevry/.github org list plus bevry-vibes (with top repositories ordered only from those orgs), Open Collective, Discourse, Bevry YouTube channels, Bevry Cloudflare zones, Rust crates, Bevry consulting aggregates, and active Bevry funding options. `impact.balupton.com` shows all of Benjamin Lupton's impact: both npm scopes, contributions, owned repositories, GitHub Sponsors, personal social channels (Twitch, Medium, Bluesky, iNaturalist), all Cloudflare zones, consulting work for both provider ids, and both Bevry and personal consulting aggregates.

The public sites now use the selected **A+ overview** and **Detail A record page** (`/record?kind=…&id=…`), with the same historical-currency toggle and footer owner sign-in available on detail pages: a narrative hero, headline numbers, snapshot details, experience timeline, Software / Education / Community & reach cards, an Income pane with shared Active / Rolling 12 months / Lifespan timeframes and historical-currency toggle, and sponsorship calls after income. The footer has a small owner sign-in control. Embeddable SVG and JSON banners remain available for GitHub profile READMEs and GitHub Sponsors pages. The owner-only design preview at <https://impact.bevry.me/preview> is gated by [bevry-auth](https://github.com/bevry-vibes/bevry-auth) magic-link sessions and shows every design, theme, and embed snippet.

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
| Rust crates | — | `/v1/crates.json` | crates owned by balupton on crates.io: crate count, all-time downloads, last-90-day downloads, yearly series, package list |
| audience and channels | — | `/v1/social.json` | YouTube channels/videos, per-video views, and owner-signed-in YouTube Studio 28-day analytics (views, watch time, net subscribers, monthly audience, top content, traffic sources), Twitch followers, Medium followers/subscribers/story views-reads and export summary, Bluesky posts and engagement, iNaturalist observations and engagement, and social profiles |
| gists | — | `/v1/gists.json` | all 329 public GitHub Gists for balupton: 690 files, 1,052 stars, 219 forks, 367 comments, 25 languages, 17 talk/training gists, and yearly creation series |
| education | — | `/v1/education.json` | 45 records: 28 delivered talks/workshops/trainings/mentoring (18 talks, 6 workshops, 4 trainings), 11 proposals, and 5 resources from public event/talk records, [Slides.com/balupton](https://slides.com/balupton) (10 decks: 5 delivered talk/workshop decks, 4 proposals never given, 1 demo/resource; 34,211 current views), public gists, owner email archive (CampJS, PLUG, Meta Refresh, SydJS, General Assembly, Hacker Retreat, Node.js Interactive), videos, and anonymised Education billing |
| stack exchange | — | `/v1/stackexchange.json` | 58 Stack Exchange network accounts, Stack Overflow 49,209 reputation / 326 answers / 76 questions / 355 badges, 57,626 total reputation, 606 badges (verified Stack Exchange API) |
| gitlab | — | `/v1/gitlab.json` | @balupton GitLab profile: 2 personal projects, 1 contributed project (CardBook), 191 stars, 89 forks, 0 followers, 1 following, member since 2013-12-12, 2 recent contributions |
| researchgate | — | `/v1/researchgate.json` | owner-signed-in ResearchGate profile: 20 followers, 25 following, 0 citations, h-index 0, 1 present affiliation (Bevry), 3 disciplines |
| experience & backstory | — | `/v1/career.json` | 11 verified experience entries and 2 education records from the owner CV, with public repository/link evidence where available (8 entries with evidence links, 3 owner-CV-only); legacy/unverified CV claims and confidential references/recommendations are kept off the website and public snapshot (see `docs/CV-CLAIMS.md`); Dorothy marked 2021–present per owner correction |
| coda packs | — | `/v1/coda.json` | Coda Packs by Benjamin Lupton / Bevry: 10 repo pack directories, 6 published public pack pages (CoinGecko, Formatting, Middle, Twitch, Twitter, Zapier Hooks) and 4 drafts; 75 public releases, 5 public docs using packs, pricing and categories; owner-verified aggregate Coda sale notifications (2025-04-23): 29 paid subscriptions observed, USD 304 gross MRR before Coda's 30% fee → USD 212.80 net; customer names withheld. Owner-exported Stripe Express balance history and payouts (2022-12-07 to 2026-12-26, AUD ledger / USD customer-facing): 1,652 balance transactions = 1,520 payments, 86 refunds, 46 payouts; gross payments AUD 9,788.87, fees AUD 13.73, refunds AUD 336.01, net receipts AUD 9,439.13; payouts AUD 8,627.18; remaining balance AUD 811.95; trailing 12 months net AUD 1,409.59; customer/payer identifiers, Stripe IDs, bank details, and trace data withheld |
| employee income | — | `/v1/employee-income.json` | owner-verified PAYG/employee income separate from billing invoices: Platform Interactive (Nov 2008–Jul 2009; 5 retained payslips Nov 2008–Mar 2009 gross AUD 15,507.73 / tax 2,371 / net 13,126.73 / super 1,395.69; 8 bank wage credits 17,448.37; offer 40,000 salary + 9% super + 5,000 shares forfeited; reported 1,788 super deposit) and News Corp via CXC Corporate Services (May–Jul 2017; 2 PAYG summaries gross 40,109 / tax 14,336 / net 25,773). Total recorded gross 55,616.73, tax 16,707, net 38,899.73; identifiers excluded. Bevry Pty Ltd director salary/drawings are accounting artifacts of billing invoices, not separate employee income |
| web analytics | — | `/v1/cloudflare.json` | Cloudflare zone HTTP requests, page views, daily unique visitors, 28-day series, and impact Worker requests |
| funding options | — | `/v1/funding.json` | active bevry.me/fund and github-backers funding registry, statuses, sponsor metrics, and public sponsors; defunct services (including TideLift) are omitted from the public registry and recorded on the Discourse funding post |
| consulting and billing | `/v1/billing/bevry.svg`, `/v1/billing/consulting.svg`, `/v1/billing/balupton.svg` | `/v1/billing.json`, `/v1/billing/bevry.json`, `/v1/billing/consulting.json`, `/v1/billing/balupton.json` | three comparable career views from bevry/billing since 2007 (20 career years, including zero-income years): `bevry` = related to Bevry projects (recorded Sponsorship for DocPad/Bevry, 2013–2014); `consulting` = related to non-Bevry projects (client consulting, workshops, reimbursements, affiliate/coaching, and sole-trader work, including non-Bevry invoices under Bevry Pty Ltd); `balupton` = all projects (Bevry + non-Bevry). Includes service-activity categories and currency breakdowns; no client, project, contact, or invoice IDs |
| complete public datasets | — | UI dataset explorer backed by all JSON endpoints | every package (322 across both scopes), repository (397 owned, 364 Bevry creations, 940 contributed), crate, Discourse topic (649) and post (1,406), YouTube video (203 listed) and Studio insights, Medium story with views/reads stats (51), gist (329), Stack Exchange account (58), GitLab project (3), ResearchGate profile, education record (45), Slides.com deck (10), experience entry (11), Coda Pack (10), Coda Stripe balance transaction (1,652) and payout (46), ThanksDev history record (344 income transactions + 5 payouts), employee income record (7), Bluesky post (19), iNaturalist observation (887), Cloudflare zone, public sponsor, active funding option, billing year/view aggregate, TideLift package and all 50 payments, and a per-platform audience impact/reach summary, each with a source link and search/sort |
| interactive graphs | — | UI graph explorer backed by `/v1/snapshot.json` | categories Software / Education / Community / Consulting / Misc; every ecosystem/platform overview has interactive mini charts with tooltips and click-to-drill; every full chart is interactive (hover/focus tooltips, clickable drill bars); drill into every package, repository, topic, post, video, article, gist, Stack Exchange account, GitLab project, ResearchGate profile, education record, observation, zone, crate, sponsor, funding option, billing year/service/currency, TideLift package/payment, each with item graphs, metrics, details, dataset link, and source link |
| TideLift | — | `/v1/tidelift.json` | historical owner-verified lifter income, funded packages, full Hyperwallet history (50 TideLift payments totalling $13,200 USD Dec 2022–Dec 2026 plus 50 matching bank transfers), and maintainer impact totals; TideLift lifter program is defunct as of December 2026 |
| index | — | `/v1/index.json` | endpoint list, designs, themes, headline metrics, highlights, social, analytics, crates, and funding registry |
| snapshot | — | `/v1/snapshot.json` | complete data snapshot with series, owners, packages, sponsors, new sources, and gaps |
| health | — | `/healthz` | worker health and snapshot timestamp |
| owner preview | — | `/preview` | server-gated owner design gallery; `/preview.html` redirects unless signed in |
| auth | — | `/api/auth/request`, `/api/auth/verify`, `/api/auth/session`, `/api/auth/logout`, `/api/owner/billing` | bevry-auth magic-link flow for owner access; `/api/owner/billing` is session-gated and returns de-anonymised client aggregates to the signed-in owner only |

All banners carry three metrics, and each metric has a graph over the years. JSON endpoints return the same metrics with the yearly series and source details. The static SVG and JSON contracts are unchanged by preview interactivity: the public evidence section and owner preview inject the same SVG inline to update a metric total and replace the time legend with the hovered year.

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

Open <https://impact.bevry.me/> for the public impact hub. Sign in at <https://impact.bevry.me/preview> to compare all designs and scopes in light and dark previews. Hover a graph (or focus it and use ← →) to update that panel's headline total and replace the bottom year legend with only the hovered year.

## owner preview and auth

The public page is written for people who have never heard of Bevry or Benjamin Lupton: it explains the work, shows the evidence, lists funding options, and points to the open data. Design comparison lives behind a login wall:

- `/preview` serves a magic-link sign-in page until an owner session cookie is present, then serves the owner design gallery.
- `/preview.html` is never served without a session; unauthenticated requests redirect to `/preview`.
- Public pages have a small **Owner sign in** control in the footer. Both `b@lupton.cc` and `b@bevry.me` sign in identically; when signed in, opening a billing card reveals the `bevry/billing` provider/service/year/currency data that comprises it plus owner-only de-anonymised client aggregates and project names. Client-level data is served only from the session-gated `/api/owner/billing` endpoint (contacts, addresses, tax identifiers and invoice IDs are never included). Magic-link verification returns owners to the page that requested sign-in via a sanitized `returnTo` path.
- Auth follows [bevry-auth](https://github.com/bevry-vibes/bevry-auth): one AES-GCM encrypted `__Host-impact-session` cookie, browser-bound one-hour magic links that store only the token hash in a pending cookie, a three-day idle session refreshed on every authenticated request, same-origin POST checks, rate-limit hook, and fail-closed email delivery.
- Owner accounts default to `b@lupton.cc` and `b@bevry.me`; override with `OWNER_EMAILS`.
- Required production secrets: `SESSION_ENCRYPTION_KEY` (32 random bytes in base64url), `RELOOP_API_KEY`, and `EMAIL_FROM` (an address on a Reloop-verified domain). Set `AUTH_DEV_LINK=true` only for local development; it returns the link instead of emailing it.
- ```sh
  npx wrangler secret put SESSION_ENCRYPTION_KEY
  npx wrangler secret put RELOOP_API_KEY
  npx wrangler secret put EMAIL_FROM
  ```

Owner preview controls: theme (`auto`/`light`/`dark`), all three designs (`aurora`, `ledger`, `compact`), all eight scopes, and copyable embed snippets. The public overview uses the selected A+ design with E1 card styling and links every card to its Detail A record page.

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

The sync uses ecosyste.ms services, the official npm downloads API, the GitHub API as a fallback for ecosyste.ms gaps and for GitHub Sponsors data, Open Collective GraphQL, ThanksDev, Liberapay, the Discourse public JSON API, crates.io, YouTube public channel pages and video tabs, Twitch, Medium RSS plus owner-verified Medium creator Stats/Audience data and export summary, Bluesky, iNaturalist, Cloudflare analytics, the bevry.me/fund registry, and anonymised aggregates from a local strongbox-decrypted `bevry/billing` checkout. TideLift and Hyperwallet figures are historical owner-verified snapshots from signed-in pages, preserved across syncs after the TideLift lifter program ended in December 2026. API responses are cached on disk under `.cache/sync` with TTLs and shared across CI runs through `actions/cache`.

GitHub repository Insights tabs (traffic views, clones, referrers, popular content) require push-authorized tokens and are not public. ecosyste.ms already supplies the public repository measurements used here (stars, contributors, commits, issues), so Insights traffic is not scraped or published.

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
| [ThanksDev API](https://api.thanks.dev/v1/vip/dependee/gh/bevry) + [ThanksDev dashboard](https://thanks.dev/dashboard) | public dependee donors for platform `gh` and username `bevry` (last 30/365 days) plus owner-authenticated dashboard history | public rolling donor windows plus owner-history for **gh/bevry only**: 344 income transactions from 32 donors totalling USD 727.92 (2022-12-26 to 2026-12-20), 5 payouts totalling USD 414.00, current balance USD 315.00; non-owned dashboard accounts excluded entirely |
| [Liberapay public JSON](https://liberapay.com/bevry/public.json) | `npatrons`, `receiving` | recorded current totals only (0 patrons, 0.00 USD); no historical ledger |
| [Discourse JSON API](https://discourse.bevry.me/about.json) | `about.json`, paginated `latest.json` topics, paginated `posts.json` posts | public topic, post, and view counts with yearly series plus complete public topic and post lists with links |
| [crates.io API](https://crates.io/api/v1) | `crates?user_id=437022`, per-crate `downloads` | Rust crate count, all-time downloads, recent 90-day downloads, yearly series, crate list |
| [YouTube](https://www.youtube.com) | public channel about pages plus Videos, Shorts, and Live tabs for @balupton, Bevry Backstage, Bevry Study Group, Bevry Readings | subscribers, videos, total views, join date, channel links, and the public list of 203 visible videos with current view counts and source links |
| [Slides.com](https://slides.com/balupton) | public profile deck list with titles, descriptions, creation dates, views, and kudos; deck pages classify delivered talks/workshops, proposals not given, or demo/resource | 10 decks: 5 delivered, 4 proposals not given, 1 demo/resource; 34,211 current views; proposals are never counted as delivered talks and delivered deck links are attached to education records |
| [Twitch](https://www.twitch.tv/balupton) | public channel response for balupton | current follower total and account creation date |
| [Medium RSS](https://medium.com/feed/@balupton) + owner-verified Medium creator Stats/Audience pages + [Medium data export](https://medium.com/me/stats) | RSS latest 10 stories; signed-in creator stats and the 2026-12-27 export | 1,193 followers, 1 email subscriber, 51 stories with lifetime stats, 55,164 views, 19,850 reads, avg 1,082 views / 389 reads per story, monthly December 2026 (28 views, 6 reads, -1 followers), export summary (96 published post files including replies, 21 drafts) |
| [Bluesky public API](https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=balupton.bsky.social) | `balupton.bsky.social` profile and author feed | current followers, follows, posts, creation date, and all 19 public posts |
| [iNaturalist API](https://api.inaturalist.org/v1/users/balupton) | public user record and paginated observations for balupton | current totals plus all 887 public observations with taxon, place, date, and source links |
| [Cloudflare analytics](https://developers.cloudflare.com/analytics/) | zone `httpRequests1dGroups` across active Bevry domains and `workersInvocationsAdaptive` for `impact` | 28-day requests, page views, daily unique visitor average, zone totals, Worker requests |
| [bevry.me/fund](https://bevry.me/fund) | recommended, alternative, indirect, crypto, support, and bounty funding links | funding registry mirroring all fund options; status records whether public metrics exist |
| [Tidelift](https://tidelift.com/lifter/income) / [Hyperwallet receipts](https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml) | signed-in lifter income, maintainer impact, and payout receipts | owner-verified snapshot: $300/month estimated from 6 funded packages, $300 last payment (2026-11-30), next pay 2027-01-05, total 267 liftings (7 approved, 260 awaiting funding), maintainer impact 8,386 maintained packages / 30,257 security commitments / 5,540 releases last 30 days; Hyperwallet visible range shows 2 payments totalling $600 and has a limited date range |
| [bevry/billing](https://github.com/bevry/billing) / [billing.bevry.me](https://billing.bevry.me) | strongbox-decrypted invoice records read from a local `BILLING_REPO_PATH` checkout | anonymised billing grouped by project relation across every career year since 2007 (20 years, zero-filled): Bevry projects `bevry` (20 sponsorship invoices for DocPad/Bevry, 4 anonymised clients, 2013–2014; USD/AUD/CAD), non-Bevry projects `consulting` (90 invoices, 26 anonymised clients, 2007–2026, including non-Bevry consulting under Bevry Pty Ltd and sole-trader work; AUD/EUR/USD/GBP), and all projects `balupton` (110 invoices, 29 anonymised clients, AUD 221,590.03 total → AUD 11,079.50/career year). Bevry Pty Ltd shut down 23 June 2015 ([Changes to Bevry](https://medium.com/@balupton/changes-to-bevry-d1e0bd218ccb)); not all sole-trader invoices are Bevry work. Career yearly averages divide by every career year since 2007 including zero-income years. No client names, contacts, projects, or invoice IDs are exported. |
| owner CV (`balupton.com/cv` source) | Pages/PDF source on the owner computer; `docs/CV-CLAIMS.md` records evidence policy | verified experience/backstory only in `/v1/career.json`: 11 entries and 2 education records with public repository/link evidence where available; Dorothy corrected to 2021–present (still active); unverified/legacy claims stay in repo docs; personal references/recommendations are confidential and never published |
| [Coda Packs](https://coda.io/@balupton/packs) / [bevry/coda-packs](https://github.com/bevry/coda-packs) + [Stripe Express](https://connect.stripe.com/app/express) | public pack listing pages for 6 live packs, repo pack directories, owner-verified Coda sale notification emails (2025-04-23), and owner-exported `balance_history.csv` + `payouts.csv` (2022-12-07 to 2026-12-26) | pack names, IDs, versions, release counts/history, categories, pricing ($2/month/Doc Maker or Free), public docs using each pack, repo stars/commits; aggregate sales notifications (29 paid subscriptions observed, $304 gross MRR → $212.80 net after 30% Coda fee; customer/workspace names withheld); anonymised Stripe Express balance history (1,652 transactions: 1,520 payments, 86 refunds, 46 payouts) and payouts (46 paid, AUD 8,627.18), net receipts AUD 9,439.13, remaining balance AUD 811.95; no customer/payer IDs or bank details |

### current snapshot

| banner | metric 1 | metric 2 | metric 3 |
| --- | --- | --- | --- |
| Bevry npm | 258 packages | 176,076,596 last 30 days | 8,070,099,937 all-time |
| Benjamin Lupton npm | 64 packages | 449,360,165 last 30 days | 33,269,088,530 all-time |
| Bevry creations | 364 repositories | 22,931 stars | 649 contributors |
| balupton contributions | 940 repositories | 43,903 commits by balupton | 969 issues by balupton |
| GitHub Sponsors | 3 active sponsors | $9 per month | $12,114 total |
| Open Collective | 0 active sponsors | $0 per month | $160 total |
| Discourse community | 649 public topics | 1,393 posts in public topics (1,406 listed by posts.json) | 1,133,992 topic views |
| Rust crates | 3 crates | 32 downloads in last 90 days | 168 all-time downloads |
| YouTube | 848 subscribers | 204 videos | 177,906 total views across 4 channels |
| Twitch | 63 followers | — | — |
| Medium | 1,193 followers · 1 email subscriber | 51 stories with stats · 96 exported posts | 55,164 views · 19,850 reads |
| Bluesky | 30 followers | 19 posts | 33 following |
| iNaturalist | 887 observations | 517 species | 6 identifications |
| Cloudflare (28 days) | 1,367,947 requests | 168,812 page views | 5,208 average daily unique visitors |
| Funding registry | 12 active source entries | GitHub Sponsors + Open Collective + ThanksDev gh/bevry history | Liberapay current window; ThanksDev non-owned accounts excluded |
| Billing · bevry | 20 invoices (2013–2014; first invoice 2013) across 20 career years 2007–2026 | 4 anonymised clients | USD 52,000 total → USD 2,600 avg/career year; AUD 195, CAD 53.30; 1 invoice/career year |
| Billing · consulting | 90 invoices (first invoice 2007) across 20 career years 2007–2026, 14 years with invoices | 26 anonymised clients | AUD 217,690.03 total → AUD 10,884.50 avg/career year; USD 1,612.95, EUR 302.50, GBP 9; 4.5 invoices/career year |
| Billing · balupton | 110 invoices (all projects, first invoice 2007) across 20 career years 2007–2026, 14 years with invoices | 29 anonymised clients | AUD 221,590.03 total → AUD 11,079.50 avg/career year; USD 4,212.95, EUR 302.50, GBP 9, CAD 53.30; 5.5 invoices/career year |
| TideLift (defunct Dec 2026) | $300 historical estimated per month | 6 funded packages | 50 TideLift payments totalling $13,200 USD via Hyperwallet (Dec 2022–Dec 2026) plus 50 matching bank transfers |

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
- **Discourse community**: public data from `discourse.bevry.me`. Topics, posts, and views use the 649 public topics in the paginated `latest.json` topic stream, attributed to the topic creation year; `about.json` totals (675 topics, 2,332 posts) and user count (165) stay in JSON metrics for honesty. The snapshot also carries the full 649-topic list and 1,406 public posts from paginated `posts.json` with links and excerpts.
- **ThanksDev**: public dependee API for `gh/bevry` using the `gh` platform code and `bevry` default from `@bevry/github-api` supplies rolling 30-day and 365-day windows ($10.07 from 1 donor last 30 days; $219.74 from 11 donors last 365 days). Owner-authenticated ThanksDev dashboard history supplies the complete `gh/bevry` ledger from 2022-12-26: 344 income transactions from 32 donors totalling USD 727.92, 5 payouts totalling USD 414.00, current balance USD 315.00, plus yearly/monthly series. Only the owner's `gh/bevry` account is included; other dashboard accounts that are not owned or withdrawable are excluded.
- **Sponsor privacy**: the public GitHub `sponsors` array includes PUBLIC sponsorship records only (22 entries). Private sponsors (5) and activity-only sponsors with unknown privacy (3) count toward aggregate metrics without disclosure. No private sponsor identity appears in SVG, public JSON, or the snapshot. The Open Collective dashboard at `opencollective.com/dashboard/bevry` is recorded as the private dashboard URL; public metrics continue to come from the public Open Collective GraphQL ledger.
- **Rust crates**: crates owned by the crates.io user `balupton` (id 437022): `aural`, `macos-tcc`, and `plex-media-location-rename`. All-time downloads sum crates.io crate totals (168); yearly history aggregates `version_downloads` by date (starts 2026, when the first crate was published). Recent downloads use crates.io `recent_downloads` (rolling 90 days).
- **Social reach**: YouTube subscribers, video counts, total views, and join dates come from each public channel about page, plus the public videos list (202 visible across Videos/Shorts/Live tabs) with per-video views and average views per video. Twitch follower count and join date come from Twitch's public channel response. Medium combines the public RSS feed (latest 10 stories) with owner-verified creator Stats/Audience data: 1,193 followers, 1 email subscriber, 51 stories with lifetime stats, 55,164 views, 19,850 reads, average views/reads per story, December 2026 monthly figures, and the 2026-12-27 Medium export summary (96 published post files including replies, 21 drafts). Bluesky followers, follows, posts, engagement totals (likes/replies/reposts/quotes), and creation date come from the public AT Protocol profile and author feed. iNaturalist observations, identifications, species, activity, engagement totals (photos/faves/comments), species listed, and observations by year come from the public users/observations APIs. X profiles are `@balupton` and `@BevryMe`; X exposes no public metrics here. The dataset explorer includes a per-platform audience impact/reach summary table. None of these platforms expose public historical series beyond what each API provides, so no yearly series is fabricated.
- **Cloudflare analytics**: 28-day aggregate over all active zones in the Bevry Cloudflare account (7 domains: balupton.com, bevry.dev, bevry.me, bevry.stream, lupton.cc, peaceplacepati.org, peacerevolution.news). Requests, page views, and bytes are sums; Cloudflare reports daily uniques per zone, so `uniqueVisitorDays` sums daily zone uniques and `averageDailyUniqueVisitors` divides by 28. Impact Worker invocations are recorded separately. The sync uses `CLOUDFLARE_API_TOKEN` in CI and can reuse the local Wrangler OAuth token when absent.

Limitations:

- 11 repositories in the balupton committer record are unavailable on both repos.ecosyste.ms and GitHub. They stay in `repos["balupton-contributions"].unavailableRepositories`.
- Sponsor source defaults mirror `github-backers` from `@bevry/github-api`: GitHub Sponsors `balupton`, Open Collective `bevry`, ThanksDev `bevry` (platform `gh`), Patreon `bevry`, Liberapay `bevry`, Buy Me A Coffee `balupton`, Flattr `balupton`, crypto `https://bevry.me/crypto`, and PayPal `https://bevry.me/paypal`. `github-backers` fetches only GitHub Sponsors, ThanksDev, and Open Collective; its Patreon fetcher is a TODO. The snapshot's `sponsorSources` registry records each source status, account, note, and available current figures; sources without a public historical ledger are marked unavailable or not-supported rather than estimated.
- ThanksDev public windows remain in `sponsorSources.thanksdev.windows`, and the owner-authenticated `gh/bevry` ledger is in `sponsorSources.thanksdev.ownerHistory` (income transactions, payouts, current balance, yearly/monthly series; non-owned accounts excluded). Patreon, Buy Me A Coffee, Ko-fi, Wise, Venmo, PayPal, crypto, and Gitcoin have no public historical revenue API and are recorded as link-only/not-supported rather than estimated. Liberapay `public.json` reports 0 patrons and 0.00 USD current receiving with no history. Defunct funding services (Flattr, StackAid, TideLift, RingerHQ, Bountysource, FundRequest, GitCash, Boost Lab, Give Thanks) are removed from the public funding registry and moved to the Defunct Services section of the [Bevry funding Discourse post](https://discourse.bevry.me/t/bevrys-funding-services/649). TideLift's lifter program is defunct as of December 2026; its owner-verified income and Hyperwallet payout receipt figures remain as a historical snapshot (Hyperwallet's receipt list has a limited date range).
- **Consulting and billing**: aggregated locally from the strongbox-decrypted `bevry/billing` checkout via `BILLING_REPO_PATH` (defaults to `../billing`); CI reuses the previous snapshot when the checkout is unavailable. **Three comparable views across every career year since 2007 (20 career years, zero-filled, including zero-income years)**: `bevry` is billing related to **Bevry projects** — recorded Sponsorship invoices for DocPad and Bevry (20 invoices, 4 clients, first invoice 2013, USD 52,000 total → USD 2,600/career year; AUD 195, CAD 53.30, 1 invoice/career year). `consulting` is billing related to **non-Bevry projects** — client consulting, workshops, reimbursements, affiliate/coaching, and sole-trader work, including non-Bevry client invoices issued under Bevry Pty Ltd (90 invoices, 26 clients, first invoice 2007, AUD 217,690.03 total → AUD 10,884.50/career year; USD 1,612.95, EUR 302.50, GBP 9; 4.5 invoices/career year). `balupton` is **all projects together** — Bevry + non-Bevry (110 invoices, 29 clients, AUD 221,590.03 total → AUD 11,079.50/career year; USD 4,212.95, EUR 302.50, GBP 9, CAD 53.30; 5.5 invoices/career year). Consulting on non-Bevry projects belongs to consulting even if invoiced under Bevry Pty Ltd, and not all sole-trader invoices are related to Bevry work. Bevry Pty Ltd shut down on 23 June 2015 ([Changes to Bevry](https://medium.com/@balupton/changes-to-bevry-d1e0bd218ccb)); ongoing Bevry and Benjamin Lupton work continues under his sole trader. Yearly averages divide by every career year since 2007, including years with no invoice; `yearsWithInvoices` is context only. Primary currency is the one with the most invoices. Amounts remain in recorded currencies and are never converted. Client names, contacts, project names, and invoice IDs are never exported.
- **Newer ecosystems, Gists, Education, and website archive removal**: Stack Exchange network accounts (58), GitLab projects, ResearchGate profile, GitHub Gists (329), owner-signed-in YouTube Studio 28-day channel insights, and the complete TideLift Hyperwallet payment history (50 payments, $13,200 USD) are included in the snapshot, JSON APIs, graph explorer, and dataset explorer. The archived balupton/website claims/rankings were removed from the public website, snapshot, and APIs per owner direction; they are retained only in `docs/ARCHIVED-WEBSITE-CLAIMS.md` in the repository. **Evidence policy**: only current public APIs and owner-verified records with extant sources are cited on the website; retired or unverifiable archive claims are not referenced on the site.
- **Experience and backstory**: the owner CV source is used only for verified or neutral experience entries in `/v1/career.json` and the balupton site timeline. Public repository metrics, archive links, and owner-verified snapshots corroborate entries where available; unverified or legacy CV claims (installs/month figures, rankings, superlatives, client cost claims, etc.) are recorded only in `docs/CV-CLAIMS.md`, never on the website or public snapshot. Personal references/recommendations are confidential and omitted entirely. Dorothy is recorded as 2021–present (owner correction: still active). **Billing website copy** stays concise (career-year average definition and privacy only); detailed billing classification lives in this README and `DESIGN.md`.
- **Employee income (PAYG, not invoices)**: `snapshot.employeeIncome` / `/v1/employee-income.json` records Platform Interactive and News Corp via CXC Corporate Services separately from billing invoices and publishes them only in the balupton/all superset (not Bevry-only site), with a dedicated section, dataset tab, and Consulting-category graph. Personal/tax identifiers, addresses, and account numbers are excluded. Bevry Pty Ltd director salary/drawings are accounting artifacts of billing invoices and are not counted as separate employee income.
- **Coda Packs**: public Coda pack pages and the `bevry/coda-packs` monorepo are included in the snapshot, JSON API, dataset explorer, reach card, and interactive graph (Software category, both sites). 6 published packs are live (CoinGecko, Formatting, Middle, Twitch, Twitter, Zapier Hooks) plus 4 repository drafts (Crypto.com, DAET, FTX, UpMoney). Public pack metadata includes versions, releases, categories, pricing, public docs using each pack, and repo stars. Owner-verified Coda sale notification emails from 2025-04-23 provide aggregate observed paid subscriptions and MRR (29 paid subscriptions, $304 gross MRR before Coda's 30% fee, $212.80 net); customer/workspace names are never published. Owner-exported Stripe Express balance history and payouts cover 2022-12-07 to 2026-12-26: 1,652 balance transactions (1,520 payments, 86 refunds, 46 payouts), AUD 9,788.87 gross payments, AUD 13.73 fees, AUD 336.01 refunds, AUD 9,439.13 net receipts, AUD 8,627.18 paid out across 46 payouts, AUD 811.95 remaining balance, and AUD 1,409.59 trailing-12-month net receipts; customer/payer identifiers, Stripe object IDs, bank destination details, and trace data are excluded.
- **Interactive graphs**: both sites include a graph explorer (`public/graphs.js`) organized into **Software, Education, Community, Consulting, and Misc** categories covering every ecosystem and platform (npm, GitHub, GitLab, Rust crates, Gists, Talk/training education, Discourse, YouTube + Studio, Twitch, Medium, Bluesky, iNaturalist, Stack Exchange, ResearchGate, GitHub Sponsors, Open Collective, funding registry, bevry/consulting/balupton billing, billing activity categories, Cloudflare, TideLift) with interactive hover/focus tooltips, metric tabs, clickable drill-down bars, searchable item lists, and item-level detail graphs with full metrics, details, dataset jump, and public source links. Every overview mini chart is interactive too (tooltips + click-to-drill), and evidence banner previews load inline interactive SVGs with drill-down links. Where a platform exposes no public historical series, the graph displays recorded current values and says so explicitly; no series is fabricated.
- **Complete datasets**: the public dataset explorer exposes every underlying row behind the metrics with search, sort, counts, and source links. `/v1/repos/:scope.json` includes the full `repositories` list; `/v1/discourse.json` includes `topics` and `posts`; `/v1/social.json` includes YouTube `videos`, Bluesky `postsList`, and iNaturalist `observationsList`; `/v1/billing/bevry.json`, `/v1/billing/consulting.json`, and `/v1/billing/balupton.json` expose provider series and averages; `/v1/career.json` exposes verified experience, education, and technical focus; `/v1/crates.json`, `/v1/sponsors.json`, and `/v1/funding.json` are complete.
- **Domains**: `impact.bevry.me` is Bevry-only (Bevry npm, creations, Open Collective, Discourse, Bevry YouTube/Cloudflare zones, crates, Bevry billing aggregates, active funding). `impact.balupton.com` is all of Benjamin Lupton's impact. `balupton.com` and `www.balupton.com` return a temporary 302 redirect to `impact.balupton.com` preserving path and query.
- Discourse `about.json` counts include non-public or deleted content, so banner values use the public topic stream and keep raw `about` totals in `metrics.about*`.
- GitHub REST fallback fills the previous ecosyste.ms gaps: `bevry-actions` owner list, 14 contributed repository metadata records, 65 commit-detail records, and 112 authored-issue repositories. `farenessdev` returned 0 public repositories.
- The sync reuses the previous sponsor section when the GitHub token cannot read balupton's sponsorships. Locally set `GITHUB_TOKEN` to a token with `read:user` (for example `export GITHUB_TOKEN=$(gh auth token)`). In GitHub Actions, set the optional repository secret `SPONSORS_GITHUB_TOKEN`; otherwise the workflow uses the default token and keeps the previous sponsor data.
- ecosyste.ms lists one package, `chainy-bundle-official`, that the npm downloads API does not return. The sync records it in `unavailableNpmPackages` and counts its downloads as zero.
- npm bulk downloads queries support at most 128 unscoped packages and 365 days. Scoped packages need one request each, so the sync script paces requests and reuses completed years from the previous snapshot.

## json shape

`/v1/npm/:maintainer.json` returns `scope`, `maintainer`, `label`, `title`, `generatedAt`, `sourceUrls`, `metrics`, `series` (`packages`, `monthlyDownloads`, `allTimeDownloads`), `annualDownloads`, and `packages`.

`/v1/repos/:scope.json` returns `scope`, `id`, `label`, `title`, `generatedAt`, `metrics`, `series`, `owners`, `topRepositories`, `unavailableOwners`, `unavailableRepositories`, `issuesUnavailableRepositories`, and `repositoriesMissingCommitData`. Scope values are `bevry-creations`, `balupton-contributions`, and `owned`. The contributions scope adds `series.commitsByBalupton`, `series.issuesByBalupton`, and `annualBaluptonCommits`.

`/v1/sponsors.json` returns GitHub Sponsor data with `scope: "sponsors"`, `id: "github"`, `generatedAt`, `sourceUrls`, `metrics` (`activeSponsors`, `monthlySponsorshipCents`, `totalSponsorshipCents`, `oneTimeSponsorshipCents`, `monthlyRecurringSponsorshipCents`, `goal`, sponsor counts), `series` (`activeSponsors`, `monthlySponsorship`, `totalSponsorship`), `sponsors` (PUBLIC sponsors only), and `methodology`. `/v1/sponsors/opencollective.json` uses the same shape with `id: "opencollective"` and Open Collective methodology.

`/v1/discourse.json` returns `scope: "discourse"`, `id: "community"`, `generatedAt`, source metadata, `metrics` (public topics, posts, views, plus about totals, users, likes, and 30-day activity), `series` (`topics`, `posts`, `views`, `likes`), and `methodology`. `/v1/crates.json` returns `scope: "crates"`, `metrics`, `series`, `packages`, and `methodology`. `/v1/social.json` returns YouTube channels and totals, Twitch, Medium recent articles, company profiles, and methodology. `/v1/cloudflare.json` returns the 28-day period, metrics, daily series, zone summaries, and impact Worker totals. `/v1/coda.json` returns pack metadata and sales plus `stripeExpress` (anonymised balance transactions, payouts, metrics, yearly/monthly series). `/v1/funding.json` returns every funding source plus sponsor metrics and public sponsors. `/v1/index.json` exposes headline metrics (including `crates`, `social`, `cloudflare`, `career`, `highlights`) and the `sponsorSources` registry, including `sponsorSources.thanksdev.windows.last30Days` and `last365Days` donor lists, totals, the 100-cent `github-backers` threshold fields, and `sponsorSources.thanksdev.ownerHistory` for the owner's `gh/bevry` ledger. `/v1/career.json` returns verified experience entries, education, technical focus, and source/evidence metadata.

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
- `npm run dev` starts the Worker locally with Wrangler. Copy `.dev.vars.example` to a local `.dev.vars` file for `SNAPSHOT_URL=local`, a generated `SESSION_ENCRYPTION_KEY`, and `AUTH_DEV_LINK=true` to test the owner magic-link flow without email delivery.
- `npm run sync` refreshes `data/snapshot.json`. It reuses complete past download years from the previous snapshot, refreshes repositories, commits, issues, sponsors, crates, social, Cloudflare, and local billing aggregates, and caches API responses under `.cache/sync`. Add `--refresh` to bypass cache reads; add `--full` to refetch every download year. Locally, Cloudflare analytics can use the signed-in Wrangler OAuth token when `CLOUDFLARE_API_TOKEN` is absent. Set `BILLING_REPO_PATH` to a strongbox-decrypted `bevry/billing` checkout to refresh consulting aggregates; otherwise the previous billing section is reused.
- `npm run deploy` deploys to `impact.bevry.me` with Wrangler OAuth. Set `SESSION_ENCRYPTION_KEY`, `RELOOP_API_KEY`, and `EMAIL_FROM` with `wrangler secret put` before using owner sign-in in production.

The Worker imports `data/snapshot.json` as a bundled fallback. At runtime it refreshes the snapshot from the raw GitHub URL in the `SNAPSHOT_URL` variable every 5 minutes, and always keeps the snapshot with the newer `generatedAt` value.

The scheduled workflow at `.github/workflows/sync.yml` runs the sync daily with a persistent actions cache, runs the tests, and commits a changed snapshot. The live Worker picks up the committed snapshot without a new deploy. Set the repository secret `SPONSORS_GITHUB_TOKEN` to a balupton token with `read:user` to refresh private sponsor revenue in CI, and `CLOUDFLARE_API_TOKEN` with account analytics read to refresh zone and Worker analytics.

## license

<!-- LICENSE/ -->

## License

Unless stated otherwise all works are:

- Copyright &copy; [Benjamin Lupton](https://balupton.com)

and licensed under:

- [Reciprocal Public License 1.5](http://spdx.org/licenses/RPL-1.5.html)

<!-- /LICENSE -->
